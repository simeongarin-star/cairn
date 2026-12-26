// Le décor animé de la bienvenue. Le jour se lève, le cairn se monte pierre par pierre (une par rang),
// puis un sentier grimpe jusqu'au sommet et un drapeau s'y plante. En thème sombre, c'est la nuit.
// Le dessin est prévu pour un cadre de 375 × 420 ; les montagnes débordent pour remplir les grands écrans.
import { h } from './dom.js';
import { RANGS } from '../config/seuils.js';

const BORD = 1900; // jusqu'où le décor déborde de chaque côté
const g = (classe, ...enfants) => h('g', { class: classe }, ...enfants);

// ---- Montagnes ----
// Prolonge une ligne de crête à gauche et à droite avec des sommets « au hasard », toujours les mêmes.
function prolonger(centre, graine) {
  let n = graine;
  const hasard = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  const hauteurs = centre.map((p) => p[1]), haut = Math.min(...hauteurs) + 20, bas = Math.max(...hauteurs);
  const cote = (sens, [x0]) => {
    const points = [];
    for (let x = x0, creux = false; Math.abs(x) < BORD; creux = !creux) {
      x += sens * (36 + hasard() * 44);
      points.push([Math.round(x), Math.round(creux ? bas - hasard() * 22 : haut + hasard() * (bas - haut) * 0.6)]);
    }
    return points;
  };
  return [...cote(-1, centre[0]).reverse(), ...centre, ...cote(1, centre.at(-1))];
}
function chaine(classe, centre, graine) {
  const crete = prolonger(centre, graine);
  // Le côté droit de chaque sommet est à l'ombre : c'est ce qui donne du relief.
  const ombres = crete.flatMap(([x, y], i) => {
    const avant = crete[i - 1], apres = crete[i + 1];
    if (!avant || !apres || avant[1] <= y || apres[1] <= y) return [];
    const l = apres[0] - x, d = apres[1] - y;
    return `M${x} ${y}L${apres[0]} ${apres[1]}L${x + l * 0.45} ${y + d * 1.25}L${x + l * 0.12} ${y + d * 0.8}L${x + l * 0.2} ${y + d * 0.42}Z`;
  });
  return [h('path', { class: classe, d: `M${crete.map((p) => p.join(' ')).join('L')}V440H${-BORD - 90}Z` }), h('path', { class: 'scene-ombre', d: ombres.join('') })];
}
const sapin = ([x, y, t]) => `M${x} ${y - 30 * t}l${6 * t} ${11 * t}h${-3 * t}l${6 * t} ${10 * t}h${-3 * t}l${6 * t} ${11 * t}h${-24 * t}l${6 * t} ${-11 * t}h${-3 * t}l${6 * t} ${-10 * t}h${-3 * t}Z`;
const SAPINS = [[-8, 338, 0.9], [12, 340, 1.25], [30, 342, 0.8], [172, 350, 0.7], [186, 351, 1], [344, 340, 1.1], [364, 336, 1.45], [388, 334, 1]];
const foret = (debut, fin) => Array.from({ length: Math.floor((fin - debut) / 31) }, (_, i) => [debut + i * 31 + (i * 17) % 13, 344 + (i * 7) % 9, 0.7 + ((i * 13) % 8) / 10]);

const SENTIER = 'M150 348C120 332 60 322 62 302C64 284 138 288 136 266C134 248 70 254 74 234C78 216 118 222 116 202C114 188 84 190 86 172C88 156 102 154 98 138L94 114';
const oiseau = (x, y, t) => h('path', { class: 'oiseau', d: `M${x} ${y}q${5 * t} ${-5 * t} ${8 * t} 0q${3 * t} ${-5 * t} ${8 * t} 0` });
const nuage = (x, y, t) => `M${x} ${y}h${88 * t}a${9 * t} ${9 * t} 0 0 0 ${-4 * t} ${-17 * t}a${17 * t} ${17 * t} 0 0 0 ${-31 * t} ${-7 * t}a${12 * t} ${12 * t} 0 0 0 ${-22 * t} ${5 * t}a${10 * t} ${10 * t} 0 0 0 ${-31 * t} ${19 * t}Z`;

