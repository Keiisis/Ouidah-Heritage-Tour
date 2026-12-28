// Moteur « Le code s'ouvre » : 4 356 carreaux (les 33 × 33 modules du QR, chacun coupé en quatre) qui passent d'un état
// à l'autre. États : plan (QR, photo, pass) ou globe (points de terre). WebGL2 sans bibliothèque, une seule passe instanciée.
// Au repos, une photo est un simple rectangle plein écran : aucun carreau dessiné, donc peu de batterie.
export const N = 66 * 66, ARC = 156;
const RAD = Math.PI / 180;

const VS = `#version 300 es
precision highp float; precision highp int;
in vec2 q; in vec4 aA, aB, uA, uB, s;
uniform vec2 res, Ca, Cb; uniform float t, etal, spin, elan, tours, gR, taille, fil; uniform int kA, kB; uniform vec2 gC; uniform mat3 R; uniform vec3 rip;
out vec2 vq, vuA, vuB; out float vFace, vLum, vRond, vAl, vSol; out vec2 vT;
const float PI = 3.14159265;
struct E { vec2 p; vec2 l; float al; float rond; float sol; };
E etat(int k, vec4 a) {
  E e; e.al = 1.0; e.rond = 0.0; e.sol = 0.0;
  if (k == 2) {
    float h = a.w > 1.5 ? 1.0 + (a.w - 2.0) : 1.0; vec3 v = R * (a.xyz * h);
    e.p = gC + vec2(v.x, -v.y) * gR; bool estArc = a.w > 1.5; float d = estArc ? 1.9 : 1.0;
    e.l = vec2(taille * d) * mix(0.55, 1.0, smoothstep(-0.2, 0.9, v.z));
    e.al = smoothstep(-0.08, 0.28, v.z) * (estArc ? 1.0 : 0.92); e.rond = 1.0; e.sol = estArc ? 2.0 : 1.0;
  } else { e.p = a.xy; e.l = a.zw; }
  return e;
}
void main() {
  float l = clamp((t * (1.0 + etal) - s.x * etal), 0.0, 1.0);
  float e = l < 0.5 ? 4.0 * l * l * l : 1.0 - pow(-2.0 * l + 2.0, 3.0) / 2.0;
  E A = etat(kA, aA), B = etat(kB, aB); float vol = sin(PI * l);
  vec2 C = mix(Ca, Cb, e), p = mix(A.p, B.p, e), d = p - C; float a = spin * vol * (0.55 + 0.9 * s.z);
  p = C + mat2(cos(a), sin(a), -sin(a), cos(a)) * d * (1.0 + elan * vol * (0.25 + s.w)) ;
  float ang = PI * e * (1.0 + 2.0 * floor(tours * s.y + 0.5)), c = cos(ang);
  float onde = 0.0;
  if (rip.z > 0.0) { float r = length(p - rip.xy); float f = rip.z * 620.0; onde = exp(-pow((r - f) / 90.0, 2.0)) * (1.0 - rip.z); c *= cos(onde * 1.25); }
  vec2 dim = mix(A.l, B.l, e) * (1.0 + 0.85 * vol * s.w * min(1.0, elan * 2.2));
  dim.x *= max(abs(c), 0.02);
  // en vol, chaque carreau s'étire en fil de raphia, pointé vers le centre de la ronde
  float tire = fil * vol; dim *= vec2(1.0 - 0.45 * min(1.0, tire), 1.0 + 4.6 * tire); vec2 dB = B.p - C; float phi = (atan(dB.y, dB.x) - PI * 0.5) * smoothstep(0.0, 0.7, tire) + a * min(1.0, fil * 3.0);
  if (kA != 2 && kB != 2) dim += 0.7 * (1.0 - vol);
  vec2 P = p + mat2(cos(phi), sin(phi), -sin(phi), cos(phi)) * (q * dim); P.y -= onde * 10.0;
  gl_Position = vec4(P.x / res.x * 2.0 - 1.0, 1.0 - P.y / res.y * 2.0, 0.0, 1.0);
  vq = q; vec2 u = q + 0.5; vuA = uA.xy + u * uA.zw; vuB = uB.xy + vec2(c < 0.0 && kA != kB ? u.x : u.x, u.y) * uB.zw;
  vFace = c >= 0.0 ? 0.0 : 1.0; if (rip.z > 0.0 && t >= 1.0) vFace = 1.0;
  vLum = mix(1.0, 0.45 + 0.55 * abs(c), min(1.0, vol + onde)); vRond = mix(A.rond, B.rond, e); vAl = mix(A.al, B.al, e); vSol = mix(A.sol, B.sol, step(0.5, e)); vT = P / res;
}`;

