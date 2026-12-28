import { SUPPORTS } from "@/content/pass-ouidah";
import { estSupport } from "@/lib/pass";
import { HTML, pagePass } from "@/lib/serveur/pass/page";

// Page ouverte par les QR codes OHT × Mairie de Ouidah : préparée une fois, refaite quand l'admin publie (étiquette « contenu »).
// L'adresse est imprimée : un code inconnu ouvre la page générale, jamais une erreur.
export const generateStaticParams = () => Object.keys(SUPPORTS).map((code) => ({ code }));

export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return new Response(await pagePass({ code: estSupport(code) ? code : "ou" }), { headers: HTML });
}
