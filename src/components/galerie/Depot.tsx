"use client";

import Image from "next/image";
import { type ChangeEvent, type CSSProperties, type FormEvent, useEffect, useEffectEvent, useRef, useState } from "react";
import { LIEUX_PHOTO, type LieuPhoto, type TextesGalerie } from "@/content/galerie";
import { Icon } from "@/components/ui/Icon";
import { Bouton } from "./Bouton";
import { lirePass, type Photo } from "./donnees";
import { envoyer, type Erreur, preparer, type Prete } from "./envoi";
import type { Repere } from "./exif";
import { aujourdhuiOuidah, type Dire, type JourGalerie } from "./Mur";

// Confier ses photos : elles sont choisies avant d'arriver ici, le jour et le lieu sont déjà proposés, il reste un accord et
// l'envoi. Refermer ne perd rien : le brouillon et l'envoi en cours restent là, le bouton de la page les rouvre.
const MAX = 5, MOT_MAX = 140;
export type Envoyee = { photo: Photo; vignette: ImageBitmap };

/** Une photo à la fois : ouverte, celle d'un téléphone pèse 50 Mo. `rendre` dit s'il faut continuer. */
async function preparerTout(fichiers: File[], reperes: Repere[], jours: JourGalerie[], rendre: (p: Prete | null) => boolean) {
  for (const f of fichiers) if (!rendre(await preparer(f, reperes, jours.map((j) => j.date), aujourdhuiOuidah()))) return;
}

