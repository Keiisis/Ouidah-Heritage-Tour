import "server-only";
import { FIGURES } from "@/content/service-fa";
import { lireContenu } from "@/lib/contenu";
import type { Langue } from "@/lib/langue";
import { type ChoixPass, programmePage } from "@/lib/pass";
import { r2Ouvert } from "../galerie/r2";
import { origineSite } from "../seo";
import { GABARIT } from "./gabarit";

/** Page du pass, pour un support (/q/<code>) ou pour une personne (/p/<jeton>) : même HTML, données différentes. */
export async function pagePass(o: { code: string; personne?: ({ jeton: string; prenom: string; nom: string; pays: string; langue: string } & ChoixPass) | null }) {
  const [textes, jours, reglages, fa, nav, galerie] = await Promise.all([lireContenu("pass-ouidah.textesPass"), lireContenu("pass-ouidah.passProgramme"), lireContenu("pass-ouidah.passReglages"), lireContenu("service-fa.serviceFa"), lireContenu("fr.nav"), lireContenu("galerie.textesGalerie")]);
  const origine = origineSite(), programme = programmePage(jours), rang = (id: string) => FIGURES.findIndex((f) => f.id === id), signe = fa.tofa.annees[0];
  const T = Object.fromEntries(Object.entries(textes).map(([l, { jours: j, courriel, ...x }]) => {
    const { titre, metaDescription: texte, ajouter, depot: { passSigne: signe } } = galerie[l as Langue];
    return [l, { ...x, photos: { titre, texte, ajouter, signe }, onglet: courriel.sujet, j: Object.fromEntries(programme.map((p, i) => [p.d, Object.values(j)[i] ?? ""])) }];
  }));
  const donnees = JSON.stringify({
    code: o.code, personne: o.personne ?? null, pass: `${origine.replace("://www.", "://")}/p/`, annee: reglages.annee, wa: (reglages.whatsapp || nav.whatsapp.number || "").replace(/\D/g, ""), musique: reglages.musique, pdf: reglages.programmePdf, vip: reglages.billetsVip,
    prix: Object.fromEntries(fa.choix.formules.map((f) => [f.id, f.prix])), signe: signe ? rang(signe.droite) * 16 + rang(signe.gauche) : 0, programme, textes: T,
  }).replaceAll("{annee}", String(reglages.annee)).replace(/</g, "\\u003c");
  const tete = `<meta property="og:type" content="website">\n<meta property="og:title" content="Votre pass Ouidah">\n<meta property="og:site_name" content="Ouidah Heritage Tour">\n<meta property="og:image" content="${origine}/courriels/zangbeto.jpg">`;
  // les photos des visiteurs : seulement quand le stockage est branché
  const page = r2Ouvert() ? GABARIT : GABARIT.replace(/<section [^>]*id="photos"[\s\S]*?<\/section>/, "");
  return page.replace("<!--tete-->", tete).replace("<!--donnees-->", () => `<script type="application/json" id="pass-donnees">${donnees}</script>`);
}
export const HTML = { "content-type": "text/html; charset=utf-8" };
