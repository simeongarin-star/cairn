// Calculs sur la carte. Un point = [latitude, longitude, altitude, secondes].
const RAD = Math.PI / 180, TERRE = 6371008.8;

export function distance(a, b) { // en mètres, à vol d'oiseau
  const dLat = (b[0] - a[0]) * RAD, dLon = (b[1] - a[1]) * RAD;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * TERRE * Math.asin(Math.min(1, Math.sqrt(s)));
}
// Distance parcourue à chaque point, en mètres.
export function cumul(points) {
  const c = [0];
  for (let i = 1; i < points.length; i++) c.push(c[i - 1] + distance(points[i - 1], points[i]));
  return c;
}
export const longueur = (points) => cumul(points).at(-1) ?? 0;

// L'altitude GPS tremble : on ne compte une montée que si elle dépasse le seuil.
export function montee(altitudes, seuil = 5) {
  const a = altitudes.filter((x) => Number.isFinite(x));
  if (!a.length) return 0;
  let total = 0, bas = a[0], haut = a[0];
  for (const x of a) {
    if (x > haut) haut = x;
    if (haut - x >= seuil) { if (haut - bas >= seuil) total += haut - bas; bas = x; haut = x; }
    else if (x < bas) { if (haut - bas >= seuil) total += haut - bas; bas = x; haut = x; }
  }
  if (haut - bas >= seuil) total += haut - bas;
  return total;
}
// Position du point p par rapport au segment a-b : part (0 à 1) et écart en mètres.
export function surSegment(p, a, b) {
  const k = Math.cos(p[0] * RAD), x = (b[1] - a[1]) * k, y = b[0] - a[0];
  const n = x * x + y * y;
  const part = n ? Math.min(1, Math.max(0, (((p[1] - a[1]) * k) * x + (p[0] - a[0]) * y) / n)) : 0;
  return { part, ecart: distance(p, [a[0] + part * (b[0] - a[0]), a[1] + part * (b[1] - a[1])]) };
}
// Enlève les points inutiles (Douglas-Peucker) : le tracé garde sa forme et pèse bien moins lourd.
export function simplifier(points, tolerance = 3) {
  if (points.length < 3) return points;
  const garder = new Set([0, points.length - 1]), pile = [[0, points.length - 1]];
  while (pile.length) {
    const [i, j] = pile.pop();
    let max = 0, ou = 0;
    for (let k = i + 1; k < j; k++) { const { ecart } = surSegment(points[k], points[i], points[j]); if (ecart > max) { max = ecart; ou = k; } }
    if (max > tolerance) { garder.add(ou); pile.push([i, ou], [ou, j]); }
  }
  return points.filter((_, i) => garder.has(i));
}
// Coordonnées « web » (mètres) vers latitude/longitude.
export const depuisMercator = (x, y) => [(Math.atan(Math.exp(y / 6378137)) * 2 - Math.PI / 2) / RAD, x / 6378137 / RAD];
export const versMercator = ([lat, lon]) => [lon * RAD * 6378137, Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) * 6378137];

// Profil d'altitude réduit à n points : [{ km, alt }]. segments : une pause ne compte pas comme distance.
export function profilAltitude(segments, n = 80) {
  const points = segments.flat(), c = [];
  for (const s of segments) { const depart = c.at(-1) ?? 0; for (const d of cumul(s)) c.push(depart + d); }
  const total = c.at(-1);
  if (!total || points.filter((p) => Number.isFinite(p[2])).length < 2) return [];
  const sortie = [];
  let j = 0;
  for (let i = 0; i <= n; i++) {
    const d = (total * i) / n;
    while (j < c.length - 2 && c[j + 1] < d) j++;
    const p = points[Number.isFinite(points[j][2]) ? j : points.findIndex((x) => Number.isFinite(x[2]))];
    const q = points[j + 1], part = c[j + 1] > c[j] ? (d - c[j]) / (c[j + 1] - c[j]) : 0;
    sortie.push({ km: d / 1000, alt: Number.isFinite(q?.[2]) ? p[2] + (q[2] - p[2]) * part : p[2] });
  }
  return sortie;
}