const FS = `#version 300 es
precision highp float; precision highp int;
in vec2 vq, vuA, vuB; in float vFace, vLum, vRond, vAl, vSol; in vec2 vT;
uniform sampler2D tA, tB, rA, rB, tC, tT; uniform int kA, kB; uniform float zA, zB, jour, or_, tps; uniform vec2 par, angle, flou, reA, reB; uniform vec3 nuit, terre, soleil; uniform bool planA, planB; uniform vec4 disque[2], tete[2], foudre; uniform int nD, nS; // 2 disques, 16 lectures : bornes données à l'exécution, sinon la carte déplie tout
out vec4 o; bool cote; // vrai : la photo d'arrivée. Une seule photo est calculée par point
vec4 lire(vec2 p, vec2 dx, vec2 dy) { return cote ? textureGrad(tB, p, dx, dy) : textureGrad(tA, p, dx, dy); }
vec3 relief(vec2 p) { return cote ? textureLod(rB, p, 0.0).rgb : textureLod(rA, p, 0.0).rgb; }
float al1(float x) { return fract(sin(x * 91.17) * 43758.5453); }
float bruit(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(al1(i), al1(i + 1.0), f) - 0.5; }
vec3 lumiere(vec3 c) { /* la lumière réelle de Ouidah : plein jour neutre, heure dorée, nuit bleue */
  vec3 n = c * vec3(0.60, 0.68, 0.98) * 0.72; c = mix(n, c, jour); return mix(c, c * vec3(1.10, 0.99, 0.80) + vec3(0.02, 0.008, 0.0), or_);
}
float trait(vec2 p, float x, float g, float haut, float bas) { /* éclair : ligne brisée, coeur fin et halo */
  float b = x + bruit(p.y * 8.0 + g) * 0.26 + bruit(p.y * 27.0 + g * 3.0) * 0.08 + bruit(p.y * 83.0 + g) * 0.022, d = abs(p.x - b);
  return (0.0022 / (d + 0.0011) + 0.018 / (d + 0.06)) * smoothstep(haut - 0.01, haut + 0.02, p.y) * (1.0 - smoothstep(bas - 0.05, bas, p.y));
}
vec3 photo(vec2 u, vec2 dx, vec2 dy, float z, vec2 re) {
  vec2 w = 0.5 + (u - 0.5) * z, p = w; vec3 m = vec3(0.45, 0.0, 0.0);
  if (re.x > 0.5) { /* relief : on cherche le point de la photo visible sous ce pixel quand la caméra bouge */
    for (int i = 0; i < 4; i++) { m = relief(p); p = w - par * (m.r - 0.45); }
    p += m.g * vec2(sin(p.y * 230.0 - tps * 2.1 + 2.2 * sin(p.x * 29.0 + tps * 0.7)), 0.45 * sin(p.y * 140.0 + p.x * 23.0 + tps * 1.6)) * 0.0026;
    p += m.b * vec2(sin(p.y * 36.0 + p.x * 19.0 - tps * 3.0) + 0.5 * sin(p.y * 81.0 - p.x * 44.0 - tps * 5.2), 0.45 * sin(p.x * 47.0 - tps * 3.6)) * 0.0046;
  }
  vec3 c = lire(p, dx * z, dy * z).rgb;
  if (re.y > 0.5) for (int k = 0; k < nD; k++) { /* la robe tourne dans son vrai contour ; la tête du masque reste droite */
    vec4 q = disque[k]; if (q.z <= 0.0) continue; vec2 d = (p - q.xy) * vec2(q.w, 1.0); float v = (float(k) + 0.5) / 2.0, th = atan(d.y, d.x) / 6.2831853 + 0.5, l = length(d) / max(textureLod(tC, vec2(th, v), 0.0).r * q.z, 0.001);
    if (l < 1.0) {
      float A = k == 0 ? angle.x : angle.y, F = k == 0 ? flou.x : flou.y, g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); vec3 s = vec3(0.0);
      for (int i = 0; i < nS; i++) { float a = th + (F * ((float(i) + g) / 16.0 - 0.5) - A) / 6.2831853, n = textureLod(tC, vec2(a, v), 0.0).r * q.z * l, x = (a - 0.5) * 6.2831853; s += textureLod(tT, q.xy + vec2(cos(x) / q.w, sin(x)) * n, 0.0).rgb; }
      c = mix(c, s / 16.0, (1.0 - smoothstep(0.965, 1.0, l)) * smoothstep(0.90, 1.08, length((p - tete[k].xy) * vec2(q.w, 1.0) / tete[k].zw)) * smoothstep(0.0, 0.002, F));
    }
  }
  if (re.x > 0.5) {
    float eclat = pow(max(0.0, sin(p.y * 310.0 - tps * 2.4 + 3.0 * sin(p.x * 41.0 + tps)) * sin(p.x * 170.0 + tps * 1.3)), 6.0); c *= 1.0 + m.g * eclat * 0.9; c *= 1.0 + m.b * 0.09 * sin(p.y * 36.0 + p.x * 19.0 - tps * 3.0 + 1.2);
    if (foudre.z > 0.001) { /* l'éclair tombe derrière ce qui est proche, et éclaire tout */
      float ciel = 1.0 - smoothstep(0.06, 0.24, m.r); c *= 1.0 + foudre.z * vec3(0.75, 0.9, 1.3) * (0.35 + 0.9 * m.r);
      c += foudre.z * ciel * (trait(p, foudre.x, foudre.y, -0.1, foudre.w) + 0.55 * trait(p, foudre.x + 0.1, foudre.y + 5.0, 0.16, foudre.w - 0.07) + 0.10) * vec3(0.72, 0.82, 1.0);
    }
  }
  return lumiere(c);
}
void main() {
  bool dos = vFace > 0.5; vec3 c; float al = vAl; vec4 tx; int k = dos ? kB : kA; bool plan = dos ? planB : planA;
  cote = dos; vec2 u = dos ? vuB : vuA, ax = dFdx(vuA), ay = dFdy(vuA), bx = dFdx(vuB), by = dFdy(vuB), dx = dos ? bx : ax, dy = dos ? by : ay;
  if (k == 2) c = vSol > 1.5 ? soleil : terre;
  else if (k == 1) c = nuit;
  else if (plan) { tx = lire(u, dx, dy); c = tx.rgb; al *= tx.a; }
  else c = photo(u, dx, dy, dos ? zB : zA, dos ? reB : reA);
  c *= vLum;
  float r = mix(0.0, 0.5, vRond); vec2 d = abs(vq) - (0.5 - r); float b = length(max(d, 0.0)) - r, bw = fwidth(b);
  if (vRond > 0.01) { float w = bw + 0.001; al *= 1.0 - smoothstep(-w, w, b); }
  if (al < 0.01) discard; o = vec4(c * al, al);
}`;

