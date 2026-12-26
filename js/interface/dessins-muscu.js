// Les gestes de muscu en dessins : à gauche le bon geste (il bouge), à droite l'erreur à éviter.
// Une pose se décrit avec des points (hanche, main, pied) et l'angle du dos ; les coudes et les genoux se calculent, donc le corps garde toujours les mêmes proportions.
import { h } from './dom.js';
import { bon, faux, fleche, ligne, texte } from './dessins-tests.js';

const SOL = 168, n = (x) => Math.round(x * 10) / 10, RAD = Math.PI / 180;
const TAILLE = { dos: 35, cou: 14, bras: 19, avant: 18, cuisse: 27, tibia: 27, pied: 10 };
const trait = (points, classe, largeur) => h('path', { class: classe, 'stroke-width': n(largeur), d: `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}` });
const vers = ([x, y], angle, l) => [x + Math.cos(angle * RAD) * l, y - Math.sin(angle * RAD) * l]; // 0 = à droite, 90 = en haut
const milieu = ([a, b], [c, d], t) => [a + (c - a) * t, b + (d - b) * t];
// Le point du milieu d'un membre plié : le coude ou le genou. cote choisit de quel côté il plie.
export function plier([ax, ay], [bx, by], l1, l2, cote) {
  const d0 = Math.hypot(bx - ax, by - ay) || 0.01, d = Math.min(l1 + l2 - 0.1, Math.max(Math.abs(l1 - l2) + 0.1, d0)), ux = (bx - ax) / d0, uy = (by - ay) / d0;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), k = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return { pli: [ax + ux * a - uy * k * cote, ay + uy * a + ux * k * cote], bout: [ax + ux * d, ay + uy * d] };
}
// p : hanche, dos (angle), rond (dos courbé, en + vers l'arrière), tete (angle en plus), main, coude (côté), pied, genou (côté), pointe (angle du pied), main2/pied2 pour l'autre côté.
export function squelette(p) {
  const e = vers(p.hanche, p.dos, TAILLE.dos), tete = vers(e, p.dos + (p.tete ?? 0), TAILLE.cou);
  const bras = plier(e, p.main, TAILLE.bras, TAILLE.avant, p.coude ?? 1), jambe = plier(p.hanche, p.pied, TAILLE.cuisse, TAILLE.tibia, p.genou ?? -1);
  const bras2 = p.main2 && plier(e, p.main2, TAILLE.bras, TAILLE.avant, p.coude2 ?? p.coude ?? 1), jambe2 = p.pied2 && plier(p.hanche, p.pied2, TAILLE.cuisse, TAILLE.tibia, p.genou2 ?? p.genou ?? -1);
  return { e, tete, bras, jambe, bras2, jambe2 };
}
function athlete(p) {
  const s = squelette(p), c = milieu(p.hanche, s.e, 0.5), r = p.rond ?? 0, creux = vers(c, p.dos + 90, r * 2);
  const membre = (o, m, l1, l2, loin) => [trait([o, m.pli], `j-peau${loin}`, l1), trait([m.pli, m.bout], `j-peau${loin}`, l2)];
  const jambe = (j, pointe, loin) => j && [membre(p.hanche, j, 11.5, 8.5, loin), trait([j.bout, vers(j.bout, pointe, TAILLE.pied)], `j-chaussure${loin}`, 7.5), trait([p.hanche, milieu(p.hanche, j.pli, 0.68)], `j-short${loin}`, 15)];
  const bras = (b, loin) => b && [membre(s.e, b, 8.5, 6.8, loin), trait([s.e, milieu(s.e, b.pli, 0.35)], `j-maillot${loin}`, 10.5)];
  const [tx, ty] = s.tete, R = 9, face = (p.dos + (p.tete ?? 0) - 90) * -1; // les cheveux suivent la tête, même allongée
  return h('g', { class: 'joueur' }, p.main2 && bras(s.bras2, ' loin'), p.pied2 && jambe(s.jambe2, p.pointe2 ?? p.pointe ?? 0, ' loin'), !p.brasDevant && p.brasDerriere && bras(s.bras, ''), jambe(s.jambe, p.pointe ?? 0, ''),
    trait([s.e, milieu(s.e, s.tete, 0.6)], 'j-peau', 7), h('path', { class: 'j-maillot', 'stroke-width': 17, d: `M${p.hanche.map(n).join(' ')}Q${creux.map(n).join(' ')} ${milieu(p.hanche, s.e, 0.93).map(n).join(' ')}` }),
    h('g', { transform: `translate(${n(tx)} ${n(ty)}) rotate(${n(face)})${p.sens === -1 ? ' scale(-1 1)' : ''}` }, h('circle', { class: 'j-tete', cx: 0, cy: 0, r: R }), h('path', { class: 'j-cheveux', d: 'M-9 4A9 9 0 0 1 7.6-4.6Q1-3-2.4 1Z' })),
    !p.brasDerriere && bras(s.bras, ''));
}
const entre = (a, b, t) => (Array.isArray(a) ? a.map((x, i) => entre(x, b[i], t)) : typeof a === 'number' ? a + (b - a) * t : a);
const melange = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, k in b ? entre(a[k], b[k], t) : a[k]]));
// La même pose, décalée : le dessin de droite reprend souvent celle de gauche.
const plusLoin = (p, dx, dy = 0) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) ? [v[0] + dx, v[1] + dy] : v]));

