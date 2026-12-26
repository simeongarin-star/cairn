// Un corps de face et de dos où toucher ce qui fait mal. Les noms dessous font la même chose, pour ceux qui n'utilisent pas le doigt.
import { h } from './dom.js';
import { ZONES_CORPS } from '../config/coach.js';

// Une courbe douce qui passe par tous les points. On dessine un côté, l'autre est son miroir.
function courbe(points, ferme = true) {
  const n = points.length, p = (i) => (ferme ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]), r = (v) => Math.round(v * 10) / 10;
  let d = `M${points[0]}`;
  for (let i = 0; i < (ferme ? n : n - 1); i++) {
    const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    d += `C${r(b[0] + (c[0] - a[0]) / 6)} ${r(b[1] + (c[1] - a[1]) / 6)} ${r(c[0] - (e[0] - b[0]) / 6)} ${r(c[1] - (e[1] - b[1]) / 6)} ${c}`;
  }
  return ferme ? `${d}Z` : d;
}
// x : distance au milieu du corps. y : du haut de la tête (0) à la pointe des pieds (400).
const TRONC = [[0, 50], [10, 50], [11, 62], [24, 69], [40, 73], [44, 92], [42, 116], [37, 138], [32, 160], [34, 178], [40, 200], [42, 224], [38, 258], [31, 288], [32, 306], [34, 324], [29, 350], [21, 374], [23, 386], [28, 396], [18, 400], [9, 395], [10, 374], [9, 350], [8, 324], [9, 304], [8, 286], [5, 256], [2, 220], [0, 214]];
const BRAS = [[34, 71], [48, 74], [57, 86], [59, 106], [60, 128], [63, 148], [67, 166], [67, 186], [66, 202], [71, 214], [70, 230], [64, 240], [58, 232], [57, 216], [57, 202], [53, 184], [50, 166], [48, 148], [44, 126], [41, 106], [36, 88]];
const TETE = [[0, 2], [12, 6], [17, 20], [15, 36], [8, 49], [0, 52]];
const bande = (y1, y2, x1 = 0, x2 = 46) => [`M${x1} ${y1}H${x2}V${y2}H${x1}Z`]; // ce qui dépasse du corps est coupé
const MEMBRES = { epaule: [courbe([[34, 66], [50, 70], [62, 84], [62, 108], [50, 114], [42, 102], [37, 86]])], bras: [...bande(139, 167, 44, 76), ...bande(197, 245, 44, 78)], cuisse: bande(222, 278, 0, 44), genou: bande(281, 309), mollet: bande(312, 358), cheville: bande(361, 402) };
const FACES = [
  { nom: 'De face', zones: { ...MEMBRES, hanche: [courbe([[0, 196], [18, 186], [34, 174], [46, 182], [46, 219], [22, 219], [0, 218]])] },
    traits: [[[4, 106], [18, 111], [32, 105], [38, 92]], [[0, 80], [0, 168]], [[4, 128], [18, 126]], [[4, 146], [17, 145]]] },
  { nom: 'De dos', zones: { ...MEMBRES, dos: ['M0 62L16 67L30 73L36 88L41 106L43 120V176H0Z'], hanche: bande(179, 219, 0, 43) },
    traits: [[[0, 58], [0, 176]], [[14, 88], [26, 92], [31, 106], [20, 118]], [[0, 186], [0, 214]], [[4, 214], [18, 219], [34, 212]]] },
];
const deuxCotes = (dessin) => [h('g', {}, dessin()), h('g', { transform: 'scale(-1 1)' }, dessin())];

export function silhouette(choisies, basculer, question = 'Où as-tu mal ?') {
  const forme = () => [TETE, TRONC, BRAS].map((p) => h('path', { d: courbe(p) }));
  const corps = ({ nom, zones, traits }, i) => h('figure', {}, h('svg', { viewBox: '-80 -4 160 412', 'aria-hidden': 'true' },
    h('defs', {}, h('clipPath', { id: `decoupe-${i}` }, [TRONC, BRAS].map((p) => h('path', { d: courbe(p) })))),
    h('g', { class: 'corps' }, deuxCotes(forme)),
    ZONES_CORPS.filter((z) => zones[z.id]).map((z) => h('g', { class: `zone${choisies.includes(z.id) ? ' mal' : ''}`, onclick: () => basculer(z.id) },
      deuxCotes(() => h('g', { 'clip-path': `url(#decoupe-${i})` }, zones[z.id].map((d) => h('path', { d })))))),
    h('g', { class: 'traits' }, deuxCotes(() => traits.map((p) => h('path', { d: courbe(p, false) }))))), h('figcaption', {}, nom));
  return h('div', { class: 'silhouette', role: 'group', 'aria-label': question }, h('div', { class: 'corps-deux' }, FACES.map(corps)),
    h('div', { class: 'silhouette-noms' }, ZONES_CORPS.map((z) => h('button', { type: 'button', class: 'puce', id: `mal-${z.id}`, 'aria-pressed': String(choisies.includes(z.id)), onclick: () => basculer(z.id) }, z.nom))));
}