/* grains dans l'air : chacun a sa profondeur et passe derrière ce qui est plus proche que lui. genre 0 poussière, 1 braises, 2 pollen */
const PVS = `#version 300 es
precision highp float; precision highp int;
uniform float tps, genre, dpr, gain, z, fin; uniform vec2 par; uniform vec4 cad; out float vz, va; out vec2 vw;
float h(float x) { return fract(sin(x * 127.1) * 43758.5453); }
void main() {
  float i = float(gl_VertexID), a = h(i + 1.0), b = h(i + 7.3), c = h(i + 13.7), e = h(i + 19.1); vz = 0.10 + 0.9 * c; bool br = genre > 0.5 && genre < 1.5;
  vec2 v = br ? vec2((e - 0.5) * 0.02, -0.05 - 0.07 * a) : genre > 1.5 ? vec2((e - 0.5) * 0.012, -0.004 - 0.01 * a) : vec2(0.008 + 0.014 * e, -0.003 - 0.010 * a);
  vec2 s = fract(vec2(a, b) + v * tps * (0.4 + vz)); float bord = smoothstep(0.0, 0.14, s.y) * smoothstep(1.0, 0.78, s.y) * smoothstep(0.0, 0.06, s.x) * smoothstep(1.0, 0.94, s.x);
  s.x += sin(tps * (0.35 + e) + i) * (br ? 0.018 : 0.010); s.y *= fin; vw = 0.5 + ((cad.xy + s * cad.zw) - 0.5) * z + par * (vz - 0.45); s += par * (vz - 0.45) / (cad.zw * z);
  va = gain * bord * (br ? 0.55 + 0.45 * sin(tps * (5.0 + 7.0 * e) + i) : 0.65 + 0.35 * sin(tps * (0.8 + e) + i)); gl_Position = vec4(s.x * 2.0 - 1.0, 1.0 - s.y * 2.0, 0.0, 1.0); gl_PointSize = dpr * (br ? mix(2.2, 6.0, vz * vz) : mix(2.0, 11.0, vz * vz * vz));
}`;
const PFS = `#version 300 es
precision highp float; precision highp int;
in float vz, va; in vec2 vw; uniform sampler2D rB; uniform float genre, jour; out vec4 o;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; bool br = genre > 0.5 && genre < 1.5; float cache = smoothstep(vz + 0.03, vz - 0.05, textureLod(rB, vw, 0.0).r), f = br ? exp(-d * d * 5.0) * 1.5 : (1.0 - d * d) * (1.0 - d * d);
  vec3 c = br ? mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.82, 0.42), exp(-d * d * 9.0)) : genre > 1.5 ? vec3(1.0, 0.93, 0.62) : vec3(1.0, 0.90, 0.72); o = vec4(c * f * va * cache * (br ? 1.0 : mix(0.30, 0.62, jour)), 0.0);
}`;

/* ordre de départ des carreaux : le geste propre à chaque jour. Rend 0 (premier) à 1 (dernier). */
const ORDRES = {
  soleil: (x, y, w, h) => 1 - y / h, colonnes: (x, y, w, h, a) => 0.62 * a(Math.floor(x / 14)) + 0.38 * (1 - y / h), cortege: (x, y, w) => (x / w) * 0.86 + 0.14 * (0.5 + 0.5 * Math.sin(y / 38)),
  eclair: (x, y, w) => Math.min(1, Math.abs(x - w * (0.5 + 0.16 * Math.sin(y / 47) + 0.05 * Math.sin(y / 13))) / (w * 0.55)) * 0.9, spirale: (x, y, w, h) => { const a = Math.atan2(y - h * 0.3, x - w / 2) / 6.2832 + 0.5; return (a + Math.hypot(x - w / 2, y - h * 0.3) / Math.hypot(w, h)) / 1.7; },
};

