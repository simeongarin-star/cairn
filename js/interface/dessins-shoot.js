// Les dessins des bases du shoot. Chaque scène reçoit t, de 0 (début du geste) à 1 (fin) : le même dessin sert à l'image et à l'animation.
import { h } from './dom.js';
import { bon, faux, fleche, ligne, pointille, sol, texte } from './dessins-tests.js';

const SOL = 168, n = (x) => Math.round(x * 10) / 10;
const trait = (points, classe, largeur) => h('path', { class: classe, 'stroke-width': n(largeur), d: `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}` });
const forme = (d, classe) => h('path', { class: classe, d });

// Le geste de profil, en trois moments. 100 = la taille. j : genou, cheville, pointe ; b : coude, poignet, bout des doigts ; le bras de tir d'abord.
const PRET = { h: [-13, 37], e: [2, 64], t: [8, 79], j: [[[11, 27], [0, 5], [8, 2]], [[7, 28], [-7, 5], [1, 2]]], b: [[[-2, 46], [13, 52], [19, 56]], [[5, 47], [19, 59], [22, 65]]] };
const ARME = { h: [-6, 44], e: [0, 74], t: [-2, 90], j: [[[8, 27], [0, 5], [8, 2]], [[4, 28], [-7, 5], [1, 2]]], b: [[[19, 75], [13, 95], [6, 101]], [[15, 82], [20, 98], [19, 106]]] };
const LACHE = { h: [0, 56], e: [2, 86], t: [-3, 102], j: [[[2, 32], [0, 10], [6, 3]], [[-2, 32], [-7, 10], [-1, 3]]], b: [[[14, 99], [24, 114], [32, 111]], [[13, 94], [19, 106], [21, 113]]] };
const RETOMBE = { ...LACHE, b: [[[13, 75], [26, 81], [32, 77]], [[10, 73], [21, 77], [27, 74]]] };
const entre = (a, b, t) => (Array.isArray(a) ? a.map((x, i) => entre(x, b[i], t)) : a + (b - a) * t);
const melange = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, entre(a[k], b[k], t)]));
const borne = (t, de = 0, a = 1) => Math.min(1, Math.max(0, (t - de) / (a - de)));
const LACHER = 0.45; // la part du temps où le ballon quitte la main
const geste = (t) => (t < 0.25 ? melange(PRET, ARME, borne(t, 0, 0.25)) : melange(ARME, LACHE, borne(t, 0.25, LACHER)));
const tenu = (x, p, e) => { const [a, b] = p.b[0][2], [c, d] = p.b[0][1]; return b > 105 ? [x + (a + 5) * e, SOL - (b + 9) * e] : b > 70 ? [x + (a + 3) * e, SOL - (b + 11) * e] : [x + (c + 14) * e, SOL - (d + 9) * e]; };

