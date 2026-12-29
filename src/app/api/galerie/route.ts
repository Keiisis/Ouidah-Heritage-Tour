import { base, baseConfiguree } from "@/lib/serveur/base";
import { controlerPhoto, ouvrirDepots, retirerPhoto } from "@/lib/serveur/galerie/depots";
import { lireGalerie, photosDuPass } from "@/lib/serveur/galerie/lectures";
import { r2Ouvert } from "@/lib/serveur/galerie/r2";
import { estJeton, estMotif, estPhoto, lireEnvoi, lireLegende } from "@/lib/serveur/galerie/regles";
import { empreinteIp, lireCorps, refusLimite, reponse } from "@/lib/serveur/garde";
import { trouverPass } from "@/lib/serveur/pass/passes";

export const maxDuration = 60; // contrôle d'une photo : lecture, quatre images, trois écritures

// Galerie « Ouidah vue par vous ». Lecture : 240 photos, puis ?suite=1 pour les 320 suivantes ; ?direct=1, relu par les pages
// ouvertes, ne porte que les 24 dernières. Le cache partagé de 15 s fait une seule lecture de la base pour toute la foule.
const CACHE = { "cache-control": "public, max-age=0, s-maxage=15, stale-while-revalidate=60" };

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const g = baseConfiguree() ? await (q.get("direct") === "1" ? lireGalerie(0, 24) : q.get("suite") === "1" ? lireGalerie(240, 320) : lireGalerie(0, 240)) : null;
  return g ? Response.json({ ouvert: r2Ouvert(), ...g }, { headers: CACHE }) : reponse({ erreur: "base" }, 503);
}

// Dépôt, en deux temps : « depot » donne une adresse signée par photo, le téléphone y envoie le fichier, « confirme » le
// contrôle et le met dans la file de l'équipe. Rien ne s'affiche avant son accord. Tout passe par le jeton du pass, sauf
// « signaler », ouvert à tous.
const STATUTS = { inconnue: 404, absent: 409, image: 400, panne: 502 } as const;

export async function POST(req: Request) {
  if (!baseConfiguree()) return reponse({ erreur: "ferme" }, 503);
  const c = (await lireCorps(req, 4_000)) as Record<string, unknown> | null;
  if (!c || typeof c !== "object") return reponse({ erreur: "illisible" }, 400);

  if (c.type === "signaler") {
    if (!estPhoto(c.id) || !estMotif(c.motif)) return reponse({ erreur: "incomplet" }, 400);
    const r = await base("rpc/photo_signaler", { method: "POST", corps: { p_id: c.id, p_motif: c.motif, p_ip: empreinteIp(req) } }).catch(() => null);
    return r?.ok ? reponse({ ok: true }, 200) : (await refusLimite(r)) ? reponse({ erreur: "limite" }, 429) : reponse({ erreur: "base" }, 502);
  }

  if (!["depot", "confirme", "miennes", "retirer"].includes(String(c.type))) return reponse({ erreur: "illisible" }, 400);
  if (!estJeton(c.jeton)) return reponse({ erreur: "pass" }, 404);
  const pass = await trouverPass(c.jeton);
  if (!pass) return pass === null ? reponse({ erreur: "pass" }, 404) : reponse({ erreur: "base" }, 502);

  if (c.type === "miennes") {
    const photos = await photosDuPass(pass.id);
    return photos ? reponse({ photos }, 200) : reponse({ erreur: "base" }, 502);
  }
  if (c.type === "retirer") {
    if (!estPhoto(c.id)) return reponse({ erreur: "incomplet" }, 400);
    return (await retirerPhoto(c.id, pass.id)) ? reponse({ ok: true }, 200) : reponse({ erreur: "base" }, 502);
  }
  if (!r2Ouvert()) return reponse({ erreur: "ferme" }, 503);
  if (c.type === "depot") {
    const tailles = lireEnvoi(c.photos);
    if (!tailles) return reponse({ erreur: "image" }, 400);
    const depots = await ouvrirDepots({ passId: pass.id }, tailles.map((octets) => ({ type: "image/jpeg", octets })), empreinteIp(req));
    return depots === "limite" ? reponse({ erreur: "limite" }, 429) : depots ? reponse({ depots }, 201) : reponse({ erreur: "base" }, 502);
  }
  if (!estPhoto(c.id)) return reponse({ erreur: "incomplet" }, 400);
  if (c.affichage !== true) return reponse({ erreur: "accord" }, 400);
  const r = await controlerPhoto(c.id, { passId: pass.id }, lireLegende(c), c.communication === true, ["image/jpeg"]);
  return "erreur" in r ? reponse({ erreur: r.erreur }, STATUTS[r.erreur]) : reponse({ ok: true, ...r }, 200);
}