// ---- Cairn ----
// Deux pierres du logo, centrées sur 0. Chaque pierre du cairn est l'une d'elles, étirée ou retournée.
const FORMES = [
  'M58 -2C58.3 3.4 55.8 11.1 46.3 14.9C36.7 18.8 15.3 20.7 0.7 21C-13.8 21.3 -31.4 19.7 -41.2 16.6C-51 13.4 -57 7.3 -58 2C-58.9 -3.3 -56.2 -11.3 -46.7 -15.1C-37.2 -18.9 -15.9 -20.1 -0.7 -20.6C14.4 -21 34.5 -20.9 44.2 -17.8C54 -14.7 57.6 -7.5 58 -2Z',
  'M40.9 3C40.6 7.5 35.8 13.2 28.8 16C21.8 18.7 9 19.9 -1.4 19.4C-11.8 18.9 -27 16.6 -33.6 12.9C-40.2 9.2 -41.6 2.1 -40.9 -2.8C-40.2 -7.6 -36.4 -13.3 -29.4 -16.1C-22.3 -18.9 -8.6 -20.2 1.4 -19.4C11.3 -18.7 23.8 -15.2 30.4 -11.5C37 -7.8 41.2 -1.6 40.9 3Z',
];
// [forme, largeur, hauteur, décalage, sens], de la pierre du bas à celle du haut
const PIERRES = [[0, 1.3, 1.14, 0, 1], [1, 1.58, 1.1, 6, -1], [0, 0.98, 0.98, -4, -1], [1, 1.16, 0.96, 4, 1], [0, 0.68, 0.86, -3, 1], [1, 0.76, 0.8, 2, -1]];
const [CAIRN_X, SOL] = [262, 404];

function cairn(acquises = 6) {
  let bas = SOL;
  return PIERRES.map(([forme, l, haut, x, sens], i) => {
    const y = bas - 20 * haut;
    bas -= 40 * haut - 2.5; // posées l'une sur l'autre, sans vide
    return h('g', { class: i < acquises ? null : 'pas-encore', transform: `translate(${CAIRN_X + x} ${y.toFixed(1)})` }, g('pierre',
      h('path', { class: 'pierre-ombre', d: FORMES[forme], transform: `scale(${l * sens} ${haut})` }),
      h('path', { class: 'pierre-jour', d: FORMES[forme], transform: `translate(-2 ${-3.5 * haut}) scale(${l * sens * 0.94} ${haut * 0.78})` }),
      h('text', { x: -2, y: 2, 'text-anchor': 'middle' }, RANGS[i])));
  });
}

