// Fabriqué par outils/poudre.mjs : ne pas modifier ici.
export const FIGURES = [[1,1,1,1],[2,2,2,2],[2,1,1,2],[1,2,2,1],[1,1,2,2],[2,2,1,1],[1,2,2,2],[2,2,2,1],[1,1,1,2],[2,1,1,1],[2,1,2,2],[2,2,1,2],[1,2,1,1],[1,1,2,1],[1,2,1,2],[2,1,2,1]];
// La poudre du plateau de Fa (page Consultation du Fa). Le plateau est une vraie photo de plateau béninois ; dans son creux,
// la carte graphique repousse la poudre pour découvrir le bois : un signe trait par trait, puis les 16 signes mères, puis les
// 256. Le visiteur peut écrire du bout du doigt ; la poudre se referme, rien n'est lu ni gardé. Aucun signe n'est tiré pour
// lui : seul le bokonon le fait, à Ouidah. WebGL2 sans bibliothèque ; l'image n'est recalculée que si quelque chose bouge.
                                                             // signe : moitié droite × 16 + moitié gauche (rangs 0 à 15)
                                                         // centre et largeur du plateau, en pixels CSS du canvas

// Mesures prises sur la photo (1500 × 1170) : centre du creux et demi-hauteur, qui vaut 1 dans tous les calculs.
const PHOTO = { l: 1500, h: 1170, cx: 756, cy: 597, r: 350 };

