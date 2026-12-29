import { Moteur, pointTerre } from "./moteur.js";
import { terre, pays, fuseaux } from "./donnees.js";
import { D, programme, nouveauJeton, enregistrer, suivre as suivreChoix, scanne } from "./site.js";
import { dessinerQr } from "./qr.js";
import { robes } from "./photos.js";
import { ecouter, charger as chargerSon, enRythme, temps, fete, pouls, balance, etatSon } from "./son.js";
import { frange, imagePass, pdfPass, imageStory, agenda, donner, nomFichier, dansAppli } from "./objets.js";
import { plateau, RENCONTRES, PRIX } from "./fa.js";
import { T, LANGUES, HTML, jourSemaine } from "./textes.js";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], corps = document.body, params = new URLSearchParams(location.search);
const OUIDAH = [2.0855, 6.3634], WA = D.wa, SITE = location.origin, attendre = (ms) => new Promise((f) => setTimeout(f, ms));
const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches, essai = /^(localhost|127\.|192\.168\.)/.test(location.hostname), /* date simulée et remise à neuf : essais sur ce PC seulement */ depart = essai && params.get("t") ? Date.parse(params.get("t")) - Date.now() : 0, maintenant = () => new Date(Date.now() + depart);
const milliers = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " "), page = (x) => `${L === "FR" ? "" : `/${HTML[L]}`}${x}`;
const ech = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), maj1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---- pictogrammes Hugeicons du site (trait 1,5)
const pic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { fleche: pic("M18.5 12H5m8 6s6-4.419 6-6s-6-6-6-6"), bas: pic("M12 18.5V5m6 8s-4.419 6-6 6s-6-6-6-6"), plus: pic("M12.001 5v14.002m7.001-7H5"), coche: pic("m5 14l3.5 3.5L19 6.5"), garder: pic("M12 14.5V4.5m0 10c-.7 0-2.008-1.994-2.5-2.5m2.5 2.5c.7 0 2.008-1.994 2.5-2.5M20 16.5c0 2.482-.518 3-3 3H7c-2.482 0-3-.518-3-3"), agenda: pic("M16 2v4M8 2v4m13 6c0-4.243 0-6.364-1.465-7.682S15.857 4 11.999 4S5.93 4 4.464 5.318S3 7.758 3 12v2c0 4.243 0 6.364 1.464 7.682C5.93 23 8.286 23 12 23s6.071 0 7.535-1.318S21 18.242 21 14zM3 10h18"), partager: pic("M12 3v11m0-11c.7 0 2.008 1.994 2.5 2.5M12 3c-.7 0-2.008 1.994-2.5 2.5M8 10c-2.482 0-3 .518-3 3v5c0 2.482.518 3 3 3h8c2.482 0 3-.518 3-3v-5c0-2.482-.518-3-3-3"), chevron: pic("M18 9s-4.419 6-6 6s-6-6-6-6"),
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><path pathLength="1" stroke-linejoin="round" d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2S2 6.477 2 12c0 1.379.28 2.693.784 3.888c.279.66.418.99.436 1.24c.017.25-.057.524-.204 1.073L2 22l3.799-1.016c.549-.147.823-.22 1.073-.204c.25.018.58.157 1.24.436A10 10 0 0 0 12 22Z"/><path pathLength="1" d="m8.588 12.377l.871-1.081c.367-.456.82-.88.857-1.488c.008-.153-.1-.841-.315-2.218C9.916 7.049 9.41 7 8.973 7c-.57 0-.855 0-1.138.13c-.358.163-.725.622-.806 1.007c-.064.305-.016.515.079.935c.402 1.783 1.347 3.544 2.811 5.009c1.465 1.464 3.226 2.409 5.01 2.811c.42.095.629.143.934.079c.385-.08.844-.448 1.008-.806c.129-.283.129-.568.129-1.138c0-.438-.049-.943-.59-1.028c-1.377-.216-2.065-.323-2.218-.315c-.607.036-1.032.49-1.488.857l-1.081.87"/></g></svg>' };
$$("[data-i]").forEach((e) => { e.innerHTML = I[e.dataset.i]; e.setAttribute("aria-hidden", "true"); });

// ---- données de la personne : gardées sur ce téléphone, envoyées une fois le formulaire validé ; le téléphone et l'e-mail s'effacent d'ici une fois reçus
let d = { prenom: "", nom: "", pays: "", tel: "", email: "", suite: false, etape: "", fini: false, langue: "", jours: [], circuits: [], fa: [], services: [], garde: false, porte: "", jeton: "", envoye: false };
/** Le pass ouvert par son adresse (/p/…) a sa propre place, sauf sur le téléphone qui l'a créé. */
const vibrer = (t) => navigator.userActivation?.hasBeenActive && navigator.vibrate?.(t); // Chrome refuse, et l’écrit, avant le premier appui
const range = (k) => { try { return JSON.parse(localStorage.getItem(k) || "{}"); } catch { return {}; } }, CLE = !D.personne || range("oht-pass").jeton === D.personne.jeton ? "oht-pass" : `oht-pass-${D.personne.jeton}`;
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(d)); } catch {} };
if (essai && params.has("neuf")) { try { localStorage.removeItem(CLE); } catch {} }
d = { ...d, ...(D.personne && { ...D.personne, fini: true, envoye: true }), ...range(CLE) };

