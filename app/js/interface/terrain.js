import { h } from './dom.js';
import { TERRAIN, FIN_CORNER, positions } from '../logique/basket.js';

const { largeur: L, profondeur: P, panier, rayon3, ecart3, raquette } = TERRAIN;
const croix = (x, y, r) => h('path', { class: 'tir-rate', d: `M${x - r} ${y - r}l${2 * r} ${2 * r}M${x + r} ${y - r}l${-2 * r} ${2 * r}` });
const rond = (x, y, r) => h('circle', { class: 'tir-ok', cx: x, cy: y, r });

// Un seul tir : rond ou croix. Plusieurs au même endroit : « marqués/tentés ».
function repere(p) {
  if (p.tentes === 1) return (p.marques ? rond : croix)(p.x, p.y, 0.2);
  const texte = `${p.marques}/${p.tentes}`, l = 0.5 + texte.length * 0.3;
  const x = Math.min(L - l / 2 - 0.05, Math.max(l / 2 + 0.05, p.x)); // reste dans le dessin
  const y = Math.min(P - 0.45, Math.max(0.45, p.y));
  return h('g', {}, h('rect', { class: 'tir-groupe', x: x - l / 2, y: y - 0.4, width: l, height: 0.8, rx: 0.4 }),
    h('text', { class: 'tir-texte', x, y: y + 0.19, 'text-anchor': 'middle' }, texte));
}

// surTir(x, y) : reçoit la position touchée, en mètres.
export function terrain(tirs, { position, surTir, rayon = 1 } = {}) {
  const trace = (d) => h('path', { class: 'ligne-terrain', d });
  const g = panier.x - raquette.largeur / 2, d = panier.x + raquette.largeur / 2, bas = raquette.longueur;
  const points = positions(tirs, rayon);
  const svg = h('svg', { viewBox: `0 0 ${L} ${P}`, class: surTir ? 'terrain actif' : 'terrain', role: 'img',
    'aria-label': `Demi-terrain, tirs à ${points.length} endroits. Le détail par zone est dans la liste.` },
    trace(`M${g} 0V${bas}H${d}V0`),
    trace(`M${panier.x - 1.8} ${bas}a1.8 1.8 0 0 0 3.6 0`),
    trace(`M${panier.x - ecart3} 0V${FIN_CORNER}A${rayon3} ${rayon3} 0 0 0 ${panier.x + ecart3} ${FIN_CORNER}V0`),
    trace(`M${panier.x - 0.9} 1.2h1.8`),
    h('circle', { class: 'ligne-terrain', cx: panier.x, cy: panier.y, r: 0.225 }),
    position && !position.lf && h('circle', { class: 'tir-ici', cx: position.x, cy: position.y, r: 0.95 }),
    points.map(repere));
  if (surTir) {
    svg.addEventListener('click', (e) => {
      const r = svg.getBoundingClientRect();
      const borner = (v, max) => Math.round(Math.min(max, Math.max(0, v)) * 100) / 100;
      surTir(borner(((e.clientX - r.left) / r.width) * L, L), borner(((e.clientY - r.top) / r.height) * P, P));
    });
  }
  return svg;
}
export const legendeTirs = () => h('p', { class: 'legende' },
  h('span', {}, h('svg', { viewBox: '0 0 1 1', 'aria-hidden': 'true' }, rond(0.5, 0.5, 0.42)), 'Marqué'),
  h('span', {}, h('svg', { viewBox: '0 0 1 1', 'aria-hidden': 'true' }, croix(0.5, 0.5, 0.32)), 'Raté'),
  h('span', {}, '6/9 : 6 marqués sur 9'));
