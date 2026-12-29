// Qui dessine quoi : une photo par case de la grande image, choisie par sa couleur. Calcul pur, testé par
// tests-oht/galerie-page.test.mjs.
export type Teinte = [r: number, v: number, b: number];
export const teinte = (k: number): Teinte => [(k >> 16) & 255, (k >> 8) & 255, k & 255];

/** Pour chaque case, le rang d'une photo. `sures` : rangs qui doivent paraître au moins une fois (les photos des visiteurs,
 * de la plus récente à la plus ancienne). Une photo répétée coûte de plus en plus cher et ne se voit jamais côte à côte. */
export function assigner(cases: Uint8ClampedArray, colonnes: number, photos: Teinte[], sures: number[] = []): Int16Array {
  const n = cases.length / 4, m = photos.length, sortie = new Int16Array(n).fill(-1), usages = new Uint16Array(m);
  const plat = new Float32Array(m * 3);
  photos.forEach((p, i) => plat.set(p, i * 3));
  const ecart = (c: number, p: number) => {
    const r = cases[c * 4] - plat[p * 3], v = cases[c * 4 + 1] - plat[p * 3 + 1], b = cases[c * 4 + 2] - plat[p * 3 + 2];
    return 2 * r * r + 4 * v * v + 3 * b * b;
  };
  // ordre mélangé mais toujours le même : les répétitions se répartissent sur toute l'image
  const ordre = Int32Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1, s = 7; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1), t = ordre[i];
    ordre[i] = ordre[j];
    ordre[j] = t;
  }
  // d'abord une place sûre pour chaque visiteur, la mieux assortie parmi 60 cases libres
  let tete = 0;
  for (const p of sures.slice(0, n)) {
    let mieux = -1, prix = Infinity;
    for (let k = 0, vus = 0; k < n && vus < 60; k++) {
      const c = ordre[(tete + k) % n];
      if (sortie[c] >= 0) continue;
      vus++;
      const e = ecart(c, p);
      if (e < prix) [prix, mieux] = [e, c];
    }
    if (mieux < 0) break;
    sortie[mieux] = p;
    usages[p]++;
    tete = (tete + 61) % n;
  }
  const equilibre = 26000 / Math.max(1, n / m); // une photo déjà beaucoup vue laisse sa place à une autre, proche de couleur
  const pres = new Int32Array(m).fill(-1); // dernière case qui a cette photo à deux cases ou moins
  for (const c of ordre) {
    if (sortie[c] >= 0) continue;
    const x = c % colonnes;
    if (m > 30)
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const q = c + dy * colonnes + dx;
          if (x + dx >= 0 && x + dx < colonnes && q >= 0 && q < n && sortie[q] >= 0) pres[sortie[q]] = c;
        }
    let mieux = 0, prix = Infinity;
    for (let p = 0; p < m; p++) {
      if (pres[p] === c) continue;
      const e = ecart(c, p) + usages[p] * equilibre;
      if (e < prix) [prix, mieux] = [e, p];
    }
    sortie[c] = mieux;
    usages[mieux]++;
  }
  return sortie;
}

/** Les mêmes photos volent d'une image à l'autre : pour chaque case d'arrivée, la case de départ de sa photo ; quand aucune
 * tuile ne porte déjà cette photo, une tuile sans emploi vient la prendre en route. */
export function apparier(avant: ArrayLike<number>, apres: ArrayLike<number>): Int32Array {
  const libres = new Map<number, number[]>(), depart = new Int32Array(apres.length).fill(-1), sans: number[] = [];
  for (let c = 0; c < avant.length; c++) {
    const l = libres.get(avant[c]);
    if (l) l.push(c);
    else libres.set(avant[c], [c]);
  }
  for (let c = 0; c < apres.length; c++) {
    const d = libres.get(apres[c])?.pop();
    if (d === undefined) sans.push(c);
    else depart[c] = d;
  }
  const restes = [...libres.values()].flat();
  for (const c of sans) depart[c] = restes.pop() ?? c;
  return depart;
}
