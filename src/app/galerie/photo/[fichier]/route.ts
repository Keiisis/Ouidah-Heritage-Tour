import { estPubliee } from "@/lib/serveur/galerie/lectures";
import { adresseLecture } from "@/lib/serveur/galerie/r2";

// Photo publiée : /galerie/photo/<id>-640.webp ou -1600.webp mène à l'adresse signée de Cloudflare R2. Le cache public de cinq
// minutes évite de repasser par ici pour chaque téléphone ; une photo retirée cesse donc d'être servie en cinq minutes au plus.
const FICHIER = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-(640|1600)\.webp$/;
const vide = (status: number, cache: string) => new Response(null, { status, headers: { "cache-control": cache } });

export async function GET(_: Request, { params }: { params: Promise<{ fichier: string }> }) {
  const [, id, taille] = FICHIER.exec((await params).fichier) ?? [];
  if (!id) return vide(404, "public, s-maxage=3600");
  const ok = await estPubliee(id), url = ok && adresseLecture(`v/${id}-${taille}.webp`);
  if (ok === null || url === null) return vide(503, "no-store");
  if (!url) return vide(404, "public, s-maxage=15");
  return new Response(null, { status: 302, headers: { location: url, "cache-control": "public, max-age=300, s-maxage=300" } });
}
