// Les grosses montées d'un trajet, pour les annoncer avant d'y être.
import { cumul } from './geo.js';

// pente : la pente moyenne à partir de laquelle ça compte. gain : les mètres à grimper.
export const COTES = { velo: { pente: 0.035, gain: 30 }, course: { pente: 0.04, gain: 25 }, marche: { pente: 0.06, gain: 50 }, rando: { pente: 0.07, gain: 80 } };
const PAS = 50, REPLAT = 200, ANNONCE = 300; // mètres
// Renvoie [{ debut, fin, gain }] en mètres depuis le départ. [] si le trajet n'a pas d'altitudes.
export function grossesMontees({ points }, sport) {
  const regle = COTES[sport] ?? COTES.marche, c = cumul(points), connus = points.map((p, i) => [c[i], p[2]]).filter(([, a]) => Number.isFinite(a));
  if (connus.length < 2 || connus.length < points.length / 2) return [];
  const alt = [];
  for (let d = connus[0][0], j = 0; d <= connus.at(-1)[0]; d += PAS) { while (j < connus.length - 2 && connus[j + 1][0] < d) j += 1; const [[x, a], [y, b]] = [connus[j], connus[j + 1]]; alt.push(y > x ? a + ((b - a) * Math.min(1, (d - x) / (y - x))) : a); }
  const lisse = alt.map((_, i) => { const l = alt.slice(Math.max(0, i - 1), i + 2); return l.reduce((t, x) => t + x, 0) / l.length; }), depart = connus[0][0];
  const monte = lisse.map((a, i) => { const j = Math.min(lisse.length - 1, i + 2); return j > i && (lisse[j] - a) / ((j - i) * PAS) >= regle.pente * 0.8; });
  const bouts = [];
  for (let i = 0; i < monte.length; i++) {
    if (!monte[i]) continue;
    let j = i; while (monte[j + 1]) j += 1;
    const fin = Math.min(lisse.length - 1, j + 2), d = bouts.at(-1);
    if (d && (i - d.j) * PAS <= REPLAT && lisse[d.j] - lisse[i] < 8) d.j = fin; else bouts.push({ i, j: fin }); // un petit replat ne coupe pas la montée
    i = j;
  }
  return bouts.map((b) => ({ debut: depart + b.i * PAS, fin: depart + b.j * PAS, gain: Math.round(lisse[b.j] - lisse[b.i]) })).filter((b) => b.gain >= regle.gain && b.gain / (b.fin - b.debut) >= regle.pente);
}
const metres = (m) => (m >= 1000 ? `${String(Math.round(m / 100) / 10).replace('.', ',')} kilomètre${m >= 1950 ? 's' : ''}` : `${Math.max(50, Math.round(m / 50) * 50)} mètres`);
const grimper = (g) => (g >= 100 ? Math.round(g / 10) * 10 : Math.round(g / 5) * 5);
export const texteMontee = (m, dans) => `Grosse montée ${dans < 60 ? 'tout de suite' : `dans ${metres(dans)}`}, ${grimper(m.gain)} mètres à grimper sur ${metres(m.fin - m.debut)}.`;
// Celle à annoncer maintenant : juste devant, et pas encore dite. dites : un Set de numéros.
export function monteeAAnnoncer(montees, fait, dites) {
  const n = montees.findIndex((m, i) => !dites.has(i) && m.debut - fait <= ANNONCE && m.debut - fait > -PAS);
  return n < 0 ? null : { n, montee: montees[n], dans: Math.max(0, montees[n].debut - fait) };
}
// Pendant qu'on grimpe : ce qu'il reste. null si on n'est pas dans une grosse montée.
export function dansUneMontee(montees, fait) {
  const m = montees.find((x) => fait >= x.debut && fait < x.fin - PAS);
  return m ? { reste: Math.max(5, grimper(m.gain * (1 - (fait - m.debut) / (m.fin - m.debut)))), distance: m.fin - fait } : null;
}