export function decor() {
  // Un plan par distance : plus il est proche, plus il bouge.
  const plan = (distance, ...enfants) => { const p = g('plan', g('entree', ...enfants)); p.dataset.distance = distance; return p; };
  const svg = h('svg', { class: 'scene-decor', viewBox: '0 0 375 420', preserveAspectRatio: 'xMidYMax meet', role: 'img', 'aria-label': 'Un cairn de six pierres, du rang E en bas au rang S en haut, devant des montagnes' },
    plan(1, g('etoiles', ...Array.from({ length: 90 }, (_, i) => h('circle', { cx: Math.round(((i * 0.7549) % 1) * 1800 - 710), cy: Math.round(((i * 0.5698) % 1) * 350 - 240), r: 0.6 + (i % 4) * 0.25 }))),
      g('astre', h('circle', { class: 'halo', cx: 196, cy: 84, r: 64 }), h('circle', { class: 'halo', cx: 196, cy: 84, r: 44 }), h('circle', { class: 'scene-astre', cx: 196, cy: 84, r: 27 }))),
    plan(2, h('path', { class: 'nuages', d: [[-330, 40, 1.1], [-90, 96, 0.8], [18, 34, 0.75], [282, 66, 0.9], [520, 30, 1.2], [760, 92, 0.9]].map((n) => nuage(...n)).join('') })),
    plan(3, chaine('scene-loin', [[-60, 200], [-5, 152], [40, 198], [140, 176], [205, 124], [250, 168], [304, 106], [352, 162], [430, 132]], 11)),
    plan(5, chaine('scene-loin-2', [[-60, 262], [0, 206], [50, 252], [165, 234], [212, 188], [262, 238], [328, 172], [385, 228], [440, 200]], 29)),
    g('vol', oiseau(0, 60, 1), oiseau(20, 71, 0.8), oiseau(-20, 74, 0.7)),
    plan(9, chaine('scene-milieu', [[-60, 330], [30, 222], [52, 205], [94, 112], [128, 178], [146, 190], [190, 270], [240, 302], [300, 258], [360, 304], [440, 262]], 53),
      h('path', { class: 'neige', d: 'M94 112L108 139L103 149L97 141L89 155L84 143L77 150Z' }),
      h('path', { class: 'sentier', d: SENTIER, pathLength: 1 }),
      g('drapeau', h('path', { class: 'mat', d: 'M94 114V84' }), h('path', { class: 'toile', d: 'M94 84Q101 80 107 84T119 84L115 90L119 96Q112 100 106 96T94 96Z' })),
      h('circle', { class: 'marcheur', r: 5 })),
    plan(14, h('path', { class: 'scene-colline', d: `M${-BORD} 346H-60C10 326 60 338 130 350C200 360 260 350 320 338C380 328 420 332 470 342H${BORD}V445H${-BORD}Z` }),
      h('path', { class: 'scene-colline', d: [...foret(-1500, -30), ...SAPINS, ...foret(420, 1800)].map(sapin).join('') })),
    plan(20, h('path', { class: 'scene-pres', d: `M${-BORD} 384H-40C40 372 110 392 190 390C270 388 330 372 415 380H${BORD}V460H${-BORD}Z` }),
      h('ellipse', { class: 'cairn-ombre', cx: CAIRN_X, cy: SOL - 2, rx: 88, ry: 7 }),
      ...cairn(),
      g('poussieres', ...[-80, -66, -50, 50, 66, 80].map((x) => h('circle', { cx: CAIRN_X + x, cy: SOL - 4, r: 4 })))));
  return svg;
}

// Le même paysage, calme, pour le profil : une pierre posée par rang atteint, les autres attendent.
export function panorama(acquises, cadre = '0 80 375 380') {
  const etoile = (_, i) => h('circle', { cx: Math.round(((i * 0.7549) % 1) * 1800 - 710), cy: Math.round(((i * 0.5698) % 1) * 200 + 30), r: 0.6 + (i % 4) * 0.25 });
  return h('svg', { class: 'panorama', viewBox: cadre, preserveAspectRatio: 'xMidYMax slice', role: 'img', 'aria-label': acquises ? `Ton cairn : ${acquises} pierre${acquises > 1 ? 's' : ''} sur 6` : 'Ton cairn n’a pas encore de pierre' },
    g('etoiles', ...Array.from({ length: 90 }, etoile)), h('path', { class: 'nuages', d: nuage(-260, 100, 1) + nuage(470, 130, 0.9) }),
    h('g', { transform: 'translate(0 128)' }, ...chaine('scene-loin', [[-60, 200], [-5, 172], [40, 204], [100, 178], [150, 206], [205, 144], [250, 178], [304, 126], [352, 172], [430, 142]], 11)),
    h('g', { transform: 'translate(0 100)' }, ...chaine('scene-loin-2', [[-60, 262], [0, 226], [50, 256], [120, 236], [165, 250], [212, 208], [262, 246], [328, 192], [385, 238], [440, 210]], 29)),
    h('path', { class: 'scene-colline', d: `M${-BORD} 346H-60C10 326 60 338 130 350C200 360 260 350 320 338C380 328 420 332 470 342H${BORD}V445H${-BORD}Z` }),
    h('path', { class: 'scene-colline', d: [...foret(-1500, -30), ...SAPINS, ...foret(420, 1800)].map(sapin).join('') }),
    h('path', { class: 'scene-pres', d: `M${-BORD} 384H-40C40 372 110 392 190 390C270 388 330 372 415 380H${BORD}V900H${-BORD}Z` }),
    h('ellipse', { class: 'cairn-ombre', cx: CAIRN_X, cy: SOL - 2, rx: 88, ry: 7 }), g('pierres', ...cairn(acquises)));
}

