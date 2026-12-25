// Les dessins des tutos : un petit bonhomme, le bon geste en vert avec une coche, le mauvais en rouge avec une croix.
import { h } from './dom.js';

const SOL = 168, E = 1.05;
// Un corps de profil, tourné vers la droite. Unités : 100 = la taille, y vers le haut. j : genou, cheville, pointe ; b : coude, main.
const POSES = {
  debout: { h: [0, 50], e: [1, 80], t: [2, 94], j: [[[1, 26], [0, 3], [8, 1]], [[-1, 26], [-3, 3], [5, 1]]], b: [[[-3, 64], [2, 50]], [[-1, 63], [4, 51]]] },
  plie: { h: [-12, 33], e: [6, 58], t: [13, 70], j: [[[10, 27], [0, 3], [8, 1]], [[8, 27], [-3, 3], [5, 1]]], b: [[[-8, 48], [-20, 42]], [[-6, 46], [-17, 37]]] },
  tendu: { h: [0, 54], e: [1, 84], t: [-5, 98], j: [[[1, 30], [0, 8], [4, 0]], [[-2, 30], [-3, 8], [1, 0]]], b: [[[13, 97], [16, 113]], [[10, 95], [12, 110]]] },
  groupe: { h: [0, 44], e: [5, 73], t: [9, 86], j: [[[18, 34], [6, 14], [14, 17]], [[15, 32], [2, 12], [10, 15]]], b: [[[14, 84], [20, 98]], [[4, 88], [8, 102]]] },
  etire: { h: [0, 50], e: [2, 83], t: [-7, 95], j: [[[1, 26], [0, 3], [8, 1]], [[-1, 26], [-3, 3], [5, 1]]], b: [[[9, 101], [11, 119]], [[-4, 66], [-2, 51]]] },
  mou: { h: [0, 50], e: [0, 79], t: [0, 94], j: [[[1, 26], [0, 3], [8, 1]], [[-1, 26], [-3, 3], [5, 1]]], b: [[[12, 90], [8, 107]], [[-4, 64], [-2, 50]]] },
  touche: { h: [0, 54], e: [3, 86], t: [-7, 99], j: [[[1, 30], [0, 8], [4, 0]], [[-2, 30], [-5, 9], [-2, 1]]], b: [[[9, 104], [11, 121]], [[-7, 71], [-9, 57]]] },
  course: { h: [0, 50], e: [8, 78], t: [13, 91], j: [[[17, 40], [14, 17], [22, 16]], [[-4, 27], [-20, 16], [-25, 9]]], b: [[[-4, 65], [6, 56]], [[18, 65], [27, 74]]] },
  depart: { h: [-2, 45], e: [12, 69], t: [19, 80], j: [[[10, 28], [6, 3], [14, 1]], [[-9, 24], [-20, 7], [-14, 1]]], b: [[[3, 57], [12, 50]], [[22, 57], [30, 63]]] },
  tir: { h: [0, 48], e: [1, 78], t: [-4, 92], j: [[[5, 26], [0, 3], [8, 1]], [[2, 26], [-4, 3], [4, 1]]], b: [[[12, 83], [11, 100]], [[9, 81], [13, 96]]] },
  aide: { h: [0, 50], e: [6, 79], t: [10, 92], j: [[[1, 26], [0, 3], [8, 1]], [[-1, 26], [-5, 3], [3, 1]]], b: [[[17, 70], [30, 70]], [[15, 68], [29, 67]]] },
};
const n = (x) => Math.round(x * 10) / 10;
export const ligne = (points, classe = 't-corps') => h('path', { class: classe, d: `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}` });
function bonhomme(x, pose, { y = 0, classe = '', e = E, sens = 1 } = {}) {
  const p = POSES[pose], c = ([a, b]) => [x + sens * a * e, SOL - y - b * e], l = (pts, loin) => ligne(pts.map(c), `t-corps${loin ? ' loin' : ''}`), [tx, ty] = c(p.t);
  return h('g', { class: `t-homme ${classe}` }, l([p.e, ...p.b[1]], true), l([p.h, ...p.j[1]], true), l([p.h, p.e]), l([p.h, ...p.j[0]]), l([p.e, ...p.b[0]]), h('circle', { class: 't-tete', cx: n(tx), cy: n(ty), r: n(8.5 * e) }));
}
export const sol = (a = 16, b = 344) => ligne([[a, SOL + 3], [b, SOL + 3]], 't-sol');
export const texte = (x, y, t, classe = '') => h('text', { class: `t-texte ${classe}`, x, y, 'text-anchor': 'middle' }, t);
export const pointille = (...p) => ligne(p, 't-pointille');
// Une flèche droite, de a vers b.
export const fleche = ([x1, y1], [x2, y2], classe = '') => { const a = Math.atan2(y2 - y1, x2 - x1), q = (d) => [x2 - 9 * Math.cos(a + d), y2 - 9 * Math.sin(a + d)]; return h('g', {}, ligne([[x1, y1], [x2, y2]], `t-fleche ${classe}`), ligne([q(0.6), [x2, y2], q(-0.6)], `t-fleche ${classe}`)); };
export const bon = (x, y = 26) => h('g', {}, h('circle', { class: 't-bon', cx: x, cy: y, r: 13 }), ligne([[x - 6, y], [x - 1.5, y + 5], [x + 6, y - 5]], 't-signe'));
export const faux = (x, y = 26) => h('g', {}, h('circle', { class: 't-faux', cx: x, cy: y, r: 13 }), ligne([[x - 5, y - 5], [x + 5, y + 5]], 't-signe'), ligne([[x + 5, y - 5], [x - 5, y + 5]], 't-signe'));
const telephone = (x, y = SOL, l = 15, H = 30) => h('rect', { class: 't-objet', x: x - l / 2, y: y - H, width: l, height: H, rx: 3 });
const chrono = (x, y, r, part, mots) => { const a = 2 * Math.PI * part - Math.PI / 2; return h('g', {}, h('circle', { class: 't-cadran', cx: x, cy: y, r }), h('path', { class: 't-arc', d: `M${x} ${y - r}A${r} ${r} 0 ${part > 0.5 ? 1 : 0} 1 ${n(x + r * Math.cos(a))} ${n(y + r * Math.sin(a))}` }), texte(x, y + 6, mots, 'gros')); };
const ballon = (x, y, r = 11) => h('g', {}, h('circle', { class: 't-ballon', cx: x, cy: y, r }), ligne([[x - r, y], [x + r, y]], 't-couture'), ligne([[x, y - r], [x, y + r]], 't-couture'));
const panier = (x) => [ligne([[x + 26, SOL + 3], [x + 26, 34]], 't-poteau'), ligne([[x + 18, 28], [x + 18, 66]], 't-poteau'), ligne([[x - 10, 60], [x + 18, 60]], 't-cercle'), ligne([[x - 8, 62], [x - 3, 80], [x + 9, 80], [x + 15, 62]], 't-filet')];
// Une barre de muscu vue de face : milieu, hauteur, disques.
const barre = (x, y, l, disques = 1) => [ligne([[x - l, y], [x + l, y]], 't-barre'), [-1, 1].flatMap((s) => Array.from({ length: disques }, (_, i) => h('rect', { class: 't-disque', x: x + s * (l - 8 - i * 9) - 3.5, y: y - 20 + i * 5, width: 7, height: 40 - i * 10, rx: 2 })))];
// Quelqu'un d'allongé sur le banc, vu de côté. bras : hauteur de la barre au-dessus de l'épaule.
const couche = (x, bras) => { const y = 122, cx = x - 22, my = y - bras; return h('g', { class: 't-homme' }, h('rect', { class: 't-banc', x: x - 50, y: y + 8, width: 86, height: 8, rx: 3 }), ligne([[x - 38, y + 16], [x - 38, SOL + 1]], 't-pied-banc'), ligne([[x + 24, y + 16], [x + 24, SOL + 1]], 't-pied-banc'),
  ligne([[cx, y], [x + 26, y + 2], [x + 46, y - 4 + 14], [x + 50, SOL]]), ligne([[x + 50, SOL], [x + 60, SOL]]), h('circle', { class: 't-tete', cx: cx - 16, cy: y - 2, r: 9 }), ligne([[cx, y], ...(bras < 45 ? [[cx + 14, y + 4]] : []), [cx + 2, my]]), h('circle', { class: 't-disque', cx: cx + 2, cy: my, r: 15 }), h('circle', { class: 't-trou', cx: cx + 2, cy: my, r: 3 })); };
