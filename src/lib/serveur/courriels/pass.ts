import QRCode from "qrcode";
import { textesPass } from "@/content/pass-ouidah";
import { lireContenu } from "@/lib/contenu";
import { echapper, envoyerCourriel } from "../courriel";
import { cloture, debut, langueDe, prenomDe } from "./commun";
import { type Bloc, boutons, courriel, IMG, paragraphes, rang, titre } from "./gabarit";

// « Votre pass Ouidah » : part une fois, après l'enregistrement du formulaire (/api/pass). Le QR s'affiche dans le message et
// reste joint en image, à présenter sans connexion ; le bouton ouvre le pass sur n'importe quel téléphone. Textes : rubrique « Pass Ouidah » de l'admin.
export type DonneesPass = { prenom: string; langue: string; lien: string; desinscription: string | null };

const CID = "pass-qr";
const qrVisible = (alt: string): Bloc => ({ h: rang(`<img src="cid:${CID}" width="264" height="264" alt="${echapper(alt)}" style="display:block;width:264px;height:264px;${IMG}background:#ffffff;">`, "0px 24px 20px 12px"), t: "" });

export function messagePass(d: DonneesPass, origine: string, contenu = textesPass) {
  const L = langueDe(d.langue), c = contenu[L].courriel, sep = L === "FR" || L === "GCF" ? " : " : ": ";
  const m = courriel({ langue: L, sujet: c.sujet, apercu: c.texte }, [
    ...debut(origine, "zangbeto", L),
    titre({ phrase: { prenom: prenomDe(d.prenom), avant: c.avant.charAt(0).toLocaleLowerCase(L.toLowerCase()) + c.avant.slice(1), trait: c.trait, apres: "." } }, L, origine),
    qrVisible(c.sujet),
    paragraphes([c.texte], L, "0px 24px 24px"),
    boutons({ principal: { libelle: c.bouton, href: d.lien } }, sep, "0px 24px 0px"),
    ...cloture(L, null, c.raison, {}, "28px 24px 48px"),
  ]);
  return { ...m, ...(d.desinscription ? { entetes: { "List-Unsubscribe": `<${d.desinscription}>` } } : {}) };
}

/** Envoi après l'enregistrement ; false si l'envoi n'est pas configuré ou échoue. */
export async function envoyerPass(d: DonneesPass & { email: string }, id: string, origine: string) {
  const [contenu, qr] = await Promise.all([lireContenu("pass-ouidah.textesPass"), QRCode.toBuffer(d.lien, { errorCorrectionLevel: "Q", margin: 4, width: 900, color: { dark: "#122460ff", light: "#ffffffff" } })]);
  const m = messagePass(d, origine, contenu);
  return envoyerCourriel({ a: d.email, sujet: m.sujet, html: m.html, texte: m.texte, cle: `pass-${id}`, entetes: m.entetes, modele: "auto-pass", repondreA: process.env.EMAIL_OHT || null, pieces: [{ nom: "pass-ouidah-qr.png", contenu: new Uint8Array(qr), type: "image/png", cid: CID }] });
}
