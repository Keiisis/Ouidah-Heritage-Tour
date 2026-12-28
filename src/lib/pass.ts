// Pass Ouidah : règles communes aux routes /q, /p, /api/pass, aux écrans de l'équipe et aux tests. Aucun secret.
import { type JourPass, RENCONTRES_PASS, SERVICES_PASS, SUPPORTS, type Support, VISITES_PASS } from "@/content/pass-ouidah";
import { EMAIL } from "./demande";

/** 84 bits au hasard, tirés par le téléphone (public/pass-ouidah/site.js) ; la base n'en garde que l'empreinte. */
export const JETON_PASS = /^[A-Za-z0-9_-]{14}$/;
export const estSupport = (v: unknown): v is Support => typeof v === "string" && Object.hasOwn(SUPPORTS, v);

export type ChoixPass = { jours: number[]; circuits: string[]; fa: string[]; services: string[] };
/** Jours, visites, rencontres et services cochés : seules les valeurs connues sont gardées. */
export function lireChoix(brut: unknown): ChoixPass {
  const o = (brut && typeof brut === "object" ? brut : {}) as Record<string, unknown>;
  const parmi = (v: unknown, connus: string[]) => (Array.isArray(v) ? connus.filter((x) => v.includes(x)) : []);
  const jours = Array.isArray(o.jours) ? [...new Set(o.jours.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= 31))].sort((a, b) => a - b).slice(0, 8) : [];
  return { jours, circuits: parmi(o.circuits, VISITES_PASS), fa: parmi(o.fa, RENCONTRES_PASS), services: parmi(o.services, SERVICES_PASS) };
}

export type DemandePass = { jeton: string; prenom: string; nom: string; telephone: string; email: string; pays: string; code: Support; suite: boolean; choix: ChoixPass };
// un nom n'a ni lien, ni balise, ni retour à la ligne : il part dans un e-mail et s'affiche à l'équipe
const nom = (v: unknown) => (typeof v === "string" ? v.normalize("NFC").replace(/[\p{C}\s]+/gu, " ").trim() : "");
const nomValide = (v: string) => v.length > 0 && v.length <= 60 && /\p{L}/u.test(v) && !/[<>{}[\]\\/@|]|www\.|:\/\//iu.test(v);
/** Demande de pass relue (mêmes règles que la page), ou null. */
export function lirePass(c: Record<string, unknown>): DemandePass | null {
  const prenom = nom(c.prenom), famille = nom(c.nom), email = typeof c.email === "string" ? c.email.trim().toLowerCase() : "";
  if (typeof c.jeton !== "string" || !JETON_PASS.test(c.jeton) || !nomValide(prenom) || !nomValide(famille)) return null;
  if (typeof c.telephone !== "string" || !/^\+[1-9]\d{7,14}$/.test(c.telephone) || email.length > 254 || !EMAIL.test(email)) return null;
  if (typeof c.pays !== "string" || !/^[A-Z]{2}$/.test(c.pays)) return null;
  return { jeton: c.jeton, prenom, nom: famille, telephone: c.telephone, email, pays: c.pays, code: estSupport(c.code) ? c.code : "ou", suite: c.suite === true, choix: lireChoix(c.choix) };
}

/** « 10h-12h30, 16h-18h30 » → [[10, 12.5], [16, 18.5]] ; fin non annoncée → null. */
export const heuresPass = (t: string): [number, number | null][] => t.split(", ").filter(Boolean).map((x) => {
  const [a, b] = x.split("-").map((h) => { const [n, m] = h.split("h"); return Number(n) + Number(m || 0) / 60; });
  return [a, b ?? null];
});
/** Programme saisi dans l'admin → forme lue par la page (public/pass-ouidah/page.js). */
export function programmePage(jours: JourPass[]) {
  const lieux = (l: JourPass["places"]) => [...new Set(l.map((x) => x.lieu))].map((lieu) => [lieu, l.filter((x) => x.lieu === lieu).map((x) => [x.quoi, x.noms, heuresPass(x.heures)])]);
  return [...jours].sort((a, b) => a.jour - b.jour).map((j) => ({
    d: j.jour, photo: j.photo, titre: j.titre, avec: j.annonce ? `=${j.annonce}` : j.avec, h: heuresPass(j.spectacle)[0] ?? null, vip: j.vip, dj: heuresPass(j.dj)[0] ?? null, djquoi: j.soiree, places: lieux(j.places), couvents: lieux(j.couvents),
  }));
}