const barres = (x, hauteurs, classe) => hauteurs.map((k, i) => h('rect', { class: classe, x: x + i * 21, y: 140 - k, width: 15, height: k, rx: 3 }));
const pied = (x, y, pointe) => h('g', {}, ligne([[x - 6, y - 48], [x, y - 18], pointe ? [x + 14, y - 2] : [x + 24, y - 14]], 't-corps gros'));

const SCENES = {
  chauffe: () => [sol(), bonhomme(92, 'course'), pointille([30, 92], [58, 92]), pointille([24, 110], [52, 110]), chrono(256, 96, 48, 1 / 6, '10 min')],
  telephone: () => [sol(), telephone(62), ligne([[74, 154], [262, 78]], 't-vue'), ligne([[74, 158], [262, SOL + 1]], 't-vue'), bonhomme(272, 'debout', { sens: -1 }), fleche([160, 192], [82, 192]), fleche([160, 192], [258, 192]), texte(168, 186, '2 à 3 m')],
  elan: () => [sol(16, 170), sol(190, 344), bonhomme(66, 'plie'), fleche([92, 78], [92, 40], 'vert'), bonhomme(128, 'tendu', { y: 28, e: 0.86 }), bon(28), bonhomme(236, 'course', { e: 0.9 }), fleche([262, 62], [292, 62], 'rouge'), bonhomme(310, 'plie', { e: 0.9 }), faux(206)],
  course: () => [sol(), bonhomme(60, 'course', { e: 0.9 }), bonhomme(142, 'plie', { e: 0.9 }), bonhomme(222, 'tendu', { y: 30, e: 0.9 }), fleche([268, 120], [268, 60], 'vert'), texte(92, 191, '2 ou 3 pas'), bon(320)],
  reception: () => [sol(16, 170), sol(190, 344), bonhomme(98, 'tendu'), bon(34), texte(94, 192, 'jambes tendues'), bonhomme(262, 'groupe', { y: 6 }), faux(208), texte(266, 192, 'pieds relevés')],
  reperes: () => [h('rect', { class: 't-image', x: 18, y: 16, width: 156, height: 138, rx: 10 }), h('rect', { class: 't-image', x: 186, y: 16, width: 156, height: 138, rx: 10 }), ligne([[28, 136], [164, 136]], 't-sol'), ligne([[196, 136], [332, 136]], 't-sol'), pied(80, 127, true), pied(104, 127, true), pied(248, 136, true), pied(272, 136, true), pointille([60, 131], [136, 131]), texte(96, 178, 'plus de contact'), texte(264, 178, 'premier contact')],
  allonge: () => [sol(16, 170), sol(190, 344), ligne([[128, 14], [128, SOL + 3]], 't-mur'), bonhomme(109, 'etire', { e: 1.1 }), pointille([98, 37], [150, 37]), bon(34), ligne([[302, 14], [302, SOL + 3]], 't-mur'), bonhomme(286, 'mou', { e: 1.1 }), pointille([272, 50], [326, 50]), pointille([272, 37], [326, 37]), faux(208), texte(82, 192, 'épaule étirée'), texte(262, 192, 'bras plié')],
  mur: () => [sol(), ligne([[212, 8], [212, SOL + 3]], 't-mur'), bonhomme(128, 'plie', { e: 0.9 }), bonhomme(194, 'touche', { y: 40, e: 0.96 }), fleche([160, 130], [160, 92], 'vert'), h('circle', { class: 't-trace', cx: 212, cy: 15, r: 5 }), h('circle', { class: 't-trace', cx: 212, cy: 54, r: 5 }), texte(264, 20, 'en sautant'), texte(254, 59, 'allonge')],
  metre: () => [sol(), ligne([[96, 8], [96, SOL + 3]], 't-mur'), h('circle', { class: 't-trace', cx: 96, cy: 28, r: 6 }), h('circle', { class: 't-trace', cx: 96, cy: 72, r: 6 }), fleche([128, SOL], [128, 74]), texte(170, 126, 'allonge'), fleche([128, 68], [128, 30], 'vert'), texte(194, 55, 'ta détente', 'gros'), pointille([96, 72], [250, 72]), pointille([96, 28], [250, 28])],
  distance: () => [h('rect', { class: 't-terrain', x: 34, y: 34, width: 292, height: 104, rx: 3 }), ligne([[180, 34], [180, 138]], 't-ligne'), h('circle', { class: 't-ligne', cx: 180, cy: 86, r: 18 }), h('path', { class: 't-ligne', d: 'M34 50h18a36 36 0 0 1 0 72h-18M326 50h-18a36 36 0 0 0 0 72h18' }), fleche([180, 160], [36, 160], 'vert'), fleche([180, 160], [324, 160], 'vert'), texte(180, 186, '28 m', 'gros')],
  camera: () => [sol(), pointille([196, 20], [196, SOL]), bonhomme(112, 'course'), fleche([146, 84], [178, 84], 'vert'), h('rect', { class: 't-image', x: 236, y: 34, width: 98, height: 76, rx: 9 }), ligne([[285, 34], [285, 110]], 't-arrivee'), texte(285, 132, 'pile au milieu'), texte(196, 192, 'arrivée'), telephone(196, SOL + 3, 14, 26)],
  depart: () => [sol(16, 170), sol(190, 344), ligne([[104, SOL - 6], [104, SOL + 12]], 't-arrivee'), bonhomme(82, 'depart'), bon(34), texte(94, 194, 'immobile'), ligne([[300, SOL - 6], [300, SOL + 12]], 't-arrivee'), bonhomme(248, 'course'), fleche([276, 56], [308, 56], 'rouge'), faux(208), texte(262, 194, 'avec élan')],
  freiner: () => [sol(), ligne([[150, 60], [150, SOL + 3]], 't-arrivee'), texte(150, 50, 'arrivée'), bonhomme(196, 'course'), pointille([24, 100], [112, 100]), fleche([152, 192], [244, 192], 'vert'), texte(104, 196, 'à fond'), h('path', { class: 't-zone', d: 'M250 171h90v-8h-90z' }), texte(296, 152, 'freine ici'), bon(320)],
  piste: () => [h('rect', { class: 't-piste', x: 30, y: 26, width: 300, height: 140, rx: 70 }), h('rect', { class: 't-ligne', x: 42, y: 38, width: 276, height: 116, rx: 58 }), h('rect', { class: 't-pelouse', x: 56, y: 52, width: 248, height: 88, rx: 44 }), texte(180, 92, 'un tour', ''), texte(180, 116, '400 m', 'gros'), fleche([150, 147], [214, 147], 'vert')],
  allure: () => [barres(28, [58, 58, 58, 58, 58, 68], 't-barre-ok'), ligne([[20, 143], [160, 143]], 't-sol'), bon(34, 34), texte(92, 168, 'même allure'), barres(204, [92, 78, 54, 42, 36, 34], 't-barre-faux'), ligne([[196, 143], [336, 143]], 't-sol'), faux(320, 34), texte(266, 168, 'parti trop vite')],
  six: () => [chrono(94, 92, 56, 0.985, '6 min'), fleche([176, 92], [214, 92]), texte(278, 80, 'tours × 400'), texte(278, 106, '+ le bout en trop'), texte(278, 140, '= tes mètres', 'gros')],
  banc: () => [sol(), bonhomme(74, 'aide', { e: 1.08 }), couche(196, 62), ligne([[136, 98], [136, SOL + 2]], 't-poteau'), bon(320)],
  montee: () => [barre(66, 100, 46, 0), barre(180, 100, 46, 1), barre(294, 100, 46, 2), texte(66, 156, 'vide'), texte(180, 156, 'léger'), texte(294, 156, 'ta série'), fleche([102, 151], [142, 151]), fleche([214, 151], [252, 151])],
  amplitude: () => [sol(16, 170), sol(190, 344), couche(92, 14), pointille([44, 60], [98, 60]), fleche([118, 104], [118, 62], 'vert'), bon(30), texte(96, 192, 'jusqu’à la poitrine'), couche(266, 44), faux(206), texte(270, 192, 'moitié du trajet')],
  reserve: () => [Array.from({ length: 8 }, (_, i) => h('rect', { class: 't-barre-ok', x: 28 + i * 31, y: 70, width: 23, height: 50, rx: 5 })), [0, 1].map((i) => h('rect', { class: 't-reste', x: 276 + i * 31, y: 70, width: 23, height: 50, rx: 5 })), texte(146, 150, '8 faites'), texte(304, 150, '2 en réserve'), bon(146, 42)],
  charge: () => [barre(180, 84, 130, 2), texte(180, 66, 'barre 20 kg'), texte(64, 134, '10 kg + 5'), texte(296, 134, '10 kg + 5'), texte(180, 172, '= 50 kg en tout', 'gros')],
  chauffeTir: () => [sol(), panier(296), bonhomme(84, 'tir'), ballon(98, 42), h('path', { class: 't-pointille', d: 'M112 34Q210 -18 286 52' }), texte(176, 116, 'échauffement'), texte(176, 138, 'ça ne compte pas')],
  zones: () => [h('rect', { class: 't-terrain', x: 60, y: 18, width: 240, height: 158, rx: 3 }), h('path', { class: 't-ligne', d: 'M146 18v62h68v-62M78 18v26a102 102 0 0 0 204 0v-26' }), h('circle', { class: 't-cercle', cx: 180, cy: 32, r: 7 }), [[94, 34], [108, 112], [180, 150], [252, 112], [266, 34]].map(([x, y]) => h('g', {}, h('circle', { class: 't-bon', cx: x, cy: y, r: 15 }), texte(x, y + 5, '10', 'clair')))],
  tir: () => [sol(), panier(300), bonhomme(52, 'course', { e: 0.9 }), ballon(86, 146, 9), fleche([98, 104], [128, 104], 'vert'), bonhomme(166, 'tir'), ballon(180, 42), h('path', { class: 't-pointille', d: 'M194 34Q250 -8 290 52' })],
  compter: () => [Array.from({ length: 20 }, (_, i) => { const x = 54 + (i % 10) * 28, y = 58 + Math.floor(i / 10) * 40, ok = [0, 2, 3, 6, 9, 11, 14, 15].includes(i); return h('g', {}, h('circle', { class: ok ? 't-bon' : 't-rate', cx: x, cy: y, r: 11 }), !ok && ligne([[x - 4, y - 4], [x + 4, y + 4]], 't-croix'), !ok && ligne([[x + 4, y - 4], [x - 4, y + 4]], 't-croix')); }), texte(180, 150, '8 sur 20 : tout est compté', 'gros')],
};
export const DESSINS_TESTS = Object.keys(SCENES);
export const dessinTest = (nom, titre) => h('svg', { class: 'dessin-test', viewBox: '0 0 360 200', role: 'img', 'aria-label': titre }, SCENES[nom]());
