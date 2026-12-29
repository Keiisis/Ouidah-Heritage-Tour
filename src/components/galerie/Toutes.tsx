"use client";

import Image from "next/image";
import { type CSSProperties, type ReactNode, useState } from "react";
import { LIEUX_PHOTO, type TextesGalerie } from "@/content/galerie";
import { useFormatsSite } from "@/lib/formats-site";
import type { Photo, Reponse } from "./donnees";
import type { Dire, JourGalerie } from "./Mur";

// Toutes les photos, dans l'ordre d'arrivée, chacune à ses proportions. Le tri n'apparaît que quand il sert.
const PAS = 30, TRI_DES = 12;
/** « Réessayer », occupé tant que la réponse n'est pas là. */
export function Relire({ T, relire }: { T: TextesGalerie; relire: () => Promise<void> }) {
  const [occupe, setOccupe] = useState(false);
  return (
    <button type="button" className="ga-lien" disabled={occupe} aria-busy={occupe} onClick={() => {
      setOccupe(true);
      void relire().finally(() => setOccupe(false));
    }}>
      {T.depot.reessayer}
    </button>
  );
}
type Tri = { j: string; l: string; c: string };

export function Toutes({ T, jours, photos, etat, dire, panne, relire, regarder, ajouter, mesPhotos }: { T: TextesGalerie; jours: JourGalerie[]; photos: Photo[]; etat: Omit<Reponse, "photos"> | null; panne: boolean; relire: () => Promise<void>; dire: Dire; regarder: (liste: Photo[], rang: number) => void; ajouter: ReactNode; mesPhotos: ReactNode }) {
  const [tri, setTri] = useState<Tri>({ j: "", l: "", c: "" }), [vues, setVues] = useState(PAS);
  const T1 = T.toutes, nombres = useFormatsSite().nombre();
  const retenues = photos.filter((p) => (!tri.j || p.j === tri.j) && (!tri.l || p.l === tri.l) && (!tri.c || p.c === tri.c));
  const presents = (cle: "j" | "l" | "c") => new Set(photos.map((p) => p[cle]).filter((v): v is NonNullable<typeof v> => !!v));
  const choix: { cle: keyof Tri; nom: string; options: [string, string][] }[] = [
    { cle: "j", nom: T1.jour, options: jours.filter((j) => presents("j").has(j.date)).map((j) => [j.date, dire.court(j.date)]) },
    { cle: "c", nom: T1.pays, options: [...presents("c")].map((c): [string, string] => [c, dire.pays(c)]).sort((a, b) => a[1].localeCompare(b[1])) },
    { cle: "l", nom: T1.lieu, options: LIEUX_PHOTO.filter((l) => presents("l").has(l)).map((l) => [l, T.lieux[l]]) },
  ];
  const nombre = etat && etat.total > 1 && etat.pays > 1 ? T1.plusieurs.replace("{n}", nombres.format(etat.total)).replace("{k}", nombres.format(etat.pays)) : "";
  return (
    <section className="ga-toutes on-dark" aria-labelledby="ga-toutes">
      <div className="container-oht">
        <div className="ga-toutes-tete">
          <h2 id="ga-toutes">{T1.titre}</h2>
          {mesPhotos}
          {nombre ? <p style={tri.j || tri.l || tri.c ? { visibility: "hidden" } : undefined /* il compte toute la galerie, pas le tri */}>{nombre}</p> : null}
        </div>
        {photos.length > TRI_DES ? (
          <div className="ga-tri">
            {choix.map(({ cle, nom, options }) => options.length > 1 ? (
              <label key={cle}>
                <span>{nom}</span>
                <select value={tri[cle]} onChange={(e) => {
                  setTri({ ...tri, [cle]: e.target.value });
                  setVues(PAS);
                }}>
                  <option value="">{T1.tous}</option>
                  {options.map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </label>
            ) : null)}
          </div>
        ) : null}
        {retenues.length ? (
          <ul className="ga-rangs">
            {retenues.slice(0, vues).map((p, i) => (
              <li key={p.id} style={{ "--r": p.w / p.h } as CSSProperties}>
                <button type="button" onClick={() => regarder(retenues, i)}>
                  <span data-photo={p.id} style={{ backgroundColor: `#${p.k.toString(16).padStart(6, "0")}` }}>
                    <Image src={p.petite} alt={T.vue.photoDe.replace("{p}", dire.nom(p) || T.titre)} width={p.w} height={p.h} sizes="(min-width: 1024px) 30vw, 60vw" />
                  </span>
                  {dire.nom(p)}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="ga-vide">
            {photos.length || etat?.ouvert ? <p>{photos.length ? T1.aucune : T1.vide}</p> : panne ? <p role="status">{T.panne}</p> : null /* liste pas encore reçue : rien à affirmer */}
            {panne ? <Relire T={T} relire={relire} /> : ajouter}
          </div>
        )}
        {retenues.length > vues ? (
          <button type="button" className="ga-lien ga-suite" onClick={() => setVues(vues + PAS)}>
            {T1.suite}
          </button>
        ) : null}
      </div>
    </section>
  );
}
