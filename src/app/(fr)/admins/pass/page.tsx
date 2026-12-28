import type { Metadata } from "next";
import { Suspense } from "react";
import { espace as T, section } from "@/content/espace";
import { EcranPass } from "@/components/espace/pass/EcranPass";

// Pass Ouidah (QR codes) : la session est lue sous <Suspense> ; sans elle, retour à l'entrée /admins. Jamais indexé.
export const metadata: Metadata = { title: `${section("admins", "pass")?.nom} · ${T.meta.suffixe.admins}`, robots: { index: false, follow: false } };

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={null}>
      <EcranPass role="admins" recherche={searchParams} />
    </Suspense>
  );
}
