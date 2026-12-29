import type { LieuPhoto } from "@/content/galerie";
import { lireContenu } from "@/lib/contenu";
import { languePage } from "@/lib/serveur/contenu-page";
import { Mur } from "./Mur";
import "./galerie.css";

// Page « Ouidah vue par vous » : une grande image de Ouidah, dessinée par les photos des visiteurs (Mur), toutes les photos,
// puis ce que deviennent celles qu'on confie. Textes : content/galerie.ts ; jours et images : programme du pass.
const REPERES: Record<string, LieuPhoto> = {
  "place-maro": "maro", "esplanade-du-fort-francais": "fort", "foret-sacree-de-kpasse": "kpasse", "temple-des-pythons": "pythons",
  "basilique-de-l-immaculee-conception-de-ouidah": "basilique", "porte-du-non-retour": "porte",
};

export async function Galerie() {
  const [langue, textes, programme, reglages, releve] = await Promise.all([languePage(), lireContenu("galerie.textesGalerie"), lireContenu("pass-ouidah.passProgramme"), lireContenu("pass-ouidah.passReglages"), lireContenu("lieux-ouidah")]);
  const lu = textes[langue];
  // « ; : ? ! » ne passent jamais seuls à la ligne, même tapés avec une espace ordinaire dans l'admin ; « vê-la », « foto-la », « e-mail » ne se coupent pas
  const T: typeof lu = JSON.parse(JSON.stringify(lu).replace(/(\S) (?=[;:!?»])/g, "$1\u00a0").replace(/« /g, "«\u00a0").replace(/(\S)-(?=(\p{L}{1,3}|mail)(?!\p{L}))/gu, "$1\u2060-\u2060"));
  const jours = programme.map((j) => ({ jour: j.jour, date: `${reglages.annee}-01-${String(j.jour).padStart(2, "0")}`, photo: j.photo }));
  const reperes = releve.lieux.flatMap((l) => (REPERES[l.slug] ? { lieu: REPERES[l.slug], coords: [l.coords[0], l.coords[1]] as [number, number] } : []));
  return (
    <div className="ga">
      <Mur T={T} jours={jours} reperes={reperes} />
      <section className="ga-regles" aria-labelledby="ga-regles">
        <div className="container-oht ga-regles-grille">
          <h2 id="ga-regles">{T.regles.titre}</h2>
          <ul>
            {T.regles.lignes.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
