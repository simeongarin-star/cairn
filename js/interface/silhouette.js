// Une silhouette où toucher ce qui fait mal. Les noms à côté font la même chose, pour ceux qui n'utilisent pas le doigt.
import { h } from './dom.js';
import { ZONES_CORPS } from '../config/coach.js';

const rond = (cx, cy, r) => ['circle', { cx, cy, r }], barre = (x, y, width, height, rx) => ['rect', { x, y, width, height, rx }];
const CORPS = [rond(60, 24, 17), barre(37, 46, 46, 86, 20), barre(19, 50, 16, 82, 8), barre(85, 50, 16, 82, 8), barre(38, 118, 20, 136, 10), barre(62, 118, 20, 136, 10)];
const FORMES = {
  epaule: [rond(35, 57, 10), rond(85, 57, 10)], bras: [rond(27, 92, 8.5), rond(93, 92, 8.5), rond(27, 122, 7), rond(93, 122, 7)], dos: [barre(52, 62, 16, 44, 8)], hanche: [barre(41, 116, 38, 15, 7.5)],
  cuisse: [barre(41, 138, 14, 32, 7), barre(65, 138, 14, 32, 7)], genou: [rond(48, 183, 9), rond(72, 183, 9)], mollet: [barre(42, 199, 12, 28, 6), barre(66, 199, 12, 28, 6)], cheville: [rond(48, 242, 8.5), rond(72, 242, 8.5)],
};
const dessiner = (l, plus = {}) => l.map(([balise, a]) => h(balise, { ...a, ...plus }));
export function silhouette(choisies, basculer) {
  const noms = (cote) => h('div', { class: 'silhouette-noms' }, ZONES_CORPS.filter((z) => z.cote === cote).map((z) => h('button', { type: 'button', class: 'puce', id: `mal-${z.id}`, 'aria-pressed': String(choisies.includes(z.id)), onclick: () => basculer(z.id) }, z.nom)));
  return h('div', { class: 'silhouette', role: 'group', 'aria-label': 'Où as-tu mal ?' }, noms('gauche'),
    h('svg', { viewBox: '0 0 120 262', 'aria-hidden': 'true' }, h('g', { class: 'corps' }, dessiner(CORPS)),
      ZONES_CORPS.map((z) => h('g', { class: `zone${choisies.includes(z.id) ? ' mal' : ''}`, onclick: () => basculer(z.id) }, dessiner(FORMES[z.id])))),
    noms('droite'));
}
