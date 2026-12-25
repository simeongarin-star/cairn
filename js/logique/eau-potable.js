// Les points d'eau potable d'OpenStreetMap : fontaines, robinets et sources. Le fichier de toute la France est dans l'appli (donnees/eau.json).
import { distance } from './geo.js';

export const SORTES = ['Fontaine d’eau potable', 'Robinet d’eau potable', 'Source notée potable'];
// Un objet d'OpenStreetMap → 0, 1 ou 2, ou null s'il ne faut pas le montrer : eau non potable, endroit privé, payant ou cassé.
export function sorteEau(t = {}) {
  const potable = t.drinking_water === 'yes' || (t.amenity === 'drinking_water' && !['no', 'untreated', 'conditional', 'unknown'].includes(t.drinking_water)) || (t.amenity === 'water_point' && t.drinking_water === 'yes');
  if (!potable || t['drinking_water:legal'] === 'no' || /^(no|private|customers|permit|members)$/.test(t.access ?? '') || t.fee === 'yes' || t.disused === 'yes' || t.abandoned === 'yes' || t.operational_status === 'broken' || t.vending) return null;
  // Un refuge ou un camping où l'eau est potable n'est pas un robinet dans la rue : on garde seulement les vrais points d'eau.
  if (t.natural === 'spring') return 2;
  if (t.man_made === 'water_tap' || t.amenity === 'water_point' || t.fountain === 'tap') return 1;
  if (t.amenity === 'drinking_water' || t.amenity === 'fountain' || t.man_made === 'water_well' || t.man_made === 'drinking_fountain') return 0;
  return null;
}
// Fermée l'hiver ? OpenStreetMap ne le dit pas toujours.
export const saisonniere = (t = {}) => (t.seasonal && t.seasonal !== 'no') || Boolean(t['drinking_water:seasonal'] && t['drinking_water:seasonal'] !== 'no');

// Le fichier : des nombres entiers (10⁻⁴ degré, soit 10 m), triés, et chacun noté comme l'écart avec le précédent. Trois fois plus petit que des coordonnées.
export function serrer(points) {
  const l = points.map(({ lat, lon, sorte, saison }) => [Math.round(lat * 1e4), Math.round(lon * 1e4), sorte + (saison ? 3 : 0)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const sortie = [];
  let [a, b] = [0, 0];
  l.forEach(([lat, lon, s], i) => { if (i && lat === l[i - 1][0] && lon === l[i - 1][1]) return; sortie.push(lat - a, lon - b, s); [a, b] = [lat, lon]; });
  return sortie;
}
export function desserrer(nombres) {
  const l = [];
  let [a, b] = [0, 0];
  for (let i = 0; i + 2 < nombres.length; i += 3) { a += nombres[i]; b += nombres[i + 1]; l.push({ cle: `e${a},${b}`, lat: a / 1e4, lon: b / 1e4, sorte: nombres[i + 2] % 3, saison: nombres[i + 2] >= 3 }); }
  return l;
}

const M = 111200; // mètres par degré de latitude
// Les points d'eau à moins de `metres` d'un trajet, dans l'ordre où tu les croises : [{ ...point, km, ecart }].
export function leLongDe(eaux, trace, metres = 250) {
  if (trace.length < 2) return [];
  const lats = trace.map((p) => p[0]), lons = trace.map((p) => p[1]), k = Math.cos((lats[0] * Math.PI) / 180), m = metres / M;
  const [s, n, o, e] = [Math.min(...lats) - m, Math.max(...lats) + m, Math.min(...lons) - m / k, Math.max(...lons) + m / k];
  const cumul = [0];
  for (let i = 1; i < trace.length; i += 1) cumul.push(cumul[i - 1] + distance(trace[i - 1], trace[i]));
  const l = [];
  for (const x of eaux) {
    if (x.lat < s || x.lat > n || x.lon < o || x.lon > e) continue;
    let mieux = null;
    for (let i = 1; i < trace.length; i += 1) {
      const [ax, ay, bx, by] = [(trace[i - 1][1] - x.lon) * k * M, (trace[i - 1][0] - x.lat) * M, (trace[i][1] - x.lon) * k * M, (trace[i][0] - x.lat) * M], dx = bx - ax, dy = by - ay, d2 = dx * dx + dy * dy;
      const t = d2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / d2)) : 0, ecart = Math.hypot(ax + t * dx, ay + t * dy);
      if (!mieux || ecart < mieux.ecart) mieux = { ecart, fait: cumul[i - 1] + t * (cumul[i] - cumul[i - 1]) };
    }
    if (mieux.ecart <= metres) l.push({ ...x, km: mieux.fait / 1000, ecart: Math.round(mieux.ecart) });
  }
  return l.sort((a, b) => a.km - b.km);
}
// Les plus proches d'un point, avec leur distance en mètres.
export function plusProches(eaux, point, combien = 5, metres = 15000) {
  const marge = metres / M, k = Math.max(0.2, Math.cos((point[0] * Math.PI) / 180));
  return eaux.filter((x) => Math.abs(x.lat - point[0]) < marge && Math.abs(x.lon - point[1]) < marge / k).map((x) => ({ ...x, metres: distance(point, [x.lat, x.lon]) })).filter((x) => x.metres <= metres).sort((a, b) => a.metres - b.metres).slice(0, combien);
}
// Le plus long morceau du trajet sans eau, pour savoir si une gourde suffit. En kilomètres.
export function plusLongSansEau(points, longueur) {
  const km = [0, ...points.map((x) => x.km), longueur];
  let trou = { de: 0, a: 0 };
  for (let i = 1; i < km.length; i += 1) if (km[i] - km[i - 1] > trou.a - trou.de) trou = { de: km[i - 1], a: km[i] };
  return trou;
}