// ---- Animation ----
const FREIN = 'cubic-bezier(0.16, 1, 0.3, 1)', CHUTE = 'cubic-bezier(0.5, 0, 0.9, 0.55)';
const DEPARTS = [650, 1010, 1340, 1640, 1920, 2330]; // de plus en plus vite, puis une pause avant le rang S
const POSE = 340; // durée de la chute
const immobile = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let dejaJouee = false;

// Quand une pierre se pose, celles du dessous encaissent le choc, de moins en moins fort vers le bas.
function choc(pierres, i, quand, force = 1) {
  for (let j = i - 1; j >= 0; j--) {
    const f = force * 0.72 ** (i - 1 - j), sens = j % 2 ? 1 : -1;
    pierres[j].animate([{ transform: 'none' }, { transform: `translateY(${1.6 * f}px) rotate(${0.9 * f * sens}deg) scale(${1 + 0.025 * f}, ${1 - 0.05 * f})`, offset: 0.2 },
      { transform: `translateY(${-0.8 * f}px) rotate(${-0.5 * f * sens}deg)`, offset: 0.5 }, { transform: 'none' }], { duration: 420, delay: quand + (i - 1 - j) * 26, easing: 'ease-out', composite: 'add' });
  }
}

const tomber = (p, i, quand, chute) => {
  const r = (i % 2 ? -1 : 1) * (10 + i * 2);
  p.animate([
    { transform: `translateY(${-chute}px) rotate(${r}deg)`, opacity: 0, easing: CHUTE }, { opacity: 1, offset: 0.12 },
    { transform: `rotate(${r * 0.3}deg)`, offset: 0.45, easing: 'ease-out' }, { transform: 'translateY(2px) scale(1.07, 0.84)', offset: 0.54, easing: 'ease-out' },
    { transform: `translateY(-5px) rotate(${-r * 0.22}deg) scale(0.985, 1.04)`, offset: 0.7, easing: 'ease-in' }, { transform: `rotate(${r * 0.08}deg) scale(1.02, 0.96)`, offset: 0.84, easing: 'ease-out' }, { transform: 'none', opacity: 1 },
  ], { duration: POSE / 0.45, delay: quand, fill: 'backwards' });
};
// Pose les nouvelles pierres d'un rang, une par une, puis montre le texte. Renvoie quand la dernière touche les autres.
export function poserPierres(boite, nouvelles) {
  if (immobile()) return 0;
  const pierres = [...boite.querySelectorAll('.pierre')], fin = 500 + (nouvelles.length - 1) * 420;
  nouvelles.forEach((i, k) => { const quand = 500 + k * 420; tomber(pierres[i], i, quand, 330); choc(pierres, i, quand + POSE, 1.5); });
  [...boite.querySelector('.montee-texte').children].forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: fin + POSE + 160 + i * 90, easing: FREIN, fill: 'backwards' }));
  return fin + POSE;
}

