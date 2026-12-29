import "server-only";
import { lireContenu } from "@/lib/contenu";
import { base, compter } from "../../base";
import { adresseLecture, adresseTelechargement } from "../../galerie/r2";
import { type EtatPhoto, estJour, estLieu, fichiersPhoto } from "../../galerie/regles";
import { exigerDroit } from "../securite/droits";
import { comptePartenaire } from "../session";

// Écran « Photos » : lectures pour qui a le droit « pass » (relu ici). null : refus ou base muette. Les adresses des images
// sont signées pour deux heures ; une photo non publiée n'a pas d'autre adresse.
type Ligne = {
  id: string; cree_le: string; etat: EtatPhoto; jour: string | null; lieu: string | null; mot: string | null; communication: boolean; accord_le: string; largeur: number; hauteur: number;
  vignette: string; alertes: string[]; motifs: string[]; signale_le: string | null; publiee_le: string | null; decide_oht: boolean | null; grande: string | null; foyer_x: number; foyer_y: number; pass_id: string | null;
  pass: { prenom: string; nom: string; pays: string } | null;
};
export type PhotoEquipe = Ligne & { grandeUrl: string | null; petiteUrl: string | null };
export type FiltresPhotos = { q: string; etat: string; jour: string; lieu: string; accord: string };
export const PAR_FILE = 30, PAR_PAGE = 24;
export const ETATS_PHOTO = ["recue", "publiee", "refusee", "retiree"] as const;
const CHAMPS = "id,cree_le,etat,jour,lieu,mot,communication,accord_le,largeur,hauteur,vignette,alertes,motifs,signale_le,publiee_le,decide_oht,grande,foyer_x,foyer_y,pass_id,pass:passes(prenom,nom,pays)";

async function lire<T>(chemin: string): Promise<T[] | null> {
  try {
    const r = await base(chemin);
    return r.ok ? ((await r.json()) as T[]) : null;
  } catch {
    return null;
  }
}
const avecAdresses = (l: Ligne[] | null): PhotoEquipe[] | null => l?.map((p) => ({ ...p, grandeUrl: adresseLecture(fichiersPhoto(p.id).grande), petiteUrl: adresseLecture(fichiersPhoto(p.id).petite) })) ?? null;

/** Photos à regarder : signalées d'abord, puis dans l'ordre d'arrivée. Le compte de la Mairie ne reçoit pas les photos
 * signalées dont OHT a déjà décidé : il ne peut rien y changer. */
export async function lireFile(): Promise<{ photos: PhotoEquipe[]; total: number } | null> {
  const s = await exigerDroit("pass");
  if (!s) return null;
  const f = `or=(etat.eq.recue,${comptePartenaire(s) ? "and(signale_le.not.is.null,decide_oht.not.is.true)" : "signale_le.not.is.null"})`;
  const [l, total] = await Promise.all([lire<Ligne>(`photos?select=${CHAMPS}&${f}&order=signale_le.asc.nullslast,cree_le.asc,id.asc&limit=${PAR_FILE}`), compter("photos", f)]);
  return l && total !== null ? { photos: avecAdresses(l)!, total } : null;
}

/** Filtres lus dans l'adresse : une valeur inconnue ne filtre pas. */
export function lireFiltres(r: Record<string, string | string[] | undefined>): FiltresPhotos {
  const un = (k: string) => (typeof r[k] === "string" ? r[k] : "");
  return { q: un("q").replace(/[^\p{L}\p{N}\s'’-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60), etat: (ETATS_PHOTO as readonly string[]).includes(un("etat")) ? un("etat") : "", jour: estJour(un("jour")) ? un("jour") : "", lieu: estLieu(un("lieu")) ? un("lieu") : "", accord: un("accord") === "oui" ? "oui" : "" };
}
export async function lirePhotos(f: FiltresPhotos, page: number): Promise<{ lignes: PhotoEquipe[]; total: number } | null> {
  if (!(await exigerDroit("pass"))) return null;
  const q = [f.etat ? `etat=eq.${f.etat}` : "etat=neq.depot"];
  if (f.jour) q.push(`jour=eq.${f.jour}`);
  if (f.lieu) q.push(`lieu=eq.${f.lieu}`);
  if (f.accord) q.push("communication=is.true");
  if (f.q.length > 1) {
    const t = encodeURIComponent(`*${f.q}*`), qui = await lire<{ id: string }>(`passes?select=id&or=(prenom.ilike.${t},nom.ilike.${t})&order=cree_le.desc&limit=100`);
    if (!qui) return null;
    q.push(`or=(mot.ilike.${t}${qui.length ? `,pass_id.in.(${qui.map((p) => p.id).join(",")})` : ""})`);
  }
  const [l, total] = await Promise.all([lire<Ligne>(`photos?select=${CHAMPS}&${q.join("&")}&order=cree_le.desc,id.asc&limit=${PAR_PAGE}&offset=${(page - 1) * PAR_PAGE}`), compter("photos", q.join("&"))]);
  return l && total !== null ? { lignes: avecAdresses(l)!, total } : null;
}
/** Images des jours, de la plus proche de la fin à la plus ancienne. */
export const lireImages = async (): Promise<PhotoEquipe[] | null> => ((await exigerDroit("pass")) ? avecAdresses(await lire<Ligne>(`photos?select=${CHAMPS}&grande=not.is.null&order=grande.desc&limit=40`)) : null);

/** Photos en ligne que leur auteur permet d'utiliser, par tranches de 1 000 (plafond de lignes de l'API). */
export async function photosUtilisables(): Promise<Ligne[] | null> {
  if (!(await exigerDroit("pass"))) return null;
  const tout: Ligne[] = [];
  for (let d = 0; d < 100_000; d += 1000) {
    const l = await lire<Ligne>(`photos?select=${CHAMPS}&etat=eq.publiee&communication=is.true&order=publiee_le.desc,id.asc&limit=1000&offset=${d}`);
    if (!l) return null;
    tout.push(...l);
    if (l.length < 1000) break;
  }
  return tout;
}
/** Adresse de téléchargement de l'original, ou null : une photo sans accord de publication ne sort pas de la galerie. */
export async function adresseOriginal(id: string) {
  if (!(await exigerDroit("pass"))) return null;
  const p = (await lire<Ligne>(`photos?select=${CHAMPS}&id=eq.${id}&etat=in.(recue,publiee)&communication=is.true`))?.[0];
  const mot = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  return p ? adresseTelechargement(fichiersPhoto(id).hd, `${["ouidah", p.jour, p.lieu, mot(p.pass?.prenom ?? "oht"), id.slice(0, 8)].filter(Boolean).join("-")}.jpg`) : null;
}
/** Noms français des lieux, tels que la page les montre. */
export const nomsLieux = async (): Promise<Record<string, string>> => (await lireContenu("galerie.textesGalerie")).FR.lieux;
