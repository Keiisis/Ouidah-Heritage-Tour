import { FONDS, type Photo, PHOTOS_FONDS } from "./donnees";
import { creerMosaique, type Foyer, type Rect } from "./moteur";

// La scène : elle naît dans une photo, recule jusqu'à la grande image, puis une photo après l'autre se lève de sa case, se
// montre entière et y retourne. Elle change d'image, accueille les photos qui arrivent et plonge dans celle qu'on touche.
// React n'en connaît que les verbes rendus en bas.
const PLACES = 720, LEVER_MS = 900, REGARD_MS = 2600, REPOS_MS = 420, TOUR = 24; // TOUR : photos différentes montrées par visite, pour les forfaits et le réseau
const POSE = "cubic-bezier(.2,.9,.2,1)", RETOUR = "cubic-bezier(.6,0,.3,1)";
/** Une image à dessiner et son point sujet. */
export type Grande = { url: string; foyer: Foyer };
type Boite = { x: number; y: number; l: number; h: number }; // centre et taille, repère de la scène
export type Cadre = { cx: number; cy: number; w: number; h: number };
const borne = (x: number) => Math.min(1, Math.max(0, x));

/** Pose une photo du DOM exactement sur sa tuile : carrée quand elle est petite, entière à sa taille finale. */
export function poser(boite: HTMLElement, fin: Cadre, r: Rect) {
  const s = Math.min(fin.w, fin.h), e = r.l / s, ferme = 1 - borne((e - 0.3) / 0.7);
  boite.style.transform = `translate(${r.x + r.l / 2 - fin.cx}px, ${r.y + r.l / 2 - fin.cy}px) scale(${e})`;
  boite.style.clipPath = `inset(${((fin.h - s) / 2) * ferme}px ${((fin.w - s) / 2) * ferme}px)`;
  boite.style.opacity = String(borne((r.l - 50) / 130));
}
export const libre = (boite: HTMLElement) => ["transform", "clip-path", "opacity"].forEach((p) => boite.style.removeProperty(p));

const bitmap = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return createImageBitmap(await r.blob());
};
const vignette = (v: string) => createImageBitmap(new Blob([Uint8Array.from(atob(v), (c) => c.charCodeAt(0))], { type: "image/webp" }));

type Options = {
  hote: HTMLElement; naissance: HTMLImageElement; nom: HTMLElement; arrivee: HTMLElement; texte: HTMLElement;
  nommer: (p: Photo) => string; toucher: (p: Photo, k: number) => void; jourSuivant: () => Promise<void>; glisser: (d: 1 | -1) => void; perdue: () => void;
};
export type Scene = NonNullable<ReturnType<typeof monterScene>>;

