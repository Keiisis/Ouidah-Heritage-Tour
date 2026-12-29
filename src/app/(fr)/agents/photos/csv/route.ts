import { photosEquipe as P } from "@/content/espace-photos";
import { csv } from "@/lib/serveur/equipe/finances/regles";
import { journaliser } from "@/lib/serveur/equipe/journal";
import { pays } from "@/lib/serveur/equipe/passes/lectures";
import { nomsLieux, photosUtilisables } from "@/lib/serveur/equipe/photos/lectures";
import { exigerDroit } from "@/lib/serveur/equipe/securite/droits";

// Photos en ligne que leur auteur permet d'utiliser, en CSV (droit « pass », relu ici ; sinon 404 sans rien dire). Le prénom et
// le pays seulement, comme sur la page ; l'original se télécharge par l'adresse de la dernière colonne, session ouverte.
const ENTETES = { "cache-control": "private, no-store", "x-robots-tag": "noindex", "x-content-type-options": "nosniff" };

export async function GET(req: Request) {
  const s = await exigerDroit("pass");
  if (!s) return new Response(null, { status: 404, headers: ENTETES });
  const [l, lieux] = await Promise.all([photosUtilisables(), nomsLieux()]);
  if (!l) return new Response(null, { status: 503, headers: ENTETES });
  const { origin } = new URL(req.url);
  const lignes = l.map((p) => [p.publiee_le ?? "", p.pass?.prenom ?? P.auteurOht, p.pass ? pays(p.pass.pays) : "", p.jour ?? "", p.lieu ? (lieux[p.lieu] ?? p.lieu) : "", p.mot ?? "", p.accord_le, p.largeur, p.hauteur, `${origin}/agents/photos/hd/${p.id}`]);
  await journaliser("photo.export", s.profilId, null, { nombre: l.length });
  return new Response(csv([P.csv, ...lignes]), { headers: { ...ENTETES, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="oht-photos-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
