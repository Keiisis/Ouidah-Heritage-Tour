"use client";

import { useEffect, useRef, useState } from "react";
import type { ServiceFa } from "@/content/service-fa";
import { Icon } from "@/components/ui/Icon";

// Film muet de 1930 (mains et noix de palme), en boucle quand il est à l'écran. Chargé seulement à l'approche ; jamais lancé
// tout seul en mouvement réduit ; un bouton l'arrête (WCAG 2.2.2).
// MP4 seul : une source WebM en tête empêche WebKit de finir le chargement de la page (vérifié le 27/12/2026).
export function FilmFa({ T }: { T: ServiceFa["rencontre"] }) {
  const film = useRef<HTMLVideoElement>(null);
  const [lit, setLit] = useState(false);
  const arretVoulu = useRef(false);
  useEffect(() => {
    const v = film.current;
    if (!v) return;
    arretVoulu.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const vue = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !arretVoulu.current) v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.25 });
    vue.observe(v);
    return () => vue.disconnect();
  }, []);
  const basculer = () => {
    const v = film.current;
    if (!v) return;
    arretVoulu.current = !v.paused;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };
  return (
    <figure className="fa-film">
      <div className="fa-film-cadre">
        <video ref={film} src="/fa/noix-1930.mp4" muted loop playsInline preload="none" poster={T.film.src} width={720} height={572} aria-label={T.film.alt} onPlay={() => setLit(true)} onPause={() => setLit(false)} />
        <button type="button" onClick={basculer} aria-label={lit ? T.pause : T.lecture}>
          <Icon name={lit ? "pause" : "play"} />
        </button>
      </div>
      <figcaption>{T.filmLegende}</figcaption>
    </figure>
  );
}
