// Quels carrés de carte garder pour suivre un trajet sans réseau. Un carré = [zoom, colonne, ligne].
import { simplifier } from './geo.js';

export const ZOOMS = [12, 13, 14, 15, 16], TUILES_MAX = 700, POIDS = 45; // Ko par carré, en moyenne
const RAD = Math.PI / 180;
const enTuile = ([lat, lon], z) => { const n = 2 ** z; return [((lon + 180) / 360) * n, ((1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2) * n]; };

// Le long du trajet, avec un peu de marge autour (un quart de carré) pour voir où l'on est.
function auZoom(points, z) {
  const cles = new Set(), n = 2 ** z, M = 0.25;
  const poser = (x, y) => { for (const a of [x - M, x + M]) for (const b of [y - M, y + M]) { const i = Math.floor(a), j = Math.floor(b); if (j >= 0 && j < n) cles.add(`${z}/${((i % n) + n) % n}/${j}`); } };
  let avant = null;
  for (const p of points) {
    const t = enTuile(p, z);
    if (avant) { const pas = Math.ceil(Math.hypot(t[0] - avant[0], t[1] - avant[1]) * 4); for (let k = 1; k < pas; k++) poser(avant[0] + ((t[0] - avant[0]) * k) / pas, avant[1] + ((t[1] - avant[1]) * k) / pas); }
    poser(...t);
    avant = t;
  }
  return [...cles];
}
// Trajet très long : on laisse tomber les zooms les plus précis plutôt que de tout refuser.
export function tuilesTrajet(points) {
  const legers = simplifier(points.map((p) => [p[0], p[1]]), 10), sortie = [];
  let zoom = null;
  for (const z of ZOOMS) {
    const l = auZoom(legers, z);
    if (sortie.length + l.length > TUILES_MAX) break;
    sortie.push(...l); zoom = z;
  }
  return { tuiles: sortie, zoom, mo: Math.max(1, Math.round((sortie.length * POIDS) / 1000)) };
}
// Les carrés à effacer quand on retire un trajet : ceux dont aucun autre trajet gardé n'a besoin.
export function tuilesEnTrop(points, autres) {
  const utiles = new Set(autres.flatMap((p) => tuilesTrajet(p).tuiles));
  return tuilesTrajet(points).tuiles.filter((t) => !utiles.has(t));
}