// ---- langue : adresse, choix gardé, langue du téléphone, sinon anglais
const duTelephone = () => { for (const l of navigator.languages || []) { const c = l.toLowerCase().split("-")[0]; if (c === "ht") return "HT"; if (["gcf", "gcr", "acf"].includes(c)) return "GCF"; if (T[c.toUpperCase()]) return c.toUpperCase(); } return "EN"; };
let L = T[params.get("l")?.toUpperCase()] ? params.get("l").toUpperCase() : T[d.langue] ? d.langue : duTelephone(), X = T[L];
const fr = () => ["FR", "HT", "GCF"].includes(L), fine = (s) => (fr() ? s.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0") : s).replace(/-(\p{L}{1,4})(?!\p{L})/gu, "\u2060-\u2060$1").replace(/(\d) (\d{3})\b/g, "$1\u202f$2").replace(/(\d) (km|FCFA|h)\b/g, "$1\u00a0$2");
const t = (k, v = {}) => fine((typeof k === "string" ? k.split(".").reduce((o, x) => o?.[x], X) : k[0]).replace(/\{(\w+)\}/g, (m, c) => v[c] ?? m));
const heure = (h) => { const e = Math.floor(h), n = Math.round((h % 1) * 60), m = n ? String(n).padStart(2, "0") : ""; return X.heure.h === ":" ? `${e}:${m || "00"}` : `${e}${X.heure.h}${m}`; };
const plage = ([a, b]) => (a == null ? t("heure.fin", { a: heure(b) }) : b == null ? t("heure.des", { a: heure(a) }) : t("heure.a", { a: heure(a), b: heure(b) }));
const liste = (l) => { try { if (!["HT", "GCF"].includes(L)) return format(Intl.ListFormat, { type: "conjunction" }).format(l.map(String)); } catch {} const e = { HT: "ak", GCF: "é" }[L] || "et"; return l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} ${e} ${l.at(-1)}`; };
/** Un format de langue coûte cher à créer sur un téléphone : gardé une fois pour toutes. */
const formats = new Map(), format = (Type, o) => { const l = HTML[L] === "gcf" ? "fr" : HTML[L], k = Type.name + l; if (!formats.has(k)) formats.set(k, new Type(l, o)); return formats.get(k); };
const nomDe = (c) => { const p = pays.find((x) => x[0] === c); if (!p) return ""; if (fr()) return p[1]; try { return format(Intl.DisplayNames, { type: "region" }).of(c); } catch { return p[1]; } };

// ---- temps réel à Ouidah (UTC+1) : combien de jours, quel spectacle vient, où est le soleil
const A = D.annee, premier = programme[0].d, dernierJour = programme.at(-1).d, finDe = (j) => j.h[1] || Math.min(23.99, j.h[0] + 4.5); // fin non annoncée par le programme : estimation, sert seulement à savoir quel spectacle vient ensuite
const local = () => new Date(maintenant().getTime() + 36e5), j0 = () => Date.UTC(local().getUTCFullYear(), local().getUTCMonth(), local().getUTCDate()), phase = j0() < Date.UTC(A, 0, premier) ? "avant" : j0() <= Date.UTC(A, 0, dernierJour) ? "pendant" : "apres", aujourdhui = () => (phase === "pendant" ? local().getUTCDate() : 0), hOuidah = () => local().getUTCHours() + local().getUTCMinutes() / 60;
const prochain = () => { const jj = phase === "avant" ? 0 : local().getUTCDate(), j = phase !== "apres" && programme.find((p) => p.titre && (p.d > jj || (p.d === jj && hOuidah() < finDe(p)))); return j && { j, q: j.d === jj ? X.aujourdhui.toLowerCase() : j.d === jj + 1 ? X.demain.toLowerCase() : t("le", { d: j.d }), quand: j.d === jj ? X.aujourdhui : j.d === jj + 1 ? X.demain : `${maj1(jourSemaine(L, j.d))}\u00a0${j.d}` }; };
const debut = (j) => Date.UTC(A, 0, j.d, 0, j.h[0] * 60 - 60), passe = (j) => j.d < aujourdhui();
/** Compte à rebours vrai : jusqu'au début du spectacle, à la seconde. Il disparaît quand le spectacle commence. */
const rebours = (texte, vers, seul) => (vers > maintenant() ? `<span class="${seul ? "cache" : ""}">${texte}</span><span class="chiffres" data-vers="${vers}">${X.u.map((u) => `<b>00</b><small>${u}</small>`).join("")}</span>` : ""), compte = (j, seul) => (j?.h ? rebours(t("dans", { titre: j.titre }), debut(j), seul) : "");
/** Les Vodun Days commencent avec la première animation du programme, le matin, avant le premier spectacle. */
const ouvre = ((j) => Date.UTC(A, 0, j.d, 0, Math.min(...[...j.places, ...j.couvents].flatMap(([, l]) => l.flatMap(([q, , h]) => (q === "visite" ? [] : h.map((p) => p[0] ?? 24))))) * 60 - 60))(programme[0]);
function compter() { for (const e of $$("[data-vers]")) { const r = Math.floor((e.dataset.vers - maintenant()) / 1000); if (r < 0) { e.parentElement.hidden = true; continue; } [Math.floor(r / 86400), Math.floor(r / 3600) % 24, Math.floor(r / 60) % 60, r % 60].forEach((v, i) => { const b = e.children[i * 2], x = i ? String(v).padStart(2, "0") : String(v); if (b.textContent !== x) { b.textContent = x; if (!reduit) b.animate([{ transform: "translateY(-.32em)", opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.16,1,.3,1)" }); } }); } }
setInterval(() => document.hidden || compter(), 1000);
/** Ce qui se passe à cette minute, lu dans le programme officiel. */
function enCe() { const j = programme.find((p) => p.d === aujourdhui()), h = hOuidah(), l = []; if (!j) return []; const dans = ([a, b]) => h >= a && h < (b || (a === j.h?.[0] ? finDe(j) : 23.99)); if (j.h && dans(j.h)) l.push([j.titre, t("g.arene"), j.h[1]]); for (const [lieu, li] of [...j.places, ...j.couvents]) for (const [q, x, hs] of li) for (const p of hs) if (dans(p) && q !== "visite") l.push([x || t("q." + q), t("lieu." + lieu), p[1]]); if (j.dj && dans(j.dj)) l.push([t("q." + j.djquoi), t("g.village"), j.dj[1]]); return l.slice(0, 4); }
function hauteurSoleil(dt) { const r = Math.PI / 180, n = Math.floor((dt - Date.UTC(dt.getUTCFullYear(), 0, 1)) / 864e5) + 1, g = ((2 * Math.PI) / 365) * (n - 1), h = dt.getUTCHours() + dt.getUTCMinutes() / 60, dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g), eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g)), H = ((h * 60 + eq + 4 * OUIDAH[0]) / 4 - 180) * r, la = OUIDAH[1] * r; return Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)) / r; }
const lisse = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// ---- scène 3D, avec repli sur de simples photos si elle manque
let m = null, vue = null, etat = "scan", large = false, largeurVue = 0, hauteurVue = 0;
const fichier = (n) => `/pass-ouidah/img/${n}-${large ? "l" : "p"}.webp`, champActif = () => /INPUT|SELECT/.test(document.activeElement?.tagName);
function mesurer() { // hauteur figée tant que la largeur ne change pas : ni clavier ni barre d'adresse ne déforment la photo
  const w = innerWidth, s = document.createElement("div"); s.style.cssText = "position:fixed;top:0;height:100lvh;width:0"; corps.append(s); const h = Math.max(innerHeight, s.offsetHeight); s.remove();
  if (w === largeurVue && (h <= hauteurVue || champActif())) return false; largeurVue = w; hauteurVue = h; large = w > h * 1.05; corps.style.setProperty("--scene", `${h}px`); corps.classList.toggle("large", large); return true;
}
mesurer(); const moteur = Moteur.creer($("#scene")).catch((e) => console.warn("scène indisponible :", e.message));
const brancher = (x) => { m = x; if (!m) return; m.pouls = reduit ? null : pouls; m.taille(); eclairer(); };
/** Téléphone lent : la scène arrive après le texte et reprend la photo déjà affichée. */
const reprendre = async (x) => { if (!x) return; brancher(x); if (etat === "pays") { $("#mer").hidden = false; await globe(true); } else { vue = null; await image(fondFixe); } $("#fond").style.background = ""; };
const eclairer = () => { if (!m) return; const a = hauteurSoleil(maintenant()); m.jour = 0.25 + 0.75 * lisse(-7, 6, a); m.or = Math.exp(-(((a - 3) / 7) ** 2)); m.relancer(); };
// chaque photo a son air (0 poussière, 1 braises, 2 pollen) et son geste d'arrivée
const AIR = { orage: 1, jeune: 2, foret: 2, ganvie: null }, GESTES = {
  coucher: { ordre: "soleil", ms: 1350, etal: 1, elan: 0.12, fil: 0.7 }, mat: { ordre: "colonnes", ms: 1350, etal: 1.1, fil: 1 }, orage: { ordre: "eclair", ms: 950, etal: 0.8, elan: 0.16, fil: 0.3 }, zangbeto: { ordre: "spirale", ms: 1650, etal: 0.7, spin: 3.2, elan: 0.24, tours: 1, fil: 1 },
  chanteurs: { ordre: "cortege", ms: 1400, etal: 1.2, fil: 0.45 }, tournoie: { ms: 1550, etal: 0.6, spin: 2.1, elan: 0.4, tours: 2, fil: 0.12 }, ceremonie: { ms: 1800, etal: 1.4, fil: 0.6, bruit: 0.04 }, foule: { ms: 1500, etal: 0.4, spin: -1.3, elan: 0.9, tours: 2, fil: 0.7, bruit: 0.5 },
  zoungbodji: { ordre: "cortege", ms: 1350, etal: 1.1, fil: 0.3 }, foret: { ordre: "colonnes", ms: 1500, etal: 1.2, fil: 1 }, ganvie: { ordre: "soleil", ms: 1350, etal: 1, fil: 0.25 }, mer: { ordre: "soleil", ms: 1500, etal: 1.1, fil: 0.5 } };
let fondFixe = "robe"; const simple = (n) => { fondFixe = n; $("#fond").style.background = n === "nuit" ? "var(--nuit)" : `var(--nuit) url(${fichier(n)}) center top / cover`; };
const cote = () => (large ? "l" : "p"), etatPhoto = (n) => m.photo(fichier(n), { genre: n in AIR ? AIR[n] : 0, robes: n === "robe" ? robes[cote()] : null });
const centreRobe = () => { const [cx, cy] = robes[cote()].at(-1).c, [w, h] = m.vue, r = w / h / (large ? 1600 / 900 : 0.5); return r > 1 ? [cx * w, (cy - (1 - 1 / r) * 0.12) * r * h] : [(cx - (1 - r) / 2) * (w / r), cy * h]; };
let cible = null, enCours = false;
async function image(n, o = {}) { // toujours la dernière demande ; une image ratée laisse la page vivante
  if (!m) return simple(n); cible = { n, o }; if (enCours) return; enCours = true;
  try { while (cible && m && cible.n !== vue) { const { n: x, o: p } = cible; cible = null; let e; try { e = x === "nuit" ? m.nuit() : await etatPhoto(x); } catch { e = m.nuit(); } vue = x; const robe = x === "robe" && e.robes ? centreRobe() : null, g = { ms: 1150, etal: 1.1, bruit: 0.18, ...(robe ? { arrivee: robe } : {}), ...p, ...GESTES[x] }; g.ms = enRythme(g.ms); if (robe) setTimeout(() => vue === "robe" && m?.tourner(3), g.ms * 0.45); if (x === "orage") orage(g.ms); await m.vers(e, g); } } finally { enCours = false; }
}
/** Feu du Ciel : l'éclair tombe derrière la Porte, puis l'orage s'éloigne. Jamais plus de deux éclats par seconde. */
const orage = (ms) => [[ms * 0.55, 1], [ms + 3600, 0.6], [ms + 9200, 0.4]].forEach(([a, k], i) => setTimeout(() => { if (vue !== "orage" || !m) return; m.foudroyer(k); if (!i && !reduit) vibrer([18, 40, 9]); }, a));
const boiteQR = () => { const [w] = m.vue, h = innerHeight, c = Math.min(w * 0.8, h * 0.56, 460); return { x: (w - c) / 2, y: (h - c) / 2 + 12, w: c, h: c }; };
const boiteGlobe = () => { const [w] = m.vue, h = innerHeight; if (large) return [[w * 0.72, h * 0.54], Math.min(h * 0.36, w * 0.24)]; const haut = $("#marques").offsetHeight + 12, bas = $('[data-etape="pays"]').getBoundingClientRect().top + 8, r = Math.max(64, Math.min(w * 0.4, (bas - haut) / 2)); return [[w / 2, Math.max(haut + r * 0.8, haut + (bas - haut) / 2)], r]; };

// ---- globe et distance
const lieu = () => { const p = pays.find((x) => x[0] === $("#pays").value); return p ? [p[3], p[4]] : [2.35, 48.85]; };
function distance() { const [lo, la] = lieu(), r = Math.PI / 180, s = Math.sin(((la - OUIDAH[1]) * r) / 2) ** 2 + Math.cos(la * r) * Math.cos(OUIDAH[1] * r) * Math.sin(((lo - OUIDAH[0]) * r) / 2) ** 2, k = Math.round((12742 * Math.asin(Math.sqrt(s))) / 50) * 50; $("#km").textContent = $("#pays").value === "BJ" ? t("proche") : t(lo < -30 && lo > -130 ? "rive" : "km", { k: k.toLocaleString(fr() ? "fr-FR" : HTML[L]) }); }
const cacherBouts = () => $$(".bout").forEach((b) => (b.hidden = true));
function poserMer(b) { $("#mer").style.transform = `translate(${b[0][0]}px, ${b[0][1]}px) scale(${b[1] / 100})`; }
async function globe(immediat) {
  distance(); if (!m) { $("#mer").hidden = true; return simple("porte"); } const b = boiteGlobe(), g = m.globe(terre, ...b); poserMer(b); m.viser(lieu(), OUIDAH, true); vue = "globe"; cible = null;
  if (immediat) m.poser(g); else await m.vers(g, { ms: 1900, etal: 0.8, spin: 1.5, elan: 0.35, tours: 1, fil: 0.35 }); if (etat !== "pays") return;
  const a = $("#b-ouidah"), c = $("#b-pays"); a.hidden = false; c.hidden = d.pays === "BJ"; c.textContent = nomDe($("#pays").value);
  m.surImage = () => { const l = lieu(), est = l[0] > OUIDAH[0], pose = (el, v, cote) => { const [x, y, z] = m.projeter(v), w = el.offsetWidth; el.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - w - 8, cote > 0 ? x + 10 : x - w - 10)))}px, ${Math.round(y - 13)}px)`; el.style.opacity = z > 0.05 ? 1 : 0; }; pose(a, pointTerre(...OUIDAH), est ? -1 : 1); pose(c, pointTerre(...l), est ? 1 : -1); }; m.relancer();
}

