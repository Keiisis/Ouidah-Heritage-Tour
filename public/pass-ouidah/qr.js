// QR du pass, fabriqué sur le téléphone : il s'affiche même sans connexion. Version 4, correction Q (un quart du code peut être abîmé),
// 46 octets au plus. Résultat identique, module par module, à la bibliothèque « qrcode » (tests-oht/pass-qr.test.mjs).
const N = 33, EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 285; }
const fois = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
let G = [1]; for (let i = 0; i < 26; i++) G = [...G, 0].map((v, k) => v ^ (k ? fois(G[k - 1], EXP[i]) : 0));
const correction = (bloc) => { const r = [...bloc, ...new Array(26).fill(0)]; for (let i = 0; i < bloc.length; i++) { const c = r[i]; if (c) G.forEach((g, k) => (r[i + k] ^= fois(g, c))); } return r.slice(bloc.length); };
const MASQUES = [(y, x) => (y + x) % 2, (y) => y % 2, (y, x) => x % 3, (y, x) => (y + x) % 3, (y, x) => ((y >> 1) + Math.floor(x / 3)) % 2, (y, x) => ((y * x) % 2) + ((y * x) % 3), (y, x) => (((y * x) % 2) + ((y * x) % 3)) % 2, (y, x) => (((y * x) % 3) + ((y + x) % 2)) % 2];
function octets(texte) {
  const t = new TextEncoder().encode(texte); if (t.length > 46) throw new Error("adresse trop longue pour le QR du pass");
  const bits = [4, t.length >> 4, t.length & 15]; for (const o of t) bits.push(o >> 4, o & 15); bits.push(0); // groupes de 4 bits : mode, longueur, texte, fin
  const d = []; for (let i = 0; i < bits.length; i += 2) d.push((bits[i] << 4) | bits[i + 1]); for (let i = 0; d.length < 48; i++) d.push(i % 2 ? 17 : 236);
  const b = [d.slice(0, 24), d.slice(24)], c = b.map(correction), r = []; for (let i = 0; i < 24; i++) r.push(b[0][i], b[1][i]); for (let i = 0; i < 26; i++) r.push(c[0][i], c[1][i]); return r;
}
/** La grille du code : 33 lignes de 33 modules, 1 = foncé. */
export function grille(texte) {
  const m = Array.from({ length: N }, () => new Uint8Array(N)), pris = Array.from({ length: N }, () => new Uint8Array(N)), poser = (y, x, v) => { m[y][x] = v ? 1 : 0; pris[y][x] = 1; };
  for (const [oy, ox] of [[0, 0], [0, N - 7], [N - 7, 0]]) for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) if (m[oy + y] && ox + x >= 0 && ox + x < N) { const k = Math.max(Math.abs(y - 3), Math.abs(x - 3)); poser(oy + y, ox + x, k !== 2 && k < 4); }
  for (let i = 8; i < N - 8; i++) { poser(6, i, i % 2 === 0); poser(i, 6, i % 2 === 0); }
  for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) poser(26 + y, 26 + x, Math.max(Math.abs(y), Math.abs(x)) !== 1);
  const format = (k) => { const d = (3 << 3) | k; let r = d << 10; for (let i = 14; i >= 10; i--) if ((r >> i) & 1) r ^= 1335 << (i - 10); const b = ((d << 10) | r) ^ 21522; for (let i = 0; i < 15; i++) { const v = (b >> i) & 1; poser(i < 6 ? i : i < 8 ? i + 1 : N - 15 + i, 8, v); poser(8, i < 8 ? N - 1 - i : i < 9 ? 7 : 14 - i, v); } poser(N - 8, 8, 1); };
  format(0);
  const suite = octets(texte); let i = 0; for (let x = N - 1, haut = true; x > 0; x -= 2, haut = !haut) { if (x === 6) x--; for (let k = 0; k < N; k++) { const y = haut ? N - 1 - k : k; for (const c of [x, x - 1]) if (!pris[y][c]) { m[y][c] = i >> 3 < suite.length ? (suite[i >> 3] >> (7 - (i & 7))) & 1 : 0; i++; } } }
  const masquer = (k) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!pris[y][x] && !MASQUES[k](y, x)) m[y][x] ^= 1; };
  const defauts = () => {
    let p = 0, fonces = 0;
    for (const lu of [(a, b) => m[a][b], (a, b) => m[b][a]]) for (let a = 0; a < N; a++) { let suiteDe = 0, avant = -1, b11 = 0; for (let b = 0; b < N; b++) { const v = lu(a, b); if (v === avant) suiteDe++; else { if (suiteDe >= 5) p += suiteDe - 2; avant = v; suiteDe = 1; } b11 = ((b11 << 1) & 2047) | v; if (b >= 10 && (b11 === 1488 || b11 === 93)) p += 40; } if (suiteDe >= 5) p += suiteDe - 2; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { fonces += m[y][x]; if (y && x && (m[y][x] + m[y - 1][x] + m[y][x - 1] + m[y - 1][x - 1]) % 4 === 0) p += 3; }
    return p + 10 * Math.abs(Math.ceil((fonces * 100) / (N * N) / 5) - 10);
  };
  let mieux = 0, moins = Infinity; for (let k = 0; k < 8; k++) { format(k); masquer(k); const p = defauts(); masquer(k); if (p < moins) { moins = p; mieux = k; } }
  masquer(mieux); format(mieux); return m;
}
/** Le dessin OHT : fils de raphia verticaux, yeux à cœur de latérite, emblème au centre (mêmes mesures que les QR imprimés). */
export async function dessinerQr(texte) {
  const m = grille(texte), C = document.createElement("canvas"), g = C.getContext("2d"), E = 32, c = N / 2, R = 5.05, MARINE = "#122460", LATERITE = "#ac3215";
  C.width = C.height = N * E; g.fillStyle = "#fff"; g.fillRect(0, 0, C.width, C.height); g.scale(E, E);
  const oeil = (x, y) => (x < 7 && y < 7) || (x >= N - 7 && y < 7) || (x < 7 && y >= N - 7), plein = (x, y) => y >= 0 && y < N && m[y][x] && !oeil(x, y) && Math.hypot(x + 0.5 - c, y + 0.5 - c) >= R;
  const rond = (x, y, l, h, r) => { g.moveTo(x + r, y); g.arcTo(x + l, y, x + l, y + h, r); g.arcTo(x + l, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + l, y, r); g.closePath(); };
  let s = 7; for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) if (plein(x, y) && !plein(x, y - 1)) { let h = 1; while (plein(x, y + h)) h++; s = (s * 16807) % 2147483647; g.fillStyle = s / 2147483647 < 0.2 ? LATERITE : MARINE; g.beginPath(); rond(x + 0.07, y + 0.03, 0.86, h - 0.06, 0.43); g.fill(); }
  for (const [x, y] of [[0, 0], [N - 7, 0], [0, N - 7]]) { g.fillStyle = MARINE; g.beginPath(); rond(x, y, 7, 7, 0.6); rond(x + 1, y + 1, 5, 5, 0.32); g.fill("evenodd"); g.fillStyle = LATERITE; g.beginPath(); rond(x + 2, y + 2, 3, 3, 0.28); g.fill(); }
  const e = new Image(); e.src = "/pass-ouidah/img/oht-embleme.webp"; await e.decode().then(() => g.drawImage(e, c - R + 0.62, c - R + 0.62, (R - 0.62) * 2, (R - 0.62) * 2)).catch(() => {}); // sans l'emblème, le code se lit quand même
  return new Promise((ok, non) => C.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : non(new Error("QR non dessiné"))), "image/png"));
}
