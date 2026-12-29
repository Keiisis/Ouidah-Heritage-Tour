import "server-only";
import { base } from "../base";
import { type EtatPhoto, fichiersPhoto } from "./regles";
import { adresseLecture } from "./r2";

// Lectures publiques de la galerie (tables photos et passes, migration 20261229). Une photo ne sort d'ici que publiée, ou à qui
// tient le pass qui l'a déposée. Noms courts : la liste part sur des téléphones, 240 photos à la fois.
export type PhotoPublique = {
  id: string; /** prénom, vide pour une photo OHT */ p: string; /** pays ISO, ou vide */ c: string; j: string | null; l: string | null; m: string | null;
  w: number; h: number; /** couleur moyenne 0xRRGGBB */ k: number; /** vignette WebP 80 × 80 en base64 */ v: string; /** publiée le, secondes */ t: number; /** 1 : photo OHT */ o: 0 | 1;
};
export type Galerie = { total: number; pays: number; jours: Record<string, number>; /** image de chaque jour : photo et point sujet, en pourcentage */ grandes: Record<string, [id: string, x: number, y: number]>; photos: PhotoPublique[] };

async function json<T>(chemin: string, init?: Parameters<typeof base>[1]): Promise<T | null> {
  try {
    const r = await base(chemin, init);
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Photos publiées, de la plus récente à la plus ancienne ; la première tranche ajoute les images du jour plus anciennes. */
export const lireGalerie = (debut: number, limite: number) => json<Galerie>("rpc/galerie_publique", { method: "POST", corps: { p_debut: debut, p_limite: limite } });

/** Vrai, faux, ou null si la base ne répond pas. */
export async function estPubliee(id: string) {
  const l = await json<unknown[]>(`photos?select=id&id=eq.${id}&etat=eq.publiee`);
  return l && l.length > 0;
}

type Mienne = { id: string; etat: EtatPhoto; jour: string | null; lieu: string | null; largeur: number; hauteur: number; vignette: string; grande: string | null };
/** Photos d'un pass, contrôlées ; l'adresse signée n'est donnée qu'à qui tient ce pass. */
export async function photosDuPass(passId: string) {
  const l = await json<Mienne[]>(`photos?select=id,etat,jour,lieu,largeur,hauteur,vignette,grande&pass_id=eq.${passId}&etat=neq.depot&order=cree_le.desc,id.asc&limit=500`);
  return l?.map((f) => ({ id: f.id, etat: f.etat, j: f.jour, l: f.lieu, w: f.largeur, h: f.hauteur, v: f.vignette, url: adresseLecture(fichiersPhoto(f.id).petite), grande: f.grande })) ?? null;
}