// ---- étapes : une à la fois, dans l'ordre demandé
const ORDRE = ["accueil", "nom", "pays", "contact"], FOND = { accueil: "robe", nom: "adepte", contact: "jeune" }; let file = Promise.resolve(), arrivee = 0, profondeur = 0, ignorer = 0;
// place prise par tout sauf le QR, du titre au bouton : le QR reçoit le reste (langue, nom long, petit écran). Bouton à côté du pass : rien à faire.
const placeBarre = () => { const b = $("#barre"); return b.hidden ? 0 : b.offsetHeight + 12; };
const ajusterPass = () => { const z = $("#pass-zone"), q = $("#pass-qr").offsetHeight; if (!q) return; const b = $(".pass-actions .btn").getBoundingClientRect(); if (b.top < $("#machine").getBoundingClientRect().bottom) z.style.removeProperty("--fixe"); else z.style.setProperty("--fixe", `${Math.ceil(b.bottom - $(".pass-titre").getBoundingClientRect().top - q + parseFloat(getComputedStyle(z).paddingTop) + 14 + placeBarre())}px`); };
{ const o = new ResizeObserver(ajusterPass); o.observe($(".pass-titre")); o.observe($("#pass")); o.observe($("#pass-zone")); o.observe($("#barre")); }
const caler = () => { const f = $(".etape:not([hidden])"); if (f) corps.style.setProperty("--hv", `${f.offsetHeight}px`); };
const aller = (e, o = {}) => (file = file.then(() => vers(e, o)).catch((x) => console.warn(x)));
async function vers(e, { histoire = true, depuis } = {}) {
  if (etat === "pass" || etat === e) return; const f0 = $(".etape:not([hidden])"); if (f0) { f0.classList.add("part"); await attendre(reduit ? 0 : 200); f0.hidden = true; f0.classList.remove("part"); }
  const avant = etat; etat = e; corps.dataset.etat = e; if (histoire) { profondeur++; history.pushState({ e, p: profondeur }, ""); } if (e !== "accueil") { d.etape = e; garder(); }
  const f = $(`[data-etape="${e}"]`); if (e === "pays") $("#t-pays").textContent = t("qPays", { p: d.prenom }); if (e === "contact") prefixe(); if (avant === "pays") { cacherBouts(); if (m) m.surImage = null; vue = null; }
  f.style.visibility = "hidden"; f.hidden = false; caler(); if (e === "pays") clavierFerme().then(() => etat === "pays" && globe()); else if (FOND[e] !== vue) image(FOND[e], e === "nom" ? { depuis: depuis || [innerWidth / 2, innerHeight * 0.8] } : {});
  f.hidden = true; f.style.visibility = ""; void f.offsetWidth; f.hidden = false; f.scrollTop = 0; arrivee = performance.now(); $("h1, h2", f).focus({ preventScroll: true });
}
/** Attend que le clavier soit rentré (hauteur stable), 600 ms au plus : le vol vers le globe part du bon endroit et n'est plus coupé. */
async function clavierFerme() { const h = () => (visualViewport?.height || innerHeight) + innerHeight; let a = h(), stable = 0; for (let i = 0; i < 12 && stable < 3; i++) { await attendre(50); const b = h(); stable = b === a ? stable + 1 : 0; a = b; } caler(); }
const pret = () => performance.now() - arrivee > 450; // un double appui ne saute pas une étape sans la voir
addEventListener("popstate", (e) => { if (ignorer) { ignorer--; return; } if (etat === "pass") return; const x = e.state?.e; profondeur = e.state?.p || 0; if (ORDRE.includes(x)) aller(x, { histoire: false }); });
$("#commencer").addEventListener("click", () => { d.porte = ""; aller("nom"); });
// une porte se retient : le formulaire d'abord, puis le pass propose cette section en premier
for (const b of $$("[data-porte]")) b.addEventListener("click", () => { const r = b.getBoundingClientRect(); d.porte = b.dataset.porte; aller("nom", { depuis: [r.x + r.width / 2, r.y + r.height / 2] }); });
 $$(".retour").forEach((b) => b.addEventListener("click", () => (profondeur ? history.back() : aller(ORDRE[ORDRE.indexOf(etat) - 1], { histoire: false }))));

// ---- saisie
const erreur = (id, x) => { const i = $("#" + id); if (x) i.setAttribute("aria-invalid", "true"); else i.removeAttribute("aria-invalid"); $("#e-" + id).textContent = x || ""; return !x; };
const indicatif = () => pays.find((x) => x[0] === $("#pays").value)?.[2] || "", ZERO = ["FR", "GP", "MQ", "GF", "RE", "YT", "BE", "CH", "DE", "GB", "NL", "MA"]; // pays où le 0 initial tombe après l'indicatif
let dernier = "";
function numero() { // toujours au format international ; Bénin : 10 chiffres, le 01 ajouté aux anciens numéros
  let v = $("#tel").value.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, ""); if (v.startsWith("00")) v = "+" + v.slice(2); const p = $("#pays").value, i = indicatif(), z = ZERO.includes(p); if (!v.startsWith("+")) v = i + (z ? v.replace(/^0/, "") : v); else if (z && v.startsWith(i + "0")) v = i + v.slice(i.length + 1);
  if (v.startsWith("+229")) { let n = v.slice(4); if (n.length === 8) n = "01" + n; return /^01\d{8}$/.test(n) ? "+229" + n : ""; } return /^\+\d{8,15}$/.test(v) && v.length > i.length + 5 ? v : "";
}
const joli = (v) => { const i = pays.map((p) => p[2]).filter((x) => v.startsWith(x)).sort((a, b) => b.length - a.length)[0] || ""; const n = v.slice(i.length), un = n.length % 2; return `${i} ${un ? n[0] + " " : ""}${n.slice(un).replace(/(\d{2})(?=\d)/g, "$1 ")}`.trim(); };
function prefixe() { const c = $("#tel"), v = c.value.trim(), i = indicatif(); if (!v || v === dernier) c.value = i ? i + " " : ""; else if (dernier && v.startsWith(dernier) && dernier !== i && !numero()) c.value = i + v.slice(dernier.length); dernier = i; }
const regles = { prenom: () => ($("#prenom").value.trim() ? "" : t("ePrenom")), nom: () => ($("#nom").value.trim() ? "" : t("eNom")), tel: () => (numero() ? "" : t("eTel", { i: indicatif() || "+229" })), email: () => { const c = $("#email"); c.value = c.value.trim(); return c.value && c.validity.valid && /^[^@]+@[^@.]+(\.[^@.]+)*\.[a-z]{2,}$/i.test(c.value) ? "" : t("eEmail"); } };
const valide = (...ids) => { const faux = ids.filter((id) => !erreur(id, regles[id]())); caler(); if (faux.length) $("#" + faux[0]).focus(); return !faux.length; };
for (const id of ["prenom", "nom", "tel", "email"]) { const i = $("#" + id); i.addEventListener("input", () => { erreur(id, ""); d[id] = i.value; garder(); }); i.addEventListener("focus", () => setTimeout(() => i.scrollIntoView({ block: "center", behavior: "instant" }), 280)); }
$("#tel").addEventListener("blur", () => { const v = numero(); if (v) { $("#tel").value = joli(v); d.tel = v; garder(); } }); $("#suite").addEventListener("change", (e) => { d.suite = e.target.checked; garder(); });
const suivant = (a, b) => $("#" + a).addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing && !$("#" + b).value.trim()) { e.preventDefault(); $("#" + b).focus(); } }); suivant("prenom", "nom"); suivant("tel", "email");
const envoi = (e, f) => $(`[data-etape="${e}"]`).addEventListener("submit", (x) => { x.preventDefault(); if (etat === e && pret()) f(); });
envoi("nom", () => { if (!valide("prenom", "nom")) return; d.prenom = $("#prenom").value.trim(); d.nom = $("#nom").value.trim(); document.activeElement.blur(); aller("pays"); });
envoi("pays", () => { d.pays = $("#pays").value; garder(); aller("contact"); });
envoi("contact", () => { if (!valide("tel", "email")) return; d.tel = numero(); d.email = $("#email").value; d.fini = true; d.langue = L; d.jeton ||= nouveauJeton(); d.duree = Math.round(performance.now()); d.piege = $("#site").value; garder(); enregistrer(d, garder); document.activeElement.blur(); file = file.then(() => ouvrirPass(true)).catch((x) => { console.warn(x); secours(); }); });
function listePays() {
  const s = $("#pays"), v = s.value || d.pays, tete = ["BJ", "FR", "MQ", "GP", "GF", "HT", "US", "BR", "CA", "TG", "NG"], op = (c) => `<option value="${c}">${ech(nomDe(c))}</option>`, tri = pays.filter((p) => !tete.includes(p[0])).map((p) => [p[0], nomDe(p[0])]).sort((a, b) => format(Intl.Collator).compare(a[1], b[1])).map((p) => p[0]);
  s.innerHTML = `<optgroup label="${t("suggestions")}">${tete.map(op).join("")}</optgroup><optgroup label="${t("tous")}">${tri.map(op).join("")}</optgroup>`; const reg = (navigator.languages || []).map((l) => l.split("-")[1]).find((x) => pays.some((p) => p[0] === x)); s.value = v || fuseaux[Intl.DateTimeFormat().resolvedOptions().timeZone] || reg || "BJ"; if (!s.value) s.value = "BJ";
}
$("#pays").addEventListener("change", (e) => { d.pays = e.target.value; garder(); distance(); if (m && vue === "globe") { $("#b-pays").hidden = d.pays === "BJ"; $("#b-pays").textContent = nomDe(d.pays); m.viser(lieu(), OUIDAH); } });

