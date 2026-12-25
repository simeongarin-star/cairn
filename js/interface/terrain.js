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

// Une flèche par endroit : vers où partent les ratés, vus par le tireur qui regarde le panier.
const ANGLES = { long: 0, droite: 90, court: 180, gauche: -90 };
function versOu({ x, y, total, sens }) {
  const vers = (Math.atan2(panier.x - x, y - panier.y) * 180) / Math.PI, r = 0.5 + Math.min(0.3, total * 0.03), px = Math.min(L - r - 0.1, Math.max(r + 0.1, x)), py = Math.min(P - r - 0.1, Math.max(r + 0.1, y));
  return h('g', { transform: `translate(${px} ${py})` }, h('circle', { class: 'rate-place', r }), sens ? h('path', { class: 'rate-fleche', transform: `rotate(${Math.round(vers + ANGLES[sens])})`, d: `M0 ${r * 0.55}V${-r * 0.55}M${-r * 0.4} ${-r * 0.1}L0 ${-r * 0.55}L${r * 0.4} ${-r * 0.1}` }) : h('circle', { class: 'rate-point', r: 0.12 }));
}

// surTir(x, y) : reçoit la position touchée, en mètres.
export function terrain(tirs, { position, surTir, rayon = 1, spots = [], suivant, rates, bas: fond = P } = {}) {
  const trace = (d) => h('path', { class: 'ligne-terrain', d });
  const g = panier.x - raquette.largeur / 2, d = panier.x + raquette.largeur / 2, bas = raquette.longueur;
  const points = rates ? [] : positions(tirs, rayon), LF = { x: panier.x, y: raquette.longueur }, ou = (s) => (s.lf ? LF : s);
  const svg = h('svg', { viewBox: `0 0 ${L} ${fond}`, class: surTir ? 'terrain actif' : 'terrain', role: 'img',
    'aria-label': `Demi-terrain, tirs à ${points.length} endroits. Le détail par zone est dans la liste.` },
    trace(`M${g} 0V${bas}H${d}V0`),
    trace(`M${panier.x - 1.8} ${bas}a1.8 1.8 0 0 0 3.6 0`),
    trace(`M${panier.x - ecart3} 0V${FIN_CORNER}A${rayon3} ${rayon3} 0 0 0 ${panier.x + ecart3} ${FIN_CORNER}V0`),
    trace(`M${panier.x - 0.9} 1.2h1.8`),
    h('circle', { class: 'ligne-terrain', cx: panier.x, cy: panier.y, r: 0.225 }),
    spots.map(ou).map((s) => h('circle', { class: 'tir-spot', cx: s.x, cy: s.y, r: 0.42 })),
    suivant && h('circle', { class: 'tir-suivant', cx: ou(suivant).x, cy: ou(suivant).y, r: 0.6 }),
    position && h('circle', { class: 'tir-ici', cx: ou(position).x, cy: ou(position).y, r: 0.95 }),
    points.map(repere), rates?.map(versOu));
  if (surTir) {
    svg.addEventListener('click', (e) => {
      const r = svg.getBoundingClientRect();
      const borner = (v, max) => Math.round(Math.min(max, Math.max(0, v)) * 100) / 100;
      surTir(borner(((e.clientX - r.left) / r.width) * L, L), borner(((e.clientY - r.top) / r.height) * fond, fond));
    });
  }
  return svg;
}
export const legendeTirs = () => h('p', { class: 'legende' },
  h('span', {}, h('svg', { viewBox: '0 0 1 1', 'aria-hidden': 'true' }, rond(0.5, 0.5, 0.42)), 'Marqué'),
  h('span', {}, h('svg', { viewBox: '0 0 1 1', 'aria-hidden': 'true' }, croix(0.5, 0.5, 0.32)), 'Raté'),
  h('span', {}, '6/9 : 6 marqués sur 9'));
