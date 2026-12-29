import type { Langue } from "@/lib/langue";

// Noms de pays en créole haïtien et en créole guadeloupéen : les navigateurs ne les connaissent pas. Les autres pays gardent leur
// nom français. À faire relire par un locuteur.
export const PAYS_CREOLE: Partial<Record<Langue, Partial<Record<string, string>>>> = {
  HT: {
    AT: "Otrich", AU: "Ostrali", BE: "Bèljik", BF: "Bokinafaso", BJ: "Benen", BR: "Brezil", CA: "Kanada", CH: "Swis", CI: "Kòtdivwa", CM: "Kamewoun", CN: "Lachin", CO: "Kolonbi", CU: "Kiba",
    DE: "Almay", DO: "Repiblik Dominikèn", ES: "Espay", FR: "Frans", GA: "Gabon", GB: "Wayòm Ini", GF: "Giyàn franse", GH: "Gana", GP: "Gwadloup", HT: "Ayiti", IE: "Iland", IT: "Itali", JM: "Jamayik",
    JP: "Japon", MA: "Mawòk", ML: "Mali", MQ: "Matinik", MX: "Meksik", NE: "Nijè", NG: "Nijerya", NL: "Peyiba", PL: "Polòy", PT: "Pòtigal", SE: "Syèd", SN: "Senegal", TG: "Togo", US: "Etazini", VE: "Venezwela", ZA: "Afrik di Sid",
  },
  GCF: { BE: "Bèljik", BJ: "Bénen", BR: "Brézil", CA: "Kanada", CH: "Swis", DE: "Almay", ES: "Espay", FR: "Fwans", GF: "Giyàn", GH: "Gana", GP: "Gwadloup", HT: "Ayiti", IT: "Itali", MQ: "Matinik", NG: "Nijérya", SN: "Sénégal", TG: "Togo", US: "Étazini" },
};
