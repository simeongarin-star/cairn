import { h } from './dom.js';
import { RANGS } from '../config/seuils.js';
import { afficherValeur } from '../logique/profil.js';

const C = 150, R = 92; // centre et rayon, dans un dessin de 300 × 300

export function radar(stats) {
  const point = (i, valeur) => {
    const angle = (Math.PI * 2 * i) / stats.length - Math.PI / 2;
    return [C + Math.cos(angle) * R * (valeur / 6), C + Math.sin(angle) * R * (valeur / 6)];
  };
  const entre = (valeur) => { const [a, b] = [point(0, valeur), point(stats.length - 1, valeur)]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const polygone = (valeurs) => valeurs.map((v, i) => point(i, v).map((n) => n.toFixed(1)).join(',')).join(' ');
  const resume = stats.map((s) => `${s.stat.nom} : ${s.rang ?? 'non mesurée'}`).join(', ');

  return h('svg', { viewBox: '0 28 300 242', class: 'radar', role: 'img', 'aria-label': `Graphique des stats. ${resume}` },
    [1, 2, 3, 4, 5, 6].map((n) => h('polygon', { class: 'radar-grille', points: polygone(stats.map(() => n)) })),
    stats.map((_, i) => { const [x, y] = point(i, 6); return h('line', { class: 'radar-grille', x1: C, y1: C, x2: x, y2: y }); }),
    h('polygon', { class: 'radar-forme', points: polygone(stats.map((s) => s.score ?? 0)) }),
    // Lettre de chaque anneau, entre deux axes pour ne pas gêner les points.
    RANGS.map((r, i) => { const [x, y] = entre(i + 0.5); return h('text', { class: 'radar-rang', x, y: y + 3.5, 'text-anchor': 'middle' }, r); }),
    stats.map((s, i) => {
      if (s.score === null) return null;
      const [x, y] = point(i, s.score);
      return h('g', {}, h('circle', { class: 'radar-point', cx: x, cy: y, r: 5 }),
        h('circle', { class: 'radar-zone', cx: x, cy: y, r: 16 }, h('title', {}, `${s.stat.nom} : ${afficherValeur(s.stat, s.valeur)}, rang ${s.rang}`)));
    }),
    stats.map((s, i) => {
      const [x, y] = point(i, 7);
      const ancre = Math.abs(x - C) < 5 ? 'middle' : x > C ? 'start' : 'end';
      const mots = s.stat.nom === 'Adresse au shoot' ? 'Shoot' : s.stat.nom;
      return h('text', { class: 'radar-nom', x: ancre === 'middle' ? x : x + (x > C ? -8 : 8), y: y + 4, 'text-anchor': ancre }, mots);
    }));
}
