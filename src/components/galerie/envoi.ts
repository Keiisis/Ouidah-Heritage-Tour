import type { LieuPhoto } from "@/content/galerie";
import { demander } from "./donnees";
import { lieuDe, lireExif, type Repere } from "./exif";

// Préparer puis envoyer des photos. Le téléphone les réencode (4096 px au plus) : position et données de l'appareil disparaissent
// avant l'envoi. Le fichier part ensuite droit vers le stockage, sans passer par le site.
export type Prete = { cle: string; fichier: Blob; apercu: string; vignette: ImageBitmap; couleur: number; w: number; h: number; jour: string | null; lieu: LieuPhoto | null; devine: boolean; mot: string };
const COTE_MAX = 4096, OCTETS_MAX = 15_000_000;

const dessiner = (source: CanvasImageSource, l: number, h: number, sx: number, sy: number, sl: number, sh: number) => {
  const c = document.createElement("canvas");
  c.width = l;
  c.height = h;
  const x = c.getContext("2d", { willReadFrequently: l < 100 });
  if (!x) throw new Error("canvas");
  x.imageSmoothingQuality = "high";
  x.drawImage(source, sx, sy, sl, sh, 0, 0, l, h);
  return { c, x };
};

/** Photo prête à partir, ou null si ce navigateur ne sait pas l'ouvrir. `jours` : jours proposés, `aujourdhui` compris s'il en fait partie. */
export async function preparer(f: File, reperes: Repere[], jours: string[], aujourdhui: string): Promise<Prete | null> {
  const brut = URL.createObjectURL(f);
  try {
    const prise = lireExif(await f.slice(0, 262_144).arrayBuffer()), im = new Image();
    im.src = brut;
    await im.decode();
    const { naturalWidth: w0, naturalHeight: h0 } = im, e = Math.min(1, COTE_MAX / Math.max(w0, h0)), w = Math.round(w0 * e), h = Math.round(h0 * e);
    const { c } = dessiner(im, w, h, 0, 0, w0, h0);
    const jpeg = (q: number) => new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
    let fichier = await jpeg(0.9);
    if (fichier && fichier.size > OCTETS_MAX) fichier = await jpeg(0.75);
    if (!fichier || fichier.size > OCTETS_MAX) return null;
    const cote = Math.min(w, h), petite = dessiner(c, 80, 80, (w - cote) / 2, (h - cote) / 2, cote, cote), [r, v, b] = dessiner(petite.c, 1, 1, 0, 0, 80, 80).x.getImageData(0, 0, 1, 1).data;
    const lieu = lieuDe(prise, reperes), jour = prise.jour ?? (jours.includes(aujourdhui) ? aujourdhui : null);
    return { cle: crypto.randomUUID(), fichier, apercu: URL.createObjectURL(fichier), vignette: await createImageBitmap(petite.c), couleur: (r << 16) | (v << 8) | b, w, h, jour, lieu, devine: !!(prise.jour || lieu), mot: "" };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(brut);
  }
}

const attendre = (ms: number) => new Promise<void>((fin) => {
  const t = setTimeout(suite, ms);
  function suite() {
    clearTimeout(t);
    removeEventListener("online", suite);
    fin();
  }
  addEventListener("online", suite);
});

/** PUT avec avancement (fetch ne le donne pas) ; statut 0 = réseau coupé, ou refus de R2, qui répond alors sans en-tête CORS. */
const deposer = (url: string, fichier: Blob, part: (k: number) => void) => new Promise<number>((fin) => {
  const x = new XMLHttpRequest();
  x.open("PUT", url);
  x.responseType = "text"; // réponse vide : Firefox ne cherche pas à la lire comme du XML
  x.setRequestHeader("content-type", "image/jpeg");
  x.upload.onprogress = (e) => e.lengthComputable && part(e.loaded / e.total);
  x.onload = () => fin(x.status);
  x.onerror = x.ontimeout = () => fin(0);
  x.timeout = 120_000;
  x.send(fichier);
});

export type Erreur = "pass" | "limite" | "ferme" | "image" | "erreur";
/** Envoie les photos une à une et reprend tout seul après une coupure. `partie` : la photo i est arrivée, sous le numéro id. */
export async function envoyer(jeton: string, photos: Prete[], accords: { communication: boolean }, dire: { avance: (i: number, part: number) => void; reseau: (coupe: boolean) => void; partie: (i: number, id: string) => void }): Promise<Erreur | null> {
  /** Recommence tant que le réseau manque, en laissant de plus en plus de temps. */
  const insister = async <T>(essai: () => Promise<T | null>) => {
    for (let n = 0; ; n++) {
      const r = await essai();
      dire.reseau(r === null);
      if (r !== null) return r;
      await attendre(Math.min(20_000, 1500 * 2 ** n));
    }
  };
  const ouvrir = (lot: Prete[]) => insister(() => demander<{ depots?: { id: string; url: string }[] }>({ type: "depot", jeton, photos: lot.map((p) => ({ type: "image/jpeg", octets: p.fichier.size })) }));
  const refus = (e?: string): Erreur => (e === "pass" || e === "limite" || e === "ferme" || e === "image" ? e : "erreur");

  const r = await ouvrir(photos), depots = r.corps.depots, debut = Date.now();
  if (r.statut !== 201 || !depots) return refus(r.corps.erreur);
  for (const [i, p] of photos.entries()) {
    let d = depots[i], ne = debut;
    for (let tours = 0; ; tours++) {
      dire.avance(i, 0);
      const statut = await deposer(d.url, p.fichier, (k) => dire.avance(i, k));
      if (statut >= 300 && statut !== 403) return "erreur";
      // coupure ou refus : le site tranche. Lui seul sait si la photo est arrivée (409 : non) et si le stockage répond.
      const c = await insister(() => demander({ type: "confirme", jeton, id: d.id, jour: p.jour, lieu: p.lieu, mot: p.mot, affichage: true, communication: accords.communication }));
      if (c.statut === 409) {
        // rien n'est arrivé : on renvoie, quatre fois au plus. Une adresse vit une heure ; chaque neuve compte dans les 30 du jour
        if (tours > 2) return "erreur";
        if (statut === 403 || Date.now() - ne > 3_000_000) {
          const n = await ouvrir([p]);
          if (!n.corps.depots) return refus(n.corps.erreur);
          [d, ne] = [n.corps.depots[0], Date.now()];
        } else if (!statut) await attendre(1500 * 2 ** tours);
        continue;
      }
      if (c.statut !== 200) return refus(c.corps.erreur);
      break;
    }
    dire.partie(i, d.id);
  }
  return null;
}
