// Ce que la personne emporte : la frange de raphia du pass, l'image du pass, l'image « J'y serai », le fichier agenda.
import { D } from "./site.js";
const hasard = (n) => { const x = Math.sin(n * 127.1 + 3.3) * 43758.5453; return x - Math.floor(x); };
export const TEINTES = { soleil: ["#fdbf28", "#ffd462", "#e3a114"], laterite: ["#c8401d", "#e2603a", "#ac3215"], blanc: ["#ffffff", "#e6eaf5", "#c9d1e6"], ocean: ["#122460", "#2a438f", "#0b1638"] };
/** 16 touffes de raphia sous le pass : courtes au départ, longues et colorées une fois choisies. fils : [{ c: teinte, k: 0 à 1 }] */
export function frange(x, W, H, fils, t = 0, pli = 0, e = 1, muet = "#7f88a6") {
  const pas = W / fils.length, B = 10; x.lineCap = "round";
  fils.forEach((f, i) => { for (let j = 0; j < B; j++) {
    const a = hasard(i * B + j), b = hasard(i * 31 + j * 7), long = f.k > 0, L = (0.12 + 0.07 * a + Math.max(0, f.k) * (0.52 + 0.27 * a)) * H, x0 = (i + (j + 0.5) / B) * pas, s = (Math.sin(t * 1.7 + i * 0.5 + a * 1.4) * 0.09 + pli * 0.4) * L + (b - 0.5) * pas * 0.7 * f.k;
    x.strokeStyle = long ? TEINTES[f.c][(a * 3) | 0] : muet; x.lineWidth = (0.9 + a * 1.1) * e; x.beginPath(); x.moveTo(x0, -1); x.quadraticCurveTo(x0 + s * 0.15, L * 0.6, x0 + s, L); x.stroke();
  } });
}
const charge = (s) => new Promise((f, r) => { const i = new Image(); i.onload = () => f(i); i.onerror = r; i.src = s; }), toile = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }, png = (c, type = "image/png") => new Promise((f) => c.toBlob(f, type, 0.95));
export const tailleTexte = (x, s, max, t0, min) => { let t = t0; do x.font = `600 ${t}px Fraunces`; while (x.measureText(s).width > max && (t -= 4) > min); return t; };
const plier = (x, s, max) => { const l = [""]; for (const w of s.split(" ")) { const z = l.at(-1) ? l.at(-1) + " " + w : w; if (x.measureText(z).width > max && l.at(-1)) l.push(w); else l[l.length - 1] = z; } return l; };
const cadre = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };

