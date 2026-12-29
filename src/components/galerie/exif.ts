import type { LieuPhoto } from "@/content/galerie";

// Date et position écrites par le téléphone dans une photo JPEG. Elles servent à proposer le jour et le lieu, sur le téléphone
// seulement : la photo envoyée est réencodée, ces données n'en font plus partie. Une photo sans EXIF rend un objet vide.
export type Prise = { jour?: string; lat?: number; lon?: number };

export function lireExif(tampon: ArrayBuffer): Prise {
  try {
    const d = new DataView(tampon);
    if (d.getUint16(0) !== 0xffd8) return {};
    for (let o = 2; o + 4 < d.byteLength; ) {
      const marque = d.getUint16(o), taille = d.getUint16(o + 2);
      if (marque === 0xffe1 && d.getUint32(o + 4) === 0x45786966) return tiff(d, o + 10);
      if ((marque & 0xff00) !== 0xff00 || marque === 0xffda) return {};
      o += 2 + taille;
    }
  } catch {
    // fichier tronqué ou mal écrit : rien à proposer
  }
  return {};
}

function tiff(d: DataView, base: number): Prise {
  const petit = d.getUint16(base) === 0x4949, u16 = (o: number) => d.getUint16(base + o, petit), u32 = (o: number) => d.getUint32(base + o, petit);
  /** Étiquettes d'un répertoire : numéro → adresse de l'entrée. */
  const repertoire = (o: number) => new Map(Array.from({ length: u16(o) }, (_, i) => [u16(o + 2 + i * 12), o + 2 + i * 12] as const));
  const texte = (e: number) => {
    const n = u32(e + 4), o = n > 4 ? u32(e + 8) : e + 8;
    return Array.from({ length: n }, (_, i) => String.fromCharCode(d.getUint8(base + o + i))).join("");
  };
  const angle = (e: number) => [0, 1, 2].reduce((s, i) => s + u32(u32(e + 8) + i * 8) / (u32(u32(e + 8) + i * 8 + 4) || 1) / 60 ** i, 0);
  const racine = repertoire(u32(4)), prise: Prise = {};
  const exif = racine.get(0x8769), gps = racine.get(0x8825);
  if (exif) {
    const date = repertoire(u32(exif + 8)).get(0x9003), m = date && /^(20\d\d):(\d\d):(\d\d)/.exec(texte(date));
    if (m) prise.jour = `${m[1]}-${m[2]}-${m[3]}`;
  }
  if (gps) {
    const g = repertoire(u32(gps + 8)), [ns, lat, eo, lon] = [1, 2, 3, 4].map((x) => g.get(x));
    if (ns !== undefined && lat !== undefined && eo !== undefined && lon !== undefined) {
      const y = angle(lat), x = angle(lon);
      if (y || x) Object.assign(prise, { lat: texte(ns)[0] === "S" ? -y : y, lon: texte(eo)[0] === "W" ? -x : x });
    }
  }
  return prise;
}

export type Repere = { lieu: LieuPhoto; coords: [lat: number, lon: number] };
/** Lieu connu à moins de 160 m, le plus proche ; à Ouidah mais loin de tout repère : null. */
export function lieuDe({ lat, lon }: Prise, reperes: Repere[]): LieuPhoto | null {
  if (lat === undefined || lon === undefined) return null;
  let mieux: LieuPhoto | null = null, d = 160;
  for (const { lieu, coords: [a, b] } of reperes) {
    const m = Math.hypot((lat - a) * 111_320, (lon - b) * 111_320 * Math.cos((a * Math.PI) / 180));
    if (m < d) [d, mieux] = [m, lieu];
  }
  return mieux;
}
