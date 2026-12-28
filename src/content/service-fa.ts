// Page « Consultation du Fa » (/consultation-du-fa), service payant de la conciergerie. Tout le texte, les prix et les images
// se modifient dans l'admin (rubrique Conciergerie). Prix null = « Prix sur demande » : aucun montant n'est inventé.
// Le nom du service reste « Consultation du Fa » ; la rencontre avec le Pape du Vodoun est précisée dedans.
// Faits, sources et formulations à éviter : dossier Service-Fa du projet (jamais affiché, jamais publié).

/** Les seize figures, de haut en bas : 1 = un trait, 2 = deux traits. Leur rang sert aussi à la poudre (poudre.ts). */
export const FIGURES = [
  { id: "gbe", traits: [1, 1, 1, 1] },
  { id: "yeku", traits: [2, 2, 2, 2] },
  { id: "woli", traits: [2, 1, 1, 2] },
  { id: "di", traits: [1, 2, 2, 1] },
  { id: "losso", traits: [1, 1, 2, 2] },
  { id: "wlin", traits: [2, 2, 1, 1] },
  { id: "abla", traits: [1, 2, 2, 2] },
  { id: "aklan", traits: [2, 2, 2, 1] },
  { id: "guda", traits: [1, 1, 1, 2] },
  { id: "sa", traits: [2, 1, 1, 1] },
  { id: "ka", traits: [2, 1, 2, 2] },
  { id: "trukpin", traits: [2, 2, 1, 2] },
  { id: "tula", traits: [1, 2, 1, 1] },
  { id: "lete", traits: [1, 1, 2, 1] },
  { id: "tche", traits: [1, 2, 1, 2] },
  { id: "fu", traits: [2, 1, 2, 1] },
] as const;

export type FormuleFa = { id: string; nom: string; texte: string; prix: number | null; unite: string | null; comprend: string | null };
export type SigneAnnee = { annee: number; nom: string; droite: string; gauche: string };

