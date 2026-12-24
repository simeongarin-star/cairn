// Où en est-on sur le trajet ? Fonctionne aussi pour une boucle qui se recroise.
import { cumul, surSegment } from './geo.js';

export const preparer = (trajet) => ({ trajet, cumul: cumul(trajet.points) });
const ECART_MAX = 40; // mètres avant d'annoncer « hors du trajet »

function chercher(points, p, de, a) {
  let mieux = { ecart: Infinity, i: de, part: 0 };
  for (let i = Math.max(0, de); i < Math.min(a, points.length - 1); i++) {
    const s = surSegment(p, points[i], points[i + 1]);
    if (s.ecart < mieux.ecart) mieux = { ecart: s.ecart, i, part: s.part };
  }
  return mieux;
}
// iAvant : l'avancement connu. On cherche d'abord juste devant, puis partout si on s'est éloigné.
export function situer(prep, position, iAvant = 0, precision = 0) {
  const { trajet: { points, indications = [] }, cumul: c } = prep, total = c.at(-1);
  const limite = Math.max(ECART_MAX, precision * 1.5);
  let fin = iAvant + 1;
  while (fin < points.length - 1 && c[fin] < c[iAvant] + 400) fin++;
  let r = chercher(points, position, iAvant - 3, fin + 1);
  if (r.ecart > limite) {
    const partout = chercher(points, position, iAvant, points.length);
    if (partout.ecart < limite) r = partout; else r = { ...r, i: iAvant, part: 0, ecart: Math.min(r.ecart, partout.ecart) };
  }
  const fait = c[r.i] + (c[r.i + 1] - c[r.i] || 0) * r.part;
  const suivante = indications.find((x) => c[x.i] > fait + 5);
  return { i: r.i, ecart: r.ecart, hors: r.ecart > limite, fait, reste: total - fait,
    prochaine: suivante ? { ...suivante, dans: c[suivante.i] - fait } : null,
    arrive: total - fait < 25 && r.ecart < limite && fait > total * 0.5 };
}
export const metresLisibles = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : m >= 100 ? `${Math.round(m / 50) * 50} m` : `${Math.max(5, Math.round(m / 10) * 10)} m`);
