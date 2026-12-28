import Link from "next/link";
import type { Role } from "@/content/equipe";
import { espace as T } from "@/content/espace";
import { passEquipe as P } from "@/content/espace-pass";
import { SUPPORTS, type Support } from "@/content/pass-ouidah";
import { UUID } from "@/lib/serveur/equipe/dossiers-regles";
import { minuteServeur } from "@/lib/serveur/equipe/espace";
import { accueillir } from "@/lib/serveur/equipe/passes/actions";
import { lireBilan, lirePass, lirePasses, nomsChoix, PAR_PAGE, type PassEquipe, pays } from "@/lib/serveur/equipe/passes/lectures";
import { exigerDroit } from "@/lib/serveur/equipe/securite/droits";
import { Bloc, Vide } from "../Bloc";
import { Enveloppe } from "../Enveloppe";
import { BoutonAction } from "../reglages/Envoi";
import { SansDroit } from "../securite/SansDroit";
import { Tete } from "../Tete";
import "../finances/finances.css";
import "./pass.css";

// Écran « Pass Ouidah » (admins, agents qui ont le droit « pass », compte de la Mairie). Un QR scanné par un membre connecté
// arrive ici (/p/<jeton> → ?p=<id>) : la personne en premier, avec le bouton d'accueil. Puis d'où viennent les pass, et la liste.
const quand = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: T.ouidah.fuseau });
const nombre = new Intl.NumberFormat("fr-FR");
const un = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export async function EcranPass({ role, recherche }: { role: Role; recherche: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await exigerDroit("pass", role);
  if (!s) return <SansDroit role={role} actif="pass" />;
  const r = await recherche, q = un(r.q).trim().slice(0, 80), page = Math.max(1, Math.min(2000, Number.parseInt(un(r.page), 10) || 1)), id = UUID.test(un(r.p)) ? un(r.p) : null;
  const [scanne, bilan, liste, noms] = await Promise.all([id ? lirePass(id) : null, lireBilan(), lirePasses(q, page), nomsChoix()]);
  const pages = liste ? Math.max(1, Math.ceil(liste.total / PAR_PAGE)) : 1, lien = (n: number) => `/${role}/pass?${new URLSearchParams({ ...(q ? { q } : {}), page: String(n) })}#t-pass-l`;
  const sejour = (p: PassEquipe) => [p.choix.jours.length ? P.jours(p.choix.jours) : "", ...p.choix.circuits.map(noms.circuits), ...p.choix.fa.map(noms.fa), ...p.choix.services.map(noms.services)].filter(Boolean);
  const accueil = (p: PassEquipe, grand = false) => (p.accueilli_le ? <span className="pass-la">{P.accueilli(quand.format(new Date(p.accueilli_le)))}</span> : <BoutonAction key={p.id} action={accueillir} args={[p.id]} libelle={P.accueillir} nom={P.accueillirNom(`${p.prenom} ${p.nom}`)} reussite={P.note} secondaire={!grand} />);
  const contact = (p: PassEquipe) => (
    <>
      <a href={`tel:${p.telephone}`}>{p.telephone}</a>
      <a className="sous-cell" href={`mailto:${p.email}`}>{p.email}</a>
    </>
  );
  return (
    <Enveloppe role={role} session={s} actif="pass" minute={minuteServeur()}>
      <Tete titre={P.titre} sous={P.sous} />
      <div className="esp-finances esp-pass"><div className="esp-grille">
        {(id || r.inconnu) && (
          <Bloc id="t-pass-s" titre={P.scanne} s={12} i={1}>
            {scanne ? (
              <div className="pass-scanne" data-pass={scanne.id}>
                <div>
                  <p className="pass-nom">{scanne.prenom} {scanne.nom}</p>
                  <p>{pays(scanne.pays)}, {T.langues[scanne.langue as keyof typeof T.langues] ?? scanne.langue}</p>
                  <p>{contact(scanne)}</p>
                </div>
                {sejour(scanne).length > 0 && <ul>{sejour(scanne).map((x) => <li key={x}>{x}</li>)}</ul>}
                {accueil(scanne, true)}
              </div>
            ) : (
              <Vide texte={P.inconnu} />
            )}
          </Bloc>
        )}
        <Bloc id="t-pass-o" titre={P.supports} s={12} i={2}>
          {bilan ? (
            <table className="tableau pass-supports">
              <thead><tr>{P.colonnesSupports.map((c, i) => <th key={c} scope="col" className={i ? "num" : undefined}>{c}</th>)}</tr></thead>
              <tbody>
                {(Object.keys(SUPPORTS) as Support[]).map((code) => {
                  const b = bilan.find((x) => x.code === code);
                  return <tr key={code} data-support={code}><th scope="row">{SUPPORTS[code]}</th>{[b?.ouvertures, b?.passes, b?.accueillis].map((n, i) => <td key={P.colonnesSupports[i + 1]} className="num" data-label={P.colonnesSupports[i + 1]}>{nombre.format(n ?? 0)}</td>)}</tr>;
                })}
              </tbody>
            </table>
          ) : (
            <Vide texte={[T.vides.indisponible, ""]} />
          )}
        </Bloc>
        <Bloc id="t-pass-l" titre={P.contacts} compte={liste?.total ?? null} s={12} i={3} lien={liste && liste.total > 0 ? <a className="bouton-2 bouton-petit" href="/agents/pass/csv" download>{P.export}</a> : undefined}>
          <form className="pass-recherche" action={`/${role}/pass`} role="search">
            <div className="champ"><label htmlFor="pass-q">{P.rechercher}</label><input id="pass-q" name="q" type="search" defaultValue={q} maxLength={80} autoComplete="off" /></div>
            <button className="bouton-2" type="submit">{P.chercher}</button>
            {q && <Link className="bouton-2" href={`/${role}/pass#t-pass-l`}>{P.tout}</Link>}
          </form>
          {!liste ? (
            <Vide texte={[T.vides.indisponible, ""]} />
          ) : !liste.lignes.length ? (
            <Vide texte={q ? P.aucunTrouve : P.aucun} />
          ) : (
            <>
              <table className="tableau pass-liste">
                <thead><tr>{P.colonnes.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                <tbody>
                  {liste.lignes.map((p) => (
                    <tr key={p.id} data-pass={p.id}>
                      <td><b>{p.prenom} {p.nom}</b><span className="sous-cell">{pays(p.pays)}</span></td>
                      <td>{contact(p)}<span className="sous-cell">{p.offres_le ? P.offres : P.sansOffres}</span></td>
                      <td>{sejour(p).join(" · ")}</td>
                      <td>{quand.format(new Date(p.cree_le))}<span className="sous-cell">{SUPPORTS[p.code as Support] ?? p.code}</span></td>
                      <td>{accueil(p)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {pages > 1 && (
                <nav className="pass-pages" aria-label={P.contacts}>
                  {page > 1 && <Link className="bouton-2 bouton-petit" href={lien(page - 1)}>{P.avant}</Link>}
                  <span>{P.page(page, pages)}</span>
                  {page < pages && <Link className="bouton-2 bouton-petit" href={lien(page + 1)}>{P.apres}</Link>}
                </nav>
              )}
              <p className="mention">{P.mention}</p>
            </>
          )}
        </Bloc>
      </div></div>
    </Enveloppe>
  );
}
