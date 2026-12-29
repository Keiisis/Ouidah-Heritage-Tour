import "server-only";
import sharp from "sharp";

// Une photo reçue devient quatre images : l'original de la banque (JPEG 4096 px au plus), 1600 et 640 px pour l'écran, et la
// vignette 80 × 80 qui voyage dans la liste. sharp n'écrit aucune métadonnée : ni lieu GPS, ni appareil, ni date ne restent.
export type AlertePhoto = "floue" | "sombre" | "petite" | "double";
export type PhotoTraitee = {
  hd: Buffer; grande: Buffer; petite: Buffer; vignette: string;
  largeur: number; hauteur: number; couleur: number; nettete: number; clarte: number; empreinte: string; alertes: AlertePhoto[];
};
export const TYPES_PHOTO = ["image/jpeg", "image/png", "image/webp"] as const;
export const VIGNETTE_MAX = 1400;
// Seuils réglés sur les photos du site, nettes puis floutées et assombries (tests-oht/galerie-traiter.test.mjs).
const FLOUE = 90, SOMBRE = 40, PETITE = 1200;

/** Type réel d'après les premiers octets : le nom et le type annoncés par le téléphone ne prouvent rien. */
export function typeReel(o: Buffer): (typeof TYPES_PHOTO)[number] | null {
  if (o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff) return "image/jpeg";
  if (o.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return o.toString("latin1", 0, 4) === "RIFF" && o.toString("latin1", 8, 12) === "WEBP" ? "image/webp" : null;
}

/** Netteté : variance du laplacien sur l'image grise ramenée à 640 px. Un bord franc la fait monter, un flou l'écrase. */
function variance(p: Buffer, l: number, h: number) {
  let somme = 0, carres = 0;
  const n = (l - 2) * (h - 2);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < l - 1; x++) {
    const i = y * l + x, v = 4 * p[i] - p[i - 1] - p[i + 1] - p[i - l] - p[i + l];
    somme += v; carres += v * v;
  }
  return carres / n - (somme / n) ** 2;
}

async function vignette(o: Buffer) {
  for (const quality of [45, 35, 25, 15]) {
    const b = await sharp(o).resize(80, 80, { fit: "cover" }).webp({ quality, effort: 6 }).toBuffer();
    if (b.length <= VIGNETTE_MAX || quality === 15) return b.toString("base64");
  }
  return "";
}

/** Null si le fichier n'est pas une image lisible d'un des `types`. */
export async function traiterPhoto(o: Buffer, types: readonly string[] = TYPES_PHOTO): Promise<PhotoTraitee | null> {
  if (!types.includes(typeReel(o) ?? "")) return null;
  try {
    // rotate() sans angle : l'image est redressée d'après l'EXIF avant qu'il disparaisse
    const { data: hd, info } = await sharp(o, { limitInputPixels: 80_000_000 }).rotate().resize({ width: 4096, height: 4096, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer({ resolveWithObject: true });
    const grande = await sharp(hd).resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    const petite = await sharp(hd).resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true }).webp({ quality: 74 }).toBuffer();
    const gris = await sharp(hd).resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true }).greyscale().raw().toBuffer({ resolveWithObject: true });
    const [r, v, b] = await sharp(hd).resize(1, 1, { fit: "fill", kernel: "linear" }).removeAlpha().raw().toBuffer();
    const neuf = await sharp(hd).resize(9, 8, { fit: "fill" }).greyscale().raw().toBuffer();
    let bits = "";
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += neuf[y * 9 + x] < neuf[y * 9 + x + 1] ? "1" : "0";
    const nettete = Math.round(variance(gris.data, gris.info.width, gris.info.height)), clarte = Math.round(gris.data.reduce((n, x) => n + x, 0) / gris.data.length);
    return {
      hd, grande, petite, vignette: await vignette(petite),
      largeur: info.width, hauteur: info.height, couleur: (r << 16) | (v << 8) | b, nettete, clarte,
      empreinte: BigInt(`0b${bits}`).toString(16).padStart(16, "0"),
      alertes: [...(nettete < FLOUE ? ["floue" as const] : []), ...(clarte < SOMBRE ? ["sombre" as const] : []), ...(Math.max(info.width, info.height) < PETITE ? ["petite" as const] : [])],
    };
  } catch {
    return null;
  }
}
