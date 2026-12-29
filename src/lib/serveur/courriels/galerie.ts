import "server-only";
import sharp from "sharp";
import { textesCourriels } from "@/content/courriels-galerie";
import { copies } from "@/content/courriels";
import { textesGalerie } from "@/content/galerie";
import { lireContenu } from "@/lib/contenu";
import { iso, jourOuidah } from "@/lib/jours";
import { base } from "../base";
import { courrielConfigure, echapper, envoyerCourriel, noterException } from "../courriel";
import { lireFichier } from "../galerie/r2";
import { fichiersPhoto } from "../galerie/regles";
import { cloture, dateLongue, debut, langueDe, origineConfiguree, prenomDe } from "./commun";
import { type Bloc, boutons, courriel, IMG, paragraphes, rang, titre } from "./gabarit";

// E-mails de la galerie : « votre photo est en ligne » (un par personne et par jour) et « toutes les photos dessinent la
// vôtre » (image du jour, une fois par photo). La base décide qui prévenir et ne le dit qu'une fois (photo_prevenir). La photo
// elle-même est dans le message, en JPEG joint : elle s'affiche partout, même si la page change ensuite.
type Destinataire = { email: string; prenom: string; langue: string; jour: string | null };
export type Vue = { largeur: number; hauteur: number };

const CID = "photo";
const image = (v: Vue, alt: string): Bloc => ({ h: rang(`<img src="cid:${CID}" width="${v.largeur}" height="${v.hauteur}" alt="${echapper(alt)}" style="display:block;width:${v.largeur}px;max-width:100%;height:auto;${IMG}border-radius:12px;">`, "0px 24px 28px"), t: "" });

/** `jour` : l'image de ce jour ; vide : la photo vient d'être publiée. `ajd` : aujourd'hui à Ouidah. */
export function messageGalerie(d: { prenom: string; langue: string; lien: string; jour: string | null; ajd: string; vue: Vue | null }, origine: string, contenu = textesCourriels, page = textesGalerie) {
  const L = langueDe(d.langue), c = contenu[L], date = d.jour ? dateLongue(d.jour, L) : "";
  const m = d.jour ? { ...c.image, ...(d.jour === d.ajd ? {} : c.imageDatee) } : c.enLigne;
  const x = (s: string) => s.replaceAll("{date}", date).replaceAll("{miennes}", page[L].miennes.titre);
  return courriel({ langue: L, sujet: x(m.sujet), apercu: x(m.textes[0]) }, [
    ...debut(origine, null, L),
    titre({ phrase: { prenom: prenomDe(d.prenom), avant: x(m.avant), trait: x(m.trait), apres: "." } }, L, origine),
    ...(d.vue ? [image(d.vue, c.alt)] : []),
    paragraphes(m.textes.map(x), L),
    boutons({ principal: { libelle: m.bouton, href: d.lien } }, copies[L].sep, "0px 24px 0px"),
    ...cloture(L, null, c.raison, {}, "28px 24px 48px"),
  ]);
}

/** Photo du message : 552 px de large au plus à l'affichage, le double en pixels ; null si le stockage ne répond pas. */
async function lireVue(id: string) {
  const f = await lireFichier(fichiersPhoto(id).grande, 6_000_000);
  if (!f || f === "absent") return null;
  const r = await sharp(f).resize({ width: 1104, height: 1280, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true }).toBuffer({ resolveWithObject: true });
  const e = Math.min(1, 552 / r.info.width, 640 / r.info.height);
  return { octets: r.data, vue: { largeur: Math.round(r.info.width * e), hauteur: Math.round(r.info.height * e) } };
}

/** Prévient l'auteur d'une photo publiée. Faux si personne n'est à prévenir (déjà fait, photo de l'équipe) ou si rien ne part :
 * la décision de l'équipe, elle, est déjà enregistrée. */
export async function prevenirAuteur(id: string, imageDuJour: boolean, origine: string | null): Promise<boolean> {
  if (!origine || !courrielConfigure()) return false; // rien ne peut partir : la personne reste à prévenir
  const r = await base("rpc/photo_prevenir", { method: "POST", corps: { p_id: id, p_image: imageDuJour } }).catch(() => null);
  const q = r?.ok ? ((await r.json()) as Destinataire[])[0] : undefined;
  if (!q) return false;
  try {
    const L = langueDe(q.langue), [contenu, page, photo] = await Promise.all([lireContenu("courriels-galerie.textesCourriels"), lireContenu("galerie.textesGalerie"), lireVue(id).catch(() => null)]);
    const lien = `${origine}${L === "FR" ? "" : `/${L.toLowerCase()}`}/galerie?p=${id}`;
    const m = messageGalerie({ prenom: q.prenom, langue: q.langue, lien, jour: imageDuJour ? q.jour : null, ajd: iso(jourOuidah(Date.now())), vue: photo?.vue ?? null }, origine, contenu, page);
    return await envoyerCourriel({ ...m, a: q.email, cle: `galerie-${imageDuJour ? "image" : "ligne"}-${id}`, modele: "auto-galerie", repondreA: process.env.EMAIL_OHT || null, pieces: photo ? [{ nom: "ouidah.jpg", contenu: new Uint8Array(photo.octets), type: "image/jpeg", cid: CID }] : [] });
  } catch {
    await noterException("auto-galerie", q.email);
    return false;
  }
}

/** Passage du matin : l'équipe choisit souvent l'image d'un jour à l'avance, son auteur l'apprend ce jour-là. */
export async function prevenirImages() {
  const r = await base(`photos?select=id&etat=eq.publiee&pass_id=not.is.null&image_prevenue_le=is.null&grande=lte.${iso(jourOuidah(Date.now()))}&order=grande.asc&limit=20`).catch(() => null);
  let n = 0;
  for (const { id } of r?.ok ? ((await r.json()) as { id: string }[]) : []) if (await prevenirAuteur(id, true, origineConfiguree())) n++;
  return n;
}
