import "server-only";
import { createHash, createHmac } from "node:crypto";

// Photos de la galerie sur Cloudflare R2 (API S3). Le téléphone envoie et lit directement par une adresse signée (SigV4, doc
// AWS « Authenticating Requests: Using Query Parameters » ; doc Cloudflare « Presigned URLs ») : aucune photo ne traverse nos
// fonctions, sauf la lecture unique qui la contrôle. Une adresse signée ne marche que sur <compte>.r2.cloudflarestorage.com.
// Variables absentes : r2Ouvert() est faux et le dépôt est fermé ; la page vit sans.
type Acces = { cle: string; secret: string; region: string };
type Adresse = { methode: "GET" | "PUT" | "DELETE"; url: URL; date: Date; expire: number; entetes?: Record<string, string>; acces: Acces };

const hmac = (cle: string | Buffer, texte: string) => createHmac("sha256", cle).update(texte).digest();
// RFC 3986 : encodeURIComponent laisse passer !'()*, que la signature attend encodés
const encoder = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** Adresse signée : `entetes` devront être envoyés à l'identique ; `url` peut déjà porter des paramètres. */
export function signer({ methode, url, date, expire, entetes = {}, acces }: Adresse): string {
  const jour = date.toISOString().slice(0, 10).replaceAll("-", ""), quand = `${date.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;
  const portee = `${jour}/${acces.region}/s3/aws4_request`;
  const lignes = Object.entries({ ...entetes, host: url.host }).map(([k, v]) => [k.toLowerCase(), v.trim()]).sort(([a], [b]) => (a < b ? -1 : 1));
  const signes = lignes.map(([k]) => k).join(";");
  const requete = [...url.searchParams, ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"], ["X-Amz-Credential", `${acces.cle}/${portee}`], ["X-Amz-Date", quand], ["X-Amz-Expires", String(expire)], ["X-Amz-SignedHeaders", signes]]
    .map(([k, v]) => `${encoder(k)}=${encoder(v)}`).sort().join("&");
  const chemin = url.pathname.split("/").map((x) => encoder(decodeURIComponent(x))).join("/");
  const canonique = [methode, chemin, requete, ...lignes.map(([k, v]) => `${k}:${v}`), "", signes, "UNSIGNED-PAYLOAD"].join("\n");
  const aSigner = ["AWS4-HMAC-SHA256", quand, portee, createHash("sha256").update(canonique).digest("hex")].join("\n");
  const cle = ["s3", "aws4_request"].reduce((k, x) => hmac(k, x), hmac(hmac(`AWS4${acces.secret}`, jour), acces.region));
  return `${url.origin}${chemin}?${requete}&X-Amz-Signature=${hmac(cle, aSigner).toString("hex")}`;
}

function reglages() {
  // une espace collée avec la clé suffirait à faire refuser toutes les signatures
  const [compte, cle, secret, seau, point] = ["R2_COMPTE", "R2_CLE", "R2_SECRET", "R2_SEAU", "R2_POINT"].map((n) => process.env[n]?.trim());
  if (!cle || !secret || !seau || !(compte || point)) return null;
  return { acces: { cle, secret, region: "auto" }, racine: `${point || `https://${compte}.r2.cloudflarestorage.com`}/${seau}` };
}
export const r2Ouvert = () => reglages() !== null;

const adresse = (methode: Adresse["methode"], fichier: string, o: { entetes?: Record<string, string>; date?: Date; expire?: number; requete?: Record<string, string> } = {}) => {
  const r = reglages();
  if (!r) return null;
  const url = new URL(`${r.racine}/${fichier}`);
  for (const [k, v] of Object.entries(o.requete ?? {})) url.searchParams.set(k, v);
  return signer({ methode, url, date: o.date ?? new Date(), expire: o.expire ?? 300, entetes: o.entetes, acces: r.acces });
};

const HEURE = 3600_000;
/** Dépôt direct par le navigateur, une heure : type et taille signés, un autre fichier est refusé par R2. */
export const adresseDepot = (id: string, type: string, octets: number) => adresse("PUT", `depot/${id}`, { expire: 3600, entetes: { "content-type": type, "content-length": String(octets) } });
/** Lecture, deux heures. L'adresse reste la même pendant l'heure en cours : le téléphone ne recharge pas la même photo. */
export const adresseLecture = (fichier: string) => adresse("GET", fichier, { date: new Date(Math.floor(Date.now() / HEURE) * HEURE), expire: 7200 });
/** Téléchargement de l'original par l'équipe, sous un nom lisible. */
export const adresseTelechargement = (fichier: string, nom: string) => adresse("GET", fichier, { requete: { "response-content-disposition": `attachment; filename="${nom}"` } });

/** Octets du fichier ; « absent » s'il n'est pas (encore) là ou s'il dépasse `max`, null si R2 ne répond pas. */
export async function lireFichier(fichier: string, max: number): Promise<Buffer | "absent" | null> {
  try {
    const r = await fetch(adresse("GET", fichier) ?? "", { cache: "no-store" });
    if (r.status === 404) return "absent";
    if (!r.ok) {
      console.error("r2: lecture refusée", r.status, /<Code>(\w+)/.exec(await r.text())?.[1]); // SignatureDoesNotMatch, AccessDenied, NoSuchBucket…
      return null;
    }
    if (Number(r.headers.get("content-length")) > max) { await r.body?.cancel(); return "absent"; }
    const b = Buffer.from(await r.arrayBuffer());
    return b.length <= max ? b : "absent";
  } catch {
    return null;
  }
}
export async function ecrireFichier(fichier: string, octets: Buffer, type: string) {
  const entetes = { "content-type": type, "cache-control": "public, max-age=31536000, immutable" };
  try {
    return (await fetch(adresse("PUT", fichier, { entetes }) ?? "", { method: "PUT", headers: entetes, body: new Uint8Array(octets), cache: "no-store" })).ok;
  } catch {
    return false;
  }
}
/** Vrai si le fichier n'est plus là, déjà effacé compris. */
export async function effacerFichier(fichier: string) {
  try {
    const r = await fetch(adresse("DELETE", fichier) ?? "", { method: "DELETE", cache: "no-store" });
    return r.ok || r.status === 404;
  } catch {
    return false;
  }
}
