// Transforme les positions brutes du téléphone en trajet propre.
import { distance, montee, simplifier } from './geo.js';

export const PRECISION_MAX = 30; // mètres : au-delà, la position est trop floue
const VITESSE_MAX = { velo: 28, course: 11, rando: 8, marche: 8 }; // m/s

// p : { lat, lon, alt, precision, t (ms), seg }. Renvoie 'ok', 'flou', 'saut' ou 'immobile'.
export function juger(precedent, p, sport) {
  if (!(p.precision <= PRECISION_MAX)) return 'flou';
  if (!precedent || precedent.seg !== p.seg) return 'ok';
  const s = (p.t - precedent.t) / 1000;
  if (s <= 0) return 'immobile';
  const d = distance([precedent.lat, precedent.lon], [p.lat, p.lon]);
  if (d / s > (VITESSE_MAX[sport] ?? 28)) return 'saut';
  // À l'arrêt, la position tremble : sans ce filtre, on gagnerait des kilomètres sans bouger.
  return d < Math.max(4, p.precision * 0.4) ? 'immobile' : 'ok';
}
export function enSegments(points) {
  const segs = [];
  for (const p of points) {
    if (!segs.length || segs.at(-1).seg !== p.seg) segs.push(Object.assign([], { seg: p.seg }));
    segs.at(-1).push(p);
  }
  return segs.map((s) => [...s]);
}
const coord = (p) => [p.lat, p.lon];

export function resumer(points) {
  let metres = 0, denivele = 0, max = 0;
  for (const seg of enSegments(points)) {
    const c = [0];
    for (let i = 1; i < seg.length; i++) c.push(c[i - 1] + distance(coord(seg[i - 1]), coord(seg[i])));
    metres += c.at(-1);
    denivele += montee(seg.map((p) => p.alt));
    // Vitesse max mesurée sur au moins 8 secondes : un petit saut du GPS ne compte pas.
    for (let i = 0, j = 0; j < seg.length; j++) {
      while (i < j && seg[j].t - seg[i + 1].t >= 8000) i++;
      const s = (seg[j].t - seg[i].t) / 1000;
      if (s >= 8) max = Math.max(max, (c[j] - c[i]) / s);
    }
  }
  return { distance: metres, denivele: Math.round(denivele), vitesseMax: max * 3.6 };
}
// Vitesse des 10 dernières secondes, en km/h.
export function vitesseActuelle(points, maintenant) {
  const dernier = points.at(-1);
  if (!dernier || maintenant - dernier.t > 12000) return 0;
  const debut = points.findLast((p) => p.seg === dernier.seg && dernier.t - p.t >= 8000) ?? points.find((p) => p.seg === dernier.seg);
  const s = (dernier.t - debut.t) / 1000;
  let d = 0;
  for (let i = points.indexOf(debut) + 1; i < points.length; i++) d += distance(coord(points[i - 1]), coord(points[i]));
  return s > 0 ? (d / s) * 3.6 : 0;
}
const arrondi = (x, n) => Math.round(x * 10 ** n) / 10 ** n;
// Tracé gardé dans le journal : allégé, arrondi au mètre environ.
export function versTrace(points) {
  const t0 = points[0]?.t ?? 0;
  return enSegments(points).map((seg) => simplifier(seg.map((p) => [arrondi(p.lat, 5), arrondi(p.lon, 5), Number.isFinite(p.alt) ? Math.round(p.alt) : null, Math.round((p.t - t0) / 1000)])));
}

// Ce que la voix annonce tous les kilomètres (tous les 5 à vélo) : la distance, le temps, puis l'allure ou la vitesse.
export const pasAnnonce = (sport) => (sport === 'velo' ? 5 : 1);
const enMots = (ms) => { const s = Math.round(ms / 1000), hh = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = s % 60, mot = (n, x) => `${n === 1 ? 'une' : n} ${x}${n > 1 ? 's' : ''}`;
  return [hh && mot(hh, 'heure'), m && mot(m, 'minute'), !hh && r && (m ? r : mot(r, 'seconde'))].filter(Boolean).join(' '); };
export const texteAnnonce = (km, ms, sport) => `${km} kilomètre${km > 1 ? 's' : ''} en ${enMots(ms)}. ${sport === 'course'
  ? `Allure moyenne : ${enMots(ms / km)} au kilomètre.` : `Moyenne : ${String(Math.round((km / (ms / 3600000)) * 10) / 10).replace('.', ',')} kilomètres heure.`}`;
