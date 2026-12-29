"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useId, useState } from "react";
import { photosEquipe as P } from "@/content/espace-photos";
import { reglages as R } from "@/content/espace-reglages";
import { confirmerEnvoi, ouvrirEnvoi } from "@/lib/serveur/equipe/photos/actions";

// Photos ajoutées par l'équipe : le navigateur les envoie une à une au stockage, par l'adresse signée que le serveur donne.
export function EnvoiPhotos({ lieux }: { lieux: [string, string][] }) {
  const router = useRouter(), uid = useId();
  const [occupe, setOccupe] = useState(false);
  const [etat, setEtat] = useState<{ ton: "ok" | "erreur"; textes: string[] } | null>(null);
  const envoyer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget, d = new FormData(f), fichiers = d.getAll("photos").filter((x): x is File => x instanceof File && x.size > 0);
    const refus = !fichiers.length ? P.envoi.aucune : !d.get("accord") ? P.envoi.accordManque : null;
    if (refus) return setEtat({ ton: "erreur", textes: [refus] });
    setOccupe(true);
    const manques: string[] = [];
    try {
      const o = await ouvrirEnvoi(fichiers.map((x) => ({ type: x.type, octets: x.size })));
      if ("erreur" in o) return setEtat({ ton: "erreur", textes: [R.erreurs[o.erreur]] });
      const legende = { jour: d.get("jour"), lieu: d.get("lieu"), mot: d.get("mot") };
      for (const [i, x] of fichiers.entries()) {
        setEtat({ ton: "ok", textes: [P.envoi.encours(i + 1, fichiers.length)] });
        const parti = await fetch(o.depots[i].url, { method: "PUT", body: x, headers: { "content-type": x.type } }).then((r) => r.ok, () => false);
        const r = parti ? await confirmerEnvoi(o.depots[i].id, legende, true) : { erreur: "photo_absente" as const };
        if ("erreur" in r) manques.push(`${P.envoi.echec(x.name)} ${R.erreurs[r.erreur]}`);
      }
      const n = fichiers.length - manques.length;
      setEtat({ ton: manques.length ? "erreur" : "ok", textes: [...(n ? [P.envoi.fait(n)] : []), ...manques] });
      if (n) router.refresh();
      if (!manques.length) f.reset();
    } catch {
      setEtat({ ton: "erreur", textes: [R.erreurs.reseau] });
    } finally {
      setOccupe(false);
    }
  };
  return (
    <form className="reg-form" onSubmit={(e) => void envoyer(e)} noValidate>
      <p className="aide">{P.envoi.texte}</p>
      <div className="champs">
        <div className="champ large"><label htmlFor={`${uid}-p`}>{P.envoi.choisir}</label><input id={`${uid}-p`} name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple /></div>
        <div className="champ"><label htmlFor={`${uid}-j`}>{P.envoi.jour}</label><input id={`${uid}-j`} name="jour" type="date" /></div>
        <div className="champ"><label htmlFor={`${uid}-l`}>{P.envoi.lieu}</label><select id={`${uid}-l`} name="lieu" defaultValue=""><option value="">{P.sansLieu}</option>{lieux.map(([k, nom]) => <option key={k} value={k}>{nom}</option>)}</select></div>
        <div className="champ large"><label htmlFor={`${uid}-m`}>{P.envoi.mot}</label><input id={`${uid}-m`} name="mot" type="text" maxLength={140} /></div>
      </div>
      <label><input name="accord" type="checkbox" value="oui" /> <span>{P.envoi.accord}</span></label>
      <div className="reg-pied"><button type="submit" className="bouton" aria-busy={occupe} disabled={occupe}>{occupe ? R.envoi : P.envoi.envoyer}</button></div>
      <div className="reg-retour" role={etat?.ton === "erreur" ? "alert" : "status"} data-ton={etat?.ton}>{etat?.textes.map((t) => <p key={t}>{t}</p>)}</div>
    </form>
  );
}