// Un joueur de profil, tourné vers la droite.
function joueur(x, p, e = 1.05) {
  const c = ([a, b]) => [x + a * e, SOL - b * e], jambe = ([g, k, o], loin) => [trait([p.h, g].map(c), `j-peau${loin}`, 11 * e), trait([g, k].map(c), `j-peau${loin}`, 8 * e), trait([k, o].map(c), `j-chaussure${loin}`, 7 * e), trait([p.h, entre(p.h, g, 0.72)].map(c), `j-short${loin}`, 15 * e)];
  const bras = ([a, b, d], loin) => [trait([p.e, a].map(c), `j-peau${loin}`, 8 * e), trait([a, b].map(c), `j-peau${loin}`, 6.5 * e), trait([b, d].map(c), `j-peau${loin}`, 5 * e), trait([p.e, entre(p.e, a, 0.3)].map(c), `j-maillot${loin}`, 10 * e)];
  const [tx, ty] = c(p.t), r = 8.5 * e;
  return h('g', { class: 'joueur' }, bras(p.b[1], ' loin'), jambe(p.j[1], ' loin'), jambe(p.j[0], ''), trait([p.e, entre(p.e, p.t, 0.6)].map(c), 'j-peau', 6 * e), trait([p.h, entre(p.h, p.e, 0.9)].map(c), 'j-maillot', 17 * e),
    h('circle', { class: 'j-tete', cx: n(tx), cy: n(ty), r: n(r) }), forme(`M${n(tx - r)} ${n(ty + r * 0.45)}A${n(r)} ${n(r)} 0 0 1 ${n(tx + r * 0.85)} ${n(ty - r * 0.5)}Q${n(tx + r * 0.1)} ${n(ty - r * 0.35)} ${n(tx - r * 0.25)} ${n(ty + r * 0.1)}Z`, 'j-cheveux'), bras(p.b[0], ''));
}
const balle = (x, y, r = 11) => { const k = n(r * 0.72), s = Math.max(1, r / 14); return h('g', { class: 'balle' }, h('circle', { class: 't-ballon', cx: n(x), cy: n(y), r }), [`M${n(x - r)} ${n(y)}H${n(x + r)}`, `M${n(x)} ${n(y - r)}V${n(y + r)}`, `M${n(x - k)} ${n(y - k)}Q${n(x - r * 0.2)} ${n(y)} ${n(x - k)} ${n(y + k)}`, `M${n(x + k)} ${n(y - k)}Q${n(x + r * 0.2)} ${n(y)} ${n(x + k)} ${n(y + k)}`].map((d) => h('path', { class: 'j-couture', 'stroke-width': n(s), d }))); };

const poteau = (x, y) => [ligne([[x + 34, 171], [x + 34, y - 20], [x + 24, y - 20]], 't-poteau'), ligne([[x + 24, y - 38], [x + 24, y + 8]], 't-poteau')];
const cercle = (x, y) => [ligne([[x - 12, y + 3], [x - 7, y + 21], [x + 7, y + 21], [x + 12, y + 3]], 't-filet'), ligne([[x - 5, y + 3], [x + 7, y + 21]], 't-filet'), ligne([[x + 5, y + 3], [x - 7, y + 21]], 't-filet'), ligne([[x - 14, y], [x + 22, y]], 't-cercle')];
const vol = ([x1, y1], haut, [x2, y2]) => { const cx = (x1 + x2) / 2; return { d: `M${n(x1)} ${n(y1)}Q${n(cx)} ${haut} ${x2} ${y2}`, en: (t) => [(1 - t) ** 2 * x1 + 2 * t * (1 - t) * cx + t * t * x2, (1 - t) ** 2 * y1 + 2 * t * (1 - t) * haut + t * t * y2] }; };
const chemin = (d, classe) => forme(d, `t-pointille ${classe}`);

