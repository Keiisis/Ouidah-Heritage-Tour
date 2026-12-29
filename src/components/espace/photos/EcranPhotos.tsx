import Image from "next/image";
import Link from "next/link";
import type { Role } from "@/content/equipe";
import { espace as T } from "@/content/espace";
import { photosEquipe as P } from "@/content/espace-photos";
import { iso, jourOuidah } from "@/lib/jours";
import { minuteServeur } from "@/lib/serveur/equipe/espace";
import { pays } from "@/lib/serveur/equipe/passes/lectures";
import { changer, choisirImage, retirerImage } from "@/lib/serveur/equipe/photos/actions";
import { ETATS_PHOTO, lireFile, lireFiltres, lireImages, lirePhotos, nomsLieux, PAR_PAGE, type PhotoEquipe } from "@/lib/serveur/equipe/photos/lectures";
import { exigerDroit } from "@/lib/serveur/equipe/securite/droits";
import { comptePartenaire } from "@/lib/serveur/equipe/session";
import { peutDecider } from "@/lib/serveur/galerie/regles";
import { Bloc, Vide } from "../Bloc";
import { Enveloppe } from "../Enveloppe";
import { BoutonAction, FormAction } from "../reglages/Envoi";
import { SansDroit } from "../securite/SansDroit";
import { Tete } from "../Tete";
import { EnvoiPhotos } from "./EnvoiPhotos";
import { FilePhotos } from "./FilePhotos";
import { ImageDuJour } from "./ImageDuJour";
import "../reglages/reglages.css";
import "./photos.css";

// Écran « Photos » (admins, agents qui ont le droit « pass », compte de la Mairie) : la file à regarder d'abord, puis les images
// des jours, toutes les photos, et les photos de l'équipe. La Mairie décide des photos reçues ; le reste revient à OHT.
const date = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const leJour = (d: string) => date.format(new Date(`${d}T00:00:00Z`));

