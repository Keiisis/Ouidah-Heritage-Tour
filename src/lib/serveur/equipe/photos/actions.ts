"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { iso, jourOuidah } from "@/lib/jours";
import { base } from "../../base";
import { prevenirAuteur } from "../../courriels/galerie";
import { controlerPhoto, ouvrirDepots } from "../../galerie/depots";
import { r2Ouvert } from "../../galerie/r2";
import { type EtatPhoto, estJour, estPhoto, lireLegende, OCTETS_MAX, peutDecider, TRANSITIONS_PHOTO } from "../../galerie/regles";
import { TYPES_PHOTO } from "../../galerie/traiter";
import { empreinteIp } from "../../garde";
import { peutPasser } from "../../machines";
import { journaliser } from "../journal";
import { origine } from "../messages/envoi";
import type { RefusReg, RetourReg } from "../reglages/actions";
import { exigerDroit } from "../securite/droits";
import { comptePartenaire, type Session } from "../session";

// Écritures de l'écran « Photos ». Chaque appel relit la session et le droit « pass ». La Mairie décide des photos reçues ; elle
// ne change ni une photo décidée par OHT, ni l'image du jour, et n'ajoute pas de photo au nom d'OHT.
const maintenant = () => new Date().toISOString();
const DECISIONS = ["publiee", "refusee", "retiree"] as const;

async function decider(id: unknown, vers: unknown, sansMot: unknown): Promise<RetourReg> {
  const s = await exigerDroit("pass");
  if (!s) return { erreur: "refuse" };
  if (!estPhoto(id) || !DECISIONS.includes(vers as (typeof DECISIONS)[number])) return { erreur: "champs" };
  const vise = vers as EtatPhoto, oht = !comptePartenaire(s);
  const lu = await base(`photos?select=etat,decide_oht,signale_le,publiee_le&id=eq.${id}`).catch(() => null);
  if (!lu?.ok) return { erreur: "panne" };
  const p = ((await lu.json()) as { etat: EtatPhoto; decide_oht: boolean | null; signale_le: string | null; publiee_le: string | null }[])[0];
  // même état : seulement pour garder en ligne une photo signalée
  if (!p || !peutPasser(TRANSITIONS_PHOTO, p.etat, vise) || (p.etat === vise && !p.signale_le)) return { erreur: "photo_etat" };
  if (!peutDecider(oht, p)) return { erreur: "photo_oht" };
  const r = await base(`photos?id=eq.${id}&etat=eq.${p.etat}${oht || p.etat === "recue" ? "" : "&decide_oht=not.is.true"}&select=id`, {
    method: "PATCH", prefer: "return=representation",
    corps: { etat: vise, motifs: [], signale_le: null, decide_le: maintenant(), decide_par: s.profilId, decide_oht: oht, ...(vise === "publiee" ? { publiee_le: p.publiee_le ?? maintenant() } : {}), ...(sansMot === true ? { mot: null } : {}) },
  }).catch(() => null);
  if (!r?.ok) return { erreur: "panne" };
  if (!((await r.json()) as unknown[]).length) return { erreur: "photo_etat" };
  await journaliser(vise === "refusee" ? "photo.refus" : vise === "retiree" ? "photo.retrait" : p.etat === "publiee" ? "photo.garde" : "photo.publication", s.profilId, null, { cible: id });
  if (vise === "publiee" && p.etat !== "publiee") {
    const o = await origine();
    after(() => prevenirAuteur(id, false, o));
  }
  return { ok: true };
}
/** Décision prise dans la file : l'écran avance seul, il n'est pas relu à chaque photo. */
export async function trier(id: unknown, vers: unknown, sansMot: unknown): Promise<RetourReg> {
  return decider(id, vers, sansMot);
}
/** Même décision depuis la liste, relue aussitôt. */
export async function changer(id: unknown, vers: unknown): Promise<RetourReg> {
  const r = await decider(id, vers, false);
  refresh();
  return r;
}

async function equipeOht(): Promise<Session | RefusReg> {
  const s = await exigerDroit("pass");
  return !s ? "refuse" : comptePartenaire(s) ? "photo_oht" : s;
}

