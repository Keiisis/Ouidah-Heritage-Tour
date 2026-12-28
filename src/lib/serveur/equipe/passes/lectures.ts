import "server-only";
import { lireContenu } from "@/lib/contenu";
import { type ChoixPass, lireChoix } from "@/lib/pass";
import { base, compter } from "../../base";
import { exigerDroit } from "../securite/droits";

// Pass Ouidah : lectures de l'écran et de l'export, pour qui a le droit « pass » (relu ici). null : refus ou base muette.
export type PassEquipe = { id: string; cree_le: string; prenom: string; nom: string; telephone: string; email: string; pays: string; langue: string; code: string; offres_le: string | null; choix: ChoixPass; accueilli_le: string | null };
export type Bilan = { code: string; ouvertures: number; passes: number; accueillis: number };
export const PAR_PAGE = 50;
const CHAMPS = "id,cree_le,prenom,nom,telephone,email,pays,langue,code,offres_le,choix,accueilli_le";

async function lire<T>(chemin: string, range?: string): Promise<T | null> {
  try {
    const r = await base(chemin, range ? { range } : {});
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}
const propre = (l: PassEquipe[] | null) => l?.map((p) => ({ ...p, choix: lireChoix(p.choix) })) ?? null;

/** Recherche tapée → filtre PostgREST ; un numéro se cherche sans ses espaces. */
export function filtrePass(q: string) {
  const mots = q.slice(0, 80).replace(/[^\p{L}\p{N}\s@._+-]/gu, " ").trim(), chiffres = mots.replace(/\D/g, "");
  if (mots.length < 2) return "";
  const t = encodeURIComponent(`*${mots}*`);
  return `&or=(prenom.ilike.${t},nom.ilike.${t},email.ilike.${t}${chiffres.length >= 4 ? `,telephone.ilike.*${chiffres}*` : ""})`;
}
export async function lirePasses(q: string, page: number): Promise<{ lignes: PassEquipe[]; total: number } | null> {
  if (!(await exigerDroit("pass"))) return null;
  const f = filtrePass(q), [lignes, total] = await Promise.all([lire<PassEquipe[]>(`passes?select=${CHAMPS}${f}&order=cree_le.desc,id.asc&limit=${PAR_PAGE}&offset=${(page - 1) * PAR_PAGE}`), compter("passes", f.slice(1))]);
  return lignes && total !== null ? { lignes: propre(lignes)!, total } : null;
}
export const lirePass = async (id: string): Promise<PassEquipe | null> => ((await exigerDroit("pass")) ? (propre(await lire<PassEquipe[]>(`passes?select=${CHAMPS}&id=eq.${id}&limit=1`))?.[0] ?? null) : null);
/** Tous les pass, du plus récent au plus ancien, par tranches de 1 000 (plafond de lignes de l'API). */
export async function tousLesPasses(): Promise<PassEquipe[] | null> {
  if (!(await exigerDroit("pass"))) return null;
  const tout: PassEquipe[] = [];
  for (let d = 0; d < 100_000; d += 1000) {
    const l = propre(await lire<PassEquipe[]>(`passes?select=${CHAMPS}&order=cree_le.desc,id.asc&limit=1000&offset=${d}`));
    if (!l) return null;
    tout.push(...l);
    if (l.length < 1000) break;
  }
  return tout;
}
export const lireBilan = async (): Promise<Bilan[] | null> => ((await exigerDroit("pass")) ? lire<Bilan[]>("rpc/pass_bilan") : null);

/** Noms français des visites, rencontres et services cochés, tels que la page les montre. */
export async function nomsChoix() {
  const { FR } = await lireContenu("pass-ouidah.textesPass");
  const nom = (l: Record<string, string[]>) => (id: string) => l[id]?.[0] ?? id;
  return { circuits: nom(FR.v), fa: nom(FR.fa.r), services: nom(FR.s) };
}
export const pays = (code: string) => { try { return new Intl.DisplayNames(["fr"], { type: "region" }).of(code) ?? code; } catch { return code; } };
