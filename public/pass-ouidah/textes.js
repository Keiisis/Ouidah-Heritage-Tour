// Textes de la page en 7 langues : ils viennent de l'admin (rubrique « Pass Ouidah : textes »), glissés dans la page par le serveur.
import { D } from "./site.js";
// Noms propres (spectacles, lieux, vodun) gardés tels quels partout. HT et GCF : à faire relire par un locuteur.
export const LANGUES = { FR: "Français", EN: "English", ES: "Español", DE: "Deutsch", PT: "Português", HT: "Kreyòl ayisyen", GCF: "Kréyòl gwadloupéyen" };
export const HTML = { FR: "fr", EN: "en", ES: "es", DE: "de", PT: "pt", HT: "ht", GCF: "gcf" };
const JOURS = { HT: ["dimanch", "lendi", "madi", "mèkredi", "jedi", "vandredi", "samdi"], GCF: ["dimanch", "lendi", "mawdi", "mèwkrédi", "jédi", "vandrèdi", "sanmdi"] };
const semaine = {};
export const jourSemaine = (l, d) => { const j = new Date(Date.UTC(D.annee, 0, d)); return JOURS[l]?.[j.getUTCDay()] || (semaine[l] ||= new Intl.DateTimeFormat(HTML[l], { weekday: "long", timeZone: "UTC" })).format(j); };
export const T = D.textes;