const SOMMETS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const PIXELS = `#version 300 es
precision highp float;
precision highp int;
out vec4 sortie;
uniform vec2 uCentre, uLumiere;
uniform float uRayon, uOuvert;
uniform int uFigures[16];
uniform vec4 uA, uB; // couche : cases par côté, signe, tracé (0 à 1), effacement (0 à 1)
uniform vec2 uPoudres; // poudre avant et après le passage de la paume (0 ou 1)
uniform sampler2D uDoigt, uPlateau;
uniform vec3 uFond;
uniform float uEncre; // ce qui reste de l'écriture : la poudre se referme quand elle baisse
uniform vec4 uTraits[4], uForces; // longs traits du choix : hauteur, départ à droite, pente, longueur
uniform int uPas, uCouches; // 8 et 2 : bornes données à l'exécution, sinon la carte déplie les boucles et compile pendant 2 s

float hasard(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bruit(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hasard(i), hasard(i + vec2(1, 0)), f.x), mix(hasard(i + vec2(0, 1)), hasard(i + vec2(1, 1)), f.x), f.y);
}
vec2 surPhoto(vec2 p){ return vec2((${PHOTO.cx}.0 + ${PHOTO.r}.0 * p.x) / ${PHOTO.l}.0, (${PHOTO.cy}.0 - ${PHOTO.r}.0 * p.y) / ${PHOTO.h}.0); }
// distance au bord du creux (positive dedans) : quatre côtés légèrement cintrés, relevés sur la photo
float creuxBord(vec2 p){
  float c = p.x * p.x / 2.3;
  return min(min(0.955 + 0.057 * c - p.y, p.y + 0.955 + 0.070 * c), min(p.x + 1.523 - 0.017 * p.y, 1.525 - p.x));
}
// front de la paume, de droite à gauche : > 0 là où la poudre est déjà lissée
float paume(vec2 p){ return p.x - mix(1.95, -1.95, uA.w) + 0.16 * p.y * p.y + (bruit(p * 3.0) - 0.5) * 0.16; }

// un trait : le doigt pousse la poudre du bas vers le haut
float trait(vec2 q, float x, float bas, float fait, float graine){
  q.x -= x + (hasard(vec2(graine, 1.7)) - 0.5) * 0.016 + (q.y - bas) * (hasard(vec2(graine, 5.1)) - 0.5) * 0.05;
  q.y -= bas;
  q.y -= clamp(q.y, 0.0, 0.185 * fait);
  return length(q);
}
// (creux, bourrelet) laissés par une couche de signes au point p
vec2 couche(vec4 c, vec2 p){
  if (c.x < 0.5 || c.z <= 0.0) return vec2(0.0);
  float n = c.x, petit = n > 4.5 ? 1.0 : (n > 1.5 ? 0.5 : 0.0);
  vec2 cote = n < 1.5 ? vec2(1.62) : vec2(2.84, 1.80), pas = cote / n, g = (p + cote * 0.5) / pas, rang = floor(g);
  if (rang.x < 0.0 || rang.y < 0.0 || rang.x >= n || rang.y >= n) return vec2(0.0);
  float ech = pas.y / (n < 1.5 ? 1.68 : 2.02);
  vec2 q = (p + cote * 0.5 - (rang + 0.5) * pas) / ech;
  int col = int(rang.x + 0.5), lig = int(n - 0.5 - rang.y), droite, gauche;
  if (n < 1.5) { int s = int(c.y + 0.5); droite = s / 16; gauche = s - droite * 16; } // le premier nom du signe est à droite
  else if (n < 4.5) { droite = lig * 4 + 3 - col; gauche = droite; } // on lit de droite à gauche
  else { droite = lig; gauche = 15 - col; }
  bool adroite = q.x > 0.0;
  float rangee = clamp(floor((0.80 - q.y) / 0.40), 0.0, 3.0), bas = 0.498 - rangee * 0.40;
  int figure = uFigures[adroite ? droite : gauche];
  bool double_ = ((figure >> int(rangee + 0.5)) & 1) == 1;
  // ordre du geste : rangée par rangée, colonne de droite d'abord ; dans une grille, chaque case a son retard
  float t = n < 1.5 ? c.z : clamp((c.z * 2.1 - hasard(rang + 3.7) * 0.35 - length((rang + 0.5) / n - 0.5) * 0.95) / 0.85, 0.0, 1.0);
  float fait = clamp(t * 8.6 - rangee * 2.0 - (adroite ? 0.0 : 1.0), 0.0, 1.0);
  if (fait <= 0.0) return vec2(0.0);
  fait = 1.0 - pow(1.0 - fait, 3.0);
  float cotex = adroite ? 1.0 : -1.0, axe = cotex * mix(0.285, 0.48, petit), ecart = mix(0.094, 0.180, petit), graine = rangee * 2.0 + cotex + c.y;
  float d = trait(q, double_ ? axe - ecart : axe, bas, fait, graine);
  float ax = q.x - (double_ ? axe - ecart : axe);
  if (double_) { d = min(d, trait(q, axe + ecart, bas, fait, graine + 0.5)); ax = min(abs(ax), abs(q.x - axe - ecart)); }
  float w = mix(0.050, 0.110, petit) * (0.4 + 0.6 * min(1.0, fait * 3.0)) * (1.0 + (hasard(vec2(graine, 9.3)) - 0.5) * 0.22 * (1.0 - petit));
  if (petit < 0.75) d += (bruit(p * 30.0) - 0.5) * 0.016 + (bruit(p * 95.0) - 0.5) * 0.006;
  float flou = mix(0.022, 0.040, petit), creux = smoothstep(w + flou, w - flou, d);
  // la poudre repoussée s'amasse au bout du geste, en haut
  float y = q.y - bas, bout = y - 0.185 * fait - w * 1.05;
  float tas = exp(-ax * ax / 0.0042 - bout * bout / 0.0013) * (0.8 + bruit(p * 30.0) * 0.5);
  float bord = (exp(-pow((d - w - 0.026) / 0.026, 2.0)) * 0.24 + tas) * (1.0 - petit * 0.75) * smoothstep(-0.098, -0.070, y) * smoothstep(0.302, 0.270, y);
  return vec2(creux, bord);
}
// long trait du doigt, légèrement irrégulier : 1 au milieu, 0 au bord
float longTrait(vec2 p, vec4 t, float i){
  float x = clamp(t.y - p.x, 0.0, t.w), d = length(p - vec2(t.y - x, t.x + sin(x * 2.3 + i * 2.1) * 0.045 + (x - 1.1) * t.z)) / 0.1077;
  return d < 0.42 ? 1.0 - d * 0.14 : 0.941 * max(0.0, 1.0 - (d - 0.42) / 0.58);
}
// (hauteur de poudre, bois découvert) au point p
vec2 poudre(vec2 p){
  float lisse = uA.w > 0.0 ? smoothstep(-0.05, 0.05, paume(p)) : 0.0;
  float creux = 0.0, bourrelet = 0.0;
  for (int k = 0; k < uCouches; k++) { vec2 v = couche(k == 0 ? uA : uB, p) * (k == 0 ? 1.0 - lisse : 1.0); creux = max(creux, v.x); bourrelet = max(bourrelet, v.y); }
  if (uA.w > 0.0 && uA.w < 1.0) { float f = paume(p); bourrelet += exp(-pow((f + 0.03) / 0.055, 2.0)) * (0.7 + bruit(p * 14.0) * 0.6); creux *= 1.0 - smoothstep(-0.16, -0.02, f); }
  float m = textureLod(uDoigt, vec2(p.x / 3.2 + 0.5, 0.5 - p.y / 2.1), 0.0).r * uEncre;
  for (int i = 0; i < 4; i++) if (uForces[i] > 0.0 && abs(p.y - uTraits[i].x) < 0.2) m = max(m, uForces[i] * longTrait(p, uTraits[i], float(i)));
  if (m > 0.04) { // sinon la poudre est lisse ici : rien à calculer
    m += (bruit(p * 44.0) - 0.5) * 0.10;
    creux = max(creux, smoothstep(0.42, 0.62, m));
    bourrelet = max(bourrelet, smoothstep(0.10, 0.30, m) * (1.0 - smoothstep(0.32, 0.50, m)) * 0.8);
  }
  return vec2(1.0 - creux + bourrelet * (1.0 - creux), creux);
}
float clarte(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

void main(){
  vec2 p = (gl_FragCoord.xy - uCentre) / uRayon, uv = surPhoto(p);
  vec2 gx = vec2(${PHOTO.r}.0 / ${PHOTO.l}.0 / uRayon, 0.0), gy = vec2(0.0, -${PHOTO.r}.0 / ${PHOTO.h}.0 / uRayon), nx = gx * 0.785, ny = gy * 0.785; // pas de lecture connu d'avance : aucune lecture ne force à déplier les conditions
  // ombre portée du plateau sur le sol de nuit
  vec2 o = abs(p - vec2(-0.02, 0.03) + uLumiere * 0.13) - vec2(2.02, 1.56);
  float ombre = 1.0 - smoothstep(-0.12, 0.46, length(max(o, 0.0)) + min(max(o.x, o.y), 0.0));
  vec3 fond = uFond * (1.0 - ombre * 0.62 * uOuvert), c = fond;
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
    vec4 photo = textureGrad(uPlateau, uv, nx, ny); // alpha prémultiplié
    vec3 plein = photo.rgb;
    float d = creuxBord(p) + (bruit(p * 26.0) - 0.5) * 0.026;
    if (d > 0.0) {
      // après la paume, la poudre n'est plus tout à fait la même
      float quelle = uA.w > 0.0 ? mix(uPoudres.x, uPoudres.y, smoothstep(-0.06, 0.06, paume(p))) : uPoudres.y;
      vec3 terre = mix(plein, textureGrad(uPlateau, surPhoto(vec2(-p.x, p.y)), nx, ny).rgb, quelle * smoothstep(0.03, 0.16, d));
      float e = max(1.5 / uRayon, 0.0055), haut = max(uA.x, uB.x) > 1.5 ? 0.0085 : 0.019; // signes serrés : sillons moins profonds
      // un seul appel de poudre() dans une boucle : la carte compile bien plus vite que huit copies du calcul
      vec2 h = vec2(0.0), pente = vec2(0.0);
      float cache = 0.0;
      for (int i = 0; i < uPas; i++) {
        float s = float(i - 2) * 0.0075; // 0 : ici ; 1 et 2 : pentes ; 3 à 7 : vers la lumière, pour l'ombre portée
        vec2 v = poudre(p + (i == 0 ? vec2(0.0) : i == 1 ? vec2(e, 0.0) : i == 2 ? vec2(0.0, e) : uLumiere * s));
        if (i == 0) h = v;
        else if (i == 1) pente.x = v.x - h.x;
        else if (i == 2) pente.y = v.x - h.x;
        else cache = max(cache, clamp(((v.x - h.x) * haut - s * 0.42) * 85.0, 0.0, 1.0));
      }
      pente *= haut / e;
      float dif = clamp(-dot(pente, uLumiere) * 0.62, -0.42, 0.17);
      float veine = bruit(vec2(p.x * 5.0, p.y * 70.0)) * 0.55 + bruit(vec2(p.x * 16.0, p.y * 210.0)) * 0.45;
      vec3 bois = vec3(0.880, 0.735, 0.560) * (0.95 + veine * 0.09);
      // quelques grains restent au fond du sillon
      bois = mix(bois, terre * 1.05, smoothstep(0.66, 0.86, bruit(p * 120.0) + (1.0 - h.y) * 0.5) * 0.8);
      vec3 dedans = mix(terre * (1.0 + (h.x - 1.0) * 0.10), bois, h.y) * (1.0 + dif) * (1.0 - cache * 0.42);
      plein = mix(plein, dedans, smoothstep(0.0, 0.045, d));
    } else {
      // sculptures : la lumière qui se déplace accroche les arêtes ; au repos la photo reste telle quelle
      vec2 ecart = (uLumiere - vec2(-0.16, 0.987)) * vec2(1.0, -1.0) * vec2(2.2 / ${PHOTO.l}.0, 2.2 / ${PHOTO.h}.0);
      plein *= 1.0 + clamp((clarte(textureGrad(uPlateau, uv - ecart, gx, gy).rgb) - clarte(textureGrad(uPlateau, uv + ecart, gx, gy).rgb)) * 1.7, -0.35, 0.45);
    }
    // une lampe posée au-dessus : elle suit le pointeur, les angles restent dans la nuit ; elle s'installe en douceur après la photo
    plein *= mix(1.0, mix(1.10, 0.60, smoothstep(0.35, 2.75, length((p - uLumiere * vec2(1.5, 0.55)) * vec2(0.86, 1.0)))), uOuvert);
    c = plein + fond * (1.0 - photo.a);
  }
  sortie = vec4(c + (hasard(gl_FragCoord.xy * 0.7) - 0.5) / 255.0, 1.0);
}`;