// ---- Le matériel ----
const disque = ([x, y], r = 15) => h('g', {}, h('circle', { class: 't-disque', cx: n(x), cy: n(y), r }), h('circle', { class: 'm-disque-trou', cx: n(x), cy: n(y), r: r * 0.55 }), h('circle', { class: 't-trou', cx: n(x), cy: n(y), r: 2.6 }));
const haltere = ([x, y]) => h('g', {}, h('circle', { class: 't-disque', cx: n(x), cy: n(y), r: 8 }), h('circle', { class: 't-trou', cx: n(x), cy: n(y), r: 2.4 }));
const banc = (x, y, l) => [h('rect', { class: 'm-siege', x, y, width: l, height: 8, rx: 3.5 }), ligne([[x + 10, y + 8], [x + 10, SOL + 1]], 'm-cadre'), ligne([[x + l - 10, y + 8], [x + l - 10, SOL + 1]], 'm-cadre')];
const cable = (a, b) => ligne([a, b], 'm-cable');
const terre = (x) => ligne([[x + 8, SOL + 3], [x + 164, SOL + 3]], 't-sol');
const PIED = SOL - 4;

// ---- Les gestes : bas et haut (on va de l'un à l'autre), rate (l'erreur), et le matériel autour ----
// Tout est écrit pour le cadre de gauche, large de 172. avant : derrière la personne. apres : devant.
const G = {
  squat: { bas: { hanche: [68, 132], dos: 58, tete: 14, main: [84, 100], coude: 1, pied: [92, PIED], genou: -1 }, haut: { hanche: [84, 110.4], dos: 84, tete: 4, main: [84, 78], coude: 1, pied: [90, PIED] },
    apres: (p) => disque(barreDos(p)), rate: { hanche: [66, 134], dos: 36, rond: 9, tete: 2, main: [92, 114], coude: 1, pied: [94, PIED - 5], genou: -1, pointe: -28 }, mots: ['dos droit', 'dos rond'] },
  'squat-saute': { zoom: 1.1, bas: { hanche: [72, 130], dos: 56, tete: 14, main: [58, 118], coude: -1, pied: [90, PIED], genou: -1 }, haut: { hanche: [88, 92], dos: 87, main: [96, 26], coude: 1, pied: [88, 146], pointe: -58 },
    rate: { hanche: [88, 110.4], dos: 84, main: [102, 86], coude: 1, pied: [90, PIED], genou: -1 }, mots: ['atterris en pliant', 'jambes raides'] },
  'souleve-de-terre': { bas: { hanche: [58, 124], dos: 38, tete: 14, main: [92, 138], coude: 1, pied: [84, PIED], genou: -1 }, haut: { hanche: [84, 110.4], dos: 88, main: [90, 114], coude: 1, pied: [84, PIED], genou: -1 },
    apres: (p) => disque(p.main, 21), rate: { hanche: [56, 116], dos: 20, rond: 11, tete: -8, main: [96, 138], coude: 1, pied: [82, PIED], genou: -1 }, mots: ['dos plat', 'dos rond'] },
  'trap-bar': { bas: { hanche: [64, 128], dos: 52, tete: 10, main: [84, 136], coude: 1, pied: [86, PIED], genou: -1 }, haut: { hanche: [84, 110.4], dos: 88, main: [85, 114], coude: 1, pied: [84, PIED], genou: -1 },
    apres: (p) => disque(p.main, 21), rate: { hanche: [58, 113], dos: 14, rond: 9, tete: 6, main: [88, 137], coude: 1, pied: [80, PIED], genou: -1 }, mots: ['pousse avec les jambes', 'fesses trop hautes'] },
  'souleve-roumain': { bas: { hanche: [56, 114], dos: 18, tete: 6, main: [92, 136], coude: 1, pied: [80, PIED], genou: -1 }, haut: { hanche: [82, 110.4], dos: 88, main: [88, 114], coude: 1, pied: [82, PIED], genou: -1 },
    apres: (p) => disque(p.main, 17), rate: { hanche: [60, 116], dos: 18, rond: 11, tete: -8, main: [116, 132], coude: 1, pied: [78, PIED], genou: -1 }, mots: ['recule les fesses', 'barre trop loin'] },
  presse: { zoom: 1.04, bas: { hanche: [58, 138], dos: 138, tete: -8, main: [52, 142], coude: -1, pied: [90, 104], genou: -1, pointe: 52 }, haut: { hanche: [58, 138], dos: 138, tete: -8, main: [52, 142], coude: -1, pied: [102, 96], genou: -1, pointe: 52 },
    avant: () => [ligne([[72, 154], [22, 108]], 'm-dossier'), ligne([[52, 152], [44, SOL + 1]], 'm-cadre'), ligne([[74, 158], [150, 88]], 'm-cadre')], apres: (p) => plateau(p),
    rate: { hanche: [62, 128], dos: 146, rond: -6, tete: -8, main: [52, 142], coude: -1, pied: [80, 98], genou: -1, pointe: 52 }, mots: ['bas du dos collé', 'fesses décollées'] },
  'hip-thrust': { zoom: 1.12, fin: 'haut', bas: { hanche: [84, 150], dos: 142, tete: -30, main: [80, 136], coude: 1, pied: [128, PIED], genou: -1 }, haut: { hanche: [88, 128], dos: 176, tete: -20, main: [86, 116], coude: 1, pied: [126, PIED], genou: -1 },
    avant: () => banc(12, 134, 50), apres: (p) => disque([p.hanche[0] + 2, p.hanche[1] - 11], 14), rate: { hanche: [88, 114], dos: 196, rond: -7, tete: -14, main: [84, 104], coude: 1, pied: [124, PIED], genou: -1 }, mots: ['corps bien aligné', 'dos cambré'] },
  mollets: { fin: 'haut', bas: { hanche: [84, 110.4], dos: 89, main: [87, 116], coude: 1, pied: [84, 162], genou: -1, pointe: 12 }, haut: { hanche: [90, 97], dos: 89, main: [93, 101], coude: 1, pied: [88, 146], genou: -1, pointe: -50 },
    avant: () => h('rect', { class: 'm-siege', x: 86, y: 159, width: 34, height: 11, rx: 2 }), apres: (p) => haltere(p.main), rate: { hanche: [87, 108], dos: 89, main: [90, 112], coude: 1, pied: [86, 157], genou: -1, pointe: -8 }, mots: ['tout en haut', 'petit mouvement'] },
  fentes: { bas: { hanche: [82, 136], dos: 88, main: [84, 138], coude: 1, pied: [108, PIED], genou: -1, pied2: [40, 158], pointe2: -62, main2: [80, 138] }, haut: { hanche: [78, 114], dos: 88, main: [80, 116], coude: 1, pied: [106, PIED], genou: -1, pied2: [44, 158], pointe2: -58, main2: [76, 116] },
    apres: (p) => haltere(p.main), rate: { hanche: [76, 134], dos: 44, rond: 5, tete: 6, main: [102, 140], coude: 1, pied: [104, PIED], genou: -1, pied2: [36, 158], pointe2: -62, main2: [98, 140] }, mots: ['buste droit', 'buste penché'] },
  'squat-bulgare': { zoom: 1.12, bas: { hanche: [84, 134], dos: 80, main: [88, 136], coude: 1, pied: [108, PIED], genou: -1, pied2: [36, 128], genou2: -1, pointe2: 200, main2: [84, 136] }, haut: { hanche: [90, 113], dos: 86, main: [93, 115], coude: 1, pied: [104, PIED], genou: -1, pied2: [40, 128], genou2: -1, pointe2: 200, main2: [89, 115] },
    avant: () => banc(12, 133, 42), apres: (p) => haltere(p.main), rate: { hanche: [84, 132], dos: 66, rond: 4, main: [98, 136], coude: 1, pied: [86, PIED - 7], genou: -1, pointe: -34, pied2: [36, 128], genou2: -1, pointe2: 200, main2: [94, 136] }, mots: ['pied loin du banc', 'pied trop près'] },
  'developpe-couche': { bas: { hanche: [88, 118], dos: 180, tete: 0, main: [58, 103], coude: 1, pied: [120, PIED], genou: -1 }, haut: { hanche: [88, 118], dos: 180, tete: 0, main: [54, 82], coude: 1, pied: [120, PIED], genou: -1 },
    avant: () => banc(24, 128, 78), apres: (p) => disque(p.main), rate: { hanche: [88, 118], dos: 180, tete: 0, main: [38, 100], coude: 1, pied: [130, 118], genou: -1, pointe: 40 }, mots: ['milieu du torse', 'vers le cou'] },
  'developpe-halteres': { bas: { hanche: [88, 118], dos: 180, tete: 0, main: [60, 103], coude: 1, pied: [120, PIED], genou: -1 }, haut: { hanche: [88, 118], dos: 180, tete: 0, main: [54, 82], coude: 1, pied: [120, PIED], genou: -1 },
    avant: () => banc(24, 128, 78), apres: (p) => haltere(p.main), rate: { hanche: [88, 113], dos: 189, rond: -8, tete: -4, main: [56, 98], coude: 1, pied: [118, PIED], genou: -1 }, mots: ['dos posé', 'dos cambré'] },
  'developpe-militaire': { zoom: 1.14, fin: 'haut', bas: { hanche: [84, 110.4], dos: 90, main: [94, 78], coude: 1, pied: [84, PIED], genou: -1 }, haut: { hanche: [84, 110.4], dos: 90, main: [86, 41], coude: 1, pied: [84, PIED], genou: -1 },
    apres: (p) => disque(p.main, 14), rate: { hanche: [92, 110.4], dos: 116, rond: -9, tete: -14, main: [86, 46], coude: 1, pied: [84, PIED], genou: -1 }, mots: ['corps droit', 'dos creusé'] },
  rowing: { fin: 'haut', bas: { hanche: [56, 116], dos: 28, tete: 8, main: [90, 133], coude: 1, pied: [76, PIED], genou: -1 }, haut: { hanche: [56, 116], dos: 28, tete: 8, main: [72, 118], coude: 1, pied: [76, PIED], genou: -1 },
    apres: (p) => disque(p.main, 15), rate: { hanche: [56, 116], dos: 26, rond: 12, tete: -10, main: [84, 124], coude: 1, pied: [76, PIED], genou: -1 }, mots: ['dos plat', 'dos rond'] },
  tirage: { zoom: 1.06, fin: 'haut', bas: { hanche: [74, 130], dos: 92, main: [88, 58], coude: -1, pied: [100, PIED], genou: -1 }, haut: { hanche: [74, 130], dos: 98, main: [84, 88], coude: 1, pied: [100, PIED], genou: -1 }, // en haut du mouvement, la barre est en bas
    avant: (p) => [banc(52, 140, 46), ligne([[140, SOL + 1], [140, 16], [84, 16]], 'm-cadre'), cable([88, 18], p.main)], apres: (p) => barreCourte(p.main), rate: { hanche: [74, 130], dos: 74, tete: -20, main: [68, 84], coude: 1, pied: [100, PIED], genou: -1 }, mots: ['haut du torse', 'derrière la nuque'] },
  curl: { fin: 'haut', bas: { hanche: [84, 110.4], dos: 90, main: [92, 113], coude: 1, pied: [84, PIED], genou: -1 }, haut: { hanche: [84, 110.4], dos: 90, main: [97, 82], coude: 1, pied: [84, PIED], genou: -1 },
    apres: (p) => haltere(p.main), rate: { hanche: [92, 110.4], dos: 112, rond: -6, tete: -10, main: [100, 88], coude: 1, pied: [84, PIED], genou: -1 }, mots: ['coudes collés', 'élan avec le dos'] },
  triceps: { zoom: 1.06, fin: 'haut', bas: { hanche: [78, 110.4], dos: 82, tete: 4, main: [101, 86], coude: 1, pied: [78, PIED], genou: -1 }, haut: { hanche: [78, 110.4], dos: 82, tete: 4, main: [92, 111], coude: 1, pied: [78, PIED], genou: -1 },
    avant: (p) => [ligne([[142, SOL + 1], [142, 16], [104, 16]], 'm-cadre'), cable([106, 18], p.main)], apres: (p) => barreCourte(p.main), rate: { hanche: [74, 114], dos: 64, rond: 5, main: [118, 100], coude: -1, pied: [78, PIED], genou: -1 }, mots: ['coudes fixes', 'les coudes partent'] },
  pompes: { bas: { hanche: [80, 151], dos: 6, tete: 8, main: [110, PIED], coude: 1, pied: [29, 158], genou: -1, pointe: -72 }, haut: { hanche: [79, 141], dos: 19, tete: 2, main: [114, PIED], coude: 1, pied: [29, 158], genou: -1, pointe: -72 },
    rate: { hanche: [77, 156], dos: 38, rond: -6, tete: 12, main: [110, PIED], coude: 1, pied: [27, 157], genou: 1, pointe: -72 }, mots: ['corps bien droit', 'le bassin tombe'] },
  tractions: { zoom: 1.1, bas: { hanche: [86, 102], dos: 90, main: [88, 33], coude: 1, pied: [78, 152], genou: -1, pointe: -50 }, haut: { hanche: [84, 82], dos: 96, main: [90, 32], coude: 1, pied: [74, 130], genou: -1, pointe: -50 },
    avant: () => [ligne([[40, 30], [140, 30]], 't-barre'), ligne([[40, 30], [40, SOL + 1]], 'm-cadre'), ligne([[140, 30], [140, SOL + 1]], 'm-cadre')], rate: { hanche: [74, 84], dos: 78, tete: 6, main: [90, 32], coude: 1, pied: [104, 122], genou: -1, pointe: 10 }, mots: ['bras tendus en bas', 'élan avec les jambes'] },
  dips: { bas: { hanche: [78, 124], dos: 78, main: [88, 110], coude: 1, pied: [58, 150], genou: -1, pointe: -110 }, haut: { hanche: [82, 106], dos: 84, main: [88, 107], coude: 1, pied: [62, 146], genou: -1, pointe: -110 },
    avant: () => [ligne([[52, 111], [128, 111]], 'm-barre-large'), ligne([[60, 111], [60, SOL + 1]], 'm-cadre'), ligne([[120, 111], [120, SOL + 1]], 'm-cadre')], rate: { hanche: [70, 138], dos: 68, tete: -8, main: [90, 108], coude: 1, pied: [44, 148], genou: -1, pointe: -110 }, mots: ['coudes à angle droit', 'trop bas'] },
  abdos: { fin: 'haut', bas: { hanche: [78, 160], dos: 176, tete: -10, main: [38, 143], coude: -1, pied: [116, PIED], genou: -1 }, haut: { hanche: [78, 160], dos: 142, rond: 7, tete: -22, main: [54, 122], coude: -1, pied: [116, PIED], genou: -1 },
    rate: { hanche: [78, 160], dos: 158, rond: 3, tete: -66, main: [48, 122], coude: -1, pied: [116, PIED], genou: -1 }, mots: ['enroule doucement', 'tire sur la nuque'] },
  gainage: { bas: { hanche: [80, 150], dos: 7, tete: 4, main: [133, PIED], coude: 1, pied: [28, 158], genou: -1, pointe: -72 }, haut: { hanche: [80, 149], dos: 8, tete: 4, main: [133, PIED], coude: 1, pied: [28, 158], genou: -1, pointe: -72 },
    rate: { hanche: [78, 159], dos: 23, rond: -6, tete: 8, main: [129, PIED], coude: 1, pied: [26, 158], genou: 1, pointe: -72 }, mots: ['corps aligné', 'le bassin tombe'] },
  'releves-jambes': { bas: { hanche: [84, 160], dos: 180, tete: -4, main: [82, 164], coude: -1, pied: [136, 152], genou: -1, pointe: 40 }, haut: { hanche: [84, 160], dos: 180, tete: -4, main: [82, 164], coude: -1, pied: [90, 108], genou: -1, pointe: 90 },
    rate: { hanche: [84, 156], dos: 184, rond: -12, tete: -4, main: [82, 164], coude: -1, pied: [136, 146], genou: -1, pointe: 40 }, mots: ['bas du dos plaqué', 'le dos se creuse'] },
};
const barreDos = (p) => { const e = vers(p.hanche, p.dos, TAILLE.dos); return [e[0] - 5, e[1] - 1]; };
const barreCourte = ([x, y]) => h('g', {}, h('circle', { class: 't-disque', cx: n(x), cy: n(y), r: 5 }), h('circle', { class: 't-trou', cx: n(x), cy: n(y), r: 2 }));
const plateau = (p) => { const [x, y] = vers(p.pied, 0, 8), a = [x - 14, y - 16], b = [x + 14, y + 12]; return [ligne([a, b], 'm-plateau'), disque([x + 15, y - 14], 13)]; };

