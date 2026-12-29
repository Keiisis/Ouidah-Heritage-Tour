import "server-only";
import { base } from "../base";
import { effacerFichier } from "./r2";

// Fichiers des photos effacées. Une ligne qui disparaît (retrait par la personne, effacement de ses données, purge des 3 ans)
// inscrit ses fichiers dans photos_fichiers, dans la même transaction ; ils n'en sont rayés qu'une fois partis de R2.
// Fichier à part de depots.ts : les routes de données personnelles n'embarquent pas le traitement d'image.

/** Enlève de R2 les fichiers des photos effacées ; vrai quand il n'en reste aucun. Un échec les laisse pour la purge du jour. */
export async function viderFichiers(max = 1000): Promise<boolean> {
  try {
    for (let fait = 0; fait < max; fait += 20) {
      const r = await base("photos_fichiers?select=fichier&order=cree_le.asc&limit=20");
      if (!r.ok) return false;
      const lot = ((await r.json()) as { fichier: string }[]).map((x) => x.fichier);
      if (!lot.length) return true;
      const partis = (await Promise.all(lot.map(async (x) => ((await effacerFichier(x)) ? x : null)))).filter((x) => x !== null);
      if (partis.length) await base(`photos_fichiers?fichier=in.(${partis.map((x) => encodeURIComponent(`"${x}"`)).join(",")})`, { method: "DELETE", prefer: "return=minimal" });
      if (partis.length < lot.length) return false;
    }
    return false;
  } catch {
    return false;
  }
}
