import { journaliser } from "@/lib/serveur/equipe/journal";
import { adresseOriginal } from "@/lib/serveur/equipe/photos/lectures";
import { exigerDroit } from "@/lib/serveur/equipe/securite/droits";
import { estPhoto } from "@/lib/serveur/galerie/regles";

// Original d'une photo (droit « pass ») : renvoi vers l'adresse signée, valable cinq minutes. 404 sans le droit, ou si l'auteur
// n'a pas permis de l'utiliser hors de la galerie.
const ENTETES = { "cache-control": "private, no-store", "x-robots-tag": "noindex" };

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, s = await exigerDroit("pass");
  const adresse = s && estPhoto(id) ? await adresseOriginal(id) : null;
  if (!s || !adresse) return new Response(null, { status: 404, headers: ENTETES });
  await journaliser("photo.original", s.profilId, null, { cible: id });
  return new Response(null, { status: 302, headers: { ...ENTETES, location: adresse } });
}
