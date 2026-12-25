// Retrouver les sorties faites sur le même parcours, dans le même sens, pour comparer les temps.
import { distance, cumul, surSegment, simplifier } from './geo.js';

const REPERES = 32, ECART = 60; // m : la largeur d'une rue, plus l'erreur du GPS
const resumes = new WeakMap();
// Lissé d'abord : un GPS qui tremble allonge la distance. Puis réduit à des repères régulièrement espacés : [{ point, part }].
function resumer(a) {
  if (resumes.has(a)) return resumes.get(a);
  const points = simplifier((a.trace ?? []).flat(), 15), c = cumul(points), total = c.at(-1) ?? 0;
  let r = null;
  if (points.length > 1 && total >= 500) {
    r = { points, c, total, reperes: [] };
    for (let i = 0, j = 0; i <= REPERES; i++) {
      const d = (total * i) / REPERES;
      while (j < c.length - 2 && c[j + 1] < d) j++;
      const part = c[j + 1] > c[j] ? (d - c[j]) / (c[j + 1] - c[j]) : 0, [p, q] = [points[j], points[j + 1]];
      r.reperes.push([p[0] + part * (q[0] - p[0]), p[1] + part * (q[1] - p[1])]);
    }
  }
  resumes.set(a, r);
  return r;
}
// La distance entre un point et un tracé, seulement autour du même moment du parcours : un aller n'est pas un retour.
function ecartAu(p, r, part) {
  const marge = Math.max(200, r.total * 0.06), d = part * r.total;
  let mieux = Infinity;
  for (let i = 0; i < r.points.length - 1 && mieux > ECART / 2; i++) {
    if (r.c[i + 1] < d - marge || r.c[i] > d + marge) continue;
    mieux = Math.min(mieux, surSegment(p, r.points[i], r.points[i + 1]).ecart);
  }
  return mieux;
}
export function memeParcours(a, b) {
  if (a.sport !== b.sport || !a.trace?.length || !b.trace?.length) return false;
  if (distance(a.trace[0][0], b.trace[0][0]) > 250) return false; // avant tout calcul long
  const x = resumer(a), y = resumer(b);
  if (!x || !y || Math.abs(x.total - y.total) > 0.08 * Math.max(x.total, y.total)) return false;
  const suit = (de, vers) => de.reperes.filter((p, i) => ecartAu(p, vers, i / REPERES) <= ECART).length >= 0.9 * de.reperes.length;
  return suit(x, y) && suit(y, x);
}
export const secondesDe = (a) => a.secondes ?? a.duree * 60;
// { rang, total, mieux, avant, liste } ou null s'il n'y en a pas d'autre. liste : du plus rapide au plus lent.
export function surCeParcours(a, activites) {
  const autres = activites.filter((x) => x.id !== a.id && memeParcours(a, x));
  if (!autres.length) return null;
  const liste = [a, ...autres].sort((x, y) => secondesDe(x) - secondesDe(y) || x.debut.localeCompare(y.debut));
  return { rang: liste.indexOf(a) + 1, total: liste.length, mieux: liste[0], avant: autres.filter((x) => x.debut < a.debut).sort((x, y) => y.debut.localeCompare(x.debut))[0] ?? null, liste };
}