export class Moteur {
  /** La carte graphique compile à côté de la page : sur un téléphone, la première visite ne se fige plus. */
  static async creer(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power" });
    if (!gl) throw new Error("webgl2");
    const ext = gl.getExtension("KHR_parallel_shader_compile"); // demandée avant linkProgram : après, chaque question sur l'avancement fige la page
    const progs = [[VS, FS], [PVS, PFS]].map((sources) => { const p = gl.createProgram(); sources.forEach((s, i) => { const x = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); }); gl.linkProgram(p); return p; });
    const borne = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    const fini = () => gl.isContextLost() || (ext ? progs.every((p) => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) : gl.getSyncParameter(borne, gl.SYNC_STATUS) === gl.SIGNALED);
    while (!fini()) await new Promise((f) => setTimeout(f, 30));
    return new Moteur(canvas, gl, progs);
  }
  constructor(canvas, gl, progs) {
    this.c = canvas; this.gl = gl; this.tex = new Map(); this.vue = [0, 0]; this.finesse = 2; this.ecarts = []; this.baisse = 0; this.reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lire = (p) => { const u = {}; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p)?.map((x) => gl.getShaderInfoLog(x)).join(" ") || "contexte perdu"); for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return [p, u]; };
    const [p, u0] = lire(progs[0]); this.p = p; this.u = u0; [this.pp, this.pu] = lire(progs[1]); this.vide = gl.createVertexArray();
    gl.useProgram(p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const vao = (this.vao = gl.createVertexArray()); gl.bindVertexArray(vao);
    const attr = (nom, taille, div, data) => { const b = gl.createBuffer(), l = gl.getAttribLocation(p, nom); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, taille, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(l, div); return b; };
    const q = attr("q", 2, 0, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]));
    this.plein = gl.createVertexArray(); gl.bindVertexArray(this.plein); gl.bindBuffer(gl.ARRAY_BUFFER, q); const lq = gl.getAttribLocation(p, "q"); gl.enableVertexAttribArray(lq); gl.vertexAttribPointer(lq, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(vao);
    this.b = {}; for (const n of ["aA", "aB", "uA", "uB", "s"]) this.b[n] = attr(n, 4, 1, new Float32Array(N * 4));
    this.graine = new Float32Array(N * 4); let g = 11; this.alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < N * 4; i++) this.graine[i] = this.alea();
    this.couleurs({ nuit: "#0b1638", terre: "#f7f1e8", soleil: "#fdbf28" });
    ["tA", "tB", "rA", "rB", "tC", "tT"].forEach((n, i) => gl.uniform1i(this.u[n], i)); gl.uniform1i(this.u.nD, 2); gl.uniform1i(this.u.nS, 16); this.neutre = this.petite(new Uint8Array([115, 0, 0, 255]), 1, 1); this.jour = 1; this.or = 0; this.angle = [0, 0]; this.vit = [0, 0]; this.par = [0, 0]; this.but = [0, 0]; this.elan2 = 0; this.tps = 0; this.vieFin = 0; this.gain = 0; this.rip = null; this.file = Promise.resolve();
    this.boucle = this.boucle.bind(this); this.taille();
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.perdu = true; this.finir(); canvas.dispatchEvent(new CustomEvent("perdu")); });
  }
  couleurs(o) { for (const [k, h] of Object.entries(o)) this.gl.uniform3f(this.u[k], ...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)); }
  taille() {
    const w = this.c.clientWidth || innerWidth, h = this.c.clientHeight || innerHeight;
    if (w === this.vue[0] && h === this.vue[1]) return false;
    this.vue = [w, h]; this.dimensionner(); return true;
  }
  dimensionner() { const d = Math.min(devicePixelRatio || 1, this.finesse), [w, h] = this.vue; this.c.width = Math.round(w * d); this.c.height = Math.round(h * d); this.gl.viewport(0, 0, this.c.width, this.c.height); }
  /** Téléphone trop lent pendant un vol : le dessin perd en finesse, jamais en fluidité. Si rien n'est gagné, la finesse revient et n'est plus touchée. */
  adapter(ecart) {
    const l = this.ecarts; if (l.push(ecart) < 16) return; const milieu = l.sort((a, b) => a - b)[8], avant = this.finesse; l.length = 0;
    if (this.baisse && milieu > this.baisse * 0.85) { this.finesse = avant < 1.5 ? 1.5 : 2; this.baisse = Infinity; } else if (this.baisse !== Infinity) { this.baisse = milieu > 24 && avant > 1 ? milieu : 0; if (this.baisse) this.finesse = avant > 1.5 ? 1.5 : 1; }
    if (this.finesse !== avant) this.dimensionner();
  }
  petite(px, w, h) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  /** Garde au plus 9 images en mémoire (trois scènes, 45 Mo) : la plus ancienne qui n'est pas à l'écran est rendue au téléphone. */
  elaguer() { for (const [u, pr] of this.tex) { if (this.tex.size <= 9) return; const x = pr.fait; if (!x || [this.A, this.B].some((e) => e && [e.tex, e.rel, e.tissu].includes(x.t)) || u.includes("qr-")) continue; this.gl.deleteTexture(x.t); this.tex.delete(u); } }
  charger(url) {
    if (this.tex.has(url)) { const pr = this.tex.get(url); this.tex.delete(url); this.tex.set(url, pr); return pr; }
    const pr = (async () => {
      const rep = await fetch(url); if (!rep.ok) throw new Error(url); const im = await createImageBitmap(await rep.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
      const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); const r = { t, w: im.width, h: im.height }; im.close();
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      return r;
    })();
    this.tex.set(url, pr); pr.then((x) => { pr.fait = x; this.elaguer(); }, () => this.tex.delete(url)); return pr; // une image ratée se redemande la fois suivante
  }
  finir() { const f = this.anim?.fini; this.anim = null; this.t = 1; f?.(); }
  /** La robe fait des tours entiers et s'arrête exactement sur la photo. */
  tourner(tours = 3, ms = 4300) { if (this.reduit) return; this.rotation = { t0: performance.now(), ms, tours }; this.reveiller(ms + 5000); }
  /** La scène vit encore ms millisecondes (air, eau, tissus, caméra), puis ralentit et s'arrête : la batterie est épargnée. */
  reveiller(ms = 9000) { if (this.reduit) return; this.vieFin = Math.max(this.vieFin, performance.now() + ms); this.relancer(); }
  viserCamera(x, y) { this.but = [x, y]; this.reveiller(6000); }
  pousser(dy) { this.elan2 = Math.max(-1, Math.min(1, this.elan2 + dy / 220)); this.reveiller(5000); }
  foudroyer(force = 1) { if (this.reduit) return; this.coup = { t0: performance.now(), x: 0.24 + Math.random() * 0.52, g: Math.random() * 90, force }; this.reveiller(4000); }
  // ---- états : { k: 0 plan | 1 aplat nuit | 2 globe, pos, uv, tex, plan (QR net, sans lumière) }
  grille(x, y, w, h, cols, rows) {
    const cle = [x, y, w, h, cols, rows].join(); if (this.gr?.cle !== cle) this.gr = { cle, g: this.carreaux(x, y, w, h, cols, rows) }; return { ...this.gr.g }; // la même pour toutes les photos
  }
  carreaux(x, y, w, h, cols, rows) {
    const pos = new Float32Array(N * 4), uv = new Float32Array(N * 4), cw = w / cols, ch = h / rows;
    for (let i = 0; i < N; i++) { const j = i % (cols * rows), c = j % cols, r = (j / cols) | 0; pos.set([x + (c + 0.5) * cw, y + (r + 0.5) * ch, i < cols * rows ? cw : 0, i < cols * rows ? ch : 0], i * 4); uv.set([c / cols, r / rows, 1 / cols, 1 / rows], i * 4); }
    return { pos, uv };
  }
  async qr(url, boite) { const x = await this.charger(url); return { k: 0, plan: true, tex: x.t, url, boite, ...this.grille(boite.x, boite.y, boite.w, boite.h, 66, 66) }; }
  /** Un mot écrit par les carreaux : dessin (canvas transparent) posé dans une boîte. */
  mot(dessin, boite) {
    const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, dessin);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return { k: 0, plan: true, tex: t, ...this.grille(boite.x, boite.y, boite.w, boite.h, 99, 44) };
  }
  /** o : { genre: air (0 poussière, 1 braises, 2 pollen, null rien), robes: disques qui tournent, tissu: adresse de la robe sans la tête } */
  async photo(url, o = {}) {
    const [x, z, t] = await Promise.all([this.charger(url), this.charger(url.replace(".webp", "-z.webp")).catch(() => null), o.robes ? this.charger(url.replace(".webp", "-t.webp")).catch(() => null) : null]), [w, h] = this.vue, cols = Math.max(8, Math.round(Math.sqrt((N * w) / h))), rows = Math.floor(N / cols), e = { k: 0, tex: x.t, rel: z?.t, tissu: t?.t, robes: t && o.robes, genre: o.genre ?? null, url, plein: true, ...this.grille(0, 0, w, h, cols, rows) };
    if (e.robes && !e.robes.tex) { const n = 128, px = new Uint8Array(n * 2 * 4); e.robes.forEach((r, l) => { for (let i = 0; i < n; i++) px[(l * n + i) * 4] = parseInt(r.k.substr(i * 2, 2), 16); }); e.robes.tex = this.petite(px, n, 2); }
    const r = w / h / (x.w / x.h), sx = r > 1 ? 1 : r, sy = r > 1 ? 1 / r : 1; e.cadre = [(1 - sx) / 2, (1 - sy) * 0.12, sx, sy]; /* rogné surtout par le bas : les visages restent */ e.res = [x.w, x.h]; return e;
  }
  nuit() { const [w, h] = this.vue, cols = Math.max(8, Math.round(Math.sqrt((N * w) / h))); return { k: 1, ...this.grille(0, 0, w, h, cols, Math.floor(N / cols)) }; }
  globe(points, centre, rayon) {
    const pos = new Float32Array(N * 4), v = new Int16Array(Uint8Array.from(atob(points), (c) => c.charCodeAt(0)).buffer), n = v.length / 2;
    for (let i = ARC; i < N; i++) { const j = (i - ARC) % n; pos.set([...vec(v[j * 2] / 180, v[j * 2 + 1] / 180), 1], i * 4); }
    return (this.g = { k: 2, pos, uv: new Float32Array(N * 4), centre, rayon });
  }
  viser(de, vers, immediat) { // tourne la Terre vers le milieu du trajet et retrace l'arc
    const a = vec(...de), b = vec(...vers), dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), th = Math.acos(dot), g = this.g;
    for (let i = 0; i < ARC; i++) {
      const k = i / (ARC - 1), s = Math.sin(th) || 1, m = th < 0.02 ? a : a.map((x, j) => (Math.sin((1 - k) * th) * x + Math.sin(k * th) * b[j]) / s), h = 2 + Math.sin(Math.PI * k) * Math.min(0.42, th * 0.34);
      g.pos.set([...m, h], i * 4);
    }
    const m = norme(a.map((x, j) => x + b[j] * 1.02)), but = [Math.atan2(-m[2], m[0]) / RAD, Math.max(-38, Math.min(26, Math.asin(m[1]) / RAD - 26))];
    const dl = Math.abs(((de[0] - vers[0] + 540) % 360) - 180); if (dl < 28) but[0] -= 30 * (1 - dl / 28); /* trajet nord-sud : vu de côté pour garder la courbe */
    const d0 = this.cap || but; if (but[0] - d0[0] > 180) but[0] -= 360; if (d0[0] - but[0] > 180) but[0] += 360;
    this.cap = immediat ? but : d0; this.tour = { de: [...this.cap], but, t0: performance.now(), ms: immediat || this.reduit ? 1 : 1500 }; this.bouts = [a, b]; g.neuf = true; this.relancer();
  }
  projeter(v) { const R = rotation(this.cap), g = this.g, x = R[0] * v[0] + R[3] * v[1] + R[6] * v[2], y = R[1] * v[0] + R[4] * v[1] + R[7] * v[2], z = R[2] * v[0] + R[5] * v[1] + R[8] * v[2]; return [g.centre[0] + x * g.rayon, g.centre[1] - y * g.rayon, z]; }
  poser(e) { this.finir(); this.A = e; this.B = e; this.envoyer(); this.relancer(); }
  envoyer() { const gl = this.gl, put = (n, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.b[n]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); }; put("aA", this.A.pos); put("aB", this.B.pos); put("uA", cadrer(this.A)); put("uB", cadrer(this.B)); put("s", this.s || this.graine); }
  /** Passe à l'état B. o : ms, etal, spin, elan, tours, depuis [x,y] (point de départ de la vague), sens */
  vers(B, o = {}) {
    this.file = this.file.then(() => new Promise((fini) => {
      if (this.perdu) return fini(); // plus d'image à calculer : la page continue sans la scène
      const { ms = 1500, etal = 0.9, spin = 0, elan = 0, tours = 0, depuis = null, arrivee = null, bruit = 0.16, libre = false, fil = 0, ordre = null } = o, [w, h] = this.vue;
      this.A = this.B || B; this.B = B; const s = Float32Array.from(this.graine), [ox, oy] = depuis || [w / 2, h / 2], ref = libre || B.k === 2 ? this.A : B, dmax = Math.hypot(Math.max(ox, w - ox), Math.max(oy, h - oy));
      const rang = ORDRES[ordre], tire = (k) => { const x = Math.sin(k * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
      for (let i = 0; i < N; i++) { const P = ref.k === 2 ? [this.alea() * w, this.alea() * h] : [ref.pos[i * 4], ref.pos[i * 4 + 1]]; s[i * 4] = Math.min(1, (rang ? rang(P[0], P[1], w, h, tire) : Math.hypot(P[0] - ox, P[1] - oy) / dmax) * (1 - bruit) + this.alea() * bruit); }
      this.s = s; this.o = { etal, spin, elan, tours, fil, Ca: ref.k === 2 ? this.g.centre : [ox, oy], Cb: arrivee || (ref.k === 2 ? this.g.centre : [ox, oy]) }; this.envoyer(); this.zA = this.zB ?? 1; this.zt = performance.now(); this.gain = 0; if (B.plein) this.reveiller(ms + 13000);
      this.anim = { t0: performance.now(), ms: this.reduit ? 1 : ms, fini }; this.t = 0; this.relancer();
    }));
    return this.file;
  }
  toucher(x, y) { if (this.reduit || this.anim || !this.B?.plein) return; this.rip = { x, y, t0: performance.now() }; this.relancer(); }
  relancer() { if (!this.raf && !this.pause) this.raf = requestAnimationFrame(this.boucle); }
  dormir(v) { this.pause = v; if (!v) this.relancer(); }
  boucle(now) {
    this.raf = 0; if (this.perdu || !this.B) return; const gl = this.gl, u = this.u; let encore = false; if (this.anim && this.enVol) this.adapter(now - this.dessin); this.enVol = !!this.anim;
    if (this.anim) { this.t = Math.min(1, (now - this.anim.t0) / this.anim.ms); encore = true; if (this.t >= 1) { const f = this.anim.fini; this.anim = null; if (this.B === this.g) this.arc0 = now; f(); } }
    if (this.tour) { const k = Math.min(1, (now - this.tour.t0) / this.tour.ms), e = 1 - Math.pow(1 - k, 4); this.cap = this.tour.de.map((x, i) => x + (this.tour.but[i] - x) * e); encore = true; if (k >= 1) this.tour = null; }
    if (this.g?.neuf) { this.g.neuf = false; if (this.B === this.g) this.envoyer(); this.arc0 = now; }
    if (this.B === this.g && now - (this.arc0 || 0) < 1900) encore = true;
    const vie = this.reduit || !this.B.plein ? 0 : Math.min(1, Math.max(0, (this.vieFin - now) / 2600)), calme = !encore && !this.rip && !this.rotation && !this.coup; if (calme && vie > 0 && now - (this.dessin || 0) < 28) return this.relancer(); /* au repos : 30 images par seconde suffisent */
    const dt = Math.min(0.05, (now - (this.dessin || now)) / 1000); this.dessin = now; if (vie > 0) { this.tps += dt * vie; encore = true; }
    { const [w, h] = this.vue, ax = w > h ? 0.015 : 0.030, ay = w > h ? 0.013 : 0.012, L = Math.min(1, dt * 4.5); this.elan2 *= Math.exp(-2.6 * dt); const vx = this.but[0] + 0.62 * Math.sin(this.tps * 0.47), vy = this.but[1] + 0.5 * Math.cos(this.tps * 0.36) - this.elan2 * 1.6; this.par[0] += (vx * ax - this.par[0]) * L; this.par[1] += (vy * ay - this.par[1]) * L; this.gain += ((!this.anim && this.t >= 1 && vie > 0 ? vie : 0) - this.gain) * Math.min(1, dt * 1.6); }
    if (this.rotation) { const r = this.rotation, x = Math.min(1, (now - r.t0) / r.ms), k = 1 - x; [0, 1].forEach((i) => { const n = Math.max(1, r.tours - i) * (i ? -1 : 1); this.angle[i] = 6.2831853 * n * (1 - k ** 3); this.vit[i] = (Math.abs(n) * 18.849556 * k * k) / (r.ms / 1000); }); if (x >= 1) { this.rotation = null; this.angle = [0, 0]; this.vit = [0, 0]; } encore = true; }
    let fo = 0; if (this.coup) { const x = (now - this.coup.t0) / 1000; fo = this.coup.force * (x < 0.05 ? x / 0.05 : Math.exp(-(x - 0.05) * 10) + (x > 0.2 ? 0.6 * Math.exp(-(x - 0.2) * 6) : 0)); if (x > 1.1) this.coup = null; encore = true; }
    if (this.rip) { const k = (now - this.rip.t0) / 1100; if (k >= 1) this.rip = null; else encore = true; }
    // zoom très lent sur la photo au repos : 1 -> 0,94 en 14 s, puis immobile
    const zk = Math.min(1, (now - (this.zt || now)) / 14000); const po = this.B.plein && !this.reduit ? this.pouls?.() || 0 : 0; this.zB = 1 - 0.06 * (1 - Math.pow(1 - zk, 2)) - 0.007 * po; this.eclat = 1 + 1.1 * po; if (this.B.plein && zk < 1 && !this.reduit) encore = true;
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const { A, B, o = {} } = this, repos = !this.anim && this.t >= 1 && B.plein && !this.rip;
    gl.uniform2f(u.res, ...this.vue); gl.uniform2f(u.Ca, ...(o.Ca || [this.vue[0] / 2, this.vue[1] / 2])); gl.uniform2f(u.Cb, ...(o.Cb || [this.vue[0] / 2, this.vue[1] / 2])); gl.uniform1f(u.t, this.t); gl.uniform1f(u.etal, o.etal ?? 0.9); gl.uniform1f(u.spin, o.spin || 0); gl.uniform1f(u.elan, o.elan || 0); gl.uniform1f(u.tours, o.tours || 0); gl.uniform1f(u.fil, o.fil || 0); gl.uniform2f(u.angle, this.angle[0] % 6.2831853, this.angle[1] % 6.2831853); gl.uniform2f(u.flou, Math.min(0.62, this.vit[0] * 0.04), Math.min(0.62, this.vit[1] * 0.04)); gl.uniform1f(u.tps, this.tps); gl.uniform2f(u.par, ...this.par); gl.uniform4f(u.foudre, this.coup?.x || 0, this.coup?.g || 0, fo, this.vue[0] > this.vue[1] ? 0.86 : 0.43);
    gl.uniform2f(u.reA, A.rel ? 1 : 0, A.robes ? 1 : 0); gl.uniform2f(u.reB, B.rel ? 1 : 0, B.robes ? 1 : 0); const R = B.robes || A.robes, te = B.robes ? B : A; if (R) [0, 1].forEach((i) => { const d = R[i]; gl.uniform4f(u[`disque[${i}]`] || (u[`disque[${i}]`] = gl.getUniformLocation(this.p, `disque[${i}]`)), ...(d ? [...d.c, d.r, te.res[0] / te.res[1]] : [0, 0, 0, 1])); gl.uniform4f(u[`tete[${i}]`] || (u[`tete[${i}]`] = gl.getUniformLocation(this.p, `tete[${i}]`)), ...(d ? d.t : [0, 0, 1, 1])); });
    gl.uniform1i(u.kA, repos ? B.k : A.k); gl.uniform1i(u.kB, B.k); gl.uniform1i(u.planA, A.plan ? 1 : 0); gl.uniform1i(u.planB, B.plan ? 1 : 0);
    gl.uniform1f(u.zA, A.plein ? this.zA ?? 1 : 1); gl.uniform1f(u.zB, B.plein ? this.zB : 1); gl.uniform1f(u.jour, this.jour); gl.uniform1f(u.or_, this.or);
    const g = this.g; if (g) { gl.uniform2f(u.gC, ...g.centre); gl.uniform1f(u.gR, g.rayon); gl.uniform1f(u.taille, Math.max(2.1, g.rayon / 58)); gl.uniformMatrix3fv(u.R, false, rotation(this.cap || [2, 6])); }
    gl.uniform3f(u.rip, this.rip?.x || 0, this.rip?.y || 0, this.rip ? Math.max(0.001, (now - this.rip.t0) / 1100) : 0);
    [A.tex || B.tex || null, B.tex || A.tex || null, A.rel || this.neutre, B.rel || this.neutre, R?.tex || this.neutre, te.tissu || this.neutre].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    if (repos) { this.rectangle(); this.air(); } else {
      let debut = 0, n = N;
      if (B === g && !this.anim) { // arc tracé progressivement : points de l'arc au-delà du front laissés de côté
        const front = this.reduit ? 1 : Math.min(1, Math.max(0, (now - (this.arc0 || now) - 350) / 1300)), m = Math.round(ARC * front); this.instances(ARC, N - ARC); if (m) this.instances(0, m); n = 0;
      } else if (B === g) { debut = ARC; n = N - ARC; }
      if (n) this.instances(debut, n);
    }
    this.surImage?.(now); if (encore) this.relancer();
  }
  instances(debut, n) { const gl = this.gl; if (debut !== this.dec) { for (const k of ["aA", "aB", "uA", "uB", "s"]) { gl.bindBuffer(gl.ARRAY_BUFFER, this.b[k]); gl.vertexAttribPointer(gl.getAttribLocation(this.p, k), 4, gl.FLOAT, false, 0, debut * 16); } this.dec = debut; } gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
  air() { // grains dans la lumière, seulement quand la photo est posée
    const { gl, B, pu } = this; if (B.genre == null || !B.rel || this.gain < 0.01) return; const [w, h] = this.vue, p = w > h, n = B.genre === 1 ? 54 : 70;
    gl.useProgram(this.pp); gl.bindVertexArray(this.vide); gl.uniform1i(pu.rB, 3); gl.uniform1f(pu.tps, this.tps); gl.uniform1f(pu.genre, B.genre); gl.uniform1f(pu.dpr, this.c.width / w); gl.uniform1f(pu.gain, this.gain * (this.eclat || 1)); gl.uniform1f(pu.z, this.zB); gl.uniform1f(pu.fin, p ? 1 : 0.56); gl.uniform1f(pu.jour, this.jour); gl.uniform2f(pu.par, ...this.par); gl.uniform4f(pu.cad, ...B.cadre); gl.drawArrays(gl.POINTS, 0, n); gl.bindVertexArray(this.vao); gl.useProgram(this.p);
  }
  rectangle() { // photo au repos : un seul carreau plein écran
    const gl = this.gl, [w, h] = this.vue, ecran = [w / 2, h / 2, w, h], fixe = (n, v) => gl.vertexAttrib4fv((this.l ||= {})[n] ??= gl.getAttribLocation(this.p, n), v);
    gl.bindVertexArray(this.plein); fixe("aA", ecran); fixe("aB", ecran); fixe("uA", this.B.cadre); fixe("uB", this.B.cadre); fixe("s", [0, 0, 0, 0]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(this.vao);
  }
}
const vec = (lon, lat) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD)];
const norme = (v) => { const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };
export const pointTerre = vec;
function rotation([lon, lat]) { // colonnes d'une matrice qui amène (lon, lat) face au lecteur
  const f = vec(lon, lat), r = norme([f[2], 0, -f[0]]), up = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
  return [r[0], up[0], f[0], r[1], up[1], f[1], r[2], up[2], f[2]];
}
function cadrer(e) { // découpe « cover » de la photo dans les carreaux
  if (!e.cadre) return e.uv; if (e.uvc) return e.uvc; const o = new Float32Array(e.uv.length), [x, y, w, h] = e.cadre;
  for (let i = 0; i < o.length; i += 4) { o[i] = x + e.uv[i] * w; o[i + 1] = y + e.uv[i + 1] * h; o[i + 2] = e.uv[i + 2] * w; o[i + 3] = e.uv[i + 3] * h; } return (e.uvc = o);
}