// ---- le pass
function secours() { poserQr(); etat = "pass"; corps.dataset.etat = "pass"; corps.style.overflow = ""; $("#scene").classList.remove("dessus"); $("#pass-zone").classList.remove("imprime", "or"); $("#feuille").style.visibility = ""; $("#suite-page").hidden = $("#barre").hidden = false; $$(".attend").forEach((z) => z.classList.remove("attend")); $$(".etape").forEach((f) => (f.hidden = true)); simple("nuit"); observer(); }
async function ecrirePrenom() { // les fils écrivent d'abord le prénom
  const [w] = m.vue, l = Math.min(w * 0.88, 900), h = (l * 44) / 99, c = document.createElement("canvas"), x = c.getContext("2d"); c.width = 1188; c.height = 528; x.fillStyle = "#fdbf28"; x.textAlign = "center"; let px = 430; do x.font = `600 ${px}px Fraunces`; while (x.measureText(d.prenom).width > 1150 && (px -= 4) > 60); const b = x.measureText(d.prenom); x.fillText(d.prenom, 594, 264 + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2);
  const ms = enRythme(1000); fete(ms); await m.vers(m.mot(c, { x: (w - l) / 2, y: innerHeight * 0.46 - h / 2, w: l, h }), { ms, etal: 0.7, spin: 0.9, elan: 0.25, tours: 1, fil: 0.5, bruit: 0.3 }); await attendre(450);
}
/** Le QR de cette personne, dessiné par son téléphone : il s'affiche même sans connexion. */
let qrPass = ""; async function poserQr() { if (qrPass) return; qrPass = await dessinerQr(D.pass + d.jeton); const i = $("#pass-qr img"); i.src = qrPass; await i.decode().catch(() => {}); }
async function ouvrirPass(anime) {
  if (etat === "pass") return; const f = $(".etape:not([hidden])"); if (f) { f.classList.add("part"); await attendre(reduit ? 0 : 200); f.hidden = true; f.classList.remove("part"); } cacherBouts(); if (m) m.surImage = null; cible = null;
  if (profondeur) { ignorer = 1; history.go(-profondeur); profondeur = 0; } // Précédent quitte la page au lieu de rouvrir le formulaire
  await Promise.all([document.fonts.ready, poserQr()]); if (anime && m && !reduit) { etat = "prenom"; corps.dataset.etat = "prenom"; corps.classList.add("pass-vu"); await ecrirePrenom(); }
  fete(); etat = "pass"; corps.dataset.etat = "pass"; corps.classList.add("pass-vu"); $("#barre").hidden = false; remplir(); const zone = $("#pass-zone"), sc = $("#scene"), vol = anime && m && !reduit; if (!reduit) { zone.classList.add("imprime"); $("#feuille").style.visibility = "hidden"; } const suite = $$("#pass-zone ~ *"); for (const z of suite) z.classList.add("attend"); $("#suite-page").hidden = false; scrollTo(0, 0); // la suite se pose section par section une fois le pass sorti, jamais en un seul gros calcul
  if (vol) {
    zone.classList.add("or"); corps.style.overflow = "hidden"; await attendre(420); const f = $("#machine").getBoundingClientRect(), or = Object.assign(document.createElement("canvas"), { width: 99, height: 44 }), x = or.getContext("2d"); x.fillStyle = "#fdbf28"; x.fillRect(0, 0, 99, 44); sc.classList.add("dessus");
    try { vue = "pass"; await m.vers(m.mot(or, { x: f.x + 20, y: f.y + 18, w: f.width - 40, h: 5 }), { ms: enRythme(850), etal: 0.7, spin: 0.7, elan: 0.35, tours: 0.5, fil: 0.7, libre: true, depuis: [f.x + f.width / 2, f.y + 30] }); } catch {} // l'or du prénom entre dans la fente
    sc.classList.remove("dessus"); zone.classList.remove("or");
  }
  if (m) { m.poser(m.nuit()); vue = "nuit"; } else simple("nuit"); $("#t-pass").focus({ preventScroll: true }); if (!reduit) await imprimer(anime ? 0 : 65); zone.classList.remove("imprime"); corps.style.overflow = ""; for (const z of suite) { z.classList.remove("attend"); await new Promise(requestAnimationFrame); } observer();
}
// ---- l'imprimante : les 14 à-coups du ticket Ouidah Heritage Tour. Six à-coups par temps : même vitesse que le ticket, et en rythme
const feuille = $("#feuille"); let impression = null;
async function imprimer(pas = 0) {
  const cale = !pas && temps(); pas ||= temps() / 6 || 114; const k = [], y = (i) => `translateY(${(-100 * (1 - i / 14)).toFixed(2)}%)`; for (let i = 0; i < 14; i++) k.push({ offset: i / 14, transform: y(i), easing: "cubic-bezier(.33, 1, .68, 1)" }, { offset: (i + 1 / 3) / 14, transform: y(i + 1), easing: "linear" }); k.push({ offset: 1, transform: y(14) });
  feuille.style.visibility = ""; impression = feuille.animate(k, { duration: 14 * pas });
  if (cale) { impression.pause(); await impression.ready; if (enRythme(0) < cale - 30) await attendre(enRythme(0)); impression.play(); } // première image prête, encore cachée dans la fente : elle part sur le temps
  pli = 0.5; agiter(14 * pas + 3500); vibrer(Array(14).fill([6, Math.round(pas) - 6]).flat()); await impression.finished; impression = null; pli = 1.2;
}
/** Le pass cède le long des perforations, de gauche à droite, se présente au milieu de l'écran puis file vers la personne. 1,15 s : l'iPhone n'accepte le partage que juste après le toucher. */
async function dechirer() {
  impression?.finish(); if ($("#fente").getBoundingClientRect().top < 0) { $("#pass-zone").scrollIntoView({ behavior: "smooth" }); await attendre(260); }
  const c = $("#pass-tout"), W = feuille.offsetWidth, C = parseFloat(getComputedStyle($("#machine")).getPropertyValue("--couture")), cy = $("#pass").offsetHeight / 2, r = $("#sortie").getBoundingClientRect(), X = innerWidth / 2 - r.x - W / 2, Y = innerHeight / 2 - r.y - cy, ligne = $("#machine");
  c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); $("#machine").classList.add("dechire"); $("#souche").getAnimations().forEach((a) => a.cancel()); pli = 1.6; agiter(2500); vibrer([0, 110, 9, 26, 9, 34, 11, 22, 24]);
  const p = (px, py, x, y, z, a, b, g) => `translate(${px + x}px, ${py + y}px) perspective(1000px) translateZ(${z}px) rotateX(${a}deg) rotateY(${b}deg) rotateZ(${g}deg) translate(${-px}px, ${-py}px)`, bord = (y, g) => p(W, C, 0, y, 0, 0, 0, g), libre = (x, y, z, a, b, g) => p(W / 2, cy, x, y, z, a, b, g);
  const vol = feuille.animate([
    { offset: 0, transform: bord(0, 0), easing: "ease-in" }, { offset: 0.08, transform: bord(3, 0), easing: "ease-out" }, { offset: 0.14, transform: bord(3, -1.2) }, { offset: 0.17, transform: bord(3, -1.4), easing: "ease-in" }, { offset: 0.24, transform: bord(4, -3) }, { offset: 0.27, transform: bord(4, -3.3), easing: "ease-in" },
    { offset: 0.35, transform: bord(6, -5.5), easing: "cubic-bezier(.2, .7, .3, 1)" }, { offset: 0.68, transform: libre(X, Y, 130, 8, -10, 2), opacity: 1, easing: "cubic-bezier(.6, 0, .9, .5)" }, { offset: 0.9, transform: libre(X, Y, 560, 3, 4, -2), opacity: 1, easing: "linear" }, { offset: 1, transform: libre(X, Y, 800, 0, 6, -4), opacity: 0 },
  ], { duration: 1150, fill: "forwards" });
  setTimeout(() => { for (let i = 0; i < 12; i++) { const b = document.createElement("i"), x = 24 + ((W - 20) * i) / 11; b.className = "bribe"; b.style.left = `${x}px`; b.style.top = `${17 + C}px`; ligne.append(b); b.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 70}px, ${60 + Math.random() * 110}px) rotate(${Math.random() * 540 - 270}deg)`, opacity: 0 }], { duration: 600 + Math.random() * 500, easing: "cubic-bezier(.2, .5, .6, 1)" }).finished.then(() => b.remove()); } }, 400);
  await vol.finished; return vol;
}
/** La fente avale la souche et rend un double, prêt à être montré ou repris. */
async function reimprimer(vol) {
  await $("#souche").animate([{ transform: "none" }, { transform: "translateY(-110%)" }], { duration: 170, easing: "ease-in", fill: "forwards" }).finished; $("#machine").classList.remove("dechire"); vol.cancel(); await imprimer(82);
}
// ---- la frange : 17 fils de raphia, un par choix possible (8 jours, 4 visites, 4 services, les rencontres autour du Fa)
const FILS = [...programme.map((p) => ["jours", p.d, "soleil"]), ...["route", "sacree", "sources", "ganvie"].map((x) => ["circuits", x, "laterite"]), ...["navette", "logement", "vehicule", "guide"].map((x) => ["services", x, "blanc"]), ...RENCONTRES.map((x) => ["fa", x, "soleil"])], pousse = new Map(); let franges = 0, pli = 0, finFrange = 0, dessinFrange = 0;
const fils = (fini = false) => FILS.map(([g, v, c], i) => { const on = v ? d[g].includes(v) : d[g].length > 0; if (!on) { pousse.delete(i); return { c, k: 0 }; } if (!pousse.has(i)) pousse.set(i, performance.now()); const x = fini || reduit ? 1 : Math.min(1, (performance.now() - pousse.get(i)) / 900), y = x - 1; return { c, k: Math.max(0.01, 1 + 2.4 * y ** 3 + 1.4 * y ** 2) }; }), nbFils = () => d.jours.length + d.circuits.length + d.services.length + d.fa.length;
// taille et présence à l'écran suivies par le navigateur : rien n'est remesuré pendant le défilement
const cadres = new Map(), tailleFrange = new ResizeObserver((l) => { for (const e of l) if (cadres.has(e.target)) Object.assign(cadres.get(e.target), { width: e.contentRect.width, height: e.contentRect.height }); agiter(300); }), vueFrange = new IntersectionObserver((l) => { for (const e of l) if (cadres.has(e.target)) cadres.get(e.target).vu = e.isIntersecting; agiter(300); });
function suivreFranges() { for (const c of cadres.keys()) if (!c.isConnected) { cadres.delete(c); tailleFrange.unobserve(c); vueFrange.unobserve(c); } for (const c of $$(".frange")) if (!cadres.has(c)) { cadres.set(c, {}); tailleFrange.observe(c); vueFrange.observe(c); } }
function dessinerFranges(now) {
  franges = 0; if (now - dessinFrange < 28) return void (franges = requestAnimationFrame(dessinerFranges)); /* 30 images par seconde suffisent à un balancement */ dessinFrange = now; const l = fils(), b = balance(), danse = b && !reduit ? b * (0.12 + 0.3 * pouls()) : 0; pli *= 0.884; /* 0,94 par image à 60 par seconde */ for (const [c, r] of cadres) { if (!r.width || !r.vu) continue; const e = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * e), H = Math.round(r.height * e), mini = "mini" in c.dataset; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const x = c.getContext("2d"); x.setTransform(e, 0, 0, e, 0, 0); x.clearRect(0, 0, r.width, r.height); frange(x, r.width, r.height, mini ? l.map((f) => (f.c === "blanc" ? { ...f, c: "ocean" } : f)) : l, reduit ? 0 : now / 1000, pli + danse, mini ? 0.5 : 1, mini ? "#c9cfe0" : "#7f88a6"); }
  if ((now < finFrange || b) && !reduit && !document.hidden) franges = requestAnimationFrame(dessinerFranges);
}
const agiter = (ms = 5000) => { finFrange = Math.max(finFrange, performance.now() + ms); if (!franges) franges = requestAnimationFrame(dessinerFranges); };

// ---- télécharger, partager, agenda
const phraseJours = () => { const l = d.jours; return l.length ? `${liste(l.map((x) => (L === "DE" ? `${x}.` : x)))} ${X.janvier}` : ""; };
function boutonsPass() { const g = $("#garder"), v = $("#voir"); $(".pilule", g).textContent = t(d.garde ? "encore" : "telecharger"); g.className = d.garde ? "lien" : "btn clair"; v.className = d.garde ? "btn clair" : "lien"; const f = $("#garder-pdf"); f.hidden = dansAppli; g.parentElement.append(...(d.garde ? [v, g, f] : [g, f, v])); $("#pass-note").textContent = t(d.garde ? "garde" : "gardez"); const s = $("#tampon"); s.hidden = !d.garde; s.style.visibility = ""; s.innerHTML = `<b>${t("telecharge")}</b><small>${new Intl.DateTimeFormat(["HT", "GCF"].includes(L) ? "fr" : HTML[L], { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(d.garde || Date.now()))}</small>`; }
let occupe = "", ensuite = "";
async function telecharger(e) { const id = e.currentTarget?.id || e; if (occupe) { if (id !== occupe) ensuite = id; return; } occupe = id; let vol = null; try { vol = await donnerPass(id === "garder-pdf", !reduit && id !== "o-pass"); } finally { occupe = ""; } const suivante = ensuite; ensuite = ""; if (vol) await reimprimer(vol); if (suivante) return telecharger(suivante); if (!vol) return; const s = $("#tampon"); if (d.garde) { s.style.visibility = ""; s.classList.remove("frappe"); void s.offsetWidth; s.classList.add("frappe"); vibrer(22); } }
async function donnerPass(pdf, vole) { // PNG par le bouton, PDF par le lien : le nom du fichier porte toujours son extension
  const envol = vole ? dechirer() : null; await attendre(vole ? 40 : 0); const b = await (pdf ? pdfPass : imagePass)({ prenom: d.prenom, nom: d.nom, pays: nomDe(d.pays), jours: phraseJours(), accueil: t("accueil"), presenter: X.presenter, fils: fils(true), qr: qrPass }), vol = await envol, r = await donner(b, `${nomFichier("pass ouidah", d.prenom, d.nom)}.${pdf ? "pdf" : "png"}`); if (r === "annule") return vol;
  if (r === "image") { const z = $("#image-pass"), i = new Image(); i.alt = ""; i.src = URL.createObjectURL(b); $("img", z)?.remove(); $("p", z).after(i); z.showModal(); }
  const neuf = !d.garde; d.garde = Date.now(); garder(); boutonsPass(); fin(true); if (vol) $("#tampon").style.visibility = "hidden"; else if (neuf) $("#tampon").classList.add("frappe"); return vol;
}
for (const x of ["#garder", "#garder-pdf"]) $(x).addEventListener("click", telecharger);
async function partager() { const j = programme.find((p) => p.d === d.jours[0]) || programme[0], n = d.jours.length; await donner(await imageStory({ photo: `/pass-ouidah/img/${j.photo}-p.webp`, titre: t("yserai"), ligne: n ? maj1(phraseJours()) : `${premier} – ${dernierJour} ${X.janvier}`, prenom: d.prenom, spectacle: n > 1 || !j.titre ? "Vodun Days, Ouidah" : `${j.titre}, Vodun Days`, qrTexte: t("storyQr") }), "j-y-serai-ouidah.png", true); }
const mettreAgenda = () => donner(agenda(programme.filter((p) => d.jours.includes(p.d)).map((p) => ({ d: p.d, h: p.h, titre: p.titre ? `${p.titre}, Vodun Days` : "Vodun Days, Ouidah" })), { lieu: "Arène, Ouidah", note: `${t("gratuit")} ${SITE}` }), `vodun-days-${A}.ics`);
{ // la carte suit le doigt ou la souris
  const z = $("#pass-zone"), c = $("#pass-tout"), bouger = (e) => { if (reduit) return; const r = c.getBoundingClientRect(), a = Math.max(-1, Math.min(1, ((e.clientX - r.x) / r.width - 0.5) * 2)), b = Math.max(-1, Math.min(1, ((e.clientY - r.y) / r.height - 0.5) * 2)); c.style.setProperty("--rx", `${(-b * 7).toFixed(2)}deg`); c.style.setProperty("--ry", `${(a * 9).toFixed(2)}deg`); pli += (a - (bouger.a || 0)) * 0.9; bouger.a = a; agiter(3500); }, poser = () => { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); }; z.addEventListener("pointermove", bouger); for (const e of ["pointerleave", "pointercancel", "pointerup"]) z.addEventListener(e, poser);
}

// ---- programme, visites, services
const VISITES = [["route", "zoungbodji"], ["sacree", "foret"], ["sources", "porte"], ["ganvie", "ganvie"]], SERVICES = { navette: "destination", logement: "hebergement", vehicule: "vehicule", guide: "a-pied" };
const ordreServices = () => (d.pays === "BJ" ? ["logement", "vehicule", "guide", "navette"] : ["navette", "logement", "vehicule", "guide"]), bascule = (l, v) => { const i = l.indexOf(v); if (i < 0) l.push(v); else l.splice(i, 1); return i < 0; };
const bouton = (id, on, x, de = "") => `<button class="btn ${on ? "pris" : "clair"}" type="button" id="${id}" aria-pressed="${on}"${de ? ` aria-describedby="${de}"` : ""}><span class="pilule">${x}</span><span class="pastille" aria-hidden="true">${on ? I.coche : I.plus}</span></button>`;
const marquer = (b, on) => { b.className = `btn ${on ? "pris" : "clair"}`; b.setAttribute("aria-pressed", on); $(".pastille", b).innerHTML = on ? I.coche : I.plus; }, onde = (b) => { const r = b.getBoundingClientRect(); m?.toucher(r.x + r.width / 2, r.y + r.height / 2); };
let vu = aujourdhui() || premier; const titreJour = (j) => j.titre || t("titre6"), nomJour = (j) => `${jourSemaine(L, j.d)}\u00a0${j.d}`, suivantDe = (n) => programme.find((x) => x.d > n && !d.jours.includes(x.d) && !passe(x));
const avec = (j) => (j.avec[0] === "=" ? t("q." + j.avec.slice(1)) : j.avec);
function jours() { $("#jours").innerHTML = programme.map((j) => `<button type="button" data-j="${j.d}" class="${d.jours.includes(j.d) ? "choisi" : ""}" ${passe(j) ? "disabled" : ""} aria-pressed="${j.d === vu}" aria-label="${nomJour(j)}, ${titreJour(j)}${d.jours.includes(j.d) ? `, ${X.choisi}` : ""}${passe(j) ? `, ${X.passe}` : ""}"><span>${jourSemaine(L, j.d).slice(0, L === "DE" ? 2 : 3)}</span><b>${j.d}</b></button>`).join(""); }
function officiel(j) { // le programme du PDF, dans son ordre et ses groupes
  const h = (l) => l.map((p) => (p[1] == null ? plage(p) : `${heure(p[0])} – ${heure(p[1])}`)).join("<br>"), li = (x, l) => `<li><span>${x}</span><b>${h(l)}</b></li>`, lieu = ([k, l]) => `<div class="lieu"><h5>${t("lieu." + k)}</h5><ul>${l.map(([q, x, hs]) => li(t("q." + q, { x }) + (k === "pythons" && q === "visite" ? `<small>${t("q.entree")}</small>` : ""), hs)).join("")}</ul></div>`;
  return `<h4>${t("g.places")}</h4>${j.places.map(lieu).join("")}<h4>${t("g.couvents")}</h4>${j.couvents.map(lieu).join("")}${j.titre ? `<h4>${t("g.soirees")}</h4><div class="lieu"><h5>${t("g.arene")}</h5><ul>${li(`<strong>${j.titre}</strong>${avec(j)}`, [j.h])}</ul></div>` : ""}<div class="lieu"><h5>${t("g.village")}</h5><ul>${li(`${t("q." + j.djquoi)}<small>${t("q.ouvert", { h: plage([10, null]) })}</small>`, j.dj ? [j.dj] : [])}</ul></div>`;
}
function jour() {
  const j = programme.find((x) => x.d === vu), c = compte(j, true);
  $("#jour").innerHTML = `<h3 id="h-jour">${titreJour(j)}</h3><p class="quand">${j.titre ? maj1(t("arene", { h: (/^=[oc]/.test(j.avec) ? `${avec(j)}, ` : "") + plage(j.h) })) : t("ville")}</p><div class="oui">${bouton("yserai", d.jours.includes(j.d), t("yserai"), "h-jour")}</div><div id="suite-jour" aria-live="polite"></div>${c ? `<div class="compte" role="timer">${c}</div>` : ""}<p class="qui">${t("j." + j.d)}</p><p class="acces">${j.titre ? `${t("gratuit")} ${D.vip && j.vip ? `<a href="${ech(D.vip)}" target="_blank" rel="noopener">${t("vip", { p: milliers(j.vip) })}</a>` : ""}` : t("arene6")}</p><details><summary>${t("toutProg", { j: nomJour(j) })}${I.chevron}</summary><div class="officiel" data-jour="${j.d}">${officiel(j)}</div><p class="usage">${t("usage")}</p>${D.pdf ? `<p class="usage"><a href="${ech(D.pdf)}" target="_blank" rel="noopener">${t("pdf")}</a></p>` : ""}</details>`;
  compter(); $("#yserai").addEventListener("click", (e) => { const on = bascule(d.jours, vu); d.jours.sort((a, b) => a - b); if (on) onde(e.currentTarget); marquer(e.currentTarget, on); jours(); suiteJour(on); maj(); }); if (d.jours.includes(vu)) suiteJour(true, true);
}
function suiteJour(on, calme) { // un oui en appelle un autre : le lendemain, la semaine, puis les visites
  const z = $("#suite-jour"), n = on && suivantDe(vu), reste = programme.filter((x) => !d.jours.includes(x.d) && !passe(x)).length; if (!on) return void (z.innerHTML = "");
  z.innerHTML = `${calme ? "" : `<p class="tisse">${t("tisse")}</p>`}${n ? `<p>${t("lendemain", { j: nomJour(n), titre: titreJour(n) })}</p><div class="actions"><button class="btn clair petit" type="button" id="aussi"><span class="pilule">${t("aussi")}</span><span class="pastille" aria-hidden="true">${I.plus}</span></button>${reste > 2 && phase === "avant" ? `<button class="lien" type="button" id="semaine">${t("semaine")}</button>` : ""}</div>` : ""}<a class="lien" href="#circuits">${t("matin")}</a>`;
  if (!calme) requestAnimationFrame(() => { const bas = z.getBoundingClientRect().bottom - (innerHeight - 96); if (bas > 0) scrollBy({ top: bas, behavior: reduit ? "instant" : "smooth" }); });
  $("#aussi")?.addEventListener("click", (e) => { d.jours.push(n.d); d.jours.sort((a, b) => a - b); const r = e.currentTarget.getBoundingClientRect(); voirJour(n.d, r.x + r.width / 2); maj(); $("#yserai").focus({ preventScroll: true }); }); $("#semaine")?.addEventListener("click", () => { d.jours = programme.filter((x) => !passe(x)).map((x) => x.d); jours(); voirJour(dernierJour, innerWidth / 2); maj(); $("#yserai").focus({ preventScroll: true }); });
}
function voirJour(n, x) { const p = $("#programme"); vu = n; jours(); jour(); p.classList.remove("geste"); void p.offsetWidth; p.classList.add("geste"); image(programme.find((p) => p.d === n).photo, { depuis: [x, innerHeight * 0.42] }); }
$("#jours").addEventListener("click", (e) => { const b = e.target.closest("[data-j]"); if (!b || b.disabled) return; const r = b.getBoundingClientRect(); voirJour(+b.dataset.j, r.x + r.width / 2); $(`[data-j="${vu}"]`).focus({ preventScroll: true }); });
function direct() { const l = enCe(), z = $("#direct"); if (z) { z.hidden = !l.length; z.innerHTML = l.length ? `<b>${t("ici")}</b><ul>${l.map(([a, b, h]) => `<li>${a}, ${b}${h ? `, ${plage([null, h])}` : ""}</li>`).join("")}</ul>` : ""; } } setInterval(direct, 6e4);
function visites() {
  $("#circuits").innerHTML = VISITES.map(([id, ph]) => `<section class="plein circuit" data-photo="${ph}" aria-labelledby="c-${id}"><div class="bloc"><h2 id="c-${id}">${t([X.v[id][0]])}</h2><p>${t([X.v[id][1]])}</p><div>${bouton(`b-${id}`, d.circuits.includes(id), t("choisir"), `c-${id}`)}</div></div></section>`).join("");
  for (const [id] of VISITES) $(`#b-${id}`).addEventListener("click", (e) => { const on = bascule(d.circuits, id); if (on) onde(e.currentTarget); marquer(e.currentTarget, on); maj(); });
}
const services = () => { const tout = ordreServices().every((s) => d.services.includes(s)); $("#liste").innerHTML = [["tout", X.tout[0], X.tout[1], tout, "accueil"], ...ordreServices().map((s) => [s, X.s[s][0], X.s[s][1], d.services.includes(s), SERVICES[s]])].map(([k, a, b, on, im]) => `<button class="mot ${k}" type="button" data-s="${k}" aria-pressed="${on}"><span class="signe"><span class="plus">${I.plus}</span><span class="coche">${I.coche}</span></span><span>${a}<small>${b}</small></span><img src="/pass-ouidah/img/${im}-256.webp" width="256" height="256" alt="" loading="lazy"></button>`).join(""); };
$("#liste").addEventListener("click", (e) => { const b = e.target.closest("[data-s]"); if (!b) return; if (b.dataset.s === "tout") d.services = b.getAttribute("aria-pressed") === "true" ? [] : [...ordreServices()]; else bascule(d.services, b.dataset.s); const tout = ordreServices().every((s) => d.services.includes(s)); for (const x of $$("#liste [data-s]")) x.setAttribute("aria-pressed", x.dataset.s === "tout" ? tout : d.services.includes(x.dataset.s)); maj(); });
// ---- consultation du Fa : la question dans la poudre, puis qui rencontrer. Le Pape du Vodoun est une des rencontres du service, pas son nom.
let poudreEtat = "photo"; const montant = (n) => fine(`${milliers(n)} FCFA`);
function fa() {
  $("#t-fa").textContent = t(poudreEtat === "ecrite" ? "fa.titre2" : "fa.titre"); $("#p-fa").textContent = t(poudreEtat === "ecrite" ? "fa.apres" : poudreEtat === "vive" ? "fa.intro" : "fa.calme"); $("#q-fa").textContent = t("fa.qui");
  $("#fa-choix").innerHTML = RENCONTRES.map((k) => `<button class="mot" type="button" data-f="${k}" aria-pressed="${d.fa.includes(k)}"><span class="signe"><span class="plus">${I.plus}</span><span class="coche">${I.coche}</span></span><span>${t([X.fa.r[k][0]])}<small>${t([X.fa.r[k][1]])}</small>${PRIX[k] ? `<small class="prix">${montant(PRIX[k])}</small>` : ""}</span></button>`).join("");
  $("#fa-prix").textContent = `${RENCONTRES.every((k) => PRIX[k]) ? "" : `${t("fa.prix")}. `}${t("fa.rien")}`; const a = $("#fa-lien"); a.textContent = t("fa.lien"); a.href = page("/consultation-du-fa");
}
$("#fa-choix").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (!b) return; const on = bascule(d.fa, b.dataset.f); b.setAttribute("aria-pressed", on); if (on) vibrer(14); tracerFa(); maj(); });
/** La poudre se prépare pendant que le QR est immobile. Téléphone plus lent : son premier dessin attend la fin de l'ouverture, jamais au milieu. */
let parti = false, chaude, posee; const poudreChaude = new Promise((f) => (chaude = f)), ouverte = new Promise((f) => (posee = f)), calme = { debut: moteur, dessin: (chauffer) => (parti ? ouverte : Promise.resolve()).then(chauffer).then(chaude) };
const tracerFa = plateau({ reduit, calme, retenues: () => d.fa, change: (v) => { const mots = $("#mots-fa"), avant = poudreEtat; poudreEtat = v; if (etat !== "pass") return; if (v !== "ecrite" || avant === v || reduit) return void fa(); mots.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: "forwards" }).finished.then((x) => { fa(); x.cancel(); mots.animate([{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: 700, easing: "cubic-bezier(.16,1,.3,1)" }); }); } });
let derniereFin = "";
function fin(force) { // réécrit seulement quand le contenu change : le focus reste en place
  const v = liste(VISITES.filter(([id]) => d.circuits.includes(id)).map(([id]) => X.v[id][0])), s = liste(ordreServices().filter((x) => d.services.includes(x)).map((x) => X.s[x][2])), n = liste(d.jours.map((x) => (L === "DE" ? `${x}.` : x))), f = liste(RENCONTRES.filter((x) => d.fa.includes(x)).map((x) => X.fa.r[x][2])), prix = v || s || f, l = [n && [X.vosJours, `${n} ${X.janvier}`], v && [X.vosVisites, v], f && [X.fa.vos, f], s && [X.surPlace, s]].filter(Boolean), M = X.m, r = (x, o) => x.replace(/\{(\w+)\}/g, (a, c) => o[c]);
  const moi = r(M[0], { p: `${d.prenom} ${d.nom}`, pays: nomDe(d.pays) }), msg = l.length ? [moi, n && r(M[1], { x: n }), v && r(M[2], { x: v }), f && r(X.fa.message, { x: f }), s && r(M[3], { x: s }), prix ? M[4] : M[5]].filter(Boolean).join("\n") : `${moi} ${M[6]}`, cta = prix ? t("demander") : l.length ? t("preparer") : t("ecrire"), outil = (id, i, x) => `<button class="outil" type="button" id="${id}">${I[i]}<span>${x}</span></button>`;
  const h = `<h2>${l.length ? t("vosChoix", { p: ech(d.prenom) }) : t("quand")}</h2>${l.length ? `<div class="pass-tout"><div class="billet"><ul>${l.map(([a, b]) => `<li><b>${a}</b>${b[0].toUpperCase()}${b.slice(1)}</li>`).join("")}</ul></div><canvas class="frange" aria-hidden="true"></canvas></div>` : ""}<p>${n ? `<b>${t("futur", { a: d.jours[0] })}</b> ` : ""}${l.length ? t("pret") : t("quandTxt")}</p><div class="actions"><a class="btn clair" href="https://wa.me/${WA}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener"><span class="pilule">${cta}</span><span class="pastille" aria-hidden="true">${I.wa}</span></a><a class="lien" href="${page("/devis")}" target="_blank" rel="noopener">${t("devis")}</a></div><div class="outils">${n ? outil("o-agenda", "agenda", t("agenda")) + outil("o-story", "partager", t("story")) : ""}${outil("o-pass", "garder", t(d.garde ? "encore" : "telecharger"))}</div>`;
  if (h !== derniereFin || force) { $("#fin").innerHTML = derniereFin = h; suivreFranges(); $("#o-agenda")?.addEventListener("click", mettreAgenda); $("#o-story")?.addEventListener("click", partager); $("#o-pass").addEventListener("click", telecharger); } const a = d.jours[0], b = d.jours.at(-1); $("#sejour").textContent = d.jours.length > 1 ? t("sejour", { a, b }) : "";
}
/** Un choix se voit d'abord sous le doigt ; le reste de la page suit à l'image d'après. */
let passVu = true, majPrevue = 0; function maj() { garder(); agiter(); majPrevue ||= requestAnimationFrame(() => setTimeout(() => { majPrevue = 0; majPage(); })); }
function majPage() { fin(); const n = nbFils(); $("#barre-n").hidden = !n; $("#barre-n").textContent = n; $("#b-voyage").setAttribute("aria-label", `${t("barre.voyage")}, ${t("mesChoix", { n })}`); $("#frange")?.setAttribute("aria-label", n ? t("frange", { n }) : t("frangeVide")); }
const places = {}, placer = new ResizeObserver(() => { const y = scrollY; for (const a of entrees) { const r = $(a.hash)?.getBoundingClientRect(); if (r) places[a.hash] = [r.top + y, r.bottom + y]; } });
/** La barre du bas dit où l'on est. */
const entrees = $$("#barre a"); let icile = ""; function ici() { const y = innerHeight * 0.55 + scrollY, h = entrees.filter((a) => places[a.hash]?.[0] < y).at(-1)?.hash || ""; if (h === icile) return; icile = h; for (const a of entrees) { if (a.hash === h) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); } }
function remplir() { $("#t-pass").textContent = t(d.revu ? "revoici" : "voici", { p: d.prenom }); $("#pass-nom").textContent = `${d.prenom} ${d.nom}`; $("#pass-pays").textContent = nomDe(d.pays); boutonsPass(); if (phase === "apres") { $("#programme")?.remove(); entrees[0].hidden = true; } else { jours(); jour(); direct(); }
  const [ou, mot] = params.has("galerie") && $("#photos") ? [$("#photos a").href, "photos.ajouter"] : { fa: ["#fa", "voirFa"], services: ["#services", "voirServices"], circuits: ["#circuits", "voirApres"] }[d.porte] || (phase !== "apres" ? ["#programme", "voir"] : $("#photos") ? ["#photos", "photos.ajouter"] : ["#circuits", "voirApres"]); $("#voir").href = ou; $("#voir .pilule").textContent = t(mot); visites(); fa(); services(); derniereFin = ""; fin(); if (obs) suivre(); }