export const serviceFa = {
  metaTitre: "Consultation du Fa à Ouidah — Ouidah Heritage Tour",
  metaDescription: "À Ouidah, un prêtre du Fa trace dans la poudre le signe qui répond à votre question. Rencontre avec le Pape du Vodoun sur demande.",
  choix: {
    titre: "Quelle rencontre choisissez-vous ?",
    texte: "Une rencontre, ou plusieurs : elles rejoignent votre voyage.",
    formules: [
      { id: "consultation", nom: "Consultation du Fa", texte: "Votre question, votre signe, et ce qu'il raconte.", prix: null, unite: null, comprend: null },
      { id: "pretre", nom: "Rencontre avec un prêtre du Fa", texte: "Une conversation sur son plateau, ses signes et son métier, sans consultation.", prix: null, unite: null, comprend: null },
      { id: "pape", nom: "Rencontre avec le Pape du Vodoun", texte: "Le Daagbo Hounon, chef suprême du vodun à Ouidah. Nous demandons l'audience ; elle dépend de son accord.", prix: null, unite: null, comprend: null },
    ] as FormuleFa[],
    surDemande: "Prix sur demande",
    aPartir: "À partir de {prix}",
    bouton: "Demander mon rendez-vous",
    note: "Rien à payer maintenant. Nous vous répondons sous 24\u00a0heures avec les dates possibles et le prix.",
  },
  plateau: { src: "/fa/plateau-1500.webp", alt: "Un plateau de Fa en bois sculpté de visages, rempli de poudre" },
  ouverture: {
    titre: "Consultation du Fa",
    texte: "Vous arrivez avec une question. À Ouidah, un prêtre du Fa lit le signe qui lui répond, tracé dans la poudre.",
    pape: "Vous pouvez aussi demander à rencontrer le Pape du Vodoun.",
    bouton: "Choisir ma rencontre",
  },
  geste: {
    titre: "Un signe naît sous ses doigts.",
    texte: "Seize noix de palme passent d'une main à l'autre. S'il en reste une, il trace deux traits. S'il en reste deux, un seul.",
  },
  tofa: {
    titre: "Chaque année, le Bénin reçoit le sien.",
    texte: "Il est révélé en public à Ouidah, pendant les Vodun Days. Voici les derniers.",
    label: "Signe de l'année",
    annees: [
      { annee: 2026, nom: "Losso Sa", droite: "losso", gauche: "sa" },
      { annee: 2025, nom: "Fu Yeku", droite: "fu", gauche: "yeku" },
      { annee: 2024, nom: "Sa Aklan", droite: "sa", gauche: "aklan" },
    ] as SigneAnnee[],
  },
  signes: {
    titre: "256 signes, et leurs récits.",
    texte: "Seize signes mères se combinent deux à deux. Chacun porte ses devises, ses légendes et ses chants : le prêtre vous dit ceux du signe qui est sorti.",
  },
  question: {
    titre: "Le vôtre se reçoit à Ouidah.",
    texte: "Écrivez votre question du bout du doigt. La poudre se referme : personne ne la lira.",
  },
  heritage: {
    titre: "Ce plateau a un aîné.",
    texte: "Son modèle appartenait à Guèdègbé, le devin du roi Béhanzin. Il est conservé à Paris, au musée du quai Branly. La réplique a été sculptée à Porto-Novo, pour servir à nouveau.",
    photo: { src: "/fa/plateau-guedegbe.webp", alt: "Cinq visages sculptés sur le bord du plateau de Guèdègbé, éclairés dans le noir" },
  },
  rencontre: {
    titre: "Un rendez-vous, du premier mot au dernier chant.",
    etapes: [
      { titre: "Vous confiez votre question.", texte: "À voix basse, à une graine et à une pièce. Le prêtre ne vous la demande pas : dans l'usage, il l'ignore." },
      { titre: "Il interroge le Fa.", texte: "Avec les noix de palme, ou avec un chapelet de demi-graines qu'il laisse tomber devant lui." },
      { titre: "Il nomme votre signe.", texte: "Les traits s'inscrivent de droite à gauche. Viennent ensuite les devises, les légendes et les chants du signe." },
      { titre: "Il vous répond.", texte: "Il peut conseiller une prière, des feuilles, une offrande, parfois un sacrifice. Vous restez libre de la suite." },
    ],
    film: { src: "/fa/noix-1930.webp", alt: "Les mains d'un prêtre du Fa battent les noix de palme au-dessus du plateau" },
    filmLegende: "Les noix de palme, filmées près de Porto-Novo en 1930",
    photo: { src: "/fa/gestes-plateau.webp", alt: "Un prêtre du Fa au-dessus d'un plateau où des signes sont tracés dans la poudre" },
    photoLegende: "Les signes dans la poudre, au Bénin, en 2025",
    pause: "Mettre le film en pause",
    lecture: "Lire le film",
  },
  conseils: {
    titre: "Avant de venir",
    questions: [
      { question: "Dois-je dire ma question à voix haute ?", reponse: "Non. Vous la gardez pour vous. Rien ne vous empêche d'en parler ensuite avec le prêtre." },
      { question: "Le Fa remplace-t-il un médecin ou un avocat ?", reponse: "Non. C'est une parole spirituelle. Nous ne promettons aucun résultat." },
      { question: "Faut-il pratiquer le vodun ?", reponse: "Non. Venez avec votre question et votre respect." },
      { question: "Qui est le Pape du Vodoun ?", reponse: "C'est le surnom que la presse donne au Daagbo Hounon, chef suprême du vodun à Ouidah. Nous demandons l'audience pour vous ; elle dépend de son accord." },
      { question: "Le prêtre va-t-il me demander une offrande ?", reponse: "Il peut en conseiller une, comme une prière ou parfois un sacrifice. Vous êtes libre d'accepter ou non." },
      { question: "Puis-je prendre des photos ?", reponse: "Seulement si le prêtre vous y invite. Demandez avant de commencer." },
      { question: "Comment s'habiller ?", reponse: "Épaules et genoux couverts. On retire ses chaussures là où le prêtre le demande." },
    ],
  },
};
export type ServiceFa = typeof serviceFa;
