import Image from "next/image";
import { FIGURES } from "@/content/service-fa";
import { lireContenuPage } from "@/lib/serveur/contenu-page";
import { ChoixFa, PrixDepart } from "./ChoixFa";
import { FilmFa } from "./FilmFa";
import { SceneFa } from "./SceneFa";
import "./consultation-fa.css";

// Page « Consultation du Fa » : le vrai plateau occupe l'écran et sa poudre suit la lecture (SceneFa), puis le plateau
// royal, le déroulé d'un rendez-vous, les conseils et le choix de la rencontre. Tout le texte vient de content/service-fa.ts.
export async function ConsultationFa() {
  const lu = await lireContenuPage("service-fa.serviceFa");
  // « ; : ? ! » ne passent jamais seuls à la ligne, même tapés avec une espace ordinaire dans l'admin
  const T: typeof lu = JSON.parse(JSON.stringify(lu).replace(/(\S) (?=[;:!?»])/g, "$1\u00a0").replace(/« /g, "«\u00a0"));
  const { heritage, rencontre, conseils } = T;
  const figures = FIGURES.map((f) => ({ id: f.id, traits: [...f.traits] }));
  return (
    <div className="fa">
      <SceneFa T={T} figures={figures} prix={<PrixDepart T={T.choix} />} />

      <section className="fa-heritage on-dark" aria-labelledby="fa-heritage">
        <div className="fa-heritage-photo">
          <Image src={heritage.photo.src} alt={heritage.photo.alt} fill sizes="100vw" />
        </div>
        <div className="fa-heritage-texte container-oht">
          <h2 id="fa-heritage">{heritage.titre}</h2>
          <p>{heritage.texte}</p>
        </div>
      </section>

      <section className="fa-rencontre" aria-labelledby="fa-rencontre">
        <div className="container-oht fa-rencontre-grille">
          <h2 id="fa-rencontre">{rencontre.titre}</h2>
          <FilmFa T={rencontre} />
          <ol className="fa-etapes">
            {rencontre.etapes.map((e) => (
              <li key={e.titre}>
                <h3>{e.titre}</h3>
                <p>{e.texte}</p>
              </li>
            ))}
          </ol>
          <figure className="fa-gestes">
            <Image src={rencontre.photo.src} alt={rencontre.photo.alt} width={1200} height={900} sizes="(min-width: 1024px) 42vw, 100vw" />
            <figcaption>{rencontre.photoLegende}</figcaption>
          </figure>
        </div>
      </section>

      <section className="fa-usages" aria-labelledby="fa-usages">
        <div className="container-oht fa-usages-grille">
          <h2 id="fa-usages">{conseils.titre}</h2>
          <div>
            {conseils.questions.map((q) => (
              <details key={q.question}>
                <summary>{q.question}</summary>
                <p>{q.reponse}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <ChoixFa T={T.choix} plateau={T.plateau} figures={figures} />
    </div>
  );
}