let obs = null, voit = null; const suivre = () => { obs.disconnect(); voit.disconnect(); for (const z of [$("#pass-zone"), $("#programme"), $("#photos"), ...$$("#circuits section"), $("#final")]) if (z) { obs.observe(z); voit.observe(z); } voit.observe($("#fa")); };
function observer() {
  if (obs) return; let y0 = scrollY; const photoDe = (z) => (z.id === "pass-zone" ? "nuit" : z.id === "programme" ? programme.find((x) => x.d === vu).photo : z.dataset.photo);
  obs = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { corps.classList.toggle("ailleurs", e.target.id !== "pass-zone"); const bas = scrollY >= y0; y0 = scrollY; image(photoDe(e.target), { depuis: [innerWidth / 2, bas ? innerHeight : 0] }); } }, { rootMargin: "-55% 0px -44% 0px" }); voit = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add("vu")), { threshold: 0.25 }); suivre(); corps.classList.add("js");
  for (const z of $$("#suite-page > *")) placer.observe(z); let sy = scrollY, att = 0; const defiler = () => { att = 0; const v = ["#fa", "#services"].some((s) => places[s] && places[s][0] <= scrollY && places[s][1] >= scrollY + innerHeight); if (m && !!m.pause !== v) m.dormir(v); if (Math.abs(scrollY - sy) > 1) { if (!v) m?.pousser(scrollY - sy); pli += Math.max(-0.5, Math.min(0.5, (scrollY - sy) / 240)); agiter(2500); } sy = scrollY; ici(); }; addEventListener("scroll", () => (att ||= requestAnimationFrame(defiler)), { passive: true });
  new IntersectionObserver(([e]) => { passVu = e.intersectionRatio > 0.35; corps.classList.toggle("pass-vu", passVu); maj(); }, { threshold: [0, 0.35, 0.6] }).observe($("#pass-zone")); maj(); d.revu = true; garder();
  if (m) setTimeout(() => [programme.find((p) => p.d === vu)?.photo || "coucher", "zoungbodji"].forEach((n) => ["", "-z"].forEach((x) => m?.charger(fichier(n).replace(".webp", `${x}.webp`)).catch(() => {}))), 700);
}

