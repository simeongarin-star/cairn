import { h } from './dom.js';
import { profilAltitude } from '../logique/geo.js';
import { nombre } from '../logique/nombres.js';

const L = 340, H = 110, G = 40, D = 8, HAUT = 10, BAS = 22;
// Profil d'altitude. Toucher le dessin donne l'altitude à cet endroit.
export function altitude(segments) {
  const p = profilAltitude(segments);
  if (!p.length) return null;
  const alts = p.map((x) => x.alt), bas = Math.min(...alts), haut = Math.max(...alts);
  const min = Math.floor(bas / 10) * 10, max = Math.max(min + 40, Math.ceil(haut / 10) * 10), km = p.at(-1).km;
  const x = (k) => G + (k / km) * (L - G - D), y = (a) => H - BAS - ((a - min) / (max - min)) * (H - BAS - HAUT);
  const ligne = p.map((q) => `${x(q.km).toFixed(1)},${y(q.alt).toFixed(1)}`).join(' ');
  const base = `De ${nombre(bas)} à ${nombre(haut)} m d’altitude`;
  const lecture = h('p', { class: 'discret' }, base);
  const barre = h('line', { class: 'repere', y1: HAUT, y2: H - BAS, x1: -9, x2: -9 });
  const lire = (e) => {
    const r = svg.getBoundingClientRect(), k = ((((e.clientX - r.left) / r.width) * L - G) / (L - G - D)) * km;
    const q = p.reduce((m, c) => (Math.abs(c.km - k) < Math.abs(m.km - k) ? c : m));
    barre.setAttribute('x1', x(q.km)); barre.setAttribute('x2', x(q.km));
    lecture.textContent = `${nombre(q.alt)} m d’altitude au km ${nombre(q.km, 1)}`;
  };
  const svg = h('svg', { viewBox: `0 0 ${L} ${H}`, class: 'courbe', role: 'img', 'aria-label': base, onpointerdown: lire, onpointermove: lire },
    [min, max].map((a) => [h('line', { class: 'axe', x1: G, x2: L - D, y1: y(a), y2: y(a) }), h('text', { x: G - 6, y: y(a) + 4, 'text-anchor': 'end' }, nombre(a))]),
    h('polygon', { class: 'aire', points: `${G},${H - BAS} ${ligne} ${L - D},${H - BAS}` }), h('polyline', { class: 'trace', points: ligne }), barre,
    h('text', { x: G, y: H - 6 }, '0'), h('text', { x: L - D, y: H - 6, 'text-anchor': 'end' }, `${nombre(km, 1)} km`));
  return h('div', {}, svg, lecture);
}
