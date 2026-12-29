"use client";

import Image from "next/image";
import { type ChangeEvent, type CSSProperties, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import type { LieuPhoto, TextesGalerie } from "@/content/galerie";
import { PAYS_CREOLE } from "@/content/pays-creole";
import { useFormatsSite } from "@/lib/formats-site";
import { rien } from "@/lib/langue";
import { Bouton } from "./Bouton";
import { Depot, type Envoyee } from "./Depot";
import { adressePhoto, dejaEnvoyees, imageJour, lire, lirePass, noterEnvoi, type Photo, PHOTOS_FONDS, type Reponse, versPhoto } from "./donnees";
import type { Repere } from "./exif";
import { Miennes } from "./Miennes";
import { type Grande, monterScene, type Scene } from "./scene";
import { Toutes } from "./Toutes";
import { Vue } from "./Vue";

// Le mur : la grande image et son texte, les jours, les photos qui arrivent en direct, la photo regardée, la liste, le dépôt.
// Sans WebGL2, une vraie photo du jour remplace la grande image et tout le reste fonctionne.
export type JourGalerie = { jour: number; date: string; photo: string };
export type Dire = { nom: (p: Photo) => string; date: (d: string) => string; /** « Vodun Days, lundi 4 janvier » ; un autre jour garde sa seule date */ jour: (d: string) => string; court: (d: string) => string; pays: (c: string) => string; /** le lieu puis le jour, une ligne chacun ; « Vodun Days » une seule fois */ ou: (l: LieuPhoto | null, d: string | null) => string[] };
type Etat = Omit<Reponse, "photos">;
const NAISSANCES = { debout: "adepte", couche: "danseur" }; // photos de départ où la page commence
const DIRECT_MS = 25_000;
/** Aujourd'hui à Ouidah, « 2027-01-04 ». */
export const aujourdhuiOuidah = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Porto-Novo" }).format();

export function Mur({ T, jours, reperes }: { T: TextesGalerie; jours: JourGalerie[]; reperes: Repere[] }) {
  const { langue, locale, date: formatDate } = useFormatsSite();
  const dire = useMemo<Dire>(() => {
    const f = formatDate({ weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }), bref = formatDate({ weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }), noms = new Intl.DisplayNames([locale], { type: "region" });
    const pays = (c: string) => PAYS_CREOLE[langue]?.[c] ?? noms.of(c) ?? c;
    const date = (d: string) => f.format(new Date(`${d}T12:00:00Z`)).replace(/([^,]) /g, "$1\u00a0"); // la ligne se coupe après une virgule, jamais entre « 8 » et « janvier »
    const jour = (d: string) => (jours.some((j) => j.date === d) ? T.jour.replace("{date}", date(d)) : date(d));
    return {
      pays, date, jour, court: (d) => bref.format(new Date(`${d}T12:00:00Z`)),
      nom: (p) => (p.p ? (p.c ? `${p.p}, ${pays(p.c).replace(/-/g, "\u2060-\u2060") /* « États-Unis » ne se coupe pas */}` : p.p) : p.l ? T.lieux[p.l] : ""),
      ou: (l, d) => [l ? T.lieux[l] : "", d ? (l && T.lieux[l].includes("Vodun Days") ? date(d) : jour(d)) : ""].filter(Boolean),
    };
  }, [formatDate, langue, locale, T, jours]);

  const hote = useRef<HTMLElement>(null), naissance = useRef<HTMLImageElement>(null), nom = useRef<HTMLParagraphElement>(null), arrivee = useRef<HTMLElement>(null), texte = useRef<HTMLDivElement>(null), choix = useRef<HTMLInputElement>(null);
  const scene = useRef<Scene | null>(null);
  const [mode, setMode] = useState<"attente" | "vive" | "calme" | "fixe">("attente"); // calme : mouvement réduit ; fixe : pas de WebGL2, une photo à la place
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [etat, setEtat] = useState<Etat | null>(null);
  const [rang, setRang] = useState(Math.max(0, jours.length - 2)); // la Grande Cérémonie, avant et après la fête
  const [choisi, setChoisi] = useState(false); // le visiteur a pris la main sur les jours
  const [pause, setPause] = useState(false);
  const [grande, setGrande] = useState<string | null>(null); // photo d'un visiteur que toutes les autres dessinent
  const [vue, setVue] = useState<{ liste: Photo[]; rang: number; k: number } | null>(null);
  const [depot, setDepot] = useState<{ fichiers: File[]; ouvert: boolean; sansPass: boolean }>({ fichiers: [], ouvert: false, sansPass: false });
  const [miennes, setMiennes] = useState(false);
  const [merci, setMerci] = useState<{ mot: string; photos: Photo[] } | null>(null), [arrive, setArrive] = useState<0 | 1 | 2>(0); // ses photos arrivent : 1, la première occupe la scène et le texte attend ; 2, les suivantes
  const [panne, setPanne] = useState(false);
  const envoyees = useSyncExternalStore(rien, dejaEnvoyees, () => 0), aPass = useSyncExternalStore(rien, () => !!lirePass(), () => false);
  const jour = jours[rang];

  const ranger = (r: Reponse | null) => {
    if (!r) return [];
    setPanne(false);
    const { photos: recues, ...reste } = r, neuves = recues.map(versPhoto);
    setEtat(reste);
    setPhotos((avant) => {
      const connues = new Set(avant.map((p) => p.id)), ajout = neuves.filter((p) => !connues.has(p.id));
      return ajout.length ? [...avant, ...ajout].sort((a, b) => b.t - a.t) : avant;
    });
    return neuves;
  };
  const recevoir = useEffectEvent(ranger);
  const relire = async () => {
    const r = await lire(""), neuves = ranger(r);
    await scene.current?.integrer(neuves, true);
    if (r && r.total > neuves.length) await scene.current?.integrer(ranger(await lire("?suite=1")));
  };

  // --- la grande image
  const images = (i: number, e: Etat | null): Grande[] => {
    const { date, photo } = jours[i], g = e?.grandes[date], defaut = imageJour(photo, innerWidth < innerHeight ? "p" : "l");
    return g ? [{ url: adressePhoto(g[0], 1600), foyer: [g[1] / 100, g[2] / 100] }, defaut] : [defaut];
  };
  const retenir = (i: number, e: Etat | null, adresse: string | null) => {
    const g = e?.grandes[jours[i].date]?.[0];
    setGrande(g && adresse === adressePhoto(g, 1600) ? g : null);
  };
  const changer = async (i: number) => {
    setRang(i);
    setGrande(null);
    const a = await scene.current?.image(images(i, etat));
    if (a) retenir(i, etat, a);
  };
  const plonger = (p: Photo, k: number) => {
    const liste = p.v ? photos : PHOTOS_FONDS, rang = liste.findIndex((x) => x.id === p.id);
    setVue(rang < 0 ? { liste: [p], rang: 0, k } : { liste, rang, k });
  };

  const nommer = useEffectEvent((p: Photo) => dire.nom(p));
  const toucher = useEffectEvent(plonger);
  const suivant = useEffectEvent(async () => {
    if (!choisi) await changer((rang + 1) % jours.length);
  });
  const glisser = useEffectEvent((d: 1 | -1) => {
    setChoisi(true);
    void changer((rang + d + jours.length) % jours.length);
  });
  const ouvrir = useEffectEvent(async (s: Scene, premieres: Promise<Reponse | null>) => {
    const i = Math.max(jours.findIndex((j) => j.date === aujourdhuiOuidah()), -1), depart = i < 0 ? rang : i;
    setRang(depart);
    const vite = await Promise.race([premieres, new Promise<null>((r) => setTimeout(r, 700, null))]); // l'image du jour choisie par l'équipe, si la réponse est là
    const im = naissance.current?.currentSrc ?? "", debut = Math.max(0, PHOTOS_FONDS.findIndex((p) => im.endsWith(p.petite)));
    const a = await s.ouvrir(images(depart, vite), premieres.then((r) => r?.photos.map(versPhoto) ?? []), debut);
    if (a) retenir(depart, vite, a);
    return a !== null;
  });
  const partagee = useEffectEvent((toutes: Photo[]) => {
    const p = toutes.find((x) => x.id === new URLSearchParams(location.search).get("p"));
    if (p) setVue({ liste: toutes, rang: toutes.indexOf(p), k: scene.current?.caseDe(p) ?? -1 });
  });

  useEffect(() => {
    if (!hote.current || !naissance.current || !nom.current || !arrivee.current || !texte.current) return;
    let vivant = true;
    const s = monterScene({
      hote: hote.current, naissance: naissance.current, nom: nom.current, arrivee: arrivee.current, texte: texte.current,
      nommer: (p) => nommer(p), toucher: (p, k) => toucher(p, k), jourSuivant: () => suivant(), glisser: (d) => glisser(d),
      perdue: () => {
        scene.current = null;
        setMode("fixe");
      },
    });
    scene.current = s;
    const partir = (e: PageTransitionEvent) => !e.persisted && s?.detruire(); // gardée pour le bouton Retour, la page garde aussi sa scène
    addEventListener("pagehide", partir);
    const premieres = lire("").then((r) => {
      if (vivant) {
        recevoir(r);
        setPanne(!r);
      }
      return r;
    });
    void (async () => {
      const prete = s ? await ouvrir(s, premieres).catch(() => false) : false;
      if (!vivant) return;
      if (s && !prete) {
        s.detruire();
        scene.current = null;
      }
      setMode(scene.current ? (scene.current.calme ? "calme" : "vive") : "fixe");
      const r = await premieres;
      let toutes = r?.photos.map(versPhoto) ?? [];
      if (r && r.total > toutes.length) {
        const s2 = await lire("?suite=1");
        if (!vivant) return;
        const suite = recevoir(s2);
        toutes = [...toutes, ...suite];
        await scene.current?.integrer(suite);
      }
      if (vivant) partagee(toutes);
    })();
    return () => {
      vivant = false;
      removeEventListener("pagehide", partir);
      scene.current = null;
      s?.detruire();
    };
  }, []);

  // --- en direct : les photos que l'équipe vient de publier arrivent sous les yeux de ceux qui regardent
  const direct = useEffectEvent(async () => {
    if (document.hidden) return;
    const r = await lire("?direct=1");
    const neuves = r?.photos.map(versPhoto).filter((p) => !photos.some((x) => x.id === p.id)).reverse() ?? [];
    recevoir(r);
    for (const p of neuves.slice(-3)) await scene.current?.arriver(p);
    if (neuves.length > 3) await scene.current?.integrer(neuves.slice(0, -3));
  });
  useEffect(() => {
    if (mode === "attente") return;
    const t = setInterval(() => void direct(), DIRECT_MS);
    return () => clearInterval(t);
  }, [mode]);

  const occupe = depot.ouvert || miennes || arrive > 0;
  useEffect(() => scene.current?.pause(pause || occupe), [pause, occupe]);

  // --- dépôt
  const ajouter = () => {
    if (depot.fichiers.length) return setDepot({ ...depot, ouvert: true });
    if (!lirePass()) return setDepot({ fichiers: [], ouvert: true, sansPass: true });
    choix.current?.click();
  };
  const choisies = (e: ChangeEvent<HTMLInputElement>) => {
    const fichiers = [...(e.target.files ?? [])];
    e.target.value = "";
    if (fichiers.length) setDepot({ fichiers, ouvert: true, sansPass: false });
  };
  /** Ses photos partent de la feuille, passent en grand devant tout, se posent dans l'image ; le texte revient ensuite. */
  const parties = async (liste: Envoyee[], prenom: string, place: DOMRect | undefined) => {
    const avant = dejaEnvoyees(), phrase = avant === 0 ? T.merci.premiere : avant < 6 ? T.merci.suivante : T.merci.fidele;
    noterEnvoi(avant + liste.length);
    flushSync(() => { // le remerciement prend sa place, invisible : la case choisie pour sa photo reste au-dessus de lui
      setDepot({ fichiers: [], ouvert: false, sansPass: false });
      setMerci({ mot: phrase.replace("{p}", prenom), photos: liste.map((e) => e.photo) });
      setArrive(1);
    });
    hote.current?.scrollIntoView({ block: "start" });
    for (const [i, { photo, vignette }] of liste.entries()) {
      if (i) await new Promise((r) => setTimeout(r, 2400)); // le temps de lire son nom sur la case d'avant
      await scene.current?.arriver(photo, { vignette, sienne: true, centre: !i, depuis: i ? undefined : place });
      if (!i) setArrive(2);
    }
    setArrive(0);
  };

  const suite = merci ? (merci.photos.length > 1 ? T.merci.textes : T.merci.texte) : "";
  const auteur = grande ? photos.find((p) => p.id === grande)?.p : "";
  const ouvert = etat?.ouvert !== false;
  const bouton = (libelle: string) => (ouvert ? <Bouton clair onClick={ajouter}>{libelle}</Bouton> : <p className="ga-bientot">{T.bientot}</p>);
  const voirMiennes = () => {
    if (!merci) return;
    setVue({ liste: merci.photos, rang: 0, k: scene.current?.caseDe(merci.photos[0]) ?? -1 });
    setMerci(null);
  };
  const cadres = jour ? [imageJour(jour.photo, "p"), imageJour(jour.photo, "l")] : [];
  const mesPhotos = aPass ? (
    <button type="button" className="ga-lien" onClick={() => setMiennes(true)}>
      {T.miennes.titre}
    </button>
  ) : null;

  return (
    <>
      <section ref={hote} className="ga-scene on-dark" aria-labelledby="ga-titre">
        <picture className="ga-photo">
          <source media="(orientation: portrait)" srcSet={`/galerie/fonds/${NAISSANCES.debout}.webp`} />
          <Image ref={naissance} src={`/galerie/fonds/${NAISSANCES.couche}.webp`} alt="" width={1400} height={933} loading="eager" fetchPriority="high" draggable={false} />
        </picture>
        {mode === "fixe" && jour ? (
          <picture key={jour.date} className="ga-photo ga-fixe" style={Object.fromEntries(cadres.map(({ foyer: [x, y] }, i) => [i ? "--l" : "--p", `${x * 100}% ${y * 100}%`])) as CSSProperties}>
            <source media="(orientation: portrait)" srcSet={cadres[0].url} />
            <Image src={cadres[1].url} alt="" width={1600} height={900} loading="eager" />
          </picture>
        ) : null}
        <div className="ga-voile" aria-hidden="true" />
        <p ref={nom} className="ga-nom" hidden aria-hidden="true" />
        <figure ref={arrivee} className="ga-arrivee" hidden aria-hidden="true">
          <figcaption>
            <b />
            <span />
          </figcaption>
        </figure>

        <p className="sr-only" role="status">{merci && arrive !== 1 ? `${merci.mot} ${suite}` : ""}</p>
        <div className="ga-pied container-oht">
          <div ref={texte} className="ga-dire" inert={arrive === 1}>
            {merci ? (
              <div className="ga-merci">
                <p className="ga-merci-mot">{merci.mot}</p>
                <p>{suite}</p>
              </div>
            ) : null}
            <h1 id="ga-titre" className={merci ? "sr-only" : undefined}>
              {T.titre}
            </h1>
            {merci ? null : <p className="ga-invite">{mode === "fixe" ? T.texteFixe : T.texte}</p>}
            <div className="ga-action">
              {bouton(merci || envoyees ? T.encore : T.ajouter)}
              {merci ? (
                <button type="button" className="ga-lien" onClick={voirMiennes}>
                  {merci.photos.length > 1 ? T.merci.voirs : T.merci.voir}
                </button>
              ) : null}
              <Image src="/pass-ouidah/img/mairie-clair.webp" alt={T.mairie} width={618} height={132} className="ga-mairie" loading="eager" />
            </div>
          </div>

          <div className="ga-temps">
            <div className="ga-date">
              <p>
                {jour ? dire.jour(jour.date) : null}
                {auteur ? <span>{T.grande.replace("{p}", auteur)}</span> : null}
              </p>
              {mode === "vive" || mode === "attente" ? (
                <button type="button" className="ga-pause" style={mode === "attente" ? { visibility: "hidden" } : undefined /* sa place est gardée : la date ne bouge pas */} aria-label={pause ? T.lecture : T.pause} onClick={() => setPause(!pause)}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d={pause ? "M8 5v14l11-7z" : "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"} />
                  </svg>
                </button>
              ) : null}
            </div>
            <div className="ga-jours" role="group" aria-label={T.jours}>
              {jours.map((j, i) => (
                <button key={j.date} type="button" aria-pressed={i === rang} aria-label={dire.date(j.date)} onClick={() => {
                  setChoisi(true);
                  if (i !== rang) void changer(i);
                }}>
                  {j.jour}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Toutes T={T} jours={jours} photos={photos} etat={etat} panne={panne} relire={relire} dire={dire} regarder={(liste, i) => setVue({ liste, rang: i, k: -1 })} ajouter={bouton(T.ajouter)} mesPhotos={mesPhotos} />

      <input ref={choix} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden aria-label={T.ajouter} onChange={choisies} />
      {vue ? <Vue T={T} dire={dire} liste={vue.liste} depart={vue.rang} k={vue.k} scene={scene} fermer={() => setVue(null)} /> : null}
      {depot.fichiers.length || depot.sansPass ? (
        <Depot T={T} dire={dire} fichiers={depot.fichiers} ouvert={depot.ouvert} sansPass={depot.sansPass} jours={jours} reperes={reperes}
          perdrePass={() => setDepot({ ...depot, sansPass: true })} fermer={() => setDepot(depot.sansPass ? { fichiers: [], ouvert: false, sansPass: false } : { ...depot, ouvert: false })}
          vider={() => setDepot({ fichiers: [], ouvert: false, sansPass: false })} parties={parties} />
      ) : null}
      {miennes ? <Miennes T={T} dire={dire} fermer={() => setMiennes(false)} retiree={(id) => setPhotos((l) => l.filter((p) => p.id !== id))} /> : null}
    </>
  );
}