export async function EcranPhotos({ role, recherche }: { role: Role; recherche: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await exigerDroit("pass", role);
  if (!s) return <SansDroit role={role} actif="photos" />;
  const r = await recherche, f = lireFiltres(r), page = Math.max(1, Math.min(2000, Number.parseInt(typeof r.page === "string" ? r.page : "", 10) || 1));
  const [file, images, liste, lieux] = await Promise.all([lireFile(), lireImages(), lirePhotos(f, page), nomsLieux()]);
  const oht = !comptePartenaire(s), filtre = Object.values(f).some(Boolean), pages = liste ? Math.max(1, Math.ceil(liste.total / PAR_PAGE)) : 1, ajd = iso(jourOuidah(minuteServeur() * 60_000));
  const lien = (n: number) => `/${role}/photos?${new URLSearchParams([...Object.entries(f).filter(([, v]) => v), ["page", String(n)]])}#t-pho-b`;
  const qui = (p: PhotoEquipe) => (p.pass ? `${p.pass.prenom} ${p.pass.nom}, ${pays(p.pass.pays).replace(/-/g, "\u2060-\u2060") /* « États-Unis » ne se coupe pas */}` : P.auteurOht);
  const quand = (p: PhotoEquipe) => `${p.jour ? leJour(p.jour) : P.sansJour} · ${p.lieu ? (lieux[p.lieu] ?? p.lieu) : P.sansLieu}`;
  const signalee = (p: PhotoEquipe) => (p.signale_le ? `${P.signalee(p.motifs.length)} : ${[...new Set(p.motifs)].map((m) => P.motifs[m] ?? m).join(", ")}` : null);
  const vignette = (p: PhotoEquipe) => `data:image/webp;base64,${p.vignette}`;
  const apercu = (p: PhotoEquipe) => <Image className="pho-vue" src={p.petiteUrl ?? vignette(p)} alt={P.photoDe(qui(p))} width={p.largeur} height={p.hauteur} unoptimized />;
  const bouton = (p: PhotoEquipe, vers: "publiee" | "refusee" | "retiree", libelle: string) => <BoutonAction action={changer} args={[p.id, vers]} libelle={libelle} nom={`${libelle}, ${P.photoDe(qui(p))}`} reussite={P.file.faite[vers]} />;
  const choix = (p: PhotoEquipe) => (!peutDecider(oht, p) ? <p className="aide">{P.decideOht}</p> : (
    <>
      {p.etat === "recue" && bouton(p, "refusee", P.file.refuser)}
      {p.etat === "publiee" ? bouton(p, "retiree", P.file.retirer) : bouton(p, "publiee", P.file.publier)}
    </>
  ));
  const reglerImage = (p: PhotoEquipe, titre: string) => (
    <details className="pho-image"><summary>{titre}</summary>
      <FormAction action={choisirImage} args={[p.id]} bouton={P.image.choisir} reussite={P.image.choisie} nom={`${titre}, ${P.photoDe(qui(p))}`}
        enfants={<ImageDuJour src={p.petiteUrl ?? vignette(p)} l={p.largeur} h={p.hauteur} x={p.foyer_x} y={p.foyer_y} jour={p.grande ?? ajd} />} />
    </details>
  );
  return (
    <Enveloppe role={role} session={s} actif="photos" minute={minuteServeur()}>
      <Tete titre={P.titre} sous={P.sous} />
      <div className="esp-reglages esp-photos"><div className="esp-grille">
        {file ? <FilePhotos total={file.total} photos={file.photos.map((p) => ({ id: p.id, cle: `${p.id}:${p.signale_le ?? ""}`, url: p.grandeUrl ?? vignette(p), vignette: p.vignette, l: p.largeur, h: p.hauteur, signalee: signalee(p), qui: qui(p), quand: quand(p), mot: p.mot, communication: p.communication, alertes: p.alertes, enLigne: p.etat === "publiee" }))} /> : <Bloc id="t-pho-f" titre={P.file.titre} s={12} i={1}><Vide texte={[T.vides.indisponible, ""]} /></Bloc>}
        <Bloc id="t-pho-i" titre={P.image.titre} s={12} i={2}>
          <p className="aide">{P.image.texte}</p>
          {!images ? <Vide texte={[T.vides.indisponible, ""]} /> : !images.length ? <Vide texte={P.image.vide} /> : (
            <ul className="pho-jours">
              {images.map((p) => (
                <li key={p.id} data-photo={p.id}>
                  {apercu(p)}
                  <b>{leJour(p.grande!)}</b>
                  <span>{qui(p)}</span>
                  {oht && reglerImage(p, P.image.recadrer)}
                  {oht && <BoutonAction action={retirerImage} args={[p.id]} libelle={P.image.retirer} confirmer={P.image.confirmer(leJour(p.grande!))} reussite={P.image.retiree} />}
                </li>
              ))}
            </ul>
          )}
        </Bloc>
        <Bloc id="t-pho-b" titre={P.banque.titre} compte={liste?.total ?? null} s={12} i={3} lien={<a className="bouton-2 bouton-petit" href="/agents/photos/csv" download>{P.banque.csv}</a>}>
          <form className="pho-filtres" action={`/${role}/photos#t-pho-b`} role="search">
            <div className="champ"><label htmlFor="pho-q">{P.banque.chercher}</label><input id="pho-q" name="q" type="search" defaultValue={f.q} maxLength={60} autoComplete="off" /></div>
            <div className="champ"><label htmlFor="pho-e">{P.banque.etat}</label><select id="pho-e" name="etat" defaultValue={f.etat}><option value="">{P.banque.tous}</option>{ETATS_PHOTO.map((e) => <option key={e} value={e}>{P.etats[e]}</option>)}</select></div>
            <div className="champ"><label htmlFor="pho-j">{P.banque.jour}</label><input id="pho-j" name="jour" type="date" defaultValue={f.jour} /></div>
            <div className="champ"><label htmlFor="pho-l">{P.banque.lieu}</label><select id="pho-l" name="lieu" defaultValue={f.lieu}><option value="">{P.banque.tous}</option>{Object.entries(lieux).map(([k, nom]) => <option key={k} value={k}>{nom}</option>)}</select></div>
            <div className="champ"><label htmlFor="pho-a">{P.banque.accord}</label><select id="pho-a" name="accord" defaultValue={f.accord}><option value="">{P.banque.tous}</option><option value="oui">{P.banque.accordOui}</option></select></div>
            <div className="pho-agir"><button className="bouton-2" type="submit">{P.banque.filtrer}</button>{filtre && <Link className="bouton-2" href={`/${role}/photos#t-pho-b`}>{P.banque.effacer}</Link>}</div>
          </form>
          {!liste ? <Vide texte={[T.vides.indisponible, ""]} /> : !liste.lignes.length ? <Vide texte={filtre ? P.banque.rien : P.banque.vide} /> : (
            <>
              <ul className="pho-liste">
                {liste.lignes.map((p) => (
                  <li key={p.id} data-photo={p.id} data-etat={p.etat}>
                    {apercu(p)}
                    <div className="pho-texte">
                      <span className="etat" data-e={p.etat === "publiee" ? "active" : p.etat === "recue" ? "attente" : "coupee"}>{P.etats[p.etat]}</span>
                      <b>{qui(p)}</b>
                      <span>{quand(p)}</span>
                      {p.mot && <q>{p.mot}</q>}
                      <span className="pho-accord" data-oui={p.communication || undefined}>{p.communication ? P.communication.oui : P.communication.non}</span>
                      {signalee(p) && <span className="pho-signal">{signalee(p)}</span>}
                      {p.grande && <span className="pho-grande">{P.image.du(leJour(p.grande))}</span>}
                    </div>
                    <div className="pho-actions">
                      {choix(p)}
                      {p.communication && (p.etat === "publiee" || p.etat === "recue") && p.petiteUrl && <a className="bouton-2 bouton-petit" href={`/agents/photos/hd/${p.id}`} download>{P.banque.original}</a>}
                    </div>
                    {oht && p.etat === "publiee" && reglerImage(p, P.image.titre)}
                  </li>
                ))}
              </ul>
              {pages > 1 && (
                <nav className="pho-pages" aria-label={P.banque.titre}>
                  {page > 1 && <Link className="bouton-2 bouton-petit" href={lien(page - 1)}>{P.banque.avant}</Link>}
                  <span>{P.banque.page(page, pages)}</span>
                  {page < pages && <Link className="bouton-2 bouton-petit" href={lien(page + 1)}>{P.banque.apres}</Link>}
                </nav>
              )}
              <p className="mention">{P.banque.mention}</p>
            </>
          )}
        </Bloc>
        {oht && <Bloc id="t-pho-e" titre={P.envoi.titre} s={12} i={4}><EnvoiPhotos lieux={Object.entries(lieux)} /></Bloc>}
      </div></div>
    </Enveloppe>
  );
}
