"use client";

import Image from "next/image";
import { type PointerEvent, useEffect, useId, useRef, useState } from "react";
import { cadrer, type Vise } from "@/components/galerie/moteur";
import { photosEquipe as P } from "@/content/espace-photos";
import { vars } from "../Bloc";

// Champs du formulaire « Image du jour » : le jour, et ce qui doit rester visible. On touche le sujet sur la photo (ou on règle
// les deux curseurs) ; les aperçus reprennent le cadrage de la galerie (galerie/moteur.ts), texte à la place du voile.
const ECRANS: { nom: keyof typeof P.image.ecrans; c: number; r: number; vise: Vise }[] = [
  { nom: "telephone", c: 390, r: 780, vise: { x0: 0, x1: 1, y1: 0.74, x: 0.5, y: 0.28 } },
  { nom: "ordinateur", c: 1440, r: 900, vise: { x0: 0.3, x1: 1, y1: 1, x: 0.68, y: 0.42 } },
];
const pct = (n: number) => `${(n * 100).toFixed(2)}%`;

export function ImageDuJour({ src, l, h, x: x0, y: y0, jour }: { src: string; l: number; h: number; x: number; y: number; jour: string }) {
  const uid = useId(), [[x, y], setSujet] = useState([x0, y0]), champ = useRef<HTMLDivElement>(null);
  useEffect(() => { // ouverte, la fiche prend toute la largeur : elle reste sous les yeux
    const d = champ.current?.closest("details"), suivre = () => d?.open && d.closest("li")?.scrollIntoView({ block: "nearest" });
    d?.addEventListener("toggle", suivre);
    return () => d?.removeEventListener("toggle", suivre);
  }, []);
  const toucher = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), part = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 100);
    setSujet([part((e.clientX - r.left) / r.width), part((e.clientY - r.top) / r.height)]);
  };
  const photo = (style?: React.CSSProperties) => <Image src={src} alt="" width={l} height={h} style={style} draggable={false} unoptimized />;
  return (
    <>
      <div className="champ" ref={champ}>
        <label htmlFor={`${uid}-j`}>{P.image.jour}</label>
        <input id={`${uid}-j`} name="jour" type="date" required defaultValue={jour} />
      </div>
      <fieldset className="pho-sujet">
        <legend>{P.image.sujet}</legend>
        <p className="aide">{P.image.sujetAide}</p>
        <div className="pho-cible" style={vars({ "--r": l / h })} onPointerDown={toucher} onPointerMove={(e) => e.buttons === 1 && e.pointerType === "mouse" && toucher(e)}>
          {photo()}
          <i style={{ left: `${x}%`, top: `${y}%` }} aria-hidden="true" />
        </div>
        <label>{P.image.gauche}<input name="fx" type="range" min={0} max={100} value={x} onChange={(e) => setSujet([Number(e.target.value), y])} /></label>
        <label>{P.image.haut}<input name="fy" type="range" min={0} max={100} value={y} onChange={(e) => setSujet([x, Number(e.target.value)])} /></label>
        <div className="pho-ecrans">
          {ECRANS.map(({ nom, c, r, vise }) => {
            const p = cadrer({ width: l, height: h }, [x / 100, y / 100], vise, c, r);
            return (
              <figure key={nom} data-ecran={nom}>
                <div style={{ aspectRatio: `${c} / ${r}` }}>{photo({ left: pct(p.x / c), top: pct(p.y / r), width: pct(p.l / c), height: pct(p.h / r) })}</div>
                <figcaption>{P.image.ecrans[nom]}</figcaption>
              </figure>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}