// De face, pour les élévations latérales : angle = la hauteur des bras.
function deFace(x, angle) {
  const y = 84, bras = [-1, 1].map((s) => { const o = [x + s * 17, y + 2], c = [o[0] + s * Math.cos(angle * RAD) * 19, o[1] - Math.sin(angle * RAD) * 19], a = angle - 8, m = [c[0] + s * Math.cos(a * RAD) * 18, c[1] - Math.sin(a * RAD) * 18]; return [trait([o, c], 'j-peau', 8.5), trait([c, m], 'j-peau', 6.8), trait([o, milieu(o, c, 0.35)], 'j-maillot', 10.5), haltere(m)]; });
  return h('g', { class: 'joueur' }, [-1, 1].map((s) => [trait([[x + s * 7, y + 40], [x + s * 9, y + 78]], 'j-peau', 9), trait([[x + s * 9, y + 81], [x + s * 13, y + 82]], 'j-chaussure', 7.5)]), trait([[x, y], [x, y - 12]], 'j-peau', 8), h('path', { class: 'j-maillot plein', d: `M${x - 20} ${y - 3}Q${x} ${y - 9} ${x + 20} ${y - 3}L${x + 13} ${y + 34}H${x - 13}Z` }), h('path', { class: 'j-short plein', d: `M${x - 14} ${y + 33}H${x + 14}L${x + 16} ${y + 56}H${x + 2}L${x} ${y + 46}L${x - 2} ${y + 56}H${x - 16}Z` }),
    h('circle', { class: 'j-tete', cx: x, cy: y - 23, r: 10 }), h('path', { class: 'j-cheveux', d: `M${x - 10} ${y - 22}A10 10 0 0 1 ${x + 10} ${y - 22}Q${x + 5} ${y - 28} ${x} ${y - 27}Q${x - 5} ${y - 28} ${x - 10} ${y - 22}Z` }), bras);
}

