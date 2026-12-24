import { h } from './dom.js';
import { versMercator } from '../logique/geo.js';

// La forme du trajet, sans carte : léger, même avec quinze sorties dans la liste.
export function dessinTrace(trace, sport) {
  const L = 320, H = 150, BORD = 14, points = trace.map((s) => s.map(versMercator)), tous = points.flat();
  const min = [0, 1].map((k) => tous.reduce((m, p) => Math.min(m, p[k]), Infinity)), max = [0, 1].map((k) => tous.reduce((m, p) => Math.max(m, p[k]), -Infinity));
  const echelle = Math.min((L - 2 * BORD) / Math.max(1, max[0] - min[0]), (H - 2 * BORD) / Math.max(1, max[1] - min[1]));
  const x = (p) => L / 2 + (p[0] - (min[0] + max[0]) / 2) * echelle, y = (p) => H / 2 - (p[1] - (min[1] + max[1]) / 2) * echelle;
  return h('svg', { viewBox: `0 0 ${L} ${H}`, class: `dessin-trace sport-${sport}`, role: 'img', 'aria-label': 'Forme du trajet' },
    points.map((s) => h('polyline', { points: s.map((p) => `${x(p).toFixed(1)},${y(p).toFixed(1)}`).join(' ') })));
}
