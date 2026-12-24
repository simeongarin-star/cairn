// Les petits dessins de la visite. Les couleurs viennent de la feuille de style.
import { h } from './dom.js';
import { panorama } from './scene.js';
import { icone } from './icones.js';

const p = (d, classe = 'dessin') => h('path', { class: classe, d });
const rond = (cx, cy, r, classe) => h('circle', { class: classe, cx, cy, r });
const boite = (x, y, width, height, rx, classe) => h('rect', { class: classe, x, y, width, height, rx });
const mot = (x, y, taille, texte, classe = 'texte-clair', ancre = 'start') => h('text', { x, y, 'font-size': taille, class: classe, 'text-anchor': ancre }, texte);
const poser = (nom, x, y, taille, classe) => { const i = icone(nom); for (const [k, v] of Object.entries({ x, y, width: taille, height: taille, class: classe })) i.setAttribute(k, v); return i; };
const dessin = (sport, ...enfants) => h('svg', { class: 'visite-image', 'data-sport': sport, viewBox: '0 0 340 210', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }, ...enfants);

export const dessins = {
  rangs: () => { const s = panorama(6, '-20 168 405 250'); s.setAttribute('class', 'visite-image ciel'); return s; },
  seance: () => dessin('basket', boite(50, 46, 240, 118, 18, 'dessin-plein'), boite(66, 62, 44, 44, 12, 'dessin-fonce'), poser('basket', 74, 70, 28, 'dessin'),
    mot(122, 82, 17, 'Séance de shoot', 'texte-fonce'), mot(122, 101, 13, '45 min, 32 tirs marqués', 'texte-fonce'), boite(66, 126, 132, 12, 6, 'dessin-gris'), boite(66, 126, 92, 12, 6, 'dessin-fonce'),
    boite(206, 116, 68, 32, 16, 'dessin-or'), mot(240, 138, 16, '+45 XP', 'texte-fonce', 'middle')),
  carte: () => dessin('rando', ...[0, 1, 2, 3].map((i) => p(`M${-20 + i * 14} ${210 - i * 44}C60 ${150 - i * 40} 110 ${240 - i * 46} 190 ${170 - i * 40}S310 ${190 - i * 50} 370 ${110 - i * 32}`, 'dessin dessin-courbe')),
    h('path', { class: 'dessin dessin-route', d: 'M70 158C96 108 128 176 160 128S196 62 262 74' }), rond(70, 158, 9, 'dessin-plein'), p('M262 76c-15-17-22-26-22-36a22 22 0 0 1 44 0c0 10-7 19-22 36Z', 'dessin-plein'), rond(262, 40, 8, 'dessin-fonce'),
    boite(106, 20, 96, 34, 17, 'dessin-plein'), mot(154, 42, 15, '8,4 km', 'texte-fonce', 'middle')),
  planning: () => dessin('course', ...['L', 'M', 'M', 'J', 'V', 'S', 'D'].flatMap((j, i) => [mot(50 + i * 40, 44, 15, j, 'texte-clair', 'middle'), boite(33 + i * 40, 56, 34, 112, 10, 'dessin-voile')]),
    ...[[0, 62, 40, 'basket'], [2, 86, 52, 'muscu'], [3, 62, 34, 'rando'], [5, 74, 62, 'basket']].flatMap(([i, y, haut, s]) => [boite(35 + i * 40, y, 30, haut, 8, 'dessin-plein'), poser(s, 40 + i * 40, y + haut / 2 - 10, 20, 'dessin-sport')])),
  amis: () => dessin('muscu', boite(80, 34, 180, 142, 18, 'dessin-plein'), rond(106, 60, 14, 'dessin-fonce'), mot(128, 65, 15, 'Tour du lac', 'texte-fonce'), boite(92, 84, 156, 54, 10, 'dessin-gris'), p('M92 138l34-34 22 20 26-34 74 48Z', 'dessin-fonce'),
    poser('coeur', 92, 144, 24, 'dessin-coeur'), mot(122, 162, 15, '3', 'texte-fonce')),
  donnees: () => dessin('peche', boite(120, 18, 100, 176, 20, 'dessin-plein'), boite(152, 28, 36, 6, 3, 'dessin-gris'), p('M170 62l36 14v26c0 24-15 39-36 48-21-9-36-24-36-48V76Z', 'dessin-fonce'), h('path', { class: 'dessin', 'stroke-width': 5, d: 'm155 106 11 11 20-23' })),
};