// ---- langue : tout le texte de la page, à la volée
function traduire() {
  X = T[L]; document.documentElement.lang = HTML[L]; document.title = `${X.onglet} · Ouidah Heritage Tour`; $$("a[data-page]").forEach((a) => (a.href = page(a.dataset.page))); $$("[data-t]").forEach((e) => (e.textContent = t(e.dataset.t))); $$("[data-alt]").forEach((e) => (e.alt = t(e.dataset.alt))); $$("[data-pas]").forEach((e) => (e.textContent = t("pas", { i: e.dataset.pas })));
  $$(".choix-langue").forEach((s) => { s.innerHTML = Object.entries(LANGUES).map(([c, n]) => `<option value="${c}" lang="${HTML[c]}">${n}</option>`).join(""); s.value = L; }); listePays(); for (const id of Object.keys(regles)) erreur(id, "");
  const p = prochain(), ca = $("#compte-accueil"), c = p && (rebours(t("dansVd"), ouvre) || rebours(fine(`Vodun Days${fr() ? " :" : ":"} ${t("dans", { titre: p.j.titre })}`), debut(p.j))); ca.hidden = !c; ca.innerHTML = c || ""; compter(); $("#t-accueil").textContent = p ? t("ou", { q: p.q }) : t("apres"); $("#porte-fa").textContent = t([X.fa.r.consultation[0]]); $("#b-fa").setAttribute("aria-label", X.fa.r.consultation[0]); $("#b-fa span").innerHTML = `<i class="long">${t([X.fa.r.consultation[0]])}</i><i class="court">${t("barre.fa")}</i>`; $("#barre").setAttribute("aria-label", t("menu")); $("#p-accueil").textContent = phase === "avant" ? t("sousAvant") : p ? t("sousPendant", { quand: p.quand, titre: p.j.titre, h: plage(p.j.h) }) : t("sousApres"); if (etat === "pays") { $("#t-pays").textContent = t("qPays", { p: d.prenom }); distance(); $("#b-pays").textContent = nomDe($("#pays").value); } if (etat === "pass") remplir(); caler();
}
$$(".choix-langue").forEach((s) => s.addEventListener("change", () => { L = s.value; d.langue = L; garder(); traduire(); }));

