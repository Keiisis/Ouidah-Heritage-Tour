"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import type { ServiceFa, SigneAnnee } from "@/content/service-fa";
import { ButtonPrimary } from "@/components/ui/Buttons";
import { monterPoudre, placeDe, type Figure } from "./plateau";
import type { Etat, Poudre } from "./poudre";

// Scène de la page Fa : le plateau reste à l'écran, cinq temps défilent et chacun change la poudre. Sans WebGL2 (ou sans
// JavaScript), la photo du plateau reste seule et le signe de l'année se lit dans le texte. La question écrite du bout du
// doigt n'est ni lue, ni gardée, ni envoyée.
type Temps = "ouverture" | "geste" | "tofa" | "signes" | "question";

export function SceneFa({ T, figures, prix }: { T: ServiceFa; figures: Figure[]; prix: ReactNode }) {
  const estrade = useRef<HTMLDivElement>(null);
  const boite = useRef<HTMLDivElement>(null);
  const recits = useRef<HTMLDivElement>(null);
  const moteur = useRef<Poudre | null>(null);
  const plume = useRef({ dernier: 0, repos: 0, exemple: 0 }); // exemple : image du trait qui se dessine seul
  const [temps, setTemps] = useState<Temps>("ouverture");
  const [rang, setRang] = useState(0); // signe de l'année choisi
  const [vif, setVif] = useState(false); // poudre animée en place
  const annees = T.tofa.annees;

  useEffect(() => monterPoudre(estrade.current, boite.current, figures, (p) => {
    moteur.current = p;
    setVif(!!p);
  }), [figures]);

  // le temps en cours : celui qui croise la ligne de lecture
  useEffect(() => {
    const large = matchMedia("(min-width: 1024px), (max-height: 540px)");
    let vue: IntersectionObserver | null = null;
    const suivre = () => {
      vue?.disconnect();
      const ligne = large.matches ? 50 : innerWidth < 640 ? 72 : 80; // sous le plateau en portrait
      vue = new IntersectionObserver((es) => {
        for (const e of es) if (e.isIntersecting) setTemps((e.target as HTMLElement).dataset.temps as Temps);
      }, { rootMargin: `-${ligne}% 0px -${100 - ligne}% 0px` });
      for (const t of recits.current?.children ?? []) vue.observe(t);
    };
    suivre();
    large.addEventListener("change", suivre);
    return () => {
      large.removeEventListener("change", suivre);
      vue?.disconnect();
    };
  }, []);

  // la poudre suit le temps en cours
  useEffect(() => {
    const p = moteur.current, scene = estrade.current, b = boite.current;
    if (!vif || !p || !scene || !b) return;
    const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    p.placer(placeDe(scene, b), calme);
    const signe = (s?: SigneAnnee): Etat => {
      const [d, g] = [s?.droite, s?.gauche].map((id) => figures.findIndex((f) => f.id === id));
      return d < 0 || g < 0 ? { cases: 0, signe: 0 } : { cases: 1, signe: d * 16 + g };
    };
    if (temps === "signes") {
      // seize signes mères, puis les 256 là où l'écran est assez grand pour qu'ils se lisent
      p.aller({ cases: 4, signe: 0 }, calme);
      if (!matchMedia("(min-width: 1024px) and (min-height: 541px)").matches) return;
      const suite = setTimeout(() => p.aller({ cases: 16, signe: 0 }, calme), 6000);
      return () => clearTimeout(suite);
    }
    if (temps === "question") {
      p.aller({ cases: 0, signe: 0 }, calme);
      if (calme) return;
      // un trait se dessine seul : il montre qu'on peut écrire, et part au premier geste du visiteur
      const m = plume.current, pas = (t0: number) => (t: number) => {
        const k = Math.min(1, Math.max(0, (t - t0) / 1500)), { x, y, l } = placeDe(scene, b);
        p.ecrire(x + l * (0.46 * k - 0.23), y - l * 0.06 * Math.sin(k * 19) * (1 - 0.35 * k), k === 0);
        m.exemple = k < 1 ? requestAnimationFrame(pas(t0)) : -1;
      };
      const suite = setTimeout(() => (m.exemple = requestAnimationFrame((t) => pas(t)(t))), 1300);
      return () => {
        clearTimeout(suite);
        cancelAnimationFrame(m.exemple);
        m.exemple = 0;
        p.tracer([]);
      };
    }
    p.aller(signe(annees[temps === "tofa" ? rang : temps === "geste" ? Math.min(1, annees.length - 1) : 0]), calme);
  }, [temps, rang, vif, annees, figures]);

  const auPointeur = (e: PointerEvent<HTMLDivElement>) => {
    const p = moteur.current;
    if (!p) return;
    const c = e.currentTarget.getBoundingClientRect(), x = e.clientX - c.left, y = e.clientY - c.top;
    if (temps === "question" && p.dedans(x, y)) {
      if (e.pointerType !== "mouse" && !e.buttons) return;
      const t = performance.now(), m = plume.current;
      if (m.exemple) {
        cancelAnimationFrame(m.exemple);
        m.exemple = 0;
        p.tracer([]);
      }
      p.ecrire(x, y, t - m.dernier > 260);
      m.dernier = t;
      window.clearTimeout(m.repos);
      m.repos = window.setTimeout(() => p.relacher(), 500);
    } else if (e.pointerType === "mouse" && !matchMedia("(prefers-reduced-motion: reduce)").matches) p.eclairer((x / c.width) * 2 - 1, (y / c.height) * 2 - 1);
  };

  const { ouverture: O, geste: G, tofa: A, signes: S, question: Q } = T;
  const signe = annees[Math.min(rang, annees.length - 1)];
  return (
    <section className="fa-scene on-dark" aria-labelledby="fa-titre">
      <div ref={estrade} className={`fa-estrade${vif ? " est-vive" : ""}`} data-en-cours={temps} onPointerMove={auPointeur} onPointerDown={auPointeur}>
        <div ref={boite} className="fa-plateau">
          <picture>
            <source media="(max-width: 1023px)" srcSet="/fa/plateau-900.webp" />
            <Image src={T.plateau.src} alt={T.plateau.alt} width={1500} height={1170} loading="eager" fetchPriority="high" draggable={false} />
          </picture>
        </div>
      </div>
      <div ref={recits} className="fa-recits">
        <div data-temps={"ouverture" satisfies Temps} className="fa-temps fa-ouverture">
          <div>
            <h1 id="fa-titre">{O.titre}</h1>
            <p>{O.texte}</p>
            <p className="fa-pape">{O.pape}</p>
            <div className="fa-action">
              <ButtonPrimary href="#choisir" dark>{O.bouton}</ButtonPrimary>
              {prix}
            </div>
          </div>
        </div>
        <div data-temps={"geste" satisfies Temps} className="fa-temps">
          <div>
            <h2>{G.titre}</h2>
            <p>{G.texte}</p>
          </div>
        </div>
        <div data-temps={"tofa" satisfies Temps} className="fa-temps">
          <div>
            <h2>{A.titre}</h2>
            <p>{A.texte}</p>
            <div className="fa-annees" role="group" aria-label={A.label}>
              {annees.map((a, i) => (
                <button key={a.annee} type="button" aria-pressed={a === signe} onClick={() => setRang(i)}>
                  {a.annee}
                </button>
              ))}
            </div>
            {signe ? (
              <p className="fa-signe">
                <Figures droite={figures.find((f) => f.id === signe.droite)?.traits} gauche={figures.find((f) => f.id === signe.gauche)?.traits} />
                <span>{signe.nom}</span>
              </p>
            ) : null}
          </div>
        </div>
        <div data-temps={"signes" satisfies Temps} className="fa-temps">
          <div>
            <h2>{S.titre}</h2>
            <p>{S.texte}</p>
          </div>
        </div>
        <div data-temps={"question" satisfies Temps} className="fa-temps">
          <div>
            <h2>{Q.titre}</h2>
            <p>{Q.texte}</p>
            <div className="fa-action">
              <ButtonPrimary href="#choisir" dark>{O.bouton}</ButtonPrimary>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Le signe au trait, moitié droite à droite : lisible sans la poudre. */
function Figures({ droite, gauche }: { droite?: number[]; gauche?: number[] }) {
  if (!droite || !gauche) return null;
  const colonne = (traits: number[], x: number) =>
    traits.flatMap((n, i) => (n === 2 ? [x - 4, x + 4] : [x]).map((c) => <path key={`${x}-${i}-${c}`} d={`M${c} ${3 + i * 13}v8`} style={{ "--i": i } as CSSProperties} />));
  return (
    <svg viewBox="0 0 40 56" aria-hidden="true">
      {colonne(gauche, 9)}
      {colonne(droite, 31)}
    </svg>
  );
}
