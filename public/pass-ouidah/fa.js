// Consultation du Fa : la personne écrit sa question dans la poudre, la poudre se referme, puis elle choisit qui rencontrer.
// Le trait du doigt n'est ni lu, ni gardé, ni envoyé. Sans WebGL2, la photo du plateau reste seule et le texte ne propose pas d'écrire.
import { creerPoudre, FIGURES } from "./poudre.js";
import { D } from "./site.js";
export const RENCONTRES = ["consultation", "pretre", "pape"], PRIX = D.prix; // en FCFA, saisis dans l’admin (Conciergerie, « Consultation du Fa : page et prix ») ; vide = sur demande
// D.signe : le dernier signe de l'année saisi dans l'admin ; il s'efface avant que la personne écrive

/** `change` : appelé quand le texte doit suivre ("photo", "vive", "ecrite"). `retenues` : les rencontres choisies ; chacune laisse un long trait dans la poudre, qui n'est pas un signe. Rend la fonction à appeler quand le choix change. */
export function plateau({ reduit, change, retenues, calme }) {
  const zone = document.querySelector("#fa"), scene = zone.querySelector(".fa-scene"), image = scene.querySelector("img"); let p = null, vue = false, montre = false, mains = false, dernier = 0, repos = 0, long = 0, avant = null, ecrite = false;
  const placer = (immediat) => { const c = scene.getBoundingClientRect(), r = image.getBoundingClientRect(); p?.placer({ x: r.left - c.left + r.width / 2, y: r.top - c.top + r.height / 2, l: r.width }, immediat); p?.tailler(c.width, c.height); };
  // le moteur se prépare dès l'ouverture de la page ; la photo ne se charge qu'une fois le pass sorti
  const toile = document.createElement("canvas"); toile.setAttribute("aria-hidden", "true"); let recue; const photo = new Promise((f) => (recue = f));
  const moteur = calme.debut.then(() => creerPoudre(toile, { figures: FIGURES, image: photo, fond: "#0b1638", calme: calme.dessin, perdu: () => { p = null; toile.remove(); zone.classList.remove("vive"); change(ecrite ? "ecrite" : "photo"); } })).catch(() => null);
  async function ouvrir() {
    if (vue) return; vue = true; image.loading = "eager"; await image.decode().catch(() => {}); if (!image.naturalWidth) return; recue(image);
    p = await moteur; if (!p) return;
    placer(true); scene.prepend(toile); zone.classList.add("vive"); change("vive"); new ResizeObserver(() => placer(true)).observe(scene); p.montrer(montre); if (retenues().length) choisir(); else if (montre) accueillir();
  }
  // à l'arrivée : le signe de l'année se trace, la paume l'efface, puis un trait invite à écrire
  const tracer = () => p?.tracer(RENCONTRES.map((x) => retenues().includes(x)), reduit);
  const choisir = () => { if (!p) return; if (!mains) { mains = accueilli = true; p.aller({ cases: 0, signe: 0 }); } clearTimeout(repos); tracer(); };
  let accueilli = false; const attendre = (ms) => new Promise((f) => setTimeout(f, ms));
  async function accueillir() {
    if (accueilli || !p) return; accueilli = true; if (reduit) return; p.aller({ cases: 1, signe: D.signe }); await attendre(3400); p?.aller({ cases: 0, signe: 0 }); await attendre(900);
    if (mains || !montre) return; const c = scene.getBoundingClientRect(), r = image.getBoundingClientRect(), t0 = performance.now(), DUREE = 1500;
    const trait = (t) => { if (mains || !p) return; const k = Math.min(1, (t - t0) / DUREE), x = r.left - c.left + r.width * (0.27 + 0.46 * k), y = r.top - c.top + r.height * (0.5 - 0.1 * Math.sin(k * 19) * (1 - 0.35 * k)); p.ecrire(x, y, k === 0 || t - t0 < 20); if (k < 1) requestAnimationFrame(trait); else p.relacher(); }; requestAnimationFrame(trait);
  }
  scene.addEventListener("pointermove", ecrire); scene.addEventListener("pointerdown", ecrire);
  function ecrire(e) {
    if (!p) return; const c = scene.getBoundingClientRect(), x = e.clientX - c.left, y = e.clientY - c.top; if (e.pointerType !== "mouse" && (!e.buttons || getComputedStyle(image).touchAction !== "none")) return; if (!p.dedans(x, y)) { if (e.pointerType === "mouse" && !reduit) p.eclairer((x / c.width) * 2 - 1, (y / c.height) * 2 - 1); return; }
    const t = performance.now(), neuf = t - dernier > 260 || !avant; if (!mains) { mains = true; accueilli = true; p.aller({ cases: 0, signe: 0 }); p.tracer([]); } p.ecrire(x, y, neuf); if (!neuf) long += Math.hypot(x - avant[0], y - avant[1]); avant = [x, y]; dernier = t; clearTimeout(repos);
    repos = setTimeout(() => { p?.relacher(() => { if (retenues().length) tracer(); if (long > 60 && !ecrite) { ecrite = true; change("ecrite"); } }); }, 700);
  }
  new IntersectionObserver(([e]) => { if (e.isIntersecting) ouvrir(); }, { rootMargin: "800% 0px" }).observe(scene); // préparé dès que le pass est sorti, pas au milieu du défilement
  // au doigt, on écrit quand le plateau est en haut de l'écran ; plus bas, le geste fait défiler la page
  new IntersectionObserver(([e]) => zone.classList.toggle("ecrire", e.intersectionRatio > 0.9), { rootMargin: "0px 0px -15% 0px", threshold: [0, 0.95] }).observe(zone.querySelector("#t-fa"));
  new IntersectionObserver(([e]) => { montre = e.intersectionRatio > 0.02; p?.montrer(montre); if (e.intersectionRatio > 0.55) accueillir(); }, { threshold: [0, 0.03, 0.56] }).observe(scene);
  return choisir;
}