// Une chaussure vue de dessus, la pointe vers le haut.
const chaussure = (x, y) => h('g', {}, forme(`M${x} ${y - 34}C${x + 17} ${y - 34} ${x + 16} ${y - 10} ${x + 11} ${y + 4}C${x + 9} ${y + 16} ${x + 13} ${y + 30} ${x} ${y + 31}C${x - 13} ${y + 30} ${x - 9} ${y + 16} ${x - 11} ${y + 4}C${x - 16} ${y - 10} ${x - 17} ${y - 34} ${x} ${y - 34}Z`, 'j-semelle'), h('ellipse', { class: 'j-chaussette', cx: x, cy: y + 14, rx: 6.5, ry: 9 }), [-14, -7, 0].map((d) => ligne([[x - 5, y + d], [x + 5, y + d]], 'j-lacet')));
// Quelqu'un de face. Son bras de tir est à droite du dessin. coude, poignet : par rapport au milieu des épaules.
function deFace(x, coude, poignet) {
  const y = 108, p = ([a, b]) => [x + a, y + b], main = [poignet[0], poignet[1] - 6];
  return h('g', { class: 'joueur' }, trait([[0, 0], [0, -14]].map(p), 'j-peau', 9), forme(`M${x - 21} ${y - 2}Q${x} ${y - 9} ${x + 21} ${y - 2}L${x + 16} ${y + 44}H${x - 16}Z`, 'j-maillot plein'), forme(`M${x - 17} ${y + 43}H${x + 17}L${x + 20} ${y + 66}H${x - 20}Z`, 'j-short plein'), texte(x, y + 30, '7', 'clair'),
    trait([[-19, 3], [-35, -16]].map(p), 'j-peau', 10), trait([[-35, -16], [main[0] - 15, main[1] - 6]].map(p), 'j-peau', 8), h('circle', { class: 'j-tete', cx: x, cy: y - 27, r: 13 }), forme(`M${x - 13} ${y - 26}A13 13 0 0 1 ${x + 13} ${y - 26}Q${x + 6} ${y - 34} ${x} ${y - 33}Q${x - 7} ${y - 34} ${x - 13} ${y - 26}Z`, 'j-cheveux'), h('circle', { class: 'j-oeil', cx: x - 4.5, cy: y - 25, r: 1.5 }), h('circle', { class: 'j-oeil', cx: x + 4.5, cy: y - 25, r: 1.5 }),
    trait([[19, 3], coude].map(p), 'j-peau', 10), trait([[19, 3], entre([19, 3], coude, 0.3)].map(p), 'j-maillot', 12), trait([coude, poignet].map(p), 'j-peau', 8), balle(...p([poignet[0], poignet[1] - 17]), 15), trait([[main[0] - 15, main[1] - 6], [main[0] - 13, main[1] - 16]].map(p), 'j-peau', 6), trait([[main[0] - 7, main[1] + 3], [main[0] + 7, main[1] + 3]].map(p), 'j-peau', 5));
}
// Le ballon et les mains vus de derrière le tireur.
const main = (x, y, bouts, classe = '') => [h('ellipse', { class: `j-paume${classe}`, cx: x, cy: y, rx: 13, ry: 12 }), bouts.map(([a, b, l = 9]) => trait([[x + a * 0.25, y + b * 0.2], [x + a, y + b]], `j-peau contour${classe}`, l)), bouts.map(([a, b, l = 9]) => trait([[x + a * 0.25, y + b * 0.2], [x + a, y + b]], `j-peau${classe}`, l))];
const mainsBien = () => h('g', { class: 'joueur' }, balle(98, 82, 50), trait([[98, 164], [98, 134]], 'j-peau', 19), main(98, 126, [[-29, -17, 9.5], [-17, -40], [-3, -47], [12, -44], [25, -31, 8]]), trait([[17, 158], [36, 122]], 'j-peau loin', 17), main(40, 112, [[17, -16, 9.5], [13, -34], [4, -40], [-5, -34, 8]], ' loin'));
const mainsMal = () => h('g', { class: 'joueur' }, balle(268, 82, 50), trait([[226, 162], [240, 122]], 'j-peau', 18), trait([[310, 162], [296, 122]], 'j-peau', 18), main(241, 112, [[-10, -29], [0, -34], [9, -32], [17, -20, 9.5]]), main(295, 112, [[10, -29], [0, -34], [-9, -32], [-17, -20, 9.5]]));

