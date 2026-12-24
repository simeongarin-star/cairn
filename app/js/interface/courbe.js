import { h } from './dom.js';
import { dateCourte } from './textes.js';
import { jourVersNombre } from '../logique/dates.js';
import { nombre } from '../logique/nombres.js';

const L = 340, H = 170, G = 40, D = 12, HAUT = 12, BAS = 24; // dessin et marges

function graduations(min, max, ecart) {
  const brut = Math.max(max - min, ecart) / 3;
  const p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 5, 10].map((m) => m * p).find((x) => x >= brut);
  const debut = Math.floor(min / pas) * pas, liste = [];
  for (let v = debut; ; v += pas) { liste.push(Math.round(v * 1000) / 1000); if (v >= max) return liste; }
}

// points : [{ date, valeur }] du plus ancien au plus récent. Toucher la courbe affiche la valeur.
// decimales : 2 pour les petites valeurs (secondes au sprint), sinon la courbe serait plate.
export function courbe(points, unite, decimales = 1) {
  const y = graduations(Math.min(...points.map((p) => p.valeur)), Math.max(...points.map((p) => p.valeur)), decimales > 1 ? 0.1 : 1);
  const j = points.map((p) => jourVersNombre(p.date));
  const px = (n) => G + ((n - j[0]) / Math.max(1, j.at(-1) - j[0])) * (L - G - D);
  const py = (v) => H - BAS - ((v - y[0]) / (y.at(-1) - y[0])) * (H - BAS - HAUT);
  const xy = points.map((p, i) => [px(j[i]), py(p.valeur)]);
  const texte = (i) => `${dateCourte(points[i].date)} : ${nombre(points[i].valeur, decimales)} ${unite}`;
  const lecture = h('p', { class: 'fort', 'aria-live': 'polite' }, texte(points.length - 1));
  const repere = h('line', { class: 'repere', y1: HAUT, y2: H - BAS });
  const point = h('circle', { class: 'point', r: 5 });
  const montrer = (i) => {
    repere.setAttribute('x1', xy[i][0]); repere.setAttribute('x2', xy[i][0]);
    point.setAttribute('cx', xy[i][0]); point.setAttribute('cy', xy[i][1]);
    lecture.textContent = texte(i);
  };
  montrer(points.length - 1);
  const suivre = (e) => {
    const r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * L;
    montrer(xy.reduce((m, p, i) => (Math.abs(p[0] - x) < Math.abs(xy[m][0] - x) ? i : m), 0));
  };
  const svg = h('svg', { viewBox: `0 0 ${L} ${H}`, class: 'courbe', role: 'img', 'aria-label': `Progression, de ${texte(0)} à ${texte(points.length - 1)}`, onpointerdown: suivre, onpointermove: suivre },
    y.map((v) => [h('line', { class: 'axe', x1: G, x2: L - D, y1: py(v), y2: py(v) }), h('text', { x: G - 6, y: py(v) + 4, 'text-anchor': 'end' }, nombre(v, decimales))]),
    h('text', { x: G, y: H - 6 }, dateCourte(points[0].date)),
    h('text', { x: L - D, y: H - 6, 'text-anchor': 'end' }, dateCourte(points.at(-1).date)),
    repere, h('polyline', { class: 'trace', points: xy.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ') }), point);
  return h('div', {}, lecture, svg);
}
