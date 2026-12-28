"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { conciergerie as CONCIERGERIE } from "@/content/fr";
import type { ServiceFa } from "@/content/service-fa";
import { prix } from "@/components/boutique/outils";
import { ButtonPrimary } from "@/components/ui/Buttons";
import { useContenu, useLangue } from "@/components/ui/ContenuSite";
import { EquivalentDevise } from "@/components/ui/EquivalentDevise";
import { CLE_CONCIERGERIE, ecrireConciergerie, lireConciergerie } from "@/lib/conciergerie";
import { monterPoudre, type Figure } from "./plateau";
import type { Poudre } from "./poudre";

// Choix de la rencontre. Les réponses rejoignent la conciergerie (question « fa ») gardée sur l'appareil : le dossier de
// voyage (/devis) les reprend. Les prix viennent de l'admin ; un prix vide s'affiche « Prix sur demande ».
// Le plateau de la scène revient ici : chaque rencontre retenue y laisse un long trait du doigt, qui n'est pas un signe.
type Choix = ServiceFa["choix"];

/** « À partir de … » sous le titre de la page : le plus petit prix saisi. */
export function PrixDepart({ T }: { T: Choix }) {
  const langue = useLangue();
  const saisis = T.formules.flatMap((f) => (f.prix === null ? [] : [f.prix]));
  const min = saisis.length ? Math.min(...saisis) : null;
  return (
    <p className="fa-prix">
      {min === null ? T.surDemande : T.aPartir.replace("{prix}", prix(min, "FCFA", null, langue))}
      <EquivalentDevise xof={min} />
    </p>
  );
}

export function ChoixFa({ T, plateau, figures }: { T: Choix; plateau: ServiceFa["plateau"]; figures: Figure[] }) {
  const langue = useLangue();
  const Q = useContenu("fr.conciergerie", CONCIERGERIE);
  const options = Q.find((q) => q.id === "fa")?.options ?? [];
  const [choisies, setChoisies] = useState<string[]>([T.formules[0].id]);
  const scene = useRef<HTMLDivElement>(null);
  const boite = useRef<HTMLDivElement>(null);
  const [poudre, setPoudre] = useState<Poudre | null>(null);
  const aucunPrix = T.formules.every((f) => f.prix === null);
  useEffect(() => monterPoudre(scene.current, boite.current, figures, setPoudre), [figures]);
  useEffect(() => {
    poudre?.tracer(T.formules.map((f) => choisies.includes(f.id)), matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, [poudre, choisies, T]);
  const auPointeur = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = e.currentTarget.getBoundingClientRect();
    poudre?.eclairer(((e.clientX - c.left) / c.width) * 2 - 1, ((e.clientY - c.top) / c.height) * 2 - 1);
  };
  // rencontres déjà demandées dans la conciergerie ou lors d'une visite précédente
  useEffect(() => {
    const lire = () => {
      const deja = lireConciergerie(localStorage.getItem(CLE_CONCIERGERIE), Q).reponses.fa ?? [];
      const ids = Q.find((q) => q.id === "fa")?.options.flatMap((o) => (o.id && !o.passe && deja.includes(o.label) ? [o.id] : [])) ?? [];
      if (ids.length) setChoisies(ids);
    };
    try {
      lire();
    } catch {
      /* stockage indisponible : la consultation reste cochée */
    }
  }, [Q]);
  const garder = (ids: string[]) => {
    try {
      const { reponses, rang } = lireConciergerie(localStorage.getItem(CLE_CONCIERGERIE), Q);
      const fa = options.flatMap((o) => (o.id && ids.includes(o.id) ? [o.label] : []));
      if (fa.length) reponses.fa = fa;
      else delete reponses.fa;
      ecrireConciergerie(reponses, rang);
    } catch {
      /* stockage indisponible : le formulaire s'ouvre sans la rencontre */
    }
  };
  const basculer = (id: string) => {
    const ids = choisies.includes(id) ? choisies.filter((x) => x !== id) : [...choisies, id];
    setChoisies(ids);
    garder(ids);
  };
  return (
    <section id="choisir" className="fa-choix on-dark" aria-labelledby="fa-choix">
      <div className="container-oht fa-choix-grille">
        <div className="fa-choix-texte">
          <h2 id="fa-choix">{T.titre}</h2>
          <p>{T.texte}</p>
        </div>
        <div className="fa-choix-corps">
          <div ref={scene} className={`fa-choix-plateau${poudre ? " est-vive" : ""}`} onPointerMove={auPointeur}>
            <div ref={boite}>
              <picture>
                <source media="(max-width: 1023px)" srcSet="/fa/plateau-900.webp" />
                <Image src={plateau.src} alt="" width={1500} height={1170} draggable={false} />
              </picture>
            </div>
          </div>
          <fieldset aria-labelledby="fa-choix">
            {T.formules.map((f) => (
              <label key={f.id} className="fa-formule">
                <input type="checkbox" name="fa" value={f.id} checked={choisies.includes(f.id)} onChange={() => basculer(f.id)} />
                <span className="fa-formule-nom">{f.nom}</span>
                {aucunPrix ? null : (
                  <span className="fa-formule-prix">
                    {f.prix === null ? T.surDemande : prix(f.prix, "FCFA", null, langue)}
                    {f.prix !== null && f.unite ? ` ${f.unite}` : null}
                    <EquivalentDevise xof={f.prix} />
                  </span>
                )}
                <span className="fa-formule-texte">
                  {f.texte}
                  {f.comprend ? <span>{f.comprend}</span> : null}
                </span>
              </label>
            ))}
          </fieldset>
        </div>
        {/* le choix visible part avec le voyageur, même s'il n'a touché à rien */}
        <div className="fa-choix-pied" onClickCapture={() => choisies.length && garder(choisies)}>
          <ButtonPrimary href="/devis" dark desactive={!choisies.length}>{T.bouton}</ButtonPrimary>
          <p>
            {aucunPrix ? <strong className="fa-prix">{T.surDemande}</strong> : null}
            {T.note}
          </p>
        </div>
      </div>
    </section>
  );
}
