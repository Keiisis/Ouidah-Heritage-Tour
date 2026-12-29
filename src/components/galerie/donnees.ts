import { LIEUX_PHOTO, type LieuPhoto } from "@/content/galerie";
import fonds from "@/content/galerie-fonds.json";

// Ce que la page « Ouidah vue par vous » lit et envoie. Contrat : /api/galerie (src/app/api/galerie/route.ts).
export type PhotoRecue = { id: string; p: string; c: string; j: string | null; l: string | null; m: string | null; w: number; h: number; k: number; v: string; t: number; o: 0 | 1 };
export type Reponse = { ouvert: boolean; total: number; pays: number; jours: Record<string, number>; /** jour → photo choisie et son point sujet, en % */ grandes: Record<string, [id: string, x: number, y: number]>; photos: PhotoRecue[] };
/** Une photo telle que la page la montre ; `v` vide = photo de départ du site, sans auteur ni adresse de partage. */
export type Photo = { id: string; p: string; c: string; j: string | null; l: LieuPhoto | null; m: string | null; w: number; h: number; k: number; v: string; t: number; petite: string; grande: string };
export type Mienne = { id: string; etat: "recue" | "publiee" | "refusee" | "retiree"; j: string | null; l: LieuPhoto | null; w: number; h: number; v: string; url: string | null; grande: string | null };
export type Pass = { jeton: string; prenom: string; pays: string };

const lieu = (l: string | null) => LIEUX_PHOTO.find((x) => x === l) ?? null;
export const adressePhoto = (id: string, taille: 640 | 1600) => `/galerie/photo/${id}-${taille}.webp`;
export const versPhoto = (r: PhotoRecue): Photo => ({ id: r.id, p: r.p, c: r.c, j: r.j, l: lieu(r.l), m: r.m, w: r.w, h: r.h, k: r.k, v: r.v, t: r.t, petite: adressePhoto(r.id, 640), grande: adressePhoto(r.id, 1600) });

export const PHOTOS_FONDS: Photo[] = fonds.photos.map((f) => ({ id: f.f, p: "", c: "", j: null, l: lieu(f.l), m: null, w: f.w, h: f.h, k: 0, v: "", t: 0, petite: `/galerie/fonds/${f.f}.webp`, grande: `/galerie/fonds/${f.f}.webp` }));
const FOYERS: Record<string, Record<string, number[]>> = fonds.jours;
/** Image du jour fournie par le site : en hauteur (« p ») ou en largeur (« l »), et son point sujet en fractions. */
export const imageJour = (nom: string, sens: "p" | "l") => {
  const [x, y] = FOYERS[nom]?.[sens] ?? [50, 40];
  return { url: `/galerie/jour/${nom}-${sens}.webp`, foyer: [x / 100, y / 100] as const };
};
export const FONDS = { adresse: "/galerie/fonds.webp", colonnes: fonds.colonnes, tuiles: fonds.tuiles as [photo: number, couleur: number][] };

export async function lire(tranche: "" | "?suite=1" | "?direct=1"): Promise<Reponse | null> {
  try {
    const r = await fetch(`/api/galerie${tranche}`);
    return r.ok ? ((await r.json()) as Reponse) : null;
  } catch {
    return null;
  }
}

/** Réponse de la route, ou `null` si le réseau n'a pas répondu. */
export async function demander<T>(corps: Record<string, unknown>): Promise<{ statut: number; corps: T & { erreur?: string } } | null> {
  try {
    const r = await fetch("/api/galerie", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) });
    return { statut: r.status, corps: (await r.json().catch(() => ({}))) as T & { erreur?: string } };
  } catch {
    return null;
  }
}

const stocke = (cle: string) => {
  try {
    return JSON.parse(localStorage.getItem(cle) || "null") as Record<string, unknown> | null;
  } catch {
    return null;
  }
};
/** Pass pris sur ce téléphone (public/pass-ouidah/page.js) et déjà enregistré. */
export function lirePass(): Pass | null {
  const d = stocke("oht-pass");
  return d?.envoye && typeof d.jeton === "string" && typeof d.prenom === "string" && typeof d.pays === "string" ? { jeton: d.jeton, prenom: d.prenom, pays: d.pays } : null;
}
/** Nombre de photos déjà envoyées depuis ce téléphone : « Mes photos » ne se propose qu'à qui en a. */
export const dejaEnvoyees = () => Number(stocke("oht-galerie")?.n) || 0;
export const noterEnvoi = (n: number) => {
  try {
    localStorage.setItem("oht-galerie", JSON.stringify({ n }));
  } catch {}
};
