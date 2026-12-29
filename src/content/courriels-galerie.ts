// E-mails de la galerie « Ouidah vue par vous », gabarit « la lettre illustrée » : la photo est en ligne ; la photo est l'image
// du jour. Modifiables dans l'admin (Traductions). {date} : le jour de l'image ; {miennes} : nom de la rubrique « Mes photos »
// de la page. HT et GCF : à faire relire par un locuteur.
import type { Langue } from "@/lib/langue";

type Texte = { sujet: string; avant: string; trait: string; textes: string[]; bouton: string };
export type CourrielsGalerie = { enLigne: Texte; image: Texte; imageDatee: { sujet: string; avant: string }; alt: string; raison: string };

export const textesCourriels: Record<Langue, CourrielsGalerie> = {
  FR: {
    enLigne: {
      sujet: "Votre photo de Ouidah est en ligne",
      avant: "votre photo de Ouidah est",
      trait: "en ligne",
      textes: ["Elle a rejoint la grande image de Ouidah, celle que forment ensemble les photos des visiteurs. Le bouton ouvre la page sur la vôtre.", "Elle reste à vous : la rubrique « {miennes} », sur la même page, permet de la retirer quand vous voulez."],
      bouton: "Voir ma photo",
    },
    image: {
      sujet: "Aujourd’hui, toutes les photos de Ouidah dessinent la vôtre",
      avant: "aujourd’hui, toutes les photos de Ouidah",
      trait: "dessinent la vôtre",
      textes: ["Notre équipe a choisi votre regard pour l’image du {date}. Les photos des autres visiteurs se sont rassemblées, et de loin, c’est votre photo que l’on voit.", "Ouvrez-la avec quelqu’un que vous aimez, et racontez-lui ce moment."],
      bouton: "Voir l’image",
    },
    imageDatee: { sujet: "Le {date}, toutes les photos de Ouidah dessinent la vôtre", avant: "le {date}, toutes les photos de Ouidah" },
    alt: "La photo que vous avez partagée",
    raison: "Vous recevez cet e-mail parce que vous avez partagé une photo dans la galerie « Ouidah vue par vous ».",
  },
  EN: {
    enLigne: {
      sujet: "Your photo of Ouidah is online",
      avant: "your photo of Ouidah is",
      trait: "online",
      textes: ["It has joined the great picture of Ouidah, the one that visitors’ photos form together. The button opens the page on yours.", "It stays yours: the “{miennes}” section, on the same page, lets you remove it whenever you like."],
      bouton: "See my photo",
    },
    image: {
      sujet: "Today, every photo of Ouidah comes together to draw yours",
      avant: "today, every photo of Ouidah comes together",
      trait: "to draw yours",
      textes: ["Our team chose your view for the picture of {date}. The other visitors’ photos have gathered, and from a distance yours is the one you see.", "Open it with someone you love, and tell them about that moment."],
      bouton: "See the picture",
    },
    imageDatee: { sujet: "For {date}, every photo of Ouidah comes together to draw yours", avant: "for {date}, every photo of Ouidah comes together" },
    alt: "The photo you shared",
    raison: "You are receiving this email because you shared a photo in the “Ouidah through your eyes” gallery.",
  },
  ES: {
    enLigne: {
      sujet: "Su foto de Ouidah ya está en línea",
      avant: "su foto de Ouidah ya está",
      trait: "en línea",
      textes: ["Se ha unido a la gran imagen de Ouidah, la que forman juntas las fotos de los visitantes. El botón abre la página en la suya.", "Sigue siendo suya: el apartado «{miennes}», en la misma página, le permite retirarla cuando quiera."],
      bouton: "Ver mi foto",
    },
    image: {
      sujet: "Hoy, todas las fotos de Ouidah dibujan la suya",
      avant: "hoy, todas las fotos de Ouidah",
      trait: "dibujan la suya",
      textes: ["Nuestro equipo ha elegido su mirada para la imagen del {date}. Las fotos de los demás visitantes se han reunido y, de lejos, la que se ve es la suya.", "Ábrala con alguien a quien quiera y cuéntele ese momento."],
      bouton: "Ver la imagen",
    },
    imageDatee: { sujet: "El {date}, todas las fotos de Ouidah dibujan la suya", avant: "el {date}, todas las fotos de Ouidah" },
    alt: "La foto que ha compartido",
    raison: "Recibe este correo porque ha compartido una foto en la galería «Ouidah a través de sus ojos».",
  },
  DE: {
    enLigne: {
      sujet: "Ihr Foto von Ouidah ist online",
      avant: "Ihr Foto von Ouidah ist",
      trait: "online",
      textes: ["Es gehört jetzt zum großen Bild von Ouidah, das die Fotos der Besucher gemeinsam ergeben. Die Schaltfläche öffnet die Seite bei Ihrem Foto.", "Es bleibt Ihres: Unter „{miennes}“ auf derselben Seite können Sie es jederzeit entfernen."],
      bouton: "Mein Foto ansehen",
    },
    image: {
      sujet: "Heute zeichnen alle Fotos von Ouidah Ihres",
      avant: "heute zeichnen alle Fotos von Ouidah",
      trait: "Ihr Foto",
      textes: ["Unser Team hat Ihren Blick für das Bild vom {date} gewählt. Die Fotos der anderen Besucher haben sich versammelt, und von Weitem sieht man Ihres.", "Öffnen Sie es mit einem Menschen, den Sie lieben, und erzählen Sie von diesem Moment."],
      bouton: "Das Bild ansehen",
    },
    imageDatee: { sujet: "Am {date} zeichnen alle Fotos von Ouidah Ihres", avant: "am {date} zeichnen alle Fotos von Ouidah" },
    alt: "Das Foto, das Sie geteilt haben",
    raison: "Sie erhalten diese E-Mail, weil Sie ein Foto in der Galerie „Ouidah mit Ihren Augen“ geteilt haben.",
  },
  PT: {
    enLigne: {
      sujet: "A sua fotografia de Ouidah está em linha",
      avant: "a sua fotografia de Ouidah está",
      trait: "em linha",
      textes: ["Juntou-se à grande imagem de Ouidah, a que as fotografias dos visitantes formam em conjunto. O botão abre a página na sua.", "Continua a ser sua: a rubrica «{miennes}», na mesma página, permite retirá-la quando quiser."],
      bouton: "Ver a minha fotografia",
    },
    image: {
      sujet: "Hoje, todas as fotografias de Ouidah desenham a sua",
      avant: "hoje, todas as fotografias de Ouidah",
      trait: "desenham a sua",
      textes: ["A nossa equipa escolheu o seu olhar para a imagem de {date}. As fotografias dos outros visitantes juntaram-se e, de longe, é a sua que se vê.", "Abra-a com alguém de quem gosta e conte-lhe esse momento."],
      bouton: "Ver a imagem",
    },
    imageDatee: { sujet: "Em {date}, todas as fotografias de Ouidah desenham a sua", avant: "em {date}, todas as fotografias de Ouidah" },
    alt: "A fotografia que partilhou",
    raison: "Recebe este e-mail porque partilhou uma fotografia na galeria «Ouidah pelos seus olhos».",
  },
  HT: {
    enLigne: {
      sujet: "Foto Ouidah ou a sou entènèt",
      avant: "foto Ouidah ou a",
      trait: "sou entènèt",
      textes: ["Li antre nan gwo imaj Ouidah a, sa foto vizitè yo fòme ansanm. Bouton an louvri paj la sou pa w la.", "Li rete pa w : seksyon « {miennes} », sou menm paj la, pèmèt ou retire l lè ou vle."],
      bouton: "Wè foto mwen",
    },
    image: {
      sujet: "Jodi a, tout foto Ouidah yo desine pa w la",
      avant: "jodi a, tout foto Ouidah yo",
      trait: "desine pa w la",
      textes: ["Ekip nou an chwazi foto ou pou imaj {date}. Foto lòt vizitè yo rasanble, epi lè w gade de lwen, se pa w la ou wè.", "Louvri l ak yon moun ou renmen, epi rakonte l moman sa a."],
      bouton: "Wè imaj la",
    },
    imageDatee: { sujet: "Pou {date}, tout foto Ouidah yo desine pa w la", avant: "pou {date}, tout foto Ouidah yo" },
    alt: "Foto ou te pataje a",
    raison: "Ou resevwa imel sa a paske ou te pataje yon foto nan galri « Ouidah nan je ou ».",
  },
  GCF: {
    enLigne: {
      sujet: "Foto Ouidah a-w anlign",
      avant: "foto Ouidah a-w",
      trait: "anlign",
      textes: ["I antré an gran imaj a Ouidah, tala foto a sé vizitè-la ka fòmé ansanm. Bouton-la ka ouvè paj-la asi ta-w.", "I ka rété ta-w : an « {miennes} », asi menm paj-la, ou pé rétiré-y lè ou vlé."],
      bouton: "Vwè foto an mwen",
    },
    image: {
      sujet: "Jòdi-la, tout foto a Ouidah ka désiné ta-w",
      avant: "jòdi-la, tout foto a Ouidah",
      trait: "ka désiné ta-w",
      textes: ["Lékip an nou chwazi foto a-w pou imaj a {date}. Foto a sé lòt vizitè-la sanblé, é lè ou ka gadé dè lwen, sé ta-w ou ka vwè.", "Ouvè-y èvè on moun ou enmé, é rakonté-y moman-lasa."],
      bouton: "Vwè imaj-la",
    },
    imageDatee: { sujet: "Pou {date}, tout foto a Ouidah ka désiné ta-w", avant: "pou {date}, tout foto a Ouidah" },
    alt: "Foto-la ou pataché-la",
    raison: "Ou ka risivwè imèl-lasa paskè ou pataché on foto an galri « Ouidah an zyé a-w ».",
  },
};