const SCENES = {
  pieds: () => [ligne([[78, 20], [106, 20]], 't-cercle'), fleche([92, 62], [92, 32], 'vert'), pointille([62, 74], [62, 172]), pointille([122, 74], [122, 172]), chaussure(66, 132), chaussure(118, 122), bon(26), texte(92, 192, 'largeur des épaules'), chaussure(254, 126), chaussure(283, 126), faux(206), texte(268, 192, 'pieds collés')],
  mains: () => [mainsBien(), bon(168), texte(98, 195, 'du bout des doigts'), mainsMal(), fleche([198, 92], [212, 92], 'rouge'), fleche([338, 92], [324, 92], 'rouge'), faux(206), texte(268, 195, 'deux mains qui poussent')],
  coude: () => [pointille([112, 14], [112, 172]), deFace(90, [22, -18], [22, -48]), bon(30), texte(92, 195, 'coude sous le ballon'), pointille([288, 14], [288, 172]), deFace(266, [52, -10], [25, -46]), fleche([326, 98], [346, 98], 'rouge'), faux(206), texte(268, 195, 'coude ouvert')],
  jambes: (t) => { const p = melange(PRET, LACHE, borne(t, 0.1, 0.7)), v = borne(t, 0.7); return [sol(), joueur(84, PRET), balle(...tenu(84, PRET, 1.05)), fleche([132, 124], [172, 124]), joueur(222, p), balle(...(t < 0.7 ? tenu(222, p, 1.05) : entre(tenu(222, LACHE, 1.05), [280, 22], v))), fleche([300, 156], [300, 84], 'vert'), texte(84, 194, 'plie'), texte(228, 194, 'pousse'), bon(330)]; },
  lacher: (t) => { const p = melange(ARME, LACHE, borne(t, 0, 0.4)), q = melange(LACHE, RETOMBE, borne(t, 0.5, 0.75)), v = borne(t, 0.4); return [sol(16, 170), sol(190, 344), joueur(76, p), balle(...(t < 0.4 ? tenu(76, p, 1.05) : entre(tenu(76, LACHE, 1.05), [146, 24], v))), bon(28), texte(92, 194, 'le bras reste en haut'), joueur(256, q), balle(...entre(tenu(256, LACHE, 1.05), [326, 30], v)), faux(206), texte(266, 194, 'il retombe trop tôt')]; },
  arc: (t) => { const p = tenu(48, LACHE, 0.62), b = vol(p, -50, [292, 62]), f = vol(p, 46, [276, 60]), v = borne(t, 0.1, 0.9), [bx, by] = b.en(v); return [sol(), poteau(292, 64), joueur(48, LACHE, 0.62), chemin(b.d, 'vert'), chemin(f.d, 'rouge'), balle(bx, by + 14 * borne(t, 0.9), 9), balle(...f.en(Math.min(1, v * 1.15)), 9), cercle(292, 64), bon(180, 38), faux(150, 106), texte(180, 194, 'plus haut, il a plus de place pour rentrer')]; },
  geste: (t) => { const e = 0.72, p = geste(t), b = vol(tenu(62, LACHE, e), -50, [292, 62]), pos = t < LACHER ? tenu(62, p, e) : b.en(borne(t, LACHER, 0.92)); return [sol(), poteau(292, 64), joueur(62, p, e), t >= LACHER && chemin(b.d, 'vert'), balle(pos[0], pos[1] + 16 * borne(t, 0.92), 9), cercle(292, 64), texte(170, 194, 'le même geste, à chaque tir')]; },
};
export const DESSINS_SHOOT = Object.keys(SCENES);
export const BOUGE = ['jambes', 'lacher', 'arc', 'geste']; // les scènes qui ont un geste à rejouer
export const dessinShoot = (nom, titre) => h('svg', { class: 'dessin-test', viewBox: '0 0 360 200', role: 'img', 'aria-label': titre }, SCENES[nom](1));

let numero = 0;
// Rejoue le geste dans un dessin déjà à l'écran. Sans animation si le téléphone demande moins de mouvement.
export function animerShoot(svg, nom, temps = 1900) {
  const moi = numero += 1, debut = performance.now();
  if (!BOUGE.includes(nom) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const image = (maintenant) => {
    if (moi !== numero || !svg.isConnected) return;
    const t = Math.min(1, Math.max(0, (maintenant - debut) / temps));
    svg.replaceChildren(...SCENES[nom](t).flat(3).filter(Boolean));
    if (t < 1) requestAnimationFrame(image);
  };
  requestAnimationFrame(image);
}