// Lance l'ouverture (une seule fois), puis fait réagir le décor au doigt ou à la souris.
export function animerDecor(section) {
  if (immobile()) return;
  const tout = (s) => [...section.querySelectorAll(s)], un = (s) => section.querySelector(s);
  const pierres = tout('.pierre');
  if (!dejaJouee) { dejaJouee = true; ouverture(tout, un, pierres); }

  pierres.forEach((p, i) => p.addEventListener('click', () => {
    if (p.getAnimations().length) return;
    p.animate([{ transform: 'none', easing: 'ease-out' }, { transform: `translateY(-16px) rotate(${i % 2 ? 7 : -7}deg)`, offset: 0.35, easing: 'ease-in' }, { transform: 'translateY(1px) scale(1.05, 0.9)', offset: 0.68 }, { transform: 'none' }], { duration: 520 });
    choc(pierres, i, 350);
  }));

  // Profondeur : les plans proches glissent plus que les lointains.
  const plans = tout('.plan').map((p) => [p, Number(p.dataset.distance)]);
  let but = 0, ici = 0, image = 0;
  const suivre = () => {
    ici += (but - ici) * 0.09;
    for (const [p, d] of plans) p.style.transform = `translateX(${(-ici * d).toFixed(2)}px)`;
    image = Math.abs(but - ici) > 0.002 && section.isConnected ? requestAnimationFrame(suivre) : 0;
  };
  const viser = (x) => { but = x; image ||= requestAnimationFrame(suivre); };
  section.addEventListener('pointermove', (e) => viser((e.clientX / innerWidth - 0.5) * 1.6));
  for (const fin of ['pointerleave', 'pointerup', 'pointercancel']) section.addEventListener(fin, () => viser(0));
}

function ouverture(tout, un, pierres) {
  const montrer = (e, images, options) => e?.animate(images, { fill: 'backwards', easing: FREIN, ...options });

  // 1. Le décor monte, chaque plan à sa vitesse, et l'astre se lève derrière les montagnes.
  tout('.plan').forEach((p) => montrer(p.firstChild, [{ transform: `translateY(${10 + Number(p.dataset.distance) * 8}px)` }, { transform: 'none' }], { duration: 1500 }));
  montrer(un('.astre'), [{ transform: 'translateY(150px)' }, { transform: 'none' }], { duration: 2600, delay: 100 });
  tout('.scene-texte > *').forEach((e, i) => montrer(e, [{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], { duration: 800, delay: 120 + i * 110 }));
  tout('.scene-actions > *').forEach((e, i) => montrer(e, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 300 + i * 90 }));

  // 2. Les pierres tombent, s'écrasent un peu, rebondissent et secouent celles du dessous.
  pierres.forEach((p, i) => {
    tomber(p, i, DEPARTS[i], 380 - i * 38); // toutes partent du même endroit, sous le texte
    choc(pierres, i, DEPARTS[i] + POSE, i === 5 ? 1.7 : 1);
  });
  montrer(un('.cairn-ombre'), [{ opacity: 0, transform: 'scale(0.3)' }, { opacity: 1, transform: 'none' }], { duration: POSE, delay: DEPARTS[0], easing: CHUTE });
  tout('.poussieres circle').forEach((c, i) => {
    const sens = i < 3 ? -1 : 1, loin = 12 + (i % 3) * 9;
    c.animate([{ opacity: 0.85, transform: 'scale(0.5)' }, { opacity: 0, transform: `translate(${sens * loin}px, ${-7 - (i % 2) * 7}px) scale(2)` }], { duration: 620, delay: DEPARTS[0] + POSE, easing: 'ease-out' });
  });

  // 3. Le sentier se dessine derrière un marcheur, puis le drapeau se plante au sommet.
  const depart = 1500, duree = 2100, sentier = un('.sentier'), longueur = sentier.getTotalLength(), pas = 48;
  sentier.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: duree, delay: depart, fill: 'backwards', easing: 'linear' });
  const chemin = Array.from({ length: pas + 1 }, (_, i) => { const p = sentier.getPointAtLength(longueur * i / pas); return { transform: `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)` }; });
  un('.marcheur').animate(chemin, { duration: duree, delay: depart });
  un('.marcheur').animate([{ opacity: 1 }, { opacity: 1, offset: 0.94 }, { opacity: 0 }], { duration: duree + 120, delay: depart });
  montrer(un('.mat'), [{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 260, delay: depart + duree, easing: 'cubic-bezier(0.3, 1.5, 0.6, 1)' });
  montrer(un('.toile'), [{ opacity: 0, transform: 'scaleX(0)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: depart + duree + 170, easing: 'cubic-bezier(0.3, 1.4, 0.6, 1)' });
}
