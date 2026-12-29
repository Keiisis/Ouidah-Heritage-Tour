"use client";

import Image from "next/image";
import { type KeyboardEvent, type PointerEvent, type RefObject, useEffect, useEffectEvent, useRef, useState } from "react";
import { MOTIFS_SIGNALEMENT, type MotifSignalement, type TextesGalerie } from "@/content/galerie";
import { Icon } from "@/components/ui/Icon";
import { demander, type Photo } from "./donnees";
import type { Dire } from "./Mur";
import { type Cadre, libre, type Scene } from "./scene";

// Une photo, en entier. On y plonge depuis la grande image (la photo grandit avec la caméra) ou depuis la liste (elle se
// détache de sa place), on glisse d'une photo à l'autre, et la fermer refait le chemin inverse.
const COURBE = "cubic-bezier(.3,0,.1,1)";
const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const cadre = (e: HTMLElement): Cadre => {
  const r = e.getBoundingClientRect();
  return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
};

export function Vue({ T, dire, liste, depart, k, scene, fermer }: { T: TextesGalerie; dire: Dire; liste: Photo[]; depart: number; k: number; scene: RefObject<Scene | null>; fermer: () => void }) {
  const boite = useRef<HTMLDivElement>(null), dialogue = useRef<HTMLDialogElement>(null);
  const [rang, setRang] = useState(depart), [etat, setEtat] = useState<"plonge" | "ouverte" | "ferme">("plonge");
  const [signal, setSignal] = useState<"non" | "choix" | "echec" | "fait">("non"), [copiee, setCopiee] = useState(false);
  const [zoom, setZoom] = useState(false); // agrandie à deux doigts : le doigt parcourt la photo, il n'en change plus
  const photo = liste[rang], nom = dire.nom(photo), T1 = T.vue;
  const ou = dire.ou(photo.l, photo.j).slice(photo.l && !photo.p ? 1 : 0); // sans auteur, le lieu sert déjà de nom

  /** Place de la photo si elle est déjà à l'écran : levée sur la grande image, ou dans la liste. */
  const enListe = () => {
    const e = document.querySelector<HTMLElement>(`[data-photo="${CSS.escape(photo.id)}"]`), r = e?.getBoundingClientRect();
    return r && r.bottom > 0 && r.top < innerHeight ? r : null;
  };
  const depuisListe = async (r: DOMRect, retour: boolean) => {
    const b = boite.current;
    if (!b) return;
    const fin = cadre(b), pas = [{ transform: `translate(${r.left + r.width / 2 - fin.cx}px, ${r.top + r.height / 2 - fin.cy}px) scale(${r.width / fin.w})` }, { transform: "none" }];
    await b.animate(retour ? pas.reverse() : pas, { duration: retour ? 380 : 520, easing: COURBE, fill: retour ? "forwards" : "none" }).finished.catch(() => {});
  };

  const ouvrir = useEffectEvent(async () => {
    const b = boite.current;
    if (!b) return;
    if (!calme()) {
      const r = enListe(), s = scene.current;
      if (r) {
        void s?.plonger(null, null, k);
        await depuisListe(r, false);
      } else if (k >= 0 && s) {
        await s.plonger(b, cadre(b), k);
        libre(b);
      }
    }
    setEtat("ouverte");
  });
  // Trois images au lieu d'une seule, longue : la vue est écrite, elle passe au premier plan (le navigateur relit alors
  // toute la page), puis la photo part.
  useEffect(() => {
    const d = dialogue.current, b = boite.current;
    if (!d || !b) return;
    let image = requestAnimationFrame(() => {
      if (d.open) return;
      b.style.visibility = "hidden";
      d.showModal();
      image = requestAnimationFrame(() => {
        b.style.removeProperty("visibility");
        void ouvrir();
      });
    });
    return () => cancelAnimationFrame(image);
  }, []);

  useEffect(() => {
    const v = window.visualViewport, lire = () => setZoom((v?.scale ?? 1) > 1.01);
    v?.addEventListener("resize", lire);
    return () => v?.removeEventListener("resize", lire);
  }, []);

  const clore = async () => {
    if (etat === "ferme") return;
    setEtat("ferme");
    const b = boite.current, s = scene.current;
    if (b && !calme()) {
      const r = k < 0 ? enListe() : null, ou = k >= 0 && s ? s.caseDe(photo) : -1;
      b.style.removeProperty("translate");
      if (s && ou >= 0) await s.remonter(b, cadre(b), ou);
      else {
        if (r) await depuisListe(r, true);
        else await b.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.94)" }], { duration: 220, fill: "forwards" }).finished.catch(() => {});
        void s?.remonter(null, null, -1);
      }
    }
    dialogue.current?.close();
    fermer();
  };

  const aller = async (d: 1 | -1) => {
    const b = boite.current, n = rang + d;
    if (!b || !liste[n] || etat !== "ouverte") return;
    if (!calme()) await b.animate([{}, { transform: `translateX(${-d * 30}vw)`, opacity: 0 }], { duration: 150, easing: "ease-in" }).finished.catch(() => {});
    b.style.removeProperty("translate");
    setRang(n);
    setSignal("non");
    setCopiee(false);
    if (!calme()) b.animate([{ transform: `translateX(${d * 30}vw)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 340, easing: "cubic-bezier(.1,.9,.2,1)" });
  };
  // les voisines sont prêtes avant qu'on glisse
  useEffect(() => {
    for (const p of [liste[rang + 1], liste[rang - 1]]) if (p) new window.Image().src = p.petite;
  }, [liste, rang]);

  // glisser : à gauche ou à droite pour changer de photo, vers le bas pour refermer
  const geste = useRef<{ x: number; y: number; axe: "" | "x" | "y" } | null>(null);
  const pose = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary) return lache(e, true); // deuxième doigt : il agrandit, la photo reprend sa place
    geste.current = etat === "ouverte" && !zoom ? { x: e.clientX, y: e.clientY, axe: "" } : null;
  };
  const bouge = (e: PointerEvent<HTMLDivElement>) => {
    const g = geste.current, b = boite.current;
    if (!g || !b) return;
    const x = e.clientX - g.x, y = e.clientY - g.y;
    if (!g.axe && Math.hypot(x, y) > 8) {
      g.axe = Math.abs(x) > Math.abs(y) ? "x" : "y";
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const bord = !liste[rang + (x < 0 ? 1 : -1)];
    if (g.axe) b.style.translate = g.axe === "x" ? `${bord ? x * 0.25 : x}px 0` : `0 ${Math.max(0, y)}px`;
  };
  const lache = (e: PointerEvent<HTMLDivElement>, annule = false) => {
    const g = geste.current, b = boite.current;
    geste.current = null;
    if (!g?.axe || !b) return;
    const x = e.clientX - g.x, y = e.clientY - g.y, d = x < 0 ? 1 : -1;
    if (!annule && g.axe === "x" && Math.abs(x) > 56 && liste[rang + d]) return void aller(d);
    if (!annule && g.axe === "y" && y > 90) return void clore();
    b.animate([{ translate: b.style.translate }, { translate: "0 0" }], { duration: 260, easing: COURBE });
    b.style.removeProperty("translate");
  };
  const touche = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") void aller(1);
    if (e.key === "ArrowLeft") void aller(-1);
  };

  const partager = async () => {
    const url = `${location.origin}${location.pathname}?p=${photo.id}`;
    try {
      if (navigator.share) return await navigator.share({ title: T.titre, url });
      await navigator.clipboard.writeText(url);
      setCopiee(true);
    } catch {
      // partage refermé par la personne : rien à dire
    }
  };
  const signaler = async (motif: MotifSignalement) => {
    const r = await demander({ type: "signaler", id: photo.id, motif });
    setSignal(r?.statut === 200 ? "fait" : "echec");
  };

  const ratio = photo.w / photo.h;
  return (
    <dialog ref={dialogue} className="ga-vue on-dark" data-etat={etat} data-zoom={zoom || undefined} aria-label={nom ? T1.photoDe.replace("{p}", nom) : T.titre} onKeyDown={touche} onCancel={(e) => {
      e.preventDefault();
      void clore();
    }}>
      <div className="ga-vue-barre">
        <button type="button" className="ga-rond ga-vue-fermer" aria-label={T1.fermer} onClick={() => void clore()}>
          <Icon name="close" />
        </button>
        <button type="button" className="ga-rond" aria-label={T1.precedente} disabled={!rang} onClick={() => void aller(-1)}>
          <Icon name="arrow-left" />
        </button>
        <button type="button" className="ga-rond" aria-label={T1.suivante} disabled={rang === liste.length - 1} onClick={() => void aller(1)}>
          <Icon name="arrow-right" />
        </button>
      </div>
      <div className="ga-vue-place" onPointerDown={pose} onPointerMove={bouge} onPointerUp={(e) => lache(e)} onPointerCancel={(e) => lache(e, true)}>
        <div ref={boite} className="ga-vue-boite" style={{ aspectRatio: `${photo.w} / ${photo.h}`, width: `min(100cqw, ${100 * ratio}cqh, ${photo.w}px)` }}>
          <Image key={photo.petite} src={photo.petite} alt={nom ? T1.photoDe.replace("{p}", nom) : T.titre} fill sizes="100vw" loading="eager" draggable={false} />
          {photo.grande !== photo.petite ? (
            <Image key={photo.grande} src={photo.grande} alt="" fill sizes="100vw" loading="eager" draggable={false} crossOrigin="anonymous" onError={(e) => {
              // stockage sans autorisation croisée : l'image s'affiche quand même, sans elle
              const im = e.currentTarget;
              if (im.crossOrigin === null) return im.remove();
              im.removeAttribute("crossorigin");
              im.src = photo.grande;
            }} />
          ) : null}
        </div>
      </div>
      <div className="ga-vue-dit">
        {signal === "choix" || signal === "echec" ? (
          <fieldset className="ga-motifs">
            <legend>{T1.pourquoi}</legend>
            {MOTIFS_SIGNALEMENT.map((m) => (
              <button key={m} type="button" className="ga-lien" onClick={() => void signaler(m)}>
                {T1.motifs[m]}
              </button>
            ))}
            <button type="button" className="ga-lien" onClick={() => setSignal("non")}>
              {T1.annuler}
            </button>
            {signal === "echec" ? <p role="alert">{T.depot.reessayer}</p> : null}
          </fieldset>
        ) : (
          <>
            <div>
              {nom ? <p className="ga-vue-nom">{nom}</p> : null}
              {photo.m ? <p className="ga-vue-mot">{photo.m}</p> : null}
              {ou.map((x) => <p key={x} className="ga-vue-ou">{x}</p>)}
            </div>
            {photo.v ? (
              <div className="ga-vue-actes">
                <button type="button" className="ga-lien" onClick={() => void partager()}>
                  {copiee ? T1.copiee : T1.partager}
                </button>
                {signal === "fait" ? <p role="status">{T1.signalee}</p> : (
                  <button type="button" className="ga-lien" onClick={() => setSignal("choix")}>
                    {T1.signaler}
                  </button>
                )}
              </div>
            ) : null}
          </>
        )}
      </div>
    </dialog>
  );
}