// ---- toucher la photo : elle ondule, la robe repart. Un défilement ne compte pas.
let appui = null; addEventListener("pointerdown", (e) => { appui = [e.clientX, e.clientY]; if (etat === "scan" && m?.anim?.ms > 1500) { const k = m.t; m.anim.ms = 1200; m.anim.t0 = performance.now() - k * 1200; } }); addEventListener("pointercancel", () => (appui = null));
addEventListener("pointerup", (e) => { if (appui && Math.hypot(e.clientX - appui[0], e.clientY - appui[1]) < 9 && !e.target.closest("button, a, input, select, summary, label, .blanc, .pass") && vue !== "robe") m?.toucher(e.clientX, e.clientY); appui = null; });
addEventListener("pointermove", (e) => m?.viserCamera((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2), { passive: true });
{ let b = null, g = 0, h = 0; const c1 = (x) => Math.max(-1, Math.min(1, x)); addEventListener("deviceorientation", (e) => { if (e.gamma == null || reduit) return; b ||= [e.gamma, e.beta]; if (Math.hypot(e.gamma - g, e.beta - h) < 0.7) return; g = e.gamma; h = e.beta; m?.viserCamera(c1((g - b[0]) / 16), c1((h - b[1]) / 20)); }); }

// ---- écran : rotation, clavier
visualViewport?.addEventListener("resize", () => { const k = Math.max(0, Math.round(innerHeight - visualViewport.height - visualViewport.offsetTop)); corps.style.setProperty("--kb", `${k > 60 ? k : 0}px`); });
async function recadrer() { if (!m) { if (etat === "pays") return; return simple(vue || "robe"); } m.taille(); caler(); const v = vue; if (v === "globe") return globe(true); if (etat === "scan" || !v || v === "pass" || v === "nuit") return void (m.poser(m.nuit()), (vue = "nuit")); try { m.poser(await etatPhoto(v)); } catch {} }
/** Le clavier se ferme : le globe glisse à sa nouvelle place sans interrompre son vol. */
function replacer() { if (etat !== "pays" || !m || vue !== "globe") return; const [c, r] = boiteGlobe(); if (Math.hypot(c[0] - m.g.centre[0], c[1] - m.g.centre[1]) < 3 && Math.abs(r - m.g.rayon) < 3) return; m.g.centre = c; m.g.rayon = r; poserMer([c, r]); m.relancer(); }
let rt = 0; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { caler(); if (mesurer()) recadrer(); else replacer(); }, 160); }); addEventListener("focusout", () => setTimeout(() => { if (champActif()) return; if (mesurer()) recadrer(); else replacer(); }, 320));
$("#recommencer").addEventListener("click", () => { try { localStorage.removeItem(CLE); } catch {} location.assign(`/q/${D.code}?l=${L}`); });

