// Couper le début ou la fin d'une sortie GPS : l'appli a continué dans la voiture, ou au café.
import { cumul, distance, montee } from './geo.js';
import { resumer } from './gps.js';

export const PAS = 10, RESTE_MIN = 60; // secondes : pas du réglage, et temps minimum à garder
const VITE = { course: 25, rando: 14, marche: 14, velo: 60 }; // km/h : au-dessus, ce n'est plus toi
const arrondi = (x, n) => Math.round(x * 10 ** n) / 10 ** n;
const longueurs = (trace) => trace.reduce((t, s) => t + (cumul(s).at(-1) ?? 0), 0);
const temps = (seg) => seg.at(-1)[3] - seg[0][3];

export const coupable = (a) => Boolean(a.trace?.length) && a.trace.every((s) => s.length > 1 && s.every((p) => Number.isFinite(p[3]))) && tempsTrace(a.trace) >= 2 * RESTE_MIN;
export const tempsTrace = (trace) => trace.reduce((t, s) => t + temps(s), 0); // en mouvement, sans les pauses

function pointA(p, q, t) { // entre deux points gardés, on calcule où tu étais
  const part = q[3] > p[3] ? (t - p[3]) / (q[3] - p[3]) : 0, entre = (i) => p[i] + (q[i] - p[i]) * part;
  return [arrondi(entre(0), 5), arrondi(entre(1), 5), Number.isFinite(p[2]) && Number.isFinite(q[2]) ? Math.round(entre(2)) : null, Math.round(t)];
}
// Garde ce qui se passe entre deux moments, comptés sans les pauses.
export function morceauDeTrace(trace, de, a) {
  const sortie = [];
  let avant = 0;
  for (const seg of trace) {
    const t0 = seg[0][3] - avant, debut = Math.max(seg[0][3], de + t0), fin = Math.min(seg.at(-1)[3], a + t0);
    avant += temps(seg);
    if (fin - debut < 1) continue;
    const garde = seg.filter((p) => p[3] > debut && p[3] < fin);
    const bord = (t) => { const i = Math.max(1, seg.findIndex((p) => p[3] >= t)); return pointA(seg[i - 1], seg[i], t); };
    sortie.push([bord(debut), ...garde, bord(fin)]);
  }
  return sortie;
}
// L'activité une fois coupée. debut et fin : secondes à enlever de chaque côté.
export function couper(a, debut, fin) {
  const total = tempsTrace(a.trace), trace = morceauDeTrace(a.trace, debut, total - fin);
  if (!trace.length || tempsTrace(trace) < RESTE_MIN) return null;
  const part = (avant, apres) => (avant > 0 ? Math.min(1, apres / avant) : 0), monte = (t) => t.reduce((x, s) => x + montee(s.map((p) => p[2])), 0);
  const secondes = Math.max(1, Math.round((a.secondes ?? total) - debut - fin)), depart = trace[0][0][3];
  const t = new Date(`${a.debut}:00Z`).getTime() + (depart - a.trace[0][0][3]) * 1000; // l'heure écrite, sans fuseau : un simple décalage
  const vite = resumer(trace.flatMap((s, seg) => s.map(([lat, lon, alt, x]) => ({ lat, lon, alt, t: x * 1000, seg })))).vitesseMax;
  return { ...a, debut: new Date(t).toISOString().slice(0, 16), duree: Math.max(1, Math.round(secondes / 60)), secondes,
    distance: arrondi((a.distance ?? longueurs(a.trace) / 1000) * part(longueurs(a.trace), longueurs(trace)), 2),
    denivele: a.denivele ? Math.round(a.denivele * part(monte(a.trace), monte(trace))) : a.denivele,
    vitesseMax: a.vitesseMax ? arrondi(Math.min(a.vitesseMax, vite), 1) : a.vitesseMax,
    trace: trace.map((s) => s.map(([lat, lon, alt, x]) => [lat, lon, alt, x - depart])) };
}
// Un début ou une fin trop rapide pour ce sport : combien de secondes proposer d'enlever.
function tropViteAuBord(trace, sport) {
  const limite = VITE[sport] ?? 60, total = tempsTrace(trace);
  let enleve = 0, vite = 0;
  for (let t = 0; t + 60 <= total; t += 60) { // minute par minute, depuis ce bord
    const m = morceauDeTrace(trace, t, t + 60), kmh = m.length ? (longueurs(m) / 60) * 3.6 : 0;
    if (kmh > limite) { vite += 1; enleve = t + 60; } else if (kmh > 3) break; // à l'arrêt (feu rouge, parking) : on regarde plus loin
  }
  return vite >= 2 && total - enleve >= RESTE_MIN ? enleve : 0;
}
export function coupeProposee(a) {
  const fin = a.trace.at(-1).at(-1)[3], envers = [...a.trace].reverse().map((s) => [...s].reverse().map((p) => [p[0], p[1], p[2], fin - p[3]]));
  return { debut: tropViteAuBord(a.trace, a.sport), fin: tropViteAuBord(envers, a.sport) };
}
export const boutsCoupes = (a, debut, fin) => { const total = tempsTrace(a.trace); return [debut > 0 ? morceauDeTrace(a.trace, 0, debut) : [], fin > 0 ? morceauDeTrace(a.trace, total - fin, total) : []].flat(); };
export const metresCoupes = (a, debut, fin) => boutsCoupes(a, debut, fin).reduce((t, s) => t + s.slice(1).reduce((u, p, i) => u + distance(s[i], p), 0), 0);