/** Le pass à garder : 1080 × 1760, QR lisible, choix écrits, frange du moment. */
export async function imagePass({ prenom, nom, pays, jours, accueil, presenter, fils, qr }, type) {
  const [e, ma, q] = await Promise.all(["/pass-ouidah/img/oht-embleme.webp", "/pass-ouidah/img/mairie-clair.webp", qr].map(charge)), [c, x] = toile(1080, 1760);
  x.fillStyle = "#0b1638"; x.fillRect(0, 0, 1080, 1760); x.save(); x.translate(100, 1560); frange(x, 880, 150, fils, 0, 0, 2.6); x.restore(); x.fillStyle = "#fff"; cadre(x, 70, 70, 940, 1496, 56); x.drawImage(e, 130, 118, 150, 150); x.drawImage(ma, 435, 138, 515, 110); x.fillStyle = "#122460";
  const entier = `${prenom} ${nom}`; let n = [entier]; if (tailleTexte(x, entier, 820, 88, 60) <= 60) { const s = Math.min(tailleTexte(x, prenom, 820, 72, 26), tailleTexte(x, nom, 820, 72, 26)); x.font = `600 ${s}px Fraunces`; n = [prenom, nom]; }
  n.forEach((s, i) => x.fillText(s, 130, 372 + i * 74)); let y = 372 + (n.length - 1) * 74; x.font = "600 38px Manrope"; x.fillText(pays, 130, y + 58); if (jours) { x.fillStyle = "#ac3215"; x.font = "700 36px Manrope"; x.fillText(jours, 130, y + 110); y += 52; }
  const c0 = n.length > 1 && jours ? 660 : 720; x.drawImage(q, (1080 - c0) / 2, y + 116, c0, c0); y += c0 + 116; x.fillStyle = "#ac3215"; x.font = "700 42px Manrope"; x.fillText(accueil, 130, y + 92); x.fillStyle = "#122460"; x.font = "500 32px Manrope"; plier(x, presenter, 820).slice(0, 3).forEach((s, i) => x.fillText(s, 130, y + 146 + i * 43)); return png(c, type);
}
/** Le même pass en PDF : une page de 105 × 171 mm, à imprimer ou à garder. L'image y est posée telle quelle, sans bibliothèque. */
export async function pdfPass(infos) {
  const j = new Uint8Array(await (await imagePass(infos, "image/jpeg")).arrayBuffer()), W = 297.64, H = 485.04, dessin = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`, o = ["%PDF-1.4\n"], debuts = []; let n = o[0].length;
  const mettre = (...l) => l.forEach((x) => { o.push(x); n += x.length; }), objet = (...l) => { debuts.push(n); mettre(`${debuts.length} 0 obj\n`, ...l, "\nendobj\n"); };
  objet("<</Type/Catalog/Pages 2 0 R>>"); objet("<</Type/Pages/Kids[3 0 R]/Count 1>>"); objet(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`);
  objet(`<</Type/XObject/Subtype/Image/Width 1080/Height 1760/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>stream\n`, j, "\nendstream"); objet(`<</Length ${dessin.length}>>stream\n${dessin}\nendstream`); objet("<</Title(Pass Ouidah Heritage Tour)>>"); const table = n;
  mettre(`xref\n0 7\n0000000000 65535 f \n${debuts.map((d) => `${String(d).padStart(10, "0")} 00000 n \n`).join("")}trailer<</Size 7/Root 1 0 R/Info 6 0 R>>\nstartxref\n${table}\n%%EOF\n`); return new Blob(o, { type: "application/pdf" });
}
/** L'image à partager : la photo du premier jour choisi, « J'y serai », le QR général. Aucune donnée personnelle hormis le prénom. */
export async function imageStory({ photo, titre, ligne, prenom, spectacle, qrTexte }) {
  const [p, e, ma, q] = await Promise.all([photo, "/pass-ouidah/img/oht-embleme.webp", "/pass-ouidah/img/mairie-clair.webp", "/pass-ouidah/img/qr-scan.webp"].map(charge)), [c, x] = toile(1080, 1920), W = 1080, h = (p.height * W) / p.width;
  x.fillStyle = "#0b1638"; x.fillRect(0, 0, W, 1920); x.drawImage(p, 0, 120, W, h); const g = x.createLinearGradient(0, 760, 0, 1180); g.addColorStop(0, "rgba(11,22,56,0)"); g.addColorStop(1, "#0b1638"); x.fillStyle = g; x.fillRect(0, 760, W, 1160);
  x.fillStyle = "#fff"; x.beginPath(); x.roundRect(0, 0, W, 214, [0, 0, 44, 44]); x.fill(); x.drawImage(e, 56, 38, 140, 140); x.drawImage(ma, 510, 50, 514, 110); x.fillStyle = "#122460"; x.font = "600 36px Fraunces"; x.fillText("Ouidah", 214, 100); x.fillText("Heritage Tour", 214, 142);
  x.fillStyle = "#fff"; const s = tailleTexte(x, titre, 960, 176, 90); x.fillText(titre, 60, 1290); x.font = "600 50px Fraunces"; let y = 1290 + s * 0.28 + 54; for (const l of plier(x, spectacle, 960).slice(0, 2)) { x.fillText(l, 60, y); y += 60; } x.fillStyle = "#fdbf28"; x.font = "700 46px Manrope"; x.fillText(ligne, 60, y + 8);
  x.fillStyle = "#fff"; cadre(x, 60, 1580, 280, 280, 28); x.drawImage(q, 78, 1598, 244, 244); x.font = "600 44px Manrope"; plier(x, qrTexte, 600).forEach((l, i) => x.fillText(l, 384, 1692 + i * 56)); x.fillStyle = "#c9d1e6"; x.font = "500 34px Manrope"; x.fillText(prenom, 384, 1840); return png(c);
}
/** Agenda : un rendez-vous par jour choisi, à l'heure officielle. Fin laissée vide quand le programme ne l'annonce pas. */
export function agenda(jours, { lieu, note }) {
  const z = (n) => String(n).padStart(2, "0"), utc = (d, h) => { const x = new Date(Date.UTC(D.annee, 0, d, 0, h * 60 - 60)); return `${x.getUTCFullYear()}${z(x.getUTCMonth() + 1)}${z(x.getUTCDate())}T${z(x.getUTCHours())}${z(x.getUTCMinutes())}00Z`; }, net = (s) => s.replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n"), l = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Ouidah Heritage Tour//Pass//FR", "CALSCALE:GREGORIAN"];
  for (const j of jours) l.push("BEGIN:VEVENT", `UID:vodun-days-${D.annee}-${j.d}@ouidahheritagetour.bj`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, ...(j.h ? [`DTSTART:${utc(j.d, j.h[0])}`, ...(j.h[1] ? [`DTEND:${utc(j.d, j.h[1])}`] : [])] : [`DTSTART;VALUE=DATE:${D.annee}01${z(j.d)}`]), `SUMMARY:${net(j.titre)}`, `LOCATION:${net(j.h ? lieu : "Ouidah")}`, `DESCRIPTION:${net(note)}`, ...(j.h ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${net(j.titre)}`, "TRIGGER:-PT2H", "END:VALARM"] : []), "END:VEVENT");
  return new Blob([[...l, "END:VCALENDAR", ""].map((s) => { const o = [s.slice(0, 60)]; for (let i = 60; i < s.length; i += 60) o.push(" " + s.slice(i, i + 60)); return o.join("\r\n"); }).join("\r\n")], { type: "text/calendar" });
}
export const nomFichier = (...l) => l.join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const dansAppli = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|; wv\)/.test(navigator.userAgent);
/** Donne un fichier à la personne. Rend « ok », « annule » ou « image » (navigateur intégré à une appli : l'image s'affiche, appui long pour la garder). */
export async function donner(blob, nom, partager = false) {
  const f = new File([blob], nom, { type: blob.type }), image = blob.type.startsWith("image/");
  if ((partager || (iOS && image)) && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return "ok"; } catch (e) { if (e.name === "AbortError") return "annule"; } }
  if (dansAppli && image) return "image"; const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nom; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return "ok";
}
