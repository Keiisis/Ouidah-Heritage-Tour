import { apparier, assigner, type Teinte, teinte } from "./assigner";

// « La grande image » : une photo de Ouidah plein écran, dessinée par les photos des visiteurs (WebGL2, une seule passe de
// tuiles). Quatre gestes : voler vers une autre image, se soulever sous la souris, plonger dans une tuile, frémir quand une
// photo arrive. Rien n'est redessiné quand rien ne bouge.
const COTE_VIGNETTE = 80, NIVEAUX = 7;
const SOMMETS = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 aCoin; in vec4 aCases; in vec4 aSuite;
uniform vec2 uVue, uOrigine, uGrille; uniform float uCote, uT, uVol; uniform vec3 uCamera; uniform vec4 uOnde;
uniform sampler2DArray uPhotos;
out vec2 vCoin; flat out float vCouche; flat out vec3 vMoyenne; out vec2 vA; out vec2 vB; flat out vec2 vEtat; flat out float vTaille;
float doux(float x){ x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
void main() {
  float hasard = aSuite.z, retard = aSuite.w;
  float e = uVol > 0. ? doux((uT - retard * .42) / .58) : uT;
  vec2 a = (aCases.xy + .5) * uCote + uOrigine, b = (aCases.zw + .5) * uCote + uOrigine;
  vec2 route = b - a; float longueur = length(route);
  float vol = uVol * sin(3.14159 * e) * smoothstep(0., uCote * 2., longueur);
  vec2 c = uVol > 0. ? mix(a, b, e) : b;
  c += vec2(-route.y, route.x) * (hasard - .5) * .5 * vol + vec2(0., -uVue.y * .05) * vol;
  float taille = uCote * (1. + vol * (.5 + 2.6 * hasard * hasard));
  float onde = uOnde.w * exp(-pow((distance(c, uOnde.xy) - uOnde.z) / 46., 2.));
  taille *= 1. + onde * 1.1;
  vec2 p = c + (aCoin - .5) * taille;
  p = uCamera.xy + (p - uCamera.xy) * uCamera.z;
  gl_Position = vec4(p.x / uVue.x * 2. - 1., 1. - p.y / uVue.y * 2., .5 - hasard, 1.);
  vCoin = aCoin; vCouche = e < .5 ? aSuite.x : aSuite.y;
  vMoyenne = textureLod(uPhotos, vec3(.5, .5, vCouche), ${NIVEAUX - 1}.).rgb;
  vA = (aCases.xy + aCoin) / uGrille; vB = (aCases.zw + aCoin) / uGrille;
  vTaille = taille * uCamera.z;
  vEtat = vec2(e, max(vol * .85, onde * .8));
}`;
const PIXELS = `#version 300 es
precision highp float; precision mediump sampler2DArray;
in vec2 vCoin; flat in float vCouche; flat in vec3 vMoyenne; in vec2 vA; in vec2 vB; flat in vec2 vEtat; flat in float vTaille;
uniform sampler2DArray uPhotos; uniform sampler2D uImageA, uImageB; uniform vec4 uCadreA, uCadreB; uniform float uTeinte;
out vec4 couleur;
// hors de son cadre, l'image se fond dans le bleu nuit du site au lieu de se répéter en miroir
vec3 lire(sampler2D s, vec2 v, vec4 cadre) {
  vec2 p = v * cadre.xy + cadre.zw;
  // le fondu commence dans l'image, seulement du côté où elle s'arrête avant le bord de l'écran
  vec2 a = smoothstep(-clamp(-cadre.zw, 0., .1), vec2(.02), -p), b = smoothstep(-clamp(cadre.xy + cadre.zw - 1., 0., .1), vec2(.02), p - 1.);
  return mix(texture(s, p).rgb, vec3(11., 22., 56.) / 255., max(max(a.x, a.y), max(b.x, b.y)));
}
void main() {
  vec3 photo = texture(uPhotos, vec3(vCoin, vCouche)).rgb;
  vec3 image = mix(lire(uImageA, vA, uCadreA), lire(uImageB, vB, uCadreB), vEtat.x);
  float t = uTeinte * (1. - vEtat.y);
  float force = mix(.2, .5, dot(image, vec3(.3, .6, .1)));
  vec3 c = mix(photo, clamp(image + (photo - vMoyenne) * force, 0., 1.), t);
  // filet sombre entre deux photos, seulement quand elles sont assez grandes pour se regarder
  float bord = min(min(vCoin.x, 1. - vCoin.x), min(vCoin.y, 1. - vCoin.y)) * vTaille;
  float filet = smoothstep(24., 64., vTaille) * (1. - smoothstep(300., 700., vTaille));
  c *= mix(1., mix(.24, 1., smoothstep(.5, 1.7, bord)), filet);
  couleur = vec4(c, 1.);
}`;

export type Rect = { x: number; y: number; l: number };
/** Point sujet d'une image, en fractions de l'image. */
export type Foyer = readonly [x: number, y: number];
/** Partie de l'écran que l'image couvre, et point où se pose son sujet (fractions de l'écran). */
export type Vise = { x0: number; x1: number; y1: number; x: number; y: number };
/** Place d'une image dans un écran de c × r : elle couvre la partie visée, son sujet au plus près du point voulu. */
export function cadrer(b: { width: number; height: number }, [fx, fy]: Foyer, { x0, x1, y1, x, y }: Vise, c: number, r: number) {
  const e = Math.max(((x1 - x0) * c) / b.width, (y1 * r) / b.height), l = b.width * e, h = b.height * e;
  return { l, h, x: Math.min(x0 * c, Math.max(x1 * c - l, x * c - fx * l)), y: Math.min(0, Math.max(y1 * r - h, y * r - fy * h)) };
}
type Image2D = { bitmap: ImageBitmap; foyer: Foyer; texture: WebGLTexture };
type Anim = { de: number; ms: number; pas: (k: number) => void; fin: () => void };
const douceur = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (2 - 2 * x) ** 3 / 2);

export function creerMosaique(toile: HTMLCanvasElement, { capacite, perdu }: { capacite: number; perdu: () => void }) {
  const gl = toile.getContext("webgl2", { alpha: false, antialias: false, depth: true, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;
  const places = Math.min(capacite, gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) as number);
  const prog = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, SOMMETS], [gl.FRAGMENT_SHADER, PIXELS]] as const) {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error("galerie", gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);
  gl.enable(gl.DEPTH_TEST); // en vol, un point caché par une autre photo n’est pas peint
  gl.clearColor(11 / 255, 22 / 255, 56 / 255, 1); // bleu nuit du site, entre les photos en vol
  const u = Object.fromEntries(["uVue", "uOrigine", "uGrille", "uCote", "uT", "uVol", "uCamera", "uOnde", "uPhotos", "uImageA", "uImageB", "uCadreA", "uCadreB", "uTeinte"].map((n) => [n, gl.getUniformLocation(prog, n)]));

  const coins = gl.createBuffer(), tuiles = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, coins);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const lire = (nom: string, taille: number, pas: number, debut: number, diviseur: number) => {
    const i = gl.getAttribLocation(prog, nom);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, taille, gl.FLOAT, false, pas, debut);
    gl.vertexAttribDivisor(i, diviseur);
  };
  lire("aCoin", 2, 0, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, tuiles);
  lire("aCases", 4, 32, 0, 1);
  lire("aSuite", 4, 32, 16, 1);

  gl.activeTexture(gl.TEXTURE0);
  const vignettes = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, vignettes);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, NIVEAUX, gl.RGBA8, COTE_VIGNETTE, COTE_VIGNETTE, places);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(u.uPhotos, 0);
  gl.uniform1i(u.uImageA, 1);
  gl.uniform1i(u.uImageB, 2);

  const couleurs: Teinte[] = []; // une par couche remplie
  let actives: number[] = [], sures: number[] = []; // couches qui dessinent ; couches des visiteurs
  let vue = { l: 0, h: 0 }, grille = { c: 1, r: 1, cote: 20, ox: 0, oy: 0 };
  let plan = new Int16Array(0); // case → couche
  let imageA: Image2D | null = null, imageB: Image2D | null = null;
  let t = 1, vole = 0, sale = false, visible = false, boucle = 0, morte = false;
  let vise: Vise = { x0: 0, x1: 1, y1: 1, x: 0.5, y: 0.4 };
  const camera = { x: 0, y: 0, z: 1 }, onde = { x: 0, y: 0, r: 0, f: 0 };
  const anims = new Map<string, Anim>();

  /** Place de l'image, en cases. Autour de la partie visée, sous le voile du texte, elle continue en miroir. */
  const cadre = (im: Pick<Image2D, "bitmap" | "foyer">) => cadrer(im.bitmap, im.foyer, vise, grille.c, grille.r);
  const dessiner = () => {
    if (!imageB || !plan.length) return;
    gl.viewport(0, 0, toile.width, toile.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(u.uVue, vue.l, vue.h);
    gl.uniform2f(u.uOrigine, grille.ox, grille.oy);
    gl.uniform2f(u.uGrille, grille.c, grille.r);
    gl.uniform1f(u.uCote, grille.cote);
    gl.uniform1f(u.uT, t);
    gl.uniform1f(u.uVol, vole);
    gl.uniform3f(u.uCamera, camera.x, camera.y, camera.z);
    gl.uniform4f(u.uOnde, onde.x, onde.y, onde.r, onde.f);
    gl.uniform1f(u.uTeinte, 1 - Math.min(1, Math.max(0, (Math.log2(camera.z) - 0.6) / 2.6)));
    for (const [i, im, nom] of [[1, imageA ?? imageB, u.uCadreA], [2, imageB, u.uCadreB]] as const) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, im.texture);
      const { l, h, x, y } = cadre(im);
      gl.uniform4f(nom, grille.c / l, grille.r / h, -x / l, -y / h);
    }
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, plan.length);
  };
  // un téléphone qui peine (douze images en retard) reçoit une image un peu moins fine, jamais une animation qui saccade
  let nette = 1, finesse = 1, precedent = 0, retards = 0;
  const resoudre = () => {
    toile.width = Math.round(vue.l * nette * finesse);
    toile.height = Math.round(vue.h * nette * finesse);
  };
  const alleger = (ecart: number) => {
    if (ecart > 250) return; // reprise après un repos
    retards = Math.max(0, retards + (ecart > 21 ? 1 : -1));
    if (retards < 12 || nette * finesse <= 1.25) return;
    [finesse, retards] = [finesse * 0.8, 0];
    resoudre();
  };
  const tour = (maintenant: number) => {
    boucle = 0;
    if (morte || !visible) return;
    for (const [nom, a] of [...anims]) {
      const k = Math.min(1, Math.max(0, (maintenant - a.de) / a.ms));
      a.pas(k);
      sale = true;
      if (k === 1 && anims.get(nom) === a) {
        anims.delete(nom);
        a.fin();
      }
    }
    if (sale) {
      sale = false;
      alleger(maintenant - precedent);
      precedent = maintenant;
      dessiner();
    }
    if (anims.size) boucle ||= requestAnimationFrame(tour);
  };
  const reveiller = () => {
    sale = true;
    if (visible && !morte) boucle ||= requestAnimationFrame(tour);
  };
  /** Une animation par nom : la nouvelle remplace l'ancienne, dont la promesse se termine tout de suite. */
  const animer = (nom: string, ms: number, pas: (k: number) => void) => new Promise<void>((fin) => {
    anims.get(nom)?.fin();
    if (ms <= 0) {
      anims.delete(nom);
      pas(1);
      reveiller();
      return fin();
    }
    anims.set(nom, { de: performance.now(), ms, pas, fin });
    reveiller();
  });

  const m2 = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const calculer = (im: Pick<Image2D, "bitmap" | "foyer">) => {
    const { c, r } = grille, { l, h, x, y } = cadre(im);
    if (!m2) return plan;
    m2.canvas.width = c;
    m2.canvas.height = r;
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
      m2.setTransform(i ? -1 : 1, 0, 0, j ? -1 : 1, x + (i > 0 ? 2 * l : 0), y + (j > 0 ? 2 * h : 0));
      m2.drawImage(im.bitmap, 0, 0, l, h);
    }
    const rang = new Map(actives.map((couche, i) => [couche, i]));
    const rangs = assigner(m2.getImageData(0, 0, c, r).data, c, actives.map((i) => couleurs[i]), sures.flatMap((i) => rang.get(i) ?? []));
    return Int16Array.from(rangs, (i) => actives[i]);
  };
  const hasards = new Float32Array(8192);
  for (let i = 0, s = 11; i < hasards.length; i++) hasards[i] = (s = (s * 16807) % 2147483647) / 2147483647;
  const envoyer = (depart: ArrayLike<number> | null, avant: ArrayLike<number>) => {
    const { c, r } = grille, d = new Float32Array(plan.length * 8);
    // les tuiles qui grossiront le plus en vol passent devant et se dessinent en premier
    const ordre = Array.from(plan.keys()).sort((a, b) => hasards[b % 8192] - hasards[a % 8192]);
    ordre.forEach((k, i) => {
      const o = depart ? depart[k] : k, y = Math.floor(o / c);
      d.set([o % c, y, k % c, Math.floor(k / c), avant[o] ?? plan[k], plan[k], hasards[k % 8192], hasards[(k * 7 + 3) % 8192] * 0.6 + (0.4 * y) / r], i * 8);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, tuiles);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
  };
  const texture = (bitmap: ImageBitmap, foyer: Foyer): Image2D => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bitmap);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    return { bitmap, foyer, texture: tex };
  };

  const surPerte = (e: Event) => {
    e.preventDefault();
    morte = true;
    for (const a of anims.values()) a.fin();
    perdu();
  };
  toile.addEventListener("webglcontextlost", surPerte);

  const centre = (k: number) => ({ x: ((k % grille.c) + 0.5) * grille.cote + grille.ox, y: (Math.floor(k / grille.c) + 0.5) * grille.cote + grille.oy });
  /** Place de la tuile à l'écran, caméra comprise. */
  const rect = (k: number): Rect => {
    const c = centre(k), l = grille.cote * camera.z;
    return { x: camera.x + (c.x - camera.x) * camera.z - l / 2, y: camera.y + (c.y - camera.y) * camera.z - l / 2, l };
  };
  return {
    places,
    animer,
    centre,
    rect,
    coucheDe: (k: number) => plan[k] ?? -1,
    cote: () => grille.cote,
    /** Écrit une vignette 80×80 dans une couche. `appliquer` la fait entrer dans le dessin. */
    ecrire(couche: number, source: ImageBitmap | Uint8Array, couleur: number) {
      gl.activeTexture(gl.TEXTURE0);
      const ou = [gl.TEXTURE_2D_ARRAY, 0, 0, 0, couche, COTE_VIGNETTE, COTE_VIGNETTE, 1, gl.RGBA, gl.UNSIGNED_BYTE] as const;
      if (source instanceof Uint8Array) gl.texSubImage3D(...ou, source);
      else gl.texSubImage3D(...ou, source);
      couleurs[couche] = teinte(couleur);
    },
    /** Couches qui dessinent, et celles qui ont une place assurée. */
    appliquer(toutes: number[], visiteurs: number[]) {
      gl.activeTexture(gl.TEXTURE0);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      actives = toutes;
      sures = visiteurs;
    },
    tailler(l: number, h: number, cote: number, dpr: number) {
      if (!l || !h) return;
      vue = { l, h };
      nette = dpr;
      resoudre();
      const c = Math.max(8, Math.round(l / cote)), exact = l / c, r = Math.ceil(h / exact);
      grille = { c, r, cote: exact, ox: 0, oy: (h - r * exact) / 2 };
      if (imageB && actives.length) {
        anims.get("vol")?.fin();
        anims.delete("vol");
        plan = calculer(imageB);
        [t, vole] = [1, 0];
        envoyer(null, plan);
      }
      reveiller();
    },
    /** Où l'image se cadre ; vaut au prochain dessin. */
    viser(v: Vise) {
      vise = v;
    },
    /** Dessine une autre image, ou la même avec d'autres photos (`neuve` nulle). `ms` 0 : sans vol. */
    async dessiner(neuve: Pick<Image2D, "bitmap" | "foyer"> | null, ms: number) {
      const b = neuve ?? imageB;
      if (!b || !actives.length) return;
      const avant = plan;
      if (imageA && imageA !== imageB) gl.deleteTexture(imageA.texture);
      imageA = imageB;
      if (neuve) imageB = texture(neuve.bitmap, neuve.foyer);
      plan = calculer(b);
      const memes = avant.length === plan.length;
      envoyer(memes && ms ? apparier(avant, plan) : null, memes ? avant : plan);
      vole = ms ? 1 : 0;
      await animer("vol", ms, (k) => (t = k));
    },
    /** Point de l'écran où se trouve le sujet de l'image. */
    sujet() {
      if (!imageB) return null;
      const { l, h, x, y } = cadre(imageB), [fx, fy] = imageB.foyer;
      return { x: (x + fx * l) * grille.cote + grille.ox, y: (y + fy * h) * grille.cote + grille.oy };
    },
    /** Onde qui soulève les tuiles autour d'un point. */
    fremir(x: number, y: number, force = 0.9) {
      const loin = Math.hypot(vue.l, vue.h) * 0.75;
      return animer("onde", 1500, (k) => Object.assign(onde, { x, y, r: loin * (1 - (1 - k) ** 1.8), f: k < 1 ? (1 - k) ** 1.4 * force : 0 }));
    },
    /** Les tuiles sous la souris se soulèvent ; `force` 0 : elles se reposent. */
    survoler(x: number, y: number, force: number) {
      const { x: x0, y: y0, r, f } = onde, d = f < 0.02 || r > 1 ? { x, y } : { x: x0, y: y0 };
      if (!force) {
        if (r > 1) return; // une onde passe : elle finit seule
        [x, y] = [x0, y0];
      }
      return animer("onde", force ? 140 : 300, (k) => Object.assign(onde, { x: d.x + (x - d.x) * k, y: d.y + (y - d.y) * k, r: 0, f: f + (force - f) * k }));
    },
    /** Case sous un point de l'écran (caméra au repos) ; -1 dehors. */
    caseEn(x: number, y: number) {
      const c = Math.floor((x - grille.ox) / grille.cote), r = Math.floor((y - grille.oy) / grille.cote);
      return c < 0 || r < 0 || c >= grille.c || r >= grille.r ? -1 : r * grille.c + c;
    },
    /** Case d'une couche, la plus proche du point donné ; -1 si elle n'est pas dans le dessin. */
    caseDe(couche: number, x: number, y: number) {
      let mieux = -1, d = Infinity;
      for (let k = 0; k < plan.length; k++) {
        if (plan[k] !== couche) continue;
        const c = centre(k), e = (c.x - x) ** 2 + (c.y - y) ** 2;
        if (e < d) [d, mieux] = [e, k];
      }
      return mieux;
    },
    /** Met une couche dans une case, sans attendre le prochain dessin. */
    poser(couche: number, k: number) {
      plan[k] = couche;
      envoyer(null, plan);
      [t, vole] = [1, 0];
      reveiller();
    },
    /** Rapproche la caméra : la tuile k fait `l` pixels de côté, centrée en (x, y). `l` 0 : l'image entière. */
    cadrer(k: number, x: number, y: number, l: number, ms: number, pendant?: (r: Rect, z: number) => void) {
      const c = centre(k), z0 = camera.z, z1 = l ? l / grille.cote : 1;
      // point fixe : la tuile va de sa case au milieu de l'écran sans dévier
      if (l) Object.assign(camera, { x: (x - c.x * z1) / (1 - z1), y: (y - c.y * z1) / (1 - z1) });
      return animer("camera", ms, (q) => {
        camera.z = z0 * (z1 / z0) ** douceur(q);
        pendant?.(rect(k), camera.z);
      });
    },
    montrer(oui: boolean) {
      visible = oui;
      if (oui) reveiller();
    },
    detruire() {
      morte = true;
      cancelAnimationFrame(boucle);
      for (const a of anims.values()) a.fin();
      toile.removeEventListener("webglcontextlost", surPerte);
      // WebKit garde les images qu'on ne supprime pas soi-même : 100 Mo par visite (mesuré le 29/12/2026)
      for (const x of [vignettes, imageA?.texture, imageB?.texture]) gl.deleteTexture(x ?? null);
      gl.finish();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
export type Mosaique = NonNullable<ReturnType<typeof creerMosaique>>;
