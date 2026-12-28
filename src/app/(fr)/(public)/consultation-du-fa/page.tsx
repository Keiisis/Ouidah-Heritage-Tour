import type { Metadata } from "next";
import { ConsultationFa } from "@/components/fa/ConsultationFa";
import { lireContenuPage } from "@/lib/serveur/contenu-page";
import { metadonneesPage } from "@/lib/serveur/seo";

export default function Page() {
  return <ConsultationFa />;
}

export async function generateMetadata(): Promise<Metadata> {
  const T = await lireContenuPage("service-fa.serviceFa");
  return metadonneesPage("/consultation-du-fa", { title: T.metaTitre, description: T.metaDescription });
}
