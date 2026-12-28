import { JETON_PASS, lireChoix } from "@/lib/pass";
import { exigerDroit } from "@/lib/serveur/equipe/securite/droits";
import { HTML, pagePass } from "@/lib/serveur/pass/page";
import { trouverPass } from "@/lib/serveur/pass/passes";

// Adresse contenue dans le QR d'un pass. Pour l'équipe connectée qui a le droit « pass » : l'écran d'accueil de cette personne.
// Pour tout autre téléphone : la page avec ce pass, sans téléphone ni e-mail. Pass inconnu : la page générale.
const vers = (chemin: string) => new Response(null, { status: 303, headers: { location: chemin, "cache-control": "private, no-store" } });

export async function GET(_: Request, { params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = await params;
  if (!JETON_PASS.test(jeton)) return vers("/q/ou");
  const [equipe, pass] = await Promise.all([exigerDroit("pass"), trouverPass(jeton)]);
  if (equipe) return vers(`/agents/pass${pass ? `?p=${pass.id}` : pass === null ? "?inconnu=1" : ""}`);
  if (!pass) return vers("/q/ou");
  const { prenom, nom, pays, langue, code, choix } = pass;
  return new Response(await pagePass({ code, personne: { jeton, prenom, nom, pays, langue, ...lireChoix(choix) } }), { headers: { ...HTML, "cache-control": "private, no-store" } });
}