export function Depot({ T, dire, fichiers, ouvert, sansPass, jours, reperes, perdrePass, fermer, vider, parties }: {
  T: TextesGalerie; dire: Dire; fichiers: File[]; ouvert: boolean; sansPass: boolean; jours: JourGalerie[]; reperes: Repere[];
  perdrePass: () => void; fermer: () => void; vider: () => void; parties: (liste: Envoyee[], prenom: string, place: DOMRect | undefined) => void;
}) {
  const dialogue = useRef<HTMLDialogElement>(null), grande = useRef<HTMLDivElement>(null), accord = useRef<HTMLInputElement>(null), plus = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<Prete[]>([]), [attente, setAttente] = useState(Math.min(MAX, fichiers.length)), [rang, setRang] = useState(0);
  const [avis, setAvis] = useState<"" | "illisible" | "trop">(fichiers.length > MAX ? "trop" : ""), [manque, setManque] = useState(false);
  const [envoi, setEnvoi] = useState<{ i: number; part: number } | null>(null), [coupe, setCoupe] = useState(false), [erreur, setErreur] = useState<Erreur | null>(null);
  const T1 = T.depot, photo = photos[Math.min(rang, photos.length - 1)] as Prete | undefined;

  useEffect(() => {
    const d = dialogue.current;
    if (!d) return;
    if (ouvert && !d.open) d.showModal();
    if (!ouvert && d.open) d.close();
  }, [ouvert]);

  const recevoir = (p: Prete | null) => {
    setAttente((n) => n - 1);
    if (p) setPhotos((l) => [...l, p]);
    else setAvis("illisible");
  };
  const prete = useEffectEvent(recevoir);
  useEffect(() => {
    let vivant = true;
    void preparerTout(fichiers.slice(0, MAX), reperes, jours, (p) => {
      if (vivant) prete(p);
      return vivant;
    });
    return () => {
      vivant = false;
      setPhotos([]); // remontage : on repart des mêmes fichiers
    };
  }, [fichiers, reperes, jours]);

  // rien ne part tout seul, et fermer l'onglet pendant l'envoi se confirme
  useEffect(() => {
    if (!envoi) return;
    const garder = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", garder);
    return () => removeEventListener("beforeunload", garder);
  }, [envoi]);

  /** Le jour ou le lieu choisi vaut aussi pour les photos suivantes qui n'en ont pas. */
  const changer = (champ: Partial<Pick<Prete, "jour" | "lieu" | "mot">>) =>
    setPhotos((l) => l.map((p, i) => (i === rang ? { ...p, ...champ } : i > rang && !("mot" in champ) && (("jour" in champ && !p.jour) || ("lieu" in champ && !p.lieu)) ? { ...p, ...champ } : p)));
  const retirer = () => {
    const reste = photos.filter((_, i) => i !== rang);
    if (!reste.length && !attente) return vider();
    setPhotos(reste);
    setRang(Math.max(0, rang - 1));
    setErreur(null); // moins de photos : l'envoi peut de nouveau passer
  };

  const partir = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!accord.current?.checked) {
      setManque(true);
      accord.current?.focus({ preventScroll: true });
      accord.current?.closest("label")?.scrollIntoView({ block: "center" });
      return;
    }
    const pass = lirePass(), communication = !!accord.current.form?.communication.checked;
    if (!pass) return perdrePass();
    setErreur(null);
    setRang(0);
    setEnvoi({ i: 0, part: 0 });
    const arrivees: Envoyee[] = [];
    const r = await envoyer(pass.jeton, photos, { communication }, {
      avance: (i, part) => {
        setRang(i);
        setEnvoi({ i, part });
      },
      reseau: setCoupe,
      partie: (i, id) => {
        const p = photos[i];
        arrivees.push({ vignette: p.vignette, photo: { id, p: pass.prenom, c: pass.pays, j: p.jour, l: p.lieu, m: p.mot.trim() || null, w: p.w, h: p.h, k: p.couleur, v: "", t: Math.floor(Date.now() / 1000), petite: p.apercu, grande: p.apercu } });
      },
    });
    const place = dialogue.current?.open ? grande.current?.querySelector("img")?.getBoundingClientRect() : undefined;
    setEnvoi(null);
    if (!r) return parties(arrivees, pass.prenom, place);
    if (r === "pass") return perdrePass();
    setPhotos(photos.slice(arrivees.length)); // celles qui sont arrivées ne repartent pas
    setRang(0);
    setErreur(r);
    if (!dialogue.current?.open) dialogue.current?.showModal();
  };

  const n = photos.length, plusieurs = n + attente > 1, titre = plusieurs ? T1.titres : T1.titre;
  const messages = { limite: T1.limite, ferme: T.bientot, image: T1.illisible, erreur: T1.erreur, pass: "" };
  const message = manque ? (plusieurs ? T1.accordsManque : T1.accordManque) : erreur ? messages[erreur] : "", inutile = erreur === "limite" || erreur === "ferme"; // réessayer tout de suite n'y changerait rien
  return (
    <dialog ref={dialogue} className={sansPass ? "ga-feuille" : "ga-feuille ga-depot"} aria-labelledby="ga-depot" onClose={() => {
      setErreur(null);
      fermer();
    }}>
      <button type="button" className="ga-rond is-encre ga-depot-fermer" aria-label={T1.fermer} onClick={() => dialogue.current?.close()}>
        <Icon name="close" />
      </button>
      {sansPass ? (
        <div className="ga-passe">
          <h2 id="ga-depot">{T1.passTitre}</h2>
          <p>{T1.passTexte}</p>
          <Bouton href="/q/site?galerie">{T1.passBouton}</Bouton>
        </div>
      ) : (
        <form noValidate onSubmit={(e) => void partir(e)}>
          <div className="ga-depot-photos on-dark" style={photo ? { "--k": `#${photo.couleur.toString(16).padStart(6, "0")}` } as CSSProperties : undefined}>
            <div ref={grande} className="ga-depot-grande">
              {photo ? (
                <>
                  <Image key={photo.cle} src={photo.apercu} alt="" width={photo.w} height={photo.h} unoptimized />
                  {envoi ? <Image className="ga-depot-monte" src={photo.apercu} alt="" width={photo.w} height={photo.h} unoptimized style={{ clipPath: `inset(${100 - envoi.part * 100}% 0 0)` }} /> : null}
                </>
              ) : <span className="oht-tourne" />}
              {photo && !envoi ? (
                <button type="button" className="ga-rond is-encre ga-depot-retirer" aria-label={T1.retirer} title={T1.retirer} onClick={retirer}>
                  <Icon name="trash" />
                </button>
              ) : null}
            </div>
            {plusieurs || (n && !envoi) ? (
              <div className="ga-depot-bande">
                {plusieurs ? photos.map((p, i) => (
                  <button key={p.cle} type="button" aria-pressed={p === photo} aria-label={T1.envoi.replace("{i}", String(i + 1)).replace("{n}", String(n))} disabled={!!envoi} onClick={() => setRang(i)}>
                    <Image src={p.apercu} alt="" width={p.w} height={p.h} unoptimized />
                  </button>
                )) : null}
                {n && n + attente < MAX && !envoi ? (
                  <button type="button" className="ga-depot-plus" aria-label={T1.ajouter} onClick={() => plus.current?.click()}>
                    <Icon name="plus" />
                  </button>
                ) : null}
              </div>
            ) : null}
            <input ref={plus} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden aria-label={T1.ajouter} onChange={(e: ChangeEvent<HTMLInputElement>) => {
              const choisis = [...(e.target.files ?? [])], gardes = choisis.slice(0, MAX - n);
              setAvis(choisis.length > gardes.length ? "trop" : "");
              setAttente(gardes.length);
              void preparerTout(gardes, reperes, jours, (p) => (recevoir(p), true));
              e.target.value = "";
            }} />
          </div>

          <div className="ga-depot-dit">
            <h2 id="ga-depot">{titre}</h2>
            {avis ? <p className="ga-depot-avis" role="status">{T1[avis]}</p> : null}
            {envoi ? (
              <div className="ga-envoi" role="status">
                <p>{coupe ? T1.reseau : T1.envoi.replace("{i}", String(envoi.i + 1)).replace("{n}", String(n))}</p>
                <progress max={n} value={envoi.i + envoi.part} aria-label={titre} />
              </div>
            ) : null}
            <fieldset disabled={!!envoi || !photo} hidden={!!envoi}>
              <div className="ga-champs">
                <label>
                  <span>{T1.jour}</span>
                  <select value={photo?.jour ?? ""} onChange={(e) => changer({ jour: e.target.value || null })}>
                    <option value="">{T1.autreJour}</option>
                    {photo?.jour && !jours.some((j) => j.date === photo.jour) ? <option value={photo.jour}>{dire.court(photo.jour)}</option> : null}
                    {jours.map((j) => <option key={j.date} value={j.date}>{dire.court(j.date)}</option>)}
                  </select>
                </label>
                <label>
                  <span>{T1.lieu}</span>
                  <select value={photo?.lieu ?? ""} onChange={(e) => changer({ lieu: (e.target.value || null) as LieuPhoto | null })}>
                    <option value="">{T1.sansLieu}</option>
                    {LIEUX_PHOTO.map((l) => <option key={l} value={l}>{T.lieux[l]}</option>)}
                  </select>
                </label>
              </div>
              {photo?.devine ? <p className="ga-aide">{T1.devine}</p> : null}
              <label className="ga-case">
                <input ref={accord} type="checkbox" name="affichage" required aria-invalid={manque} aria-describedby={manque ? "ga-manque" : undefined} onChange={() => setManque(false)} />
                <span>{plusieurs ? T1.accords : T1.accord}</span>
              </label>
              <label>
                <span>{T1.mot}</span>
                <textarea rows={2} maxLength={MOT_MAX} placeholder={T1.motAide} value={photo?.mot ?? ""} onChange={(e) => changer({ mot: e.target.value })} />
              </label>
              <label className="ga-case">
                <input type="checkbox" name="communication" />
                <span>{plusieurs ? T1.communications : T1.communication}</span>
              </label>
              <p className="ga-aide">{T1.position} {T1.usage}</p>
            </fieldset>
            {envoi ? null : (
              <div className="ga-depot-envoyer">
                {message ? <p id="ga-manque" className="ga-manque" role={manque ? undefined : "alert" /* l'accord qui manque est lu avec sa case */}>{message}</p> : null}
                {inutile ? <Bouton className="is-plein-mobile" onClick={() => dialogue.current?.close()}>{T1.fermer}</Bouton> : (
                  <Bouton type="submit" className="is-plein-mobile" disabled={!n || !!attente}>{erreur ? T1.reessayer : n > 1 ? T1.envoyerPlus.replace("{n}", String(n)) : T1.envoyer}</Bouton>
                )}
              </div>
            )}
          </div>
        </form>
      )}
    </dialog>
  );
}
