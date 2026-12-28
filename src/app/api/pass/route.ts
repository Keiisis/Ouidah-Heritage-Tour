import { after } from "next/server";
import { lirePass, lireChoix, estSupport, JETON_PASS } from "@/lib/pass";
import { estLangue } from "@/lib/langue";
import { base, baseConfiguree } from "@/lib/serveur/base";
import { noterException } from "@/lib/serveur/courriel";
import { envoyerPass } from "@/lib/serveur/courriels/pass";
import { sha256 } from "@/lib/serveur/equipe/outils";
import { jetonLettre } from "@/lib/serveur/equipe/messages/envoi";
import { empreinteIp, lireCorps, refusLimite, reponse } from "@/lib/serveur/garde";
import { origineSite } from "@/lib/serveur/paiement/outils";

// Ce que la page du pass envoie (public/pass-ouidah/site.js) :
//   scan  : une ouverture par support et par jour, un simple compte, rien sur la personne ;
//   pass  : le formulaire. Le téléphone renvoie tant qu'il n'a pas de réponse : le même jeton n'écrit qu'une ligne et ne fait
//           partir qu'un e-mail. Limites comptées par la base sous verrou (429) : 600 par heure et par connexion (toute une
//           place partage parfois un même réseau), 6 par adresse e-mail et par jour ;
//   choix : jours, visites et services cochés, pour qui tient le jeton.
export async function POST(req: Request) {
  if (!baseConfiguree()) return reponse({ erreur: "indisponible" }, 503);
  const c = (await lireCorps(req, 4_000)) as Record<string, unknown> | null;
  if (!c || typeof c !== "object") return reponse({ erreur: "illisible" }, 400);
  if (c.type === "scan") {
    const r = await base("rpc/pass_ouverture", { method: "POST", corps: { p_code: estSupport(c.code) ? c.code : "ou" } }).catch(() => null);
    return reponse({ ok: Boolean(r?.ok) }, r?.ok ? 200 : 502);
  }
  if (c.type === "choix") {
    if (typeof c.jeton !== "string" || !JETON_PASS.test(c.jeton)) return reponse({ erreur: "incomplet" }, 400);
    const r = await base(`passes?jeton_hash=eq.${sha256(c.jeton)}`, { method: "PATCH", corps: { choix: lireChoix(c.choix) }, prefer: "return=minimal" }).catch(() => null);
    return reponse({ ok: Boolean(r?.ok) }, r?.ok ? 200 : 502);
  }
  if (c.type !== "pass" || c.site || !(Number(c.duree) >= 1500)) return reponse({ erreur: "refus" }, 400);
  const p = lirePass(c), langue = estLangue(c.langue) ? c.langue : "FR";
  if (!p) return reponse({ erreur: "incomplet" }, 400);

  const ip = empreinteIp(req), maintenant = new Date().toISOString();
  const { jeton, suite, ...ligne } = p;
  const r = await base("passes?on_conflict=jeton_hash&select=id", {
    method: "POST",
    corps: { ...ligne, langue, jeton_hash: sha256(jeton), offres_le: suite ? maintenant : null, ip_hash: ip },
    prefer: "resolution=ignore-duplicates,return=representation", // pass déjà reçu : rien d'écrit, aucune ligne rendue
  }).catch(() => null);
  if (!r?.ok) return (await refusLimite(r)) ? reponse({ erreur: "limite" }, 429) : reponse({ erreur: "base" }, 502);
  const id = ((await r.json().catch(() => [])) as { id?: string }[])[0]?.id;
  const origine = origineSite(req);
  if (id) after(async () => {
    // case « Me prévenir » cochée : la lettre de Ouidah, thème de l'agenda. Une adresse déjà connue n'est jamais modifiée ici.
    let sortie: string | null = null;
    if (suite) {
      const a = await base("abonnes_lettre?on_conflict=email&select=id", { method: "POST", corps: { email: p.email, langue, sujets: ["agenda"], consentement_le: maintenant, ip_hash: sha256(`pass|${id}`) }, prefer: "resolution=ignore-duplicates,return=representation" }).catch(() => null);
      const abonne = a?.ok ? ((await a.json().catch(() => [])) as { id?: string }[])[0]?.id : undefined, j = abonne && jetonLettre(abonne);
      if (j && origine) sortie = `${origine}/lettre/desinscription/${j}`;
    }
    if (origine) await envoyerPass({ email: p.email, prenom: p.prenom, langue, lien: `${origine}/p/${jeton}`, desinscription: sortie }, id, origine).catch(() => noterException("auto-pass", p.email));
  });
  return reponse({ ok: true }, 201);
}