async function poserImage(id: unknown, jour: string | null, foyer?: { foyer_x: number; foyer_y: number }): Promise<RetourReg> {
  const s = await equipeOht();
  if (typeof s === "string") return { erreur: s };
  if (!estPhoto(id)) return { erreur: "champs" };
  // choisie par OHT : la Mairie ne peut plus la retirer
  const r = await base(`photos?id=eq.${id}&etat=eq.publiee&select=id`, { method: "PATCH", corps: { decide_oht: true, decide_par: s.profilId, decide_le: maintenant(), ...foyer }, prefer: "return=representation" }).catch(() => null);
  if (!r?.ok) return { erreur: "panne" };
  if (!((await r.json()) as unknown[]).length) return { erreur: "photo_etat" };
  const i = await base("rpc/photo_image_du_jour", { method: "POST", corps: { p_id: id, p_jour: jour } }).catch(() => null);
  if (!i?.ok) return { erreur: "panne" };
  if ((await i.json()) !== true) return { erreur: "photo_etat" };
  await journaliser("photo.image", s.profilId, null, { cible: id, ...(jour ? { etape: jour } : {}) });
  // jour à venir : l'e-mail part ce matin-là (api/relances)
  if (jour && jour <= iso(jourOuidah(Date.now()))) {
    const o = await origine();
    after(() => prevenirAuteur(id, true, o));
  }
  refresh();
  return { ok: true };
}
export async function choisirImage(id: unknown, f: unknown): Promise<RetourReg> {
  if (!(f instanceof FormData)) return { erreur: "champs" };
  const jour = f.get("jour"), [x, y] = ["fx", "fy"].map((k) => { const v = String(f.get(k)); return /^\d{1,3}$/.test(v) && Number(v) <= 100 ? Number(v) : null; });
  if (!estJour(jour)) return { erreur: "champs", champs: ["jour"] };
  return x === null || y === null ? { erreur: "champs" } : poserImage(id, jour, { foyer_x: x, foyer_y: y });
}
export async function retirerImage(id: unknown): Promise<RetourReg> {
  return poserImage(id, null);
}

/** Photos ajoutées par l'équipe : une adresse d'envoi par fichier, dans le même ordre. */
export async function ouvrirEnvoi(v: unknown): Promise<{ depots: { id: string; url: string }[] } | { erreur: RefusReg }> {
  const s = await equipeOht();
  if (typeof s === "string") return { erreur: s };
  if (!r2Ouvert()) return { erreur: "photos_fermees" };
  const fichiers = Array.isArray(v) ? v.map((f: { type?: unknown; octets?: unknown } | null) => ({ type: String(f?.type), octets: Number(f?.octets) })) : [];
  if (!fichiers.length || fichiers.length > 20) return { erreur: "champs" };
  if (!fichiers.every((f) => (TYPES_PHOTO as readonly string[]).includes(f.type) && Number.isInteger(f.octets) && f.octets > 0 && f.octets <= OCTETS_MAX)) return { erreur: "photo_image" };
  const d = await ouvrirDepots({ profilId: s.profilId }, fichiers, empreinteIp({ headers: await headers() }));
  return Array.isArray(d) ? { depots: d } : { erreur: "panne" };
}
const REFUS = { inconnue: "photo_etat", absent: "photo_absente", image: "photo_image", panne: "panne" } as const;
export async function confirmerEnvoi(id: unknown, legende: unknown, accord: unknown): Promise<RetourReg> {
  const s = await equipeOht();
  if (typeof s === "string") return { erreur: s };
  if (!estPhoto(id) || accord !== true) return { erreur: "champs" };
  const r = await controlerPhoto(id, { profilId: s.profilId }, lireLegende((legende && typeof legende === "object" ? legende : {}) as Record<string, unknown>), true, TYPES_PHOTO);
  if ("erreur" in r) return { erreur: REFUS[r.erreur] };
  await journaliser("photo.depot", s.profilId, null, { cible: id });
  return { ok: true };
}
