// La musique du pass. Pendant les étapes, l'intro tourne en boucle ; l'orchestre entre quand le prénom apparaît.
// Un navigateur ne laisse sortir un son qu'après un geste sur la page : le tout premier toucher, clic ou touche suffit, où qu'il soit.
// Le fichier est brouillé et n'existe en clair qu'en mémoire : pas de lecteur, pas d'adresse audio, rien à enregistrer depuis la page.
const MESURE = 2.7265, TEMPS = MESURE / 4, BOUCLE = { intro: [0.319, 11.225], fete: [11.225, 71.208] }, VOLUME = 0.72, CLE = new TextEncoder().encode("raphia de Ouidah");
const Ctx = window.AudioContext || window.webkitAudioContext;
let ctx, sortie, oreille, bandes, tampon, src, phase = "intro", creux = 0;

const joue = () => !!src && ctx.state === "running";
function lancer(p, quand = 0) {
  const s = ctx.createBufferSource(), g = ctx.createGain(), t = Math.max(ctx.currentTime + 0.02, quand), [a, b] = BOUCLE[p];
  s.buffer = tampon; s.loop = true; s.loopStart = a; s.loopEnd = b; s.connect(g).connect(sortie); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.008); s.start(t, a);
  if (src) { src.g.gain.setTargetAtTime(0, t, 0.018); src.s.stop(t + 0.2); } src = { s, g, t, p };
}
function reveiller() {
  if (!ctx || document.hidden) return; if (ctx.state !== "running") ctx.resume().then(suivre, () => {}); else suivre();
}
function suivre() { if (!tampon || ctx.state !== "running") return; if (!src) lancer(phase); sortie.gain.cancelScheduledValues(ctx.currentTime); sortie.gain.setTargetAtTime(VOLUME, ctx.currentTime, 0.25); }

/** À appeler dès l'ouverture : le premier geste est attrapé même si la musique n'est pas encore arrivée. */
export function ecouter() {
  if (!Ctx || ctx) return; ctx = new Ctx({ latencyHint: "playback" }); try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
  sortie = ctx.createGain(); sortie.gain.value = 0; oreille = ctx.createAnalyser(); oreille.fftSize = 512; oreille.smoothingTimeConstant = 0.55; bandes = new Uint8Array(oreille.frequencyBinCount); sortie.connect(oreille); oreille.connect(ctx.destination);
  for (const g of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) addEventListener(g, reveiller, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) return reveiller(); sortie.gain.setTargetAtTime(0, ctx.currentTime, 0.08); setTimeout(() => document.hidden && ctx.suspend(), 350); });
}
export async function charger(url) {
  if (!ctx) return; try { const r = await fetch(url); if (!r.ok) return; const o = new Uint8Array(await r.arrayBuffer()); for (let i = 0; i < o.length; i++) o[i] ^= CLE[i % CLE.length] ^ ((i * 7 + 13) & 255); tampon = await ctx.decodeAudioData(o.buffer); suivre(); } catch (e) { console.warn("sans musique :", e.message); }
}
/** Durée ajustée pour tomber sur le prochain temps de la musique : les photos et le prénom se posent en rythme. */
export function enRythme(ms) { if (!joue()) return ms; const n = ctx.currentTime - src.t + ms / 1000; return Math.round(ms + (Math.ceil(n / TEMPS) * TEMPS - n) * 1000); }
/** Durée d'un temps en ms, 0 sans musique. */
export const temps = () => (joue() ? TEMPS * 1000 : 0);
/** Fait entrer l'orchestre dans « ms » (déjà ajusté par enRythme). Sans musique en cours, il servira de départ. */
export function fete(ms = 0) { if (phase === "fete") return; phase = "fete"; if (joue()) lancer("fete", ctx.currentTime + ms / 1000); }
/** Force des basses à cet instant, de 0 à 1, et balancement gauche-droite calé sur les temps. */
export function pouls() { if (!joue()) return 0; oreille.getByteFrequencyData(bandes); const v = (bandes[1] + bandes[2]) / 510; creux += (v - creux) * 0.03; return Math.max(0, Math.min(1, (v - creux) * 3.2 + 0.25)); }
export const balance = () => (joue() ? Math.sin((Math.PI * (ctx.currentTime - src.t)) / TEMPS / 2) : 0);
export const etatSon = () => ({ etat: ctx?.state, phase: src?.p || null, prete: !!tampon, t: ctx?.currentTime, oreille, depart: src?.t });