const sortie = (t        ) => 1 - Math.pow(1 - t, 3);
const doux = (t        ) => t * t * (3 - 2 * t);
const rvb = (css        )                           => {
  const m = css.trim().match(/^#([0-9a-f]{6})$/i);
  const v = m ? parseInt(m[1], 16) : 0x0b1638;
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
};
/** 4 rangées, de haut en bas : 1 = trait simple, 2 = trait double. */
const entier = (f                   ) => f.reduce((s, v, i) => s | ((v === 2 ? 1 : 0) << i), 0);

                                                                                                            
const DUREES                         = { 0: 0, 1: 2300, 4: 2300, 16: 2600 };
                                                                          

/** `image` : la photo du plateau, déjà chargée ou promise. Rend null sans WebGL2 : la page garde alors la photo seule.
 * `calme` choisit le moment du premier dessin, qui peut figer l'affichage un instant ; sans lui, il part tout de suite. */
export async function creerPoudre(canvas                   , options                                                                                                                                                                                             ) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  // décodée à côté, depuis le fichier déjà reçu : à partir de la balise, le téléphone décode sur place et le défilement se fige
  const photo = Promise.resolve(options.image).then((i) => fetch(i.currentSrc).then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: "premultiply" })).catch(() => i));
  const compiler = (type        , source        ) => {
    const s = gl.createShader(type) ;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  // la carte graphique compile à côté : demandée avant linkProgram, sinon chaque question sur l'avancement fige la page
  const fond = gl.getExtension("KHR_parallel_shader_compile");
  const prog = gl.createProgram() ;
  gl.attachShader(prog, compiler(gl.VERTEX_SHADER, SOMMETS));
  gl.attachShader(prog, compiler(gl.FRAGMENT_SHADER, PIXELS));
  gl.linkProgram(prog);
  while (fond && !gl.getProgramParameter(prog, fond.COMPLETION_STATUS_KHR)) await new Promise((f) => setTimeout(f, 40));
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindVertexArray(gl.createVertexArray());
  const u = (n        ) => gl.getUniformLocation(prog, n);
  const U = { centre: u("uCentre"), lumiere: u("uLumiere"), rayon: u("uRayon"), ouvert: u("uOuvert"), a: u("uA"), b: u("uB"), poudres: u("uPoudres"), encre: u("uEncre"), traits: u("uTraits"), forces: u("uForces") };
  gl.uniform1iv(u("uFigures"), Int32Array.from(options.figures, entier));
  gl.uniform3fv(u("uFond"), rvb(options.fond));
  gl.uniform1i(u("uPas"), 8);
  gl.uniform1i(u("uCouches"), 2);
  gl.uniform1i(u("uDoigt"), 0);
  gl.uniform1i(u("uPlateau"), 1);
  const texture = (unite        , reduction        ) => {
    gl.activeTexture(gl.TEXTURE0 + unite);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, reduction], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]         ) gl.texParameteri(gl.TEXTURE_2D, p, v);
  };
  // premier dessin à blanc : le pilote finit de préparer le programme, loin des yeux
  const chauffer = async () => {
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const fini = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    while (fini && !gl.isContextLost() && gl.getSyncParameter(fini, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise((f) => setTimeout(f, 40));
  };
  await (options.calme ? options.calme(chauffer) : chauffer());
  const pixels = await photo;
  if (gl.isContextLost()) return null;
  texture(1, gl.LINEAR_MIPMAP_LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  gl.generateMipmap(gl.TEXTURE_2D);
  // trace du doigt : un petit dessin 2D ; seul le carré touché part vers la carte graphique, le reste se calcule là-bas
  const DL = 960, DH = 630, R = 17, C = R * 4;
  const feuille = (l        , h        ) => {
    const c = document.createElement("canvas");
    c.width = l;
    c.height = h;
    return c;
  };
  const doigt = feuille(DL, DH), tampon = feuille(C, C);
  const d2 = doigt.getContext("2d", { willReadFrequently: true }) , dt2 = tampon.getContext("2d", { willReadFrequently: true }) ; // les deux en mémoire : sinon chaque trait attend la carte graphique
  const rond = dt2.createRadialGradient(R * 2, R * 2, 0, R * 2, R * 2, R * 1.9);
  rond.addColorStop(0, "#fff");
  rond.addColorStop(0.42, "#f0f0f0");
  rond.addColorStop(1, "#000");
  dt2.fillStyle = rond;
  dt2.fillRect(0, 0, C, C);
  texture(0, gl.LINEAR);
  let reste = 1; // part de l'écriture encore visible
  /** Baisse le dessin ; à zéro, la feuille est neuve. */
  const voiler = (garde        ) => {
    d2.fillStyle = `rgb(0 0 0 / ${1 - garde})`;
    d2.fillRect(0, 0, DL, DH);
    if (garde) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, doigt);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, DL, DH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    reste = 1;
  };
  voiler(0);
  // longs traits du choix : un par rencontre retenue, de droite à gauche comme le geste du prêtre. Ce ne sont pas des signes.
  let traits                                                 = [], tTraits = 0;
  const formes = new Float32Array(16), forces = new Float32Array(4);
  const avancer = (t        ) => {
    const dt = Math.min(50, Math.max(0, t - tTraits));
    tTraits = t;
    forces.fill(0);
    let bouge = false;
    traits.forEach((s, i) => {
      if (s.va) s.long = Math.min(1, s.long + dt / 850);
      else s.force = Math.max(0, s.force - dt / 600);
      if (s.va ? s.long < 1 : s.force > 0) bouge = true;
      formes.set([traits.length > 1 ? 0.5 - i / (traits.length - 1) : 0, 1.2 - (i % 2) * 0.16, i % 2 ? 0.03 : -0.025, 2.2 * doux(s.long)], i * 4);
      forces[i] = s.force;
    });
    gl.uniform4fv(U.traits, formes);
    gl.uniform4fv(U.forces, forces);
    return bouge;
  };

  const vide = ()         => ({ cases: 0, signe: 0, trace: 0, efface: 0, debut: 0, duree: 0 });
  let a = vide(), b = vide(); // a : signe qui part ; b : signe qui vient
  let passage = 0; // nombre de passages de la paume : la poudre change à chaque fois
  let place        = { x: 0, y: 0, l: 300 }, cible = place, depart = place, tPlace = -1e9;
  let lum = { x: -0.16, y: 0.987 }, lumCible = lum;
  let ouvert = 0, tOuvert = -1, dernier                                  = null, tRelache = 0, encre = false;
  // finesse du dessin : 1,5 au plus (le grain de la poudre cache le reste) ; un téléphone trop lent descend à 1, puis 0,75
  let finesse = 1.5, avantBaisse = 0, tImage = 0, taille = { l: 1, h: 1 };
  const ecarts           = [];
  const adapter = (ecart        ) => {
    ecarts.push(ecart);
    if (ecarts.length < 16) return;
    const milieu = ecarts.sort((x, y) => x - y)[8], avant = finesse;
    ecarts.length = 0;
    if (avantBaisse && milieu > avantBaisse * 0.85) {
      finesse = finesse < 1 ? 1 : 1.5; // rien gagné : la lenteur vient d'ailleurs, on rend la finesse et on n'y touche plus
      avantBaisse = Infinity;
    } else if (avantBaisse !== Infinity) {
      avantBaisse = milieu > 24 && finesse > 0.75 ? milieu : 0;
      if (avantBaisse) finesse = finesse > 1 ? 1 : 0.75;
    }
    if (finesse !== avant) dimensionner();
  };
  const dimensionner = () => {
    ratio = Math.min(finesse, window.devicePixelRatio || 1);
    const L = Math.max(1, Math.round(taille.l * ratio)), H = Math.max(1, Math.round(taille.h * ratio));
    if (canvas.width === L && canvas.height === H) return false;
    canvas.width = L;
    canvas.height = H;
    return true;
  };
  let ratio = 1, raf = 0, perdu = false, arrete = false, visible = true;
  let fini                      = null;
  const demander = () => {
    if (!raf && !perdu && !arrete && visible) raf = requestAnimationFrame(image);
  };
  function image(t        ) {
    raf = 0;
    if (perdu || arrete || !gl) return;
    let encore = false;
    if (tImage) adapter(t - tImage);
    if (tOuvert < 0) tOuvert = t;
    if (ouvert < 1) {
      ouvert = Math.min(1, Math.max(0, t - tOuvert) / 900);
      encore = true;
    }
    const k = Math.min(1, (t - tPlace) / 1100), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
    place = k >= 1 ? cible : { x: depart.x + (cible.x - depart.x) * e, y: depart.y + (cible.y - depart.y) * e, l: depart.l + (cible.l - depart.l) * e };
    if (k < 1) encore = true;
    // la lumière suit le pointeur avec retard
    lum = { x: lum.x + (lumCible.x - lum.x) * 0.08, y: lum.y + (lumCible.y - lum.y) * 0.08 };
    if (Math.abs(lum.x - lumCible.x) + Math.abs(lum.y - lumCible.y) > 0.004) encore = true;
    // la paume lisse l'ancien signe, puis le nouveau se trace
    if (a.duree && a.efface < 1) {
      a.efface = Math.min(1, (t - a.debut) / a.duree);
      encore = true;
      if (a.efface >= 1) a = vide();
    }
    if (b.cases && b.trace < 1) {
      b.trace = Math.min(1, Math.max(0, (t - b.debut) / b.duree));
      encore = true;
    }
    // la poudre se referme après le geste
    if (encre && tRelache && t - tRelache > 1500) {
      reste = 0.84 ** ((t - tRelache - 1500) / 90);
      encre = encore = t - tRelache < 4200;
      if (!encre) {
        voiler(0);
        fini?.();
      }
    }
    if (tTraits && avancer(t)) encore = true;
    else tTraits = 0;
    const s = (place.l / PHOTO.l) * ratio;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.centre, place.x * ratio + (PHOTO.cx - PHOTO.l / 2) * s, canvas.height - place.y * ratio - (PHOTO.cy - PHOTO.h / 2) * s);
    gl.uniform1f(U.rayon, PHOTO.r * s);
    gl.uniform1f(U.ouvert, doux(ouvert));
    gl.uniform2f(U.lumiere, lum.x, lum.y);
    gl.uniform4f(U.a, a.cases, a.signe, a.trace, a.duree ? doux(a.efface) : 0);
    gl.uniform4f(U.b, b.cases, b.signe, b.cases === 1 ? b.trace : sortie(b.trace), 0);
    gl.uniform2f(U.poudres, (passage + 1) % 2, passage % 2);
    gl.uniform1f(U.encre, reste);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    tImage = encore ? t : 0;
    if (encore) demander();
  }
  const surPerte = (e       ) => {
    e.preventDefault();
    perdu = true;
    cancelAnimationFrame(raf);
    raf = 0;
    options.perdu();
  };
  canvas.addEventListener("webglcontextlost", surPerte);
  /** Point du canvas (pixels CSS) → repère du creux. */
  const vers = (x        , y        ) => {
    const s = place.l / PHOTO.l;
    return { x: ((x - place.x) / s + PHOTO.l / 2 - PHOTO.cx) / PHOTO.r, y: -((y - place.y) / s + PHOTO.h / 2 - PHOTO.cy) / PHOTO.r };
  };
  return {
    tailler(l        , h        ) {
      taille = { l, h };
      if (dimensionner()) {
        cancelAnimationFrame(raf); // changer la taille efface le dessin : on le refait tout de suite
        tImage = 0;
        image(performance.now());
      }
      demander();
    },
    placer(p       , immediat = false) {
      depart = immediat ? p : place;
      cible = p;
      tPlace = immediat ? -1e9 : performance.now();
      demander();
    },
    aller(etat      , immediat = false) {
      if (b.cases === etat.cases && (etat.cases !== 1 || b.signe === etat.signe)) return;
      const t = performance.now(), avant = b.cases > 0 && b.trace > 0 && !immediat;
      a = avant ? { ...b, trace: b.cases === 1 ? b.trace : sortie(b.trace), efface: 0, debut: t, duree: 760 } : vide();
      if (avant) passage++;
      b = etat.cases ? { cases: etat.cases, signe: etat.signe, trace: immediat ? 1 : 0, efface: 0, debut: t + (avant ? 640 : 0), duree: DUREES[etat.cases] } : vide();
      demander();
    },
    /** Ce point est-il dans la poudre ? */
    dedans(x        , y        ) {
      const p = vers(x, y);
      return Math.abs(p.x) < 1.5 && Math.abs(p.y) < 0.95;
    },
    ecrire(x        , y        , premier         ) {
      const v = vers(x, y), p = { x: (v.x / 3.2 + 0.5) * DL, y: (0.5 - v.y / 2.1) * DH }, de = premier || !dernier ? p : dernier;
      const n = Math.max(1, Math.ceil(Math.hypot(p.x - de.x, p.y - de.y) / (R * 0.35)));
      if (reste < 1) voiler(reste);
      d2.globalCompositeOperation = "lighten";
      for (let i = 1; i <= n; i++) d2.drawImage(tampon, de.x + (p.x - de.x) * (i / n) - R * 2, de.y + (p.y - de.y) * (i / n) - R * 2);
      d2.globalCompositeOperation = "source-over";
      const g = Math.max(0, Math.floor(Math.min(de.x, p.x) - R * 2)), h = Math.max(0, Math.floor(Math.min(de.y, p.y) - R * 2));
      const l = Math.min(DL, Math.ceil(Math.max(de.x, p.x) + R * 2)) - g, b = Math.min(DH, Math.ceil(Math.max(de.y, p.y) + R * 2)) - h;
      if (l > 0 && b > 0) gl.texSubImage2D(gl.TEXTURE_2D, 0, g, h, gl.RGBA, gl.UNSIGNED_BYTE, d2.getImageData(g, h, l, b));
      dernier = p;
      encre = true;
      tRelache = 0;
      demander();
    },
    relacher(ensuite             ) {
      dernier = null;
      tRelache = performance.now();
      fini = ensuite ?? null;
      setTimeout(demander, 1520); // rien ne bouge d'ici là
    },
    /** Un long trait par choix retenu ; un choix retiré laisse la poudre se refermer. Liste vide : poudre lisse. */
    tracer(choix                    , immediat = false) {
      traits = choix.map((va, i) => {
        const t = traits[i];
        if (immediat || !t) return { va, long: va && immediat ? 1 : 0, force: va ? 1 : 0 };
        return va && !t.va ? { va, long: 0, force: 1 } : { ...t, va };
      });
      if (encre) voiler(0);
      encre = false;
      dernier = null;
      tTraits = performance.now();
      demander();
    },
    /** Lumière penchée vers le pointeur, -1 à 1 sur chaque axe ; elle vient toujours d'en haut, comme sur la photo. */
    eclairer(x        , y        ) {
      const angle = -0.16 + x * 0.75;
      lumCible = { x: Math.sin(angle), y: Math.cos(angle) * (1 - Math.max(0, y) * 0.35) };
      demander();
    },
    montrer(v         ) {
      visible = v;
      if (v) demander();
      else {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    arreter() {
      arrete = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener("webglcontextlost", surPerte);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
