import type { Poudre } from "./poudre";

export type Figure = { id: string; traits: number[] };

// Un seul dessin 3D pour toute la page : il passe d'un plateau à l'autre. Un deuxième obligerait la carte graphique à tout
// préparer encore une fois en plein défilement (affichage figé 1,8 s, mesuré le 27/12/2026).
type Change = (p: Poudre | null) => void;
let toile: HTMLCanvasElement, moteur: Promise<Poudre | null> | null = null, hote: Change | null = null, montes = 0;

async function creer(scene: HTMLElement, image: HTMLImageElement, figures: Figure[]) {
  const t = document.createElement("canvas");
  t.className = "fa-toile";
  t.setAttribute("aria-hidden", "true");
  toile = t;
  image.loading = "eager";
  await image.decode().catch(() => {});
  const { creerPoudre } = await import("./poudre");
  if (!image.naturalWidth) return null;
  return creerPoudre(t, { figures: figures.map((f) => f.traits), image, fond: getComputedStyle(scene).getPropertyValue("--fa-nuit"), perdu: () => {
    t.remove();
    moteur = Promise.resolve(null);
    hote?.(null);
    hote = null;
  } });
}

/** Pose la poudre animée sur la photo du plateau, à l'approche de l'écran. `change` reçoit le moteur, puis null s'il est
 * perdu ou parti sur l'autre plateau : la photo reprend alors sa place. Rend la fonction qui démonte tout. */
export function monterPoudre(scene: HTMLElement | null, boite: HTMLElement | null, figures: Figure[], change: Change) {
  const image = boite?.querySelector("img");
  if (!scene || !boite || !image) return () => {};
  let p: Poudre | null = null, proche = false;
  const taille = new ResizeObserver(() => {
    p?.placer(placeDe(scene, boite), true);
    p?.tailler(scene.clientWidth, scene.clientHeight);
  });
  const recevoir: Change = (q) => {
    p = q;
    if (q) taille.observe(scene);
    else taille.disconnect();
    change(q);
  };
  const prendre = async () => {
    const q = await (moteur ??= creer(scene, image, figures));
    if (!q || !proche || p) return;
    hote?.(null);
    hote = recevoir;
    q.aller({ cases: 0, signe: 0 }, true);
    q.tracer([], true);
    q.placer(placeDe(scene, boite), true); // première image dessinée avant de remplacer la photo
    q.tailler(scene.clientWidth, scene.clientHeight);
    scene.prepend(toile);
    q.montrer(true);
    recevoir(q);
  };
  const vue = new IntersectionObserver(([e]) => {
    proche = e.isIntersecting;
    if (proche && !p) void prendre();
    p?.montrer(proche);
  }, { rootMargin: "50% 0px" });
  vue.observe(scene);
  montes++;
  return () => {
    proche = false;
    vue.disconnect();
    taille.disconnect();
    if (hote === recevoir) {
      hote = null;
      toile.remove();
    }
    if (--montes) return;
    void moteur?.then((q) => q?.arreter());
    moteur = null;
  };
}

/** Centre et largeur du plateau dans sa scène, en pixels CSS. */
export function placeDe(scene: HTMLElement, boite: HTMLElement) {
  const c = scene.getBoundingClientRect(), r = boite.getBoundingClientRect();
  return { x: r.left - c.left + r.width / 2, y: r.top - c.top + r.height / 2, l: r.width };
}
