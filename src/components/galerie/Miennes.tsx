"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { TextesGalerie } from "@/content/galerie";
import { Icon } from "@/components/ui/Icon";
import { demander, lirePass, type Mienne } from "./donnees";
import type { Dire } from "./Mur";
import { Relire } from "./Toutes";

// « Mes photos » : ce que chacun a confié, où cela en est, et le retrait, définitif, en deux gestes.
async function charger() {
  const pass = lirePass(), r = pass && (await demander<{ photos?: Mienne[] }>({ type: "miennes", jeton: pass.jeton }));
  return r?.corps.photos ?? "erreur";
}

export function Miennes({ T, dire, fermer, retiree }: { T: TextesGalerie; dire: Dire; fermer: () => void; retiree: (id: string) => void }) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const [photos, setPhotos] = useState<Mienne[] | "erreur" | null>(null), [demande, setDemande] = useState<string | null>(null);
  const T1 = T.miennes;
  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    void charger().then(setPhotos);
  }, []);
  const retirer = async (id: string) => {
    const pass = lirePass(), r = pass && (await demander({ type: "retirer", jeton: pass.jeton, id }));
    if (r?.statut !== 200 || !Array.isArray(photos)) return setPhotos("erreur");
    setPhotos(photos.map((p) => (p.id === id ? { ...p, etat: "retiree", url: null } : p)));
    setDemande(null);
    retiree(id);
  };
  return (
    <dialog ref={dialogue} className="ga-feuille" aria-labelledby="ga-miennes" onClose={fermer}>
      <div className="ga-feuille-tete">
        <h2 id="ga-miennes">{T1.titre}</h2>
        <button type="button" className="ga-rond is-encre" aria-label={T.depot.fermer} onClick={() => dialogue.current?.close()}>
          <Icon name="close" />
        </button>
      </div>
      {photos === "erreur" ? (
        <div className="ga-miennes-panne">
          <p role="status">{T.panne}</p>
          <Relire T={T} relire={() => charger().then(setPhotos)} />
        </div>
      ) : photos?.length === 0 ? (
        <p className="ga-miennes-aucune">{T1.aucune}</p>
      ) : (
        <ul className="ga-miennes" aria-busy={!photos}>
          {photos?.map((p) => (
            <li key={p.id}>
              <Image src={p.url ?? `data:image/webp;base64,${p.v}`} alt="" width={p.w} height={p.h} unoptimized style={{ backgroundImage: `url(data:image/webp;base64,${p.v})` }} />
              <div>
                <p className="ga-miennes-etat">{T1[p.etat]}</p>
                {dire.ou(p.l, p.j).map((x) => <p key={x}>{x}</p>)}
                {p.grande ? <p>{T1.image.replace("{date}", dire.date(p.grande))}</p> : null}
                {p.etat === "retiree" ? null : demande === p.id ? (
                  <div className="ga-miennes-oui">
                    <p>{T1.confirmer}</p>
                    <button type="button" className="ga-lien" onClick={() => void retirer(p.id)}>{T1.oui}</button>
                    <button type="button" className="ga-lien" onClick={() => setDemande(null)}>{T1.non}</button>
                  </div>
                ) : (
                  <button type="button" className="ga-lien" onClick={() => setDemande(p.id)}>{T1.retirer}</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </dialog>
  );
}
