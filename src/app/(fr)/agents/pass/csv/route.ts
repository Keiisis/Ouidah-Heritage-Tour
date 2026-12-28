import { passEquipe as P } from "@/content/espace-pass";
import { SUPPORTS, type Support } from "@/content/pass-ouidah";
import { csv } from "@/lib/serveur/equipe/finances/regles";
import { journaliser } from "@/lib/serveur/equipe/journal";
import { nomsChoix, pays, tousLesPasses } from "@/lib/serveur/equipe/passes/lectures";
import { exigerDroit } from "@/lib/serveur/equipe/securite/droits";

// Liste des pass en CSV (droit « pass », relu ici ; sinon 404 sans rien dire). « ; » et BOM UTF-8 pour Excel ; une cellule qui
// commence par = + - @ est neutralisée (csv()). L'export va au journal avec le nombre de lignes, jamais leur contenu.
const ENTETES = { "cache-control": "private, no-store", "x-robots-tag": "noindex", "x-content-type-options": "nosniff" };

export async function GET() {
  const s = await exigerDroit("pass");
  if (!s) return new Response(null, { status: 404, headers: ENTETES });
  const [l, noms] = await Promise.all([tousLesPasses(), nomsChoix()]);
  if (!l) return new Response(null, { status: 503, headers: ENTETES });
  const lignes = l.map((p) => [p.cree_le, p.prenom, p.nom, p.telephone, p.email, pays(p.pays), p.langue, SUPPORTS[p.code as Support] ?? p.code, p.choix.jours.join(", "), p.choix.circuits.map(noms.circuits).join(", "), p.choix.fa.map(noms.fa).join(", "), p.choix.services.map(noms.services).join(", "), p.offres_le ? "oui" : "non", p.accueilli_le ?? ""]);
  await journaliser("pass.export", s.profilId, null, { nombre: l.length });
  return new Response(csv([P.csv, ...lignes]), { headers: { ...ENTETES, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="oht-pass-ouidah-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
