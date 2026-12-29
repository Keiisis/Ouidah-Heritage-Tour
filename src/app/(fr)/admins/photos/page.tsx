import type { Metadata } from "next";
import { Suspense } from "react";
import { espace as T, section } from "@/content/espace";
import { EcranPhotos } from "@/components/espace/photos/EcranPhotos";

// Photos de la galerie : la session est lue sous <Suspense> ; sans elle, retour à l'entrée /admins. Jamais indexé.
export const metadata: Metadata = { title: `${section("admins", "photos")?.nom} · ${T.meta.suffixe.admins}`, robots: { index: false, follow: false } };
export const maxDuration = 60; // contrôle d'une photo ajoutée par l'équipe (action serveur de cette page)

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={null}>
      <EcranPhotos role="admins" recherche={searchParams} />
    </Suspense>
  );
}
