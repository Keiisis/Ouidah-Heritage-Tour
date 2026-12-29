import type { Metadata } from "next";
import { Galerie } from "@/components/galerie/Galerie";
import { lireContenu } from "@/lib/contenu";
import { languePage } from "@/lib/serveur/contenu-page";
import { metadonneesPage } from "@/lib/serveur/seo";

export default function Page() {
  return <Galerie />;
}

export async function generateMetadata(): Promise<Metadata> {
  const [langue, textes] = await Promise.all([languePage(), lireContenu("galerie.textesGalerie")]);
  return metadonneesPage("/galerie", { title: textes[langue].metaTitre, description: textes[langue].metaDescription });
}
