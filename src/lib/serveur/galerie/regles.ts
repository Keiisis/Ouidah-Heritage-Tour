import { LIEUX_PHOTO, type LieuPhoto, MOTIFS_SIGNALEMENT, type MotifSignalement } from "@/content/galerie";
import { JETON_PASS } from "@/lib/pass";
import type { Transitions } from "../machines";

// Galerie « Ouidah vue par vous » : règles communes à la route publique, à l'écran « Photos » et aux tests. Aucun secret.
export type EtatPhoto = "depot" | "recue" | "publiee" | "refusee" | "retiree";
/** photos.etat (recopiée par 20261229_galerie_photos.sql). « depot » : l'adresse d'envoi est donnée, le fichier n'est pas encore
 * contrôlé. « recue » : elle attend un regard humain ; trois signalements y ramènent une photo publiée. Une photo que son
 * auteur retire est effacée, fichiers compris : ce n'est pas un état. */
export const TRANSITIONS_PHOTO: Transitions<EtatPhoto> = {
  depot: ["recue"],
  recue: ["publiee", "refusee"],
  publiee: ["retiree", "recue"],
  refusee: ["publiee"],
  retiree: ["publiee"],
};
export const PHOTOS_PAR_ENVOI = 5, PHOTOS_PAR_JOUR = 30, OCTETS_MAX = 15_000_000, MOT_MAX = 140;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const estPhoto = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
export const estJeton = (v: unknown): v is string => typeof v === "string" && JETON_PASS.test(v);
export const estLieu = (v: unknown): v is LieuPhoto => LIEUX_PHOTO.includes(v as LieuPhoto);
export const estMotif = (v: unknown): v is MotifSignalement => MOTIFS_SIGNALEMENT.includes(v as MotifSignalement);
/** Jour réel du calendrier, écrit 2027-01-02. */
export const estJour = (v: unknown): v is string => {
  if (typeof v !== "string" || !/^20[2-9]\d-\d\d-\d\d$/.test(v)) return false;
  const t = Date.parse(`${v}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().startsWith(v);
};

/** Tailles annoncées des photos d'un envoi, ou null (aucune, plus de 5, autre type que JPEG, trop lourde). */
export function lireEnvoi(v: unknown): number[] | null {
  if (!Array.isArray(v) || !v.length || v.length > PHOTOS_PAR_ENVOI) return null;
  const tailles = v.map((p: { type?: unknown; octets?: unknown } | null) => (p?.type === "image/jpeg" && Number.isInteger(p.octets) ? Number(p.octets) : 0));
  return tailles.every((n) => n > 0 && n <= OCTETS_MAX) ? tailles : null;
}

export type LegendePhoto = { jour: string | null; lieu: LieuPhoto | null; mot: string | null };
/** Jour, lieu et mot : une valeur inconnue devient vide, elle ne bloque jamais l'envoi d'une photo. */
export function lireLegende(c: Record<string, unknown>): LegendePhoto {
  const mot = typeof c.mot === "string" ? c.mot.normalize("NFC").replace(/[\p{C}\s]+/gu, " ").trim().slice(0, MOT_MAX).trim() : "";
  return { jour: estJour(c.jour) ? c.jour : null, lieu: estLieu(c.lieu) ? c.lieu : null, mot: mot || null };
}

/** Dernier mot à OHT : un compte qui n'a que le droit « pass » (la Mairie) décide d'une photo encore reçue, ou revient sur ce
 * que la Mairie a décidé ; il ne change pas une photo décidée par OHT. */
export const peutDecider = (oht: boolean, photo: { etat: EtatPhoto; decide_oht: boolean | null }) => oht || photo.etat === "recue" || photo.decide_oht !== true;

/** Clés R2 d'une photo. */
export const fichiersPhoto = (id: string) => ({ depot: `depot/${id}`, hd: `hd/${id}.jpg`, grande: `v/${id}-1600.webp`, petite: `v/${id}-640.webp` });
