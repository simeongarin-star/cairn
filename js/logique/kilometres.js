// Le temps de chaque kilomètre et les meilleurs temps sur 1 et 5 km, relus dans le tracé. Point : [lat, lon, altitude, secondes].
import { distance } from './geo.js';

export const DISTANCES_RECORD = [1, 5]; // km
const TROP_VITE = 130; // s au km, à peu près le record du monde : plus rapide, c'est un vélo ou un GPS perdu

const datees = (trace) => trace.filter((seg) => seg.length > 1 && seg.every((p) => Number.isFinite(p[3])));
// Mètres et secondes à chaque point. Le tracé gardé est un peu allégé : l'échelle le remet à la distance affichée.
function lire(seg, echelle) {
  const m = [0], s = [0];
  for (let i = 1; i < seg.length; i++) { m.push(m[i - 1] + distance(seg[i - 1], seg[i]) * echelle); s.push(seg[i][3] - seg[0][3]); }
  return { m, s };
}
function echelleDe(trace, km) {
  const longueur = trace.reduce((t, seg) => t + lire(seg, 1).m.at(-1), 0), e = km > 0 && longueur ? (km * 1000) / longueur : 1;
  return e > 0.9 && e < 1.1 ? e : 1; // distance corrigée à la main : on garde celle du tracé
}
// À quel moment (s) on a passé d mètres, entre deux points.
const quand = ({ m, s }, i, d) => (m[i + 1] > m[i] ? s[i] + ((d - m[i]) / (m[i + 1] - m[i])) * (s[i + 1] - s[i]) : s[i + 1]);

// Renvoie [{ km, metres, secondes }]. Les pauses ne comptent pas. Le dernier morceau est gardé s'il fait au moins 100 m.
export function tempsParKm({ trace, distance: km }, pas = 1) {
  const segs = datees(trace ?? []), e = echelleDe(segs, km), sortie = [];
  let avantM = 0, avantS = 0, dernier = 0;
  for (const seg of segs) {
    const l = lire(seg, e);
    for (let i = 0; i < l.m.length - 1; i++) {
      for (let but = (sortie.length + 1) * pas * 1000; but <= avantM + l.m[i + 1]; but += pas * 1000) {
        const t = avantS + quand(l, i, but - avantM);
        sortie.push({ km: (sortie.length + 1) * pas, metres: pas * 1000, secondes: t - dernier });
        dernier = t;
      }
    }
    avantM += l.m.at(-1); avantS += l.s.at(-1);
  }
  const reste = avantM - sortie.length * pas * 1000;
  if (sortie.length && reste >= 100) sortie.push({ km: avantM / 1000, metres: reste, secondes: avantS - dernier });
  return sortie;
}
// Le meilleur temps (s) sur une distance, d'un seul trait : une pause arrête l'essai. null si trop court.
export function meilleurTemps({ trace, distance: km }, but) {
  const segs = datees(trace ?? []), e = echelleDe(segs, km);
  let record = null;
  for (const seg of segs) {
    const l = lire(seg, e), n = l.m.length;
    const essai = (debutM, debutS, i) => { // i : dernier point avant l'arrivée
      if (i < n - 1) { const t = quand(l, i, debutM + but * 1000) - debutS; if (t > 0 && (record === null || t < record)) record = t; }
    };
    for (let d = 0, i = 0; d < n; d++) { while (i < n - 1 && l.m[i + 1] < l.m[d] + but * 1000) i++; essai(l.m[d], l.s[d], i); }
    for (let f = 1, i = 0; f < n; f++) { // le meilleur essai peut aussi finir pile sur un point
      const depart = l.m[f] - but * 1000;
      if (depart < 0) continue;
      while (l.m[i + 1] < depart) i++;
      const t = l.s[f] - quand(l, i, depart);
      if (t > 0 && (record === null || t < record)) record = t;
    }
  }
  return record;
}
// Les records de toutes les courses : [{ km, secondes, activite }]. Garde les calculs déjà faits.
const lus = new WeakMap();
export function recordsCourse(activites) {
  const courses = activites.filter((a) => a.sport === 'course' && a.trace?.length);
  return DISTANCES_RECORD.map((km) => courses.reduce((r, a) => {
    if (!lus.has(a)) lus.set(a, Object.fromEntries(DISTANCES_RECORD.map((d) => [d, meilleurTemps(a, d)])));
    const t = lus.get(a)[km];
    return t !== null && t >= TROP_VITE * km && (!r || t < r.secondes) ? { km, secondes: t, activite: a } : r;
  }, null)).filter(Boolean);
}
export const chronoCourt = (s) => { const t = Math.round(s), hh = Math.floor(t / 3600), m = Math.floor(t / 60) % 60; return `${hh ? `${hh}:${String(m).padStart(2, '0')}` : m}:${String(t % 60).padStart(2, '0')}`; };
