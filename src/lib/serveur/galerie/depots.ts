import "server-only";
import { randomUUID } from "node:crypto";
import { base } from "../base";
import { refusLimite } from "../garde";
import { peutPasser } from "../machines";
import { viderFichiers } from "./effacement";
import { type EtatPhoto, fichiersPhoto, type LegendePhoto, OCTETS_MAX, TRANSITIONS_PHOTO } from "./regles";
import { adresseDepot, ecrireFichier, lireFichier } from "./r2";
import { traiterPhoto } from "./traiter";

// Vie d'une photo côté serveur : adresses de dépôt, contrôle du fichier reçu, retrait.
export type Auteur = { passId: string } | { profilId: string };
type Ligne = { id: string; etat: EtatPhoto; octets: number; couleur: number; vignette: string; alertes: string[] };
const CHAMPS = "id,etat,octets,couleur,vignette,alertes";
const filtreAuteur = (a: Auteur) => ("passId" in a ? `pass_id=eq.${a.passId}` : "pass_id=is.null");

/** Une adresse d'envoi par photo annoncée, dans le même ordre. */
export async function ouvrirDepots(auteur: Auteur, fichiers: { type: string; octets: number }[], ip: string): Promise<{ id: string; url: string }[] | "limite" | null> {
  const lignes = fichiers.map((f) => ({ id: randomUUID(), octets: f.octets, ip_hash: ip, ...("passId" in auteur ? { pass_id: auteur.passId } : { depose_par: auteur.profilId }) }));
  const r = await base("photos", { method: "POST", corps: lignes, prefer: "return=minimal" }).catch(() => null);
  if (!r?.ok) return (await refusLimite(r)) ? "limite" : null;
  return lignes.map((l, i) => ({ id: l.id, url: adresseDepot(l.id, fichiers[i].type, l.octets) ?? "" }));
}

export type Controle = { k: number; v: string; alertes: string[] } | { erreur: "inconnue" | "absent" | "image" | "panne" };
/** Contrôle le fichier reçu, écrit ses versions et fait entrer la photo dans la file de l'équipe. Rejouable : une photo déjà
 * contrôlée rend la même réponse, le téléphone peut donc redemander après une coupure. */
export async function controlerPhoto(id: string, auteur: Auteur, legende: LegendePhoto, communication: boolean, types: readonly string[]): Promise<Controle> {
  const lire = async () => {
    const r = await base(`photos?select=${CHAMPS}&id=eq.${id}&${filtreAuteur(auteur)}`).catch(() => null);
    return r?.ok ? (((await r.json()) as Ligne[])[0] ?? null) : undefined;
  };
  const deja = (l: Ligne): Controle => ({ k: l.couleur, v: l.vignette, alertes: l.alertes });
  const photo = await lire();
  if (!photo) return { erreur: photo === null ? "inconnue" : "panne" };
  if (!peutPasser(TRANSITIONS_PHOTO, photo.etat, "recue") || photo.etat !== "depot") return deja(photo);

  const f = fichiersPhoto(id), recu = await lireFichier(f.depot, OCTETS_MAX);
  if (recu === null) return { erreur: "panne" };
  if (recu === "absent") return { erreur: "absent" };
  const t = await traiterPhoto(recu, types);
  if (!t) {
    await base(`photos?id=eq.${id}&etat=eq.depot`, { method: "DELETE", prefer: "return=minimal" }).catch(() => null);
    await viderFichiers(20);
    return { erreur: "image" };
  }
  const ecrits = await Promise.all([ecrireFichier(f.hd, t.hd, "image/jpeg"), ecrireFichier(f.grande, t.grande, "image/webp"), ecrireFichier(f.petite, t.petite, "image/webp")]);
  if (ecrits.includes(false)) return { erreur: "panne" };
  const d = await base("rpc/photo_double", { method: "POST", corps: { p_id: id, p_empreinte: t.empreinte } }).catch(() => null);
  const alertes = [...t.alertes, ...(d?.ok && (await d.json()) === true ? ["double"] : [])];
  const r = await base(`photos?id=eq.${id}&etat=eq.depot&select=id`, {
    method: "PATCH", prefer: "return=representation",
    corps: { etat: "recue", ...legende, communication, accord_le: new Date().toISOString(), largeur: t.largeur, hauteur: t.hauteur, couleur: t.couleur, vignette: t.vignette, empreinte: t.empreinte, alertes },
  }).catch(() => null);
  if (!r?.ok) return { erreur: "panne" };
  if (!((await r.json()) as unknown[]).length) {
    // une autre demande est passée devant : même réponse ; photo retirée entre-temps : les fichiers écrits repartent
    const l = await lire();
    if (l) return deja(l);
    await base("photos_fichiers?on_conflict=fichier", { method: "POST", corps: Object.values(f).map((fichier) => ({ fichier })), prefer: "resolution=ignore-duplicates,return=minimal" }).catch(() => null);
  }
  await viderFichiers(20);
  return { k: t.couleur, v: t.vignette, alertes };
}

/** Efface une photo de son auteur, fichiers compris. Faux si la base ne répond pas ; déjà effacée : vrai. */
export async function retirerPhoto(id: string, passId: string) {
  const r = await base(`photos?id=eq.${id}&pass_id=eq.${passId}`, { method: "DELETE", prefer: "return=minimal" }).catch(() => null);
  if (!r?.ok) return false;
  await viderFichiers();
  return true;
}