function cote(g, p, dx) {
  const q = plusLoin(p, dx), decale = (x) => x && h('g', { transform: `translate(${dx} 0)` }, x);
  const z = g.zoom ?? 1.24, cx = dx + 84, sol = SOL + 3; // agrandi autour du point au sol, au milieu du cadre
  return [terre(dx), h('g', { transform: `translate(${n(cx * (1 - z))} ${n(sol * (1 - z))}) scale(${z})` }, g.avant && decale(g.avant(p)), athlete(q), g.apres && decale(g.apres(p)))];
}
const doux = (t) => (1 - Math.cos(Math.PI * t)) / 2;
// t : 0 au début, 1 à la fin de l'animation. Le bon geste fait trois allers-retours et finit en bas, la position la plus utile à regarder.
function scene(id, t) {
  const part = doux((t * 6) % 2 > 1 ? 2 - ((t * 6) % 2) : (t * 6) % 2);
  const mots = id === 'elevations' ? ['à hauteur des épaules', 'bien plus haut'] : G[id].mots;
  const haut = [texte(86, 192, mots[0]), texte(270, 192, mots[1]), bon(18, 18), faux(202, 18), ligne([[180, 14], [180, 180]], 'm-milieu')];
  if (id === 'elevations') return [terre(0), terre(184), deFace(86, t === 1 ? 0 : -78 + 78 * part), deFace(270, 40), haut];
  const g = G[id];
  return [cote(g, melange(g.bas, g.haut, t === 1 ? Number(g.fin === 'haut') : part), 0), cote(g, g.rate, 184), haut];
}
export const DESSINS_MUSCU = [...Object.keys(G), 'elevations'];
export const motsMuscu = (id) => (id === 'elevations' ? ['à hauteur des épaules', 'bien plus haut'] : G[id].mots);
export const POSES_MUSCU = G;
export const dessinMuscu = (id, titre) => h('svg', { class: 'dessin-test dessin-muscu', viewBox: '0 0 360 200', role: 'img', 'aria-label': titre }, scene(id, 1));
let numero = 0;
export function animerMuscu(svg, id, temps = 6600) {
  const moi = numero += 1, debut = performance.now();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const image = (maintenant) => {
    if (moi !== numero || !svg.isConnected) return;
    const t = Math.min(1, Math.max(0, (maintenant - debut) / temps));
    svg.replaceChildren(...scene(id, t).flat(9).filter(Boolean));
    if (t < 1) requestAnimationFrame(image);
  };
  requestAnimationFrame(image);
}