document.addEventListener("visibilitychange", () => document.hidden || agiter()); ecouter();

// ---- ouverture : le QR scanné, puis la robe
const musique = () => D.musique && chargerSon("/pass-ouidah/son/pass.txt");
scanne(); enregistrer(d, garder); addEventListener("online", () => enregistrer(d, garder)); suivreChoix(() => d, garder);
/** Le pass et le programme sont mis en page une première fois, invisibles, pendant que le QR est immobile : faite plus tard, cette première fois figerait l'ouverture d'un téléphone lent. */
async function repeter() {
  remplir(); const s = $("#suite-page"), l = [...s.children]; for (const z of l) z.classList.add("attend"); s.style.cssText = "position: fixed; inset: 0; visibility: hidden"; s.hidden = false;
  for (const z of l.slice(0, 2)) { z.classList.remove("attend"); void z.offsetHeight; await attendre(0); } s.hidden = true; s.style.cssText = ""; for (const z of l) z.classList.remove("attend");
}
(async () => {
  for (const id of ["prenom", "nom", "email"]) $("#" + id).value = d[id]; $("#tel").value = d.tel; $("#suite").checked = d.suite; $("#p-nom").hidden = !params.has("galerie"); traduire(); setInterval(eclairer, 6e4); history.replaceState({ e: "accueil", p: 0 }, ""); $("#scene").addEventListener("perdu", () => { m = null; simple(vue && !["globe", "pass", "nuit"].includes(vue) ? vue : etat === "pass" ? "nuit" : "robe"); }, { once: true });
  const connu = d.fini && d.prenom && d.jeton, but = connu ? null : ["nom", "pays", "contact"].includes(d.etape) && d.prenom ? d.etape : params.has("galerie") ? "nom" : "accueil", lu = attendre(reduit ? 100 : but === "accueil" ? 1000 : 500);
  const repete = document.fonts.ready.then(repeter); const x = await Promise.race([moteur, attendre(2600).then(() => "tard")]); if (x === "tard") moteur.then(reprendre); else brancher(x);
  if (m) try {
    const q = await m.qr("/pass-ouidah/img/qr-scan.webp", boiteQR()); m.poser(q); vue = "scan"; requestAnimationFrame(() => requestAnimationFrame(() => ($("#fond").style.backgroundImage = "none"))); const ph = Promise.all(["", "-z", "-t"].map((x) => m.charger(fichier("robe").replace(".webp", `${x}.webp`)))).then(() => true, () => false); ph.then(() => musique()); await Promise.all([repete, lu, Promise.race([poudreChaude, attendre(1400)])]); parti = true; const la = await Promise.race([ph, attendre(1600).then(() => null)]); // réseau lent : le texte n'attend pas la photo
    setTimeout(() => { if (corps.dataset.etat === "scan") corps.dataset.etat = "ouvre"; }, reduit ? 0 : 1100); const b = boiteQR(), c = [b.x + b.w / 2, b.y + b.h / 2];
    if (la) { vue = "robe"; const DUREE = but === "accueil" ? 2700 : 1800, vol = m.vers(await etatPhoto("robe"), { ms: DUREE, etal: 0.62, spin: 3.1, elan: 0.42, tours: 1, fil: 1, bruit: 0.1, depuis: c, arrivee: centreRobe() }); setTimeout(() => vue === "robe" && m?.tourner(4, 4800), DUREE * 0.42); if (but === "accueil") { await attendre(DUREE * 0.62); aller("accueil", { histoire: false }); } await vol; } else { vue = "nuit"; await m.vers(m.nuit(), { ms: 1300, etal: 0.6, spin: 1.6, elan: 0.3, fil: 0.8, depuis: c }); ph.then((ok) => ok && etat === "accueil" && image("robe")); }
  } catch (e) { console.warn(e); simple("robe"); } else { simple("robe"); musique(); await repete; }
  if (connu) await ouvrirPass(false); else { if (!ORDRE.includes(etat)) { if (but !== "accueil") etat = "reprise"; await aller(but, { histoire: false }); } m?.charger(fichier("adepte")).catch(() => {}); } posee(); window.__pret = true;
})();
addEventListener("resize", () => agiter(300));
window.__oht = { get m() { return m; }, get etat() { return etat; }, get vue() { return vue; }, get L() { return L; }, get son() { return etatSon(); } };
