"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { photosEquipe as P } from "@/content/espace-photos";
import { reglages as R } from "@/content/espace-reglages";
import { trier } from "@/lib/serveur/equipe/photos/actions";
import { Bloc, vars, Vide } from "../Bloc";
import { useRafraichir } from "../useRafraichir";

// File des photos à regarder : une seule à la fois, en grand. La suivante arrive au clic, la décision s'enregistre pendant ce
// temps ; un refus du serveur ramène la photo avec son message. La liste se relit quand elle s'épuise, et chaque minute.
export type PhotoFile = {
  id: string; /** change à chaque signalement : une photo déjà vue puis signalée revient */ cle: string; url: string; vignette: string; l: number; h: number; signalee: string | null; qui: string; quand: string; mot: string | null; communication: boolean; alertes: string[]; enLigne: boolean;
};
type Vers = "publiee" | "refusee" | "retiree";
type Decidee = { id: string; vignette: string; cle?: string; enLigne?: boolean };

export function FilePhotos({ photos, total }: { photos: PhotoFile[]; total: number }) {
  const router = useRouter(), cadre = useRef<HTMLDivElement>(null);
  const [vues, setVues] = useState<ReadonlySet<string>>(new Set());
  const [derniere, setDerniere] = useState<{ id: string; vers: Vers; dit: string; vignette: string } | null>(null);
  const [erreur, setErreur] = useState("");
  useRafraichir(60);
  const reste = photos.filter((p) => !vues.has(p.cle)), p = reste[0], suivante = reste[1]?.url;
  const restant = total - (photos.length - reste.length); // juste dès le clic, avant la réponse du serveur

  useEffect(() => {
    if (suivante) new window.Image().src = suivante; // la photo d'après est déjà là au clic
  }, [suivante]);

  const envoyer = useCallback(async ({ id, cle, vignette, enLigne }: Decidee, vers: Vers, sansMot = false) => {
    setErreur("");
    setDerniere({ id, vers, dit: P.file.faite[enLigne && vers === "publiee" ? "gardee" : vers], vignette });
    if (cle) setVues((v) => new Set(v).add(cle));
    const refus = await trier(id, vers, sansMot).then((r) => ("ok" in r ? null : R.erreurs[r.erreur]), () => R.erreurs.reseau);
    if (!refus) return;
    setErreur(refus);
    setDerniere(null);
    if (cle) setVues((v) => new Set([...v].filter((x) => x !== cle)));
  }, []);
  const vides = photos.length > 0 && reste.length < 4;
  useEffect(() => {
    if (vides) router.refresh();
  }, [vides, reste.length, router]);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const c = cadre.current?.getBoundingClientRect();
      if (!p || !c || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || (e.target as HTMLElement).closest("input, select, textarea, [contenteditable], [role=dialog]")) return;
      if (c.bottom < 120 || c.top > window.innerHeight - 120) return; // photo hors de l'écran : la flèche ne décide de rien
      if (e.key === "ArrowRight") void envoyer(p, "publiee");
      else if (e.key === "ArrowLeft") void envoyer(p, p.enLigne ? "retiree" : "refusee");
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [p, envoyer]);

  return (
    <Bloc id="t-pho-f" titre={P.file.titre} compte={restant} s={12} i={1}><div className="pho-file" ref={cadre}>
      <div className="pho-suivi" role="status">
        {erreur ? <strong>{erreur}</strong> : derniere && (
          <>
            <Image src={`data:image/webp;base64,${derniere.vignette}`} alt="" width={44} height={44} unoptimized />
            <span>{derniere.dit}</span>
            <button type="button" className="bouton-2 bouton-petit" onClick={() => void envoyer({ id: derniere.id, vignette: derniere.vignette }, derniere.vers === "publiee" ? "retiree" : "publiee")}>{P.file.revenir[derniere.vers]}</button>
          </>
        )}
      </div>
      {p ? (
        <div className="pho-une" key={p.cle} data-photo={p.id}>
          <div className="pho-cadre" style={vars({ "--r": p.l / p.h, backgroundImage: `url(data:image/webp;base64,${p.vignette})` })}>
            <Image src={p.url} alt={P.photoDe(p.qui)} width={p.l} height={p.h} loading="eager" unoptimized />
          </div>
          <div className="pho-fiche">
            {p.signalee && <p className="pho-signal">{p.signalee}</p>}
            <p className="pho-qui">{p.qui}</p>
            <p className="pho-quand">{p.quand}</p>
            {p.mot && <blockquote>{p.mot}</blockquote>}
            <p className="pho-accord" data-oui={p.communication || undefined}>{p.communication ? P.communication.oui : P.communication.non}</p>
            {p.alertes.length > 0 && <ul className="pho-alertes">{p.alertes.map((a) => <li key={a}>{P.alertes[a] ?? a}</li>)}</ul>}
            <div className="pho-choix">
              <button type="button" className="bouton-2" onClick={() => void envoyer(p, p.enLigne ? "retiree" : "refusee")}>{p.enLigne ? P.file.retirer : P.file.refuser}</button>
              <button type="button" className="bouton" onClick={() => void envoyer(p, "publiee")}>{p.enLigne ? P.file.garder : P.file.publier}</button>
              {p.mot && <button type="button" className="bouton-2 pho-sans" onClick={() => void envoyer(p, "publiee", true)}>{p.enLigne ? P.file.garderSansMot : P.file.publierSansMot}</button>}
            </div>
            <p className="mention">{P.file.attention}</p>
            <p className="mention pho-clavier">{p.enLigne ? P.file.clavierEnLigne : P.file.clavier}</p>
          </div>
        </div>
      ) : (
        <Vide texte={P.file.vide} />
      )}
    </div></Bloc>
  );
}