export function monterScene(o: Options) {
  const toile = document.createElement("canvas");
  toile.className = "ga-toile";
  toile.setAttribute("aria-hidden", "true");
  let vivante = true;
  const m = creerMosaique(toile, { capacite: PLACES, perdu: () => {
    void arreter();
    toile.remove();
    o.perdue();
  } });
  if (!m) return null;
  o.hote.prepend(toile);
  const portrait = document.createElement("img"), legende = o.arrivee.querySelector("figcaption"); // la photo levée et son nom
  portrait.alt = "";
  o.arrivee.prepend(portrait);

  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches, debutVisiteurs = FONDS.tuiles.length;
  const parCouche: Photo[] = FONDS.tuiles.map(([n]) => PHOTOS_FONDS[n]), couches = new Map<string, number>(); // id → couche d'un visiteur
  let taille = { l: 0, h: 0 }, promenade = 0, enPause = calme, ouverte = false, plongee = false, visible = true, reprise: ReturnType<typeof setTimeout> | undefined, demande = 0;
  let levee: { p: Photo; k: number; b: Boite } | null = null; // la photo sortie de sa case

  const tailler = () => {
    const l = o.hote.clientWidth, h = toile.clientHeight || o.hote.clientHeight;
    if (l === taille.l && Math.abs(h - taille.h) < 2) return;
    taille = { l, h };
    viser();
    m.tailler(l, h, l < 640 ? 15 : l < 1100 ? 18 : 21, Math.min(2, devicePixelRatio || 1));
  };
  const mesure = new ResizeObserver(tailler);
  mesure.observe(toile);
  const veiller = () => {
    const oui = visible && !document.hidden;
    m.montrer(oui);
    if (!ouverte || plongee) return;
    if (!oui) void arreter();
    else if (!enPause) reprendre(900);
  };
  const vue = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    veiller();
  });
  vue.observe(o.hote);
  document.addEventListener("visibilitychange", veiller);

  const enScene = () => o.hote.getBoundingClientRect(), photoEn = (k: number): Photo | undefined => parCouche[m.coucheDe(k)];
  /** Partie de l'image laissée libre par le texte : les photos s'y lèvent, le sujet de la grande image s'y pose. */
  const zone = () => {
    const h = enScene(), t = o.texte.getBoundingClientRect(), droite = t.right - h.left;
    const cote = droite < taille.l * 0.62; // texte à gauche (ordinateur, téléphone couché) ou en bas
    const bas = (cote ? (o.texte.nextElementSibling?.getBoundingClientRect().top ?? h.bottom) : t.top) - h.top;
    return { cote, x0: cote ? droite + 24 : 16, x1: taille.l - (cote ? 40 : 16), y0: 84, y1: bas - 12 };
  };
  /** Très petit écran ou téléphone couché : une photo levée couvrirait le sujet, la grande image reste seule. */
  const assezHaut = () => {
    const z = zone();
    return z.y1 - z.y0 > (z.cote ? 200 : 120);
  };
  const viser = () => {
    const z = zone(), { l, h } = taille;
    m.viser(z.cote ? { x0: 0.3, x1: 1, y1: 1, x: (z.x0 + z.x1) / 2 / l, y: 0.42 } : { x0: 0, x1: 1, y1: Math.min(1, (z.y1 + 100) / h), x: 0.5, y: (z.y0 + (z.y1 - z.y0) * 0.36) / h });
  };

  /** Point sujet à l'écran, lu par les tests du cadrage. */
  const noterSujet = () => {
    const s = m.sujet();
    if (s) toile.dataset.sujet = `${Math.round(s.x)},${Math.round(s.y)}`;
  };

  // --- une photo sort de sa case, se montre entière avec son nom, puis y retourne
  /** Place d'une photo levée : en bas de la partie libre, du côté que le sujet laisse (sinon en face de sa case), à côté de lui ou au-dessous, jamais dessus. */
  const placer = (p: Photo, k: number, fort = 1): Boite => {
    const z = zone(), milieu = (z.x0 + z.x1) / 2, sujet = m.sujet() ?? { x: milieu, y: z.y0 }, large = z.x1 - z.x0, ratio = p.w / p.h, marge = 56, ecart = sujet.x - milieu;
    const gauche = (Math.abs(ecart) > large * 0.06 ? ecart : m.centre(k).x - milieu) > 0;
    const aire = Math.min(300, large * 0.48, (z.y1 - z.y0) * 0.8) * fort, aCote = (gauche ? sujet.x - z.x0 : z.x1 - sujet.x) - marge, dessous = (z.y1 - sujet.y - marge) * ratio;
    const l = Math.min(aire * Math.sqrt(ratio), (z.y1 - z.y0) * ratio, large - 150 /* place de son nom */, aCote > large * 0.4 ? aCote : Math.max(aCote, dessous)), h = l / ratio;
    return { x: gauche ? z.x0 + l / 2 : z.x1 - l / 2, y: z.y1 - h / 2, l, h };
  };
  /** Sa propre photo : en grand, au milieu, devant tout le reste. */
  const auCentre = (p: Photo): Boite => {
    const z = zone(), ratio = p.w / p.h, l = Math.min(taille.l * 0.8, 520, taille.h * 0.6 * ratio);
    return { x: z.cote ? (z.x0 + z.x1) / 2 : taille.l / 2, y: taille.h * 0.45, l, h: l / ratio };
  };
  const vers = (b: Boite, x: number, y: number, l: number) => `translate(${x - b.x}px, ${y - b.y}px) scale(${l / Math.min(b.l, b.h)})`;
  const enCase = (b: Boite, k: number) => {
    const c = m.centre(k);
    return vers(b, c.x, c.y, m.cote());
  };
  const jouer = (de: Keyframe, a: Keyframe, duration: number, easing: string) => {
    o.arrivee.getAnimations().forEach((x) => x.cancel());
    return o.arrivee.animate([de, a], { duration, easing, fill: "forwards" }).finished.catch(() => {});
  };
  /** La photo est arrivée sur le téléphone : elle peut se lever sans trou blanc. */
  const prete = async (p: Photo) => {
    const i = new Image();
    i.src = p.petite;
    return i.decode().then(() => true, () => false);
  };
  const lever = async (p: Photo, k: number, b: Boite, de: Keyframe = { transform: enCase(b, k) }, nommee = true) => {
    const [nom, mot] = legende?.children ?? [];
    if (!nom || !mot) return;
    portrait.src = p.petite;
    nom.textContent = nommee ? o.nommer(p) : "";
    mot.textContent = nommee ? p.m : "";
    const z = zone(), gauche = b.x < (z.x0 + z.x1) / 2;
    Object.assign(o.arrivee.style, { width: `${b.l}px`, height: `${b.h}px`, left: `${b.x - b.l / 2}px`, top: `${b.y - b.h / 2}px` });
    o.arrivee.style.setProperty("--place", `${gauche ? z.x1 - b.x - b.l / 2 : b.x - b.l / 2 - z.x0}px`);
    o.arrivee.dataset.photo = p.id;
    o.arrivee.dataset.cote = gauche ? "gauche" : "droite";
    o.arrivee.hidden = false;
    const moi = (levee = { p, k, b });
    await jouer(de, { transform: "none", opacity: 1 }, LEVER_MS, POSE);
    if (levee === moi && nom.textContent) o.arrivee.dataset.nommee = "";
  };
  const redescendre = async (ms = 800) => {
    const l = levee;
    if (!l) return;
    levee = null;
    delete o.arrivee.dataset.nommee;
    await jouer({ transform: getComputedStyle(o.arrivee).transform }, { transform: enCase(l.b, l.k) }, ms, RETOUR);
    if (levee) return; // une autre s'est levée entre-temps
    o.arrivee.hidden = true;
    delete o.arrivee.dataset.photo;
    const c = m.centre(l.k);
    if (ms > 400) void m.fremir(c.x, c.y, 0.45);
  };

  // --- étiquette sur la case où une photo vient de se poser ; sans place au-dessus du texte, elle se tait
  const reperer = (k: number, texte: string) => {
    const c = m.centre(k), cote = m.cote(), z = zone();
    o.nom.textContent = texte;
    o.nom.hidden = !texte;
    if (c.y - cote / 2 - 12 - o.nom.offsetHeight < z.y0 - 8 || c.y + cote / 2 > z.y1 + 8) o.nom.hidden = true;
    const l = o.nom.offsetWidth / 2, x = Math.min(z.x1 - l, Math.max(z.x0 + l, c.x));
    o.nom.style.setProperty("--case", `${cote}px`);
    o.nom.style.setProperty("--ecart", `${c.x - x}px`);
    o.nom.style.transform = `translate(${x}px, ${c.y - cote / 2 - 12}px) translate(-50%, -100%)`;
  };

  // --- promenade automatique : quatre photos, puis l'image du jour suivant
  const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));
  /** Arrête la promenade ; la promesse attend que la photo levée ait regagné sa case. */
  function arreter(ms = 260) {
    promenade++;
    clearTimeout(reprise);
    clearTimeout(repos);
    o.nom.hidden = true;
    return redescendre(ms);
  }
  let tirage: number[] = [], rang = 0;
  const prochaine = () => {
    if (!assezHaut()) return -1;
    if (!tirage.length) {
      const visiteurs = [...couches.values()], liste = visiteurs.length > 3 ? visiteurs : parCouche.flatMap((p, c) => (o.nommer(p) && parCouche.indexOf(p) === c ? c : []));
      // au hasard, celles qui disent un mot un peu plus souvent
      tirage = liste.map((c) => ({ c, n: Math.random() - (parCouche[c].m ? 0.35 : 0) })).sort((a, b) => a.n - b.n).slice(0, TOUR).map((x) => x.c);
    }
    const z = zone();
    for (let essai = 0; essai < tirage.length; essai++) {
      const k = m.caseDe(tirage[rang++ % tirage.length], z.x0 + Math.random() * (z.x1 - z.x0), z.y0 + Math.random() * (z.y1 - z.y0)), c = m.centre(k);
      if (k >= 0 && c.x >= z.x0 && c.x <= z.x1 && c.y >= z.y0 && c.y <= z.y1) return k;
    }
    return -1;
  };
  async function promener() {
    const libre = arreter(), moi = promenade, encore = () => moi === promenade && vivante;
    await libre;
    if (enPause || !ouverte || plongee || !visible || document.hidden) return;
    while (encore()) {
      for (let i = 0; i < 4; i++) {
        const k = prochaine(), p = photoEn(k);
        const [la] = await Promise.all([p && prete(p), dormir(i ? 700 : 2000)]); // l'image d'abord, seule
        if (!encore()) return;
        if (!p || !la) continue;
        await lever(p, k, placer(p, k));
        if (encore()) await dormir(REGARD_MS + (p.m ? 1200 : 0));
        if (encore()) await redescendre();
        if (!encore()) return;
      }
      await dormir(1600);
      if (encore()) await o.jourSuivant();
    }
  }
  const reprendre = (ms: number) => {
    clearTimeout(reprise);
    reprise = setTimeout(promener, ms);
  };

  // --- pointeur : la souris soulève les tuiles, s'arrête et la photo se lève ; toucher plonge ; glisser change de jour
  const place = (e: PointerEvent) => {
    const r = enScene();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  let survol = -1, repos: ReturnType<typeof setTimeout> | undefined;
  const montrer = async (k: number) => {
    const libre = arreter(), moi = promenade, p = photoEn(k);
    await libre;
    if (p && assezHaut() && moi === promenade && (await prete(p)) && moi === promenade && !plongee) {
      await lever(p, k, placer(p, k));
      if (moi === promenade) await dormir(REGARD_MS * 2);
      if (moi === promenade) await redescendre();
    }
    if (moi === promenade && !enPause) reprendre(400);
  };
  let appui: { x: number; y: number; t: number; doigt: boolean } | null = null;
  const surMouvement = (e: PointerEvent) => {
    if (!ouverte || plongee || calme || e.pointerType !== "mouse") return;
    const { x, y } = place(e), k = m.caseEn(x, y);
    void m.survoler(x, y, 0.5);
    if (k === survol) return;
    survol = k;
    clearTimeout(repos);
    repos = setTimeout(() => void montrer(k), REPOS_MS);
  };
  const surAppui = (e: PointerEvent) => {
    if (e.button) return;
    appui = { ...place(e), t: performance.now(), doigt: e.pointerType !== "mouse" };
  };
  const surRelache = (e: PointerEvent) => {
    const a = appui, l = levee;
    appui = null;
    if (!a || !ouverte || plongee) return;
    const { x, y } = place(e), dx = x - a.x;
    if (a.doigt && Math.abs(dx) > 48 && Math.abs(dx) > 1.6 * Math.abs(y - a.y)) return o.glisser(dx < 0 ? 1 : -1);
    if (Math.hypot(dx, y - a.y) > 12 || performance.now() - a.t > 700) return;
    const sur = l && Math.abs(x - l.b.x) < l.b.l / 2 && Math.abs(y - l.b.y) < l.b.h / 2 + 20, k = sur ? l.k : m.caseEn(x, y), p = sur ? l.p : photoEn(k);
    if (p) o.toucher(p, k);
  };
  const surSortie = () => {
    appui = null;
    survol = -1;
    clearTimeout(repos);
    if (!calme) void m.survoler(0, 0, 0);
  };
  const oreilles: [string, (e: PointerEvent) => void][] = [["pointermove", surMouvement], ["pointerdown", surAppui], ["pointerup", surRelache], ["pointerleave", surSortie], ["pointercancel", surSortie]];
  for (const [n, f] of oreilles) toile.addEventListener(n, f as EventListener);

  /** Caméra de la tuile k jusqu'à la photo pleine (`sens` 1) ou retour (0) ; la photo du DOM reste posée sur la tuile. */
  const voyager = (boite: HTMLElement, fin: Cadre, k: number, sens: 0 | 1, ms: number) => {
    const h = enScene(), s = Math.min(fin.w, fin.h), cx = fin.cx - h.left, cy = fin.cy - h.top;
    const suivreTuile = (r: Rect) => poser(boite, fin, { x: r.x + h.left, y: r.y + h.top, l: r.l });
    if (sens) return m.cadrer(k, cx, cy, s, ms, suivreTuile);
    void m.cadrer(k, cx, cy, s, 0);
    return m.cadrer(k, cx, cy, 0, ms, suivreTuile);
  };

  const ecrireVisiteurs = async (photos: Photo[]) => {
    const neuves = photos.filter((p) => p.v && !couches.has(p.id));
    for (let i = 0; i < neuves.length; i += 24) {
      const lot = await Promise.all(neuves.slice(i, i + 24).map((p) => vignette(p.v).catch(() => null)));
      if (!vivante) return 0;
      lot.forEach((b, j) => {
        const p = neuves[i + j], couche = debutVisiteurs + couches.size;
        if (!b || couche >= m.places) return;
        m.ecrire(couche, b, p.k);
        parCouche[couche] = p;
        couches.set(p.id, couche);
        b.close();
      });
      await new Promise(requestAnimationFrame); // les images suivantes n'attendent pas la fin du décodage
    }
    return neuves.length;
  };
  /** Photos de départ tant que les visiteurs sont peu nombreux ; ensuite les visiteurs dessinent seuls. */
  const appliquer = () => {
    const visiteurs = [...couches.values()], seuls = visiteurs.length >= 220;
    m.appliquer(seuls ? visiteurs : [...visiteurs, ...FONDS.tuiles.keys()], visiteurs);
    tirage = [];
  };
  const cadreCouvrant = (w: number, h: number): Cadre => {
    const r = enScene(), e = Math.max(r.width / w, r.height / h);
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: w * e, h: h * e };
  };

  return {
    calme,
    /** Charge le nécessaire, puis recule de la première photo jusqu'à la grande image. */
    async ouvrir(image: Grande[], premieres: Promise<Photo[]>, premiere: number): Promise<string | null> {
      const [planche, but] = await Promise.all([bitmap(FONDS.adresse), this.charger(image)]);
      if (!vivante || !but) return null;
      const c = document.createElement("canvas");
      c.width = planche.width;
      c.height = planche.height;
      const x = c.getContext("2d", { willReadFrequently: true });
      if (!x) return null;
      x.drawImage(planche, 0, 0);
      FONDS.tuiles.forEach(([, k], i) => m.ecrire(i, new Uint8Array(x.getImageData((i % FONDS.colonnes) * 80, Math.floor(i / FONDS.colonnes) * 80, 80, 80).data.buffer), k));
      // les photos des visiteurs font partie de l'ouverture si elles arrivent à temps ; sinon elles prendront leur place en vol
      const aTemps = await Promise.race([premieres, dormir(1100).then(() => null)]);
      if (aTemps) await ecrireVisiteurs(aTemps);
      if (!vivante) return null;
      appliquer();
      tailler();
      viser();
      await m.dessiner(but, 0);
      noterSujet();
      const fin = cadreCouvrant(o.naissance.naturalWidth || 3, o.naissance.naturalHeight || 4), z = zone();
      const k = m.caseEn((z.x0 + z.x1) / 2, (z.y0 + z.y1) / 2);
      if (m.coucheDe(k) !== premiere) m.poser(premiere, k);
      Object.assign(o.naissance.style, { width: `${fin.w}px`, height: `${fin.h}px`, left: `${fin.cx - enScene().left - fin.w / 2}px`, top: `${fin.cy - enScene().top - fin.h / 2}px`, maxWidth: "none" });
      m.montrer(true);
      toile.dataset.prete = "";
      if (!calme) await voyager(o.naissance, fin, k, 0, 3400);
      if (!vivante) return null;
      o.naissance.hidden = true;
      ouverte = true;
      const c2 = m.centre(k);
      if (!calme) void m.fremir(c2.x, c2.y);
      if (!aTemps) void premieres.then((p) => this.integrer(p, true));
      reprendre(900);
      return but.url;
    },
    /** Première image qui répond ; null si aucune. */
    async charger(images: Grande[]) {
      for (const g of images) {
        try {
          return { ...g, bitmap: await bitmap(g.url) };
        } catch {
          // image du jour absente ou retirée : la suivante
        }
      }
      return null;
    },
    /** Les mêmes photos s'envolent et dessinent une autre image ; rend l'adresse retenue, ou null si une autre demande a suivi. */
    async image(images: Grande[]) {
      const moi = ++demande, b = await this.charger(images);
      if (!b || !vivante || moi !== demande) return null;
      await arreter();
      if (moi !== demande) return null;
      viser();
      const pose = m.dessiner(b, calme ? 0 : 2600);
      noterSujet();
      await pose;
      if (moi === demande && !enPause) reprendre(700);
      return b.url;
    },
    /** Des photos de visiteurs rejoignent le dessin, tout de suite (`vol`) ou à la prochaine image. */
    async integrer(photos: Photo[], vol = false) {
      if (!(await ecrireVisiteurs(photos)) || !vivante) return;
      appliquer();
      if (!vol || plongee) return;
      await arreter();
      await m.dessiner(null, calme || !visible ? 0 : 2200);
      if (!enPause) reprendre(700);
    },
    /** Une photo arrive, se présente, puis rejoint sa case. `sienne` : le visiteur vient de l'envoyer ; `centre` : en grand, devant tout ; `depuis` : place de l'aperçu. */
    async arriver(p: Photo, { vignette: vignetteLocale, sienne = false, centre = false, depuis }: { vignette?: ImageBitmap; sienne?: boolean; centre?: boolean; depuis?: DOMRect } = {}) {
      const couche = couches.get(p.id) ?? Math.min(m.places - 1, debutVisiteurs + couches.size);
      try {
        const b = vignetteLocale ?? (await vignette(p.v));
        if (!vivante) return;
        m.ecrire(couche, b, p.k);
      } catch {
        return;
      }
      parCouche[couche] = p;
      couches.set(p.id, couche);
      appliquer();
      const libre = arreter(), moi = promenade;
      await libre;
      const z = zone(), bas = z.y1 - m.cote(), haut = Math.min(bas, z.y0 + (sienne ? 66 /* son étiquette se pose au-dessus d'elle */ : (z.y1 - z.y0) * 0.2));
      const k = m.caseEn(z.x0 + (z.x1 - z.x0) * (0.25 + Math.random() * 0.5), haut + (bas - haut) * Math.random() * 0.65), c = m.centre(k);
      if (visible && !calme && !plongee && !document.hidden && (centre || (assezHaut() && (sienne || !enPause))) && (await prete(p)) && moi === promenade) {
        const b = centre ? auCentre(p) : placer(p, k, 1.3), h = enScene();
        await lever(p, k, b, depuis ? { transform: vers(b, depuis.left - h.left + depuis.width / 2, depuis.top - h.top + depuis.height / 2, Math.min(depuis.width, depuis.height)) } : { transform: "translateY(48px) scale(.86)", opacity: 0 }, !sienne);
        if (moi === promenade) await dormir(centre ? 1200 : sienne ? 500 : REGARD_MS);
        if (moi === promenade) await redescendre(950);
      }
      if (!vivante) return;
      m.poser(couche, k);
      if (calme) return;
      void m.fremir(c.x, c.y);
      if (moi !== promenade) return;
      if (sienne) reperer(k, o.nommer(p));
      if (!enPause) reprendre(1200);
    },
    /** Case d'une photo dans l'image actuelle, ou -1. */
    caseDe(p: Photo) {
      const couche = couches.get(p.id) ?? parCouche.indexOf(p);
      return couche < 0 ? -1 : m.caseDe(couche, taille.l / 2, taille.h * 0.4);
    },
    /** La caméra entre dans la tuile k ; sans tuile, la photo levée s'efface et la scène attend. */
    async plonger(boite: HTMLElement | null, fin: Cadre | null, k: number) {
      plongee = true;
      void arreter(boite ? 260 : 0);
      void m.survoler(0, 0, 0);
      if (boite && fin) await voyager(boite, fin, k, 1, 1150);
    },
    async remonter(boite: HTMLElement | null, fin: Cadre | null, k: number) {
      if (boite && fin && k >= 0) await voyager(boite, fin, k, 0, 950);
      else await m.cadrer(0, 0, 0, 0, 0);
      plongee = false;
      if (!enPause) reprendre(1200);
    },
    visible: () => visible,
    /** À la reprise, l'étiquette d'une photo qui vient de se poser garde le temps d'être lue. */
    pause(oui: boolean) {
      if (calme || oui === enPause) return;
      enPause = oui;
      if (oui) void arreter(700);
      else reprendre(o.nom.hidden ? 100 : 7000);
    },
    detruire() {
      vivante = false;
      void arreter(0);
      mesure.disconnect();
      vue.disconnect();
      document.removeEventListener("visibilitychange", veiller);
      for (const [n, f] of oreilles) toile.removeEventListener(n, f as EventListener);
      m.detruire();
      toile.remove();
      portrait.remove();
    },
  };
}
