// Le lien avec le site : ce que le serveur a glissé dans la page, puis ce que la personne lui envoie (/api/pass).
export const D = JSON.parse(document.getElementById("pass-donnees").textContent);
export const programme = D.programme;
if (/^(localhost|127\.|192\.168\.)/.test(location.hostname)) D.pass = `${location.origin}/p/`; // essais sur ce PC : le QR mène ici, pas au site en ligne
/** 84 bits au hasard : le QR reste lisible à bout de bras, et personne ne devine le pass d'un autre. */
export const nouveauJeton = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(11)))).slice(0, 14).replace(/\+/g, "-").replace(/\//g, "_");
const poster = (corps) => fetch("/api/pass", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corps), keepalive: true });
const choix = (d) => ({ jours: d.jours, circuits: d.circuits, fa: d.fa, services: d.services });
let enCours = false, essais = 0, attente = 0, dernier = "";
/** Le pass s'affiche tout de suite ; l'envoi continue derrière jusqu'à ce que le serveur l'ait reçu, même si le réseau revient plus tard. */
export async function enregistrer(d, garder) {
  if (enCours || !d.fini || d.envoye || !d.jeton || !d.email) return;
  enCours = true; clearTimeout(attente); let r = null; const envoi = JSON.stringify(choix(d));
  try { r = await poster({ type: "pass", jeton: d.jeton, prenom: d.prenom, nom: d.nom, pays: d.pays, telephone: d.tel, email: d.email, suite: d.suite, langue: d.langue, code: D.code, duree: d.duree, site: d.piege || "", choix: choix(d) }); } catch {}
  enCours = false;
  if (r?.ok) { d.envoye = true; d.tel = d.email = ""; dernier = envoi; garder(); return; }
  if (r && r.status < 500 && r.status !== 429) return; // refusé pour de bon : inutile d'insister sur cette page
  attente = setTimeout(() => enregistrer(d, garder), Math.min(300, 8 * 2 ** essais++) * 1000);
}
/** Jours, visites et services cochés : envoyés quand la personne quitte la page, une fois, s'ils ont changé. */
export function suivre(lire) {
  dernier = JSON.stringify(choix(lire()));
  document.addEventListener("visibilitychange", () => {
    const d = lire(), c = JSON.stringify(choix(d)); if (document.visibilityState !== "hidden" || !d.envoye || c === dernier) return;
    if (navigator.sendBeacon("/api/pass", new Blob([JSON.stringify({ type: "choix", jeton: d.jeton, choix: choix(d) })], { type: "application/json" }))) dernier = c;
  });
}
/** Une ouverture par visite et par support, sans rien savoir de la personne. */
export function scanne() {
  if (D.personne) return;
  try { if (sessionStorage.getItem("oht-scan") === D.code) return; sessionStorage.setItem("oht-scan", D.code); } catch {}
  poster({ type: "scan", code: D.code }).catch(() => {});
}
