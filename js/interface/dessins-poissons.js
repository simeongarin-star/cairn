// Les poissons en dessins, faits pour Cairn. Chaque poisson est décrit par quelques nombres : la forme du corps, les nageoires, les taches.
// Tous regardent à gauche. u va de 0 (le museau) à 1 (le début de la queue).
import { h } from './dom.js';

const X0 = 24, L = 226, Y = 78, n = (x) => Math.round(x * 10) / 10, P = (pts) => pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L');
const base = { dos: 34, ventre: 34, pic: 0.42, nez: 0.75, nezBas: 0.75, pq: 11, museau: 0, bouche: 0, oeil: [0.1, -7], r: 5.5, teintes: ['gris', 'argent', 'ventre'], nageoires: 'gris', ecailles: 1 };
// d : dorsales, a : anales [début, fin, hauteur, arrière, courbe, épines]. v : ventrales, p : pectorale, q : queue [fourche, hauteur, arrondi].
const F = {
  ablette: { dos: 17, ventre: 21, pic: 0.45, pq: 6, bouche: -5, museau: -4, r: 6.5, teintes: ['vert', 'argent', 'blanc'], d: [[0.58, 0.69, 21, 0.35, -3]], a: [[0.64, 0.86, 17, 0.35, -5]], v: 0.47, q: [17, 27], nageoires: 'clair' },
  bar: { dos: 26, ventre: 24, pic: 0.38, nez: 0.8, pq: 10, bouche: 2, museau: 2, grande: 0.1, teintes: ['ardoise', 'argent', 'blanc'], d: [[0.36, 0.58, 24, 0.25, 0, 1], [0.62, 0.83, 21, 0.5, -3]], a: [[0.66, 0.81, 18, 0.45, -3]], v: 0.33, q: [15, 31], ligne: 1, ouie: 1 },
  barbeau: { dos: 23, ventre: 15, pic: 0.36, nez: 0.9, nezBas: 0.55, pq: 9, bouche: 9, museau: 7, oeil: [0.13, -8], teintes: ['bronze', 'or', 'creme'], d: [[0.42, 0.55, 28, 0.35, -4]], a: [[0.74, 0.82, 23, 0.7, 2]], v: 0.48, q: [16, 30], barbillons: [[0.02, 12, 4], [0.075, 14, 6]], nageoires: 'orange' },
  'black-bass': { dos: 35, ventre: 32, pic: 0.42, nez: 0.75, nezBas: 0.62, pq: 13, bouche: 1, museau: 1, grande: 0.17, teintes: ['olive', 'vert', 'blanc'], d: [[0.34, 0.6, 17, 0.35, 0, 1], [0.6, 0.83, 27, 0.75, 6]], a: [[0.66, 0.82, 22, 0.8, 5]], v: 0.34, q: [7, 31], bande: [0.17, 0.98, 1], nageoires: 'olive' },
  breme: { dos: 57, ventre: 43, pic: 0.42, nez: 0.95, nezBas: 0.95, pq: 10, bouche: 6, museau: 5, oeil: [0.1, -3], teintes: ['bronze', 'argent', 'ventre'], d: [[0.52, 0.65, 32, 0.3, -5]], a: [[0.61, 0.93, 28, 0.22, -11]], v: 0.4, q: [20, 38], nageoires: 'ardoise' },
  brochet: { dos: 21, ventre: 20, pic: 0.55, nez: 0.62, nezBas: 0.62, pq: 9, bec: 1, bouche: 2, museau: 1, grande: 0.15, oeil: [0.165, -10], r: 5, teintes: ['olive', 'vert', 'creme'], d: [[0.78, 0.92, 24, 0.7, 6]], a: [[0.8, 0.92, 21, 0.7, 6]], v: 0.52, q: [13, 31], barres: 'claires', nageoires: 'orange' },
  carassin: { dos: 54, ventre: 45, pic: 0.42, nez: 0.62, nezBas: 0.7, pq: 14, teintes: ['bronze', 'or', 'creme'], d: [[0.4, 0.82, 25, 0.75, 6]], a: [[0.74, 0.86, 21, 0.6, 2]], v: 0.38, q: [9, 33], nageoires: 'bronze', ecailles: 1.3 },
  carpe: { dos: 45, ventre: 35, pic: 0.38, nez: 0.75, nezBas: 0.65, pq: 14, bouche: 9, museau: 7, oeil: [0.12, -8], teintes: ['bronze', 'or', 'creme'], d: [[0.37, 0.8, 30, 0.42, -9]], a: [[0.76, 0.86, 22, 0.5, -1]], v: 0.4, q: [15, 36], barbillons: [[0.045, 7, 8], [0.075, 11, 9]], nageoires: 'bronze', ecailles: 1.5 },
  chevesne: { dos: 27, ventre: 26, pic: 0.42, nez: 0.52, nezBas: 0.52, pq: 11, bouche: 2, museau: 1, grande: 0.075, teintes: ['gris', 'argent', 'ventre'], d: [[0.5, 0.62, 25, 0.65, 3]], a: [[0.71, 0.83, 23, 0.72, 7]], v: 0.47, q: [12, 31], teinteBas: 'orange', nageoires: 'ardoise', ecailles: 1.5 },
  daurade: { dos: 47, ventre: 35, pic: 0.34, nez: 0.62, nezBas: 0.72, pq: 9, bouche: 11, museau: 9, oeil: [0.15, -10], r: 7, teintes: ['ardoise', 'argent', 'blanc'], d: [[0.3, 0.84, 18, 0.55, 2, 1]], a: [[0.62, 0.83, 13, 0.6, 2]], v: 0.34, q: [21, 34], or: 1, ouie: 1 },
  gardon: { dos: 36, ventre: 33, pic: 0.42, pq: 10, bouche: 3, museau: 2, iris: 'rouge', r: 6.5, teintes: ['ardoise', 'argent', 'blanc'], d: [[0.45, 0.58, 30, 0.35, -5]], a: [[0.68, 0.81, 20, 0.45, -4]], v: 0.45, q: [16, 33], teinteBas: 'orange', nageoires: 'gris' },
  goujon: { dos: 20, ventre: 14, pic: 0.34, nez: 0.62, nezBas: 0.5, pq: 7, bouche: 7, museau: 5, oeil: [0.14, -8], teintes: ['bronze', 'argent', 'blanc'], d: [[0.42, 0.54, 23, 0.4, -4]], a: [[0.7, 0.79, 17, 0.55, -1]], v: 0.45, q: [13, 27], barbillons: [[0.055, 10, 9]], taches: 'rang', nageoires: 'clair', pointsNageoires: 1 },
  lieu: { dos: 25, ventre: 27, pic: 0.36, nez: 0.85, nezBas: 0.62, pq: 6, bouche: -3, museau: -3, grande: 0.1, menton: 1, r: 8, oeil: [0.13, -8], teintes: ['bronze', 'or', 'blanc'], d: [[0.27, 0.4, 24, 0.2, -2], [0.43, 0.66, 20, 0.25, -3], [0.69, 0.88, 15, 0.35, -1]], a: [[0.38, 0.66, 20, 0.25, -3], [0.69, 0.88, 15, 0.35, -1]], v: 0.25, q: [6, 25], ligne: 2, nageoires: 'bronze', ecailles: 0 },
  maquereau: { dos: 21, ventre: 21, pic: 0.42, nez: 0.85, nezBas: 0.85, pq: 3.5, grande: 0.09, teintes: ['bleu', 'argent', 'blanc'], d: [[0.3, 0.46, 20, 0.15, -2], [0.6, 0.71, 13, 0.3, -4]], a: [[0.61, 0.72, 13, 0.3, -4]], v: 0.31, q: [15, 28], zebrures: 1, pinnules: 1, nageoires: 'ardoise', ecailles: 0 },
  ombre: { dos: 27, ventre: 22, pic: 0.38, nez: 0.85, nezBas: 0.62, pq: 8, bouche: 6, museau: 5, teintes: ['gris', 'argent', 'blanc'], d: [[0.31, 0.57, 33, 0.95, 7]], a: [[0.72, 0.82, 19, 0.5, -2]], v: 0.48, adipeuse: 0.83, q: [18, 31], points: 'peu', nageoires: 'ardoise', dorsale: 'violet', pointsDorsale: 1, ecailles: 1.2 },
  perche: { dos: 40, ventre: 29, pic: 0.36, nez: 0.85, nezBas: 0.68, pq: 10, bouche: 5, museau: 4, grande: 0.09, teintes: ['olive', 'vert', 'blanc'], d: [[0.3, 0.6, 30, 0.2, 2, 1], [0.63, 0.82, 23, 0.4, 0]], a: [[0.68, 0.81, 20, 0.45, 0]], v: 0.34, q: [11, 31], bandes: 6, teinteBas: 'rouge', nageoires: 'olive', tacheDorsale: 1 },
  rotengle: { dos: 42, ventre: 40, pic: 0.45, pq: 10, bouche: -8, museau: -6, menton: 1, iris: 'or', r: 6.5, teintes: ['bronze', 'or', 'creme'], d: [[0.57, 0.69, 29, 0.35, -5]], a: [[0.7, 0.84, 23, 0.4, -5]], v: 0.44, q: [16, 34], teinteBas: 'rouge', nageoires: 'rouge' },
  sandre: { dos: 24, ventre: 21, pic: 0.42, nez: 0.85, nezBas: 0.75, pq: 9, bouche: 3, museau: 2, grande: 0.13, iris: 'verre', r: 6.5, teintes: ['gris', 'vert', 'blanc'], d: [[0.31, 0.56, 25, 0.35, 3, 1], [0.6, 0.85, 22, 0.4, 0]], a: [[0.65, 0.78, 18, 0.4, 0]], v: 0.32, q: [12, 29], bandes: 9, pales: 1, crocs: 1, nageoires: 'gris', pointsDorsale: 1 },
  tanche: { dos: 36, ventre: 34, pic: 0.42, nez: 0.7, nezBas: 0.7, pq: 19, bouche: 3, museau: 2, iris: 'rouge', r: 4, barbillons: [[0.045, 7, 3]], teintes: ['olive', 'bronze', 'or'], d: [[0.47, 0.6, 31, 0.8, 9]], a: [[0.7, 0.82, 24, 0.8, 8]], v: 0.42, ronde: 1, q: [1, 31, 7], nageoires: 'olive', ecailles: 0.5 },
  'truite-arc-en-ciel': { dos: 30, ventre: 28, pic: 0.42, nez: 0.75, pq: 13, bouche: 3, museau: 1, grande: 0.115, teintes: ['ardoise', 'argent', 'blanc'], d: [[0.42, 0.55, 25, 0.5, 0]], a: [[0.69, 0.79, 20, 0.5, 0]], v: 0.49, adipeuse: 0.8, q: [8, 31], rose: 1, points: 'noirs', queuePoints: 1, nageoires: 'gris', ecailles: 0 },
  'truite-fario': { dos: 29, ventre: 26, pic: 0.4, nez: 0.75, pq: 13, bouche: 3, museau: 1, grande: 0.13, teintes: ['bronze', 'or', 'creme'], d: [[0.42, 0.55, 25, 0.55, 1]], a: [[0.69, 0.79, 20, 0.6, 1]], v: 0.49, adipeuse: 0.8, adipeuseRouge: 1, q: [4, 31], points: 'rouges', nageoires: 'bronze', ecailles: 0 },
  vandoise: { dos: 23, ventre: 23, pic: 0.44, nez: 0.75, nezBas: 0.62, pq: 8, bouche: 6, museau: 4, teintes: ['ardoise', 'argent', 'blanc'], d: [[0.48, 0.59, 26, 0.35, -5]], a: [[0.69, 0.81, 21, 0.4, -7]], v: 0.47, q: [18, 30], nageoires: 'clair' },
  silure: { dos: 25, ventre: 32, pic: 0.24, nez: 0.42, nezBas: 0.52, pq: 7, bouche: 1, museau: 0, grande: 0.1, r: 2.6, oeil: [0.09, -10], teintes: ['noir', 'ardoise', 'creme'], d: [[0.3, 0.34, 15, 0.6, 2]], a: [[0.42, 0.99, 15, 0.9, 3]], v: 0.36, q: [0, 17, 6], barbillons: [[0.035, -2, -62], [0.07, 17, 10], [0.1, 20, 12]], marbre: 1, nageoires: 'ardoise', ecailles: 0 },
  anguille: { serpent: 1, teintes: ['noir', 'olive', 'creme'], r: 3.6, nageoires: 'olive' },
};
export const DESSINS_POISSONS = Object.keys(F);

const haut = (f, u) => { const m = f.museau * Math.max(0, 1 - u / 0.3); return Y + m - (u < f.pic ? Math.max(f.bec ? 3 + 34 * u : 0, 0) * (f.bec && u < 0.14 ? 1 : 0) || f.dos * Math.sin((Math.PI / 2) * (u / f.pic)) ** f.nez : f.pq + (f.dos - f.pq) * Math.cos((Math.PI / 2) * ((u - f.pic) / (1 - f.pic))) ** 1.25); };
const bas = (f, u) => { const m = f.museau * Math.max(0, 1 - u / 0.3); return Y + m + (u < f.pic ? Math.max(f.bec ? 4 + 34 * u : 0, 0) * (f.bec && u < 0.14 ? 1 : 0) || f.ventre * Math.sin((Math.PI / 2) * (u / f.pic)) ** f.nezBas : f.pq + (f.ventre - f.pq) * Math.cos((Math.PI / 2) * ((u - f.pic) / (1 - f.pic))) ** 1.25); };
const x = (u) => X0 + L * u, pas = [0, 0.004, 0.012, 0.025, 0.045, 0.07, 0.1, ...Array.from({ length: 30 }, (_, i) => 0.13 + i * 0.03)];
const lisse = (pts) => pts.map((p, i) => (i === 0 ? '' : i === pts.length - 1 ? `L${n(p[0])} ${n(p[1])}` : `Q${n(p[0])} ${n(p[1])} ${n((p[0] + pts[i + 1][0]) / 2)} ${n((p[1] + pts[i + 1][1]) / 2)}`)).join('');
function contour(f) {
  const t = pas.map((u) => [x(u), haut(f, u)]), b = pas.map((u) => [x(u), bas(f, u)]).reverse();
  return `M${n(t[0][0])} ${n(t[0][1])}${lisse(t)}Q${n(x(1) + 9)} ${Y} ${n(b[0][0])} ${n(b[0][1])}${lisse(b)}Z`;
}
const quad = (a, c, b, t) => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i]);
// Une nageoire : le bord d'attaque, le bord libre (creux si courbe < 0, bombé sinon), et ses rayons.
function nageoire(a, b, hauteur, arriere, courbe, sens, classe, epines = 0, ronde = 0) {
  const pointe = [a[0] + hauteur * (ronde ? 0.35 : 0.45), a[1] + sens * hauteur], fin = [b[0] + hauteur * 0.28 * arriere + 2, b[1] + sens * hauteur * arriere], m = [(pointe[0] + fin[0]) / 2, (pointe[1] + fin[1]) / 2 + sens * courbe];
  const n1 = epines ? 9 : 6, bord = Array.from({ length: n1 + 1 }, (_, i) => quad(pointe, m, fin, i / n1)), pied = bord.map((_, i) => [a[0] + (b[0] - a[0]) * (0.06 + 0.9 * (i / n1)), a[1] + (b[1] - a[1]) * (0.06 + 0.9 * (i / n1)) - sens * 3]);
  const libre = epines ? bord.flatMap((p, i) => (i < n1 ? [p, [(p[0] * 0.55 + bord[i + 1][0] * 0.45), (p[1] + bord[i + 1][1]) / 2 - sens * 4.5]] : [p])) : null;
  const d = `M${P([[a[0], a[1] - sens * 4]])}${ronde ? `Q${n(a[0] - 3)} ${n(a[1] + sens * hauteur)} ${P([pointe])}` : `L${P([pointe])}`}${epines ? `L${P(libre)}` : `Q${P([m]).replace('L', ' ')} ${P([fin])}`}L${n(b[0])} ${n(b[1] - sens * 4)}Z`;
  return [h('path', { class: `p-nageoire p-${classe}`, d }), h('path', { class: 'p-rayons', d: bord.map((p, i) => `M${P([pied[i], p])}`).join('') })];
}
function queue(f) {
  const [fourche, haute, arrondi = 0] = f.q, X = x(1), a = [X - 4, Y - f.pq + 1], b = [X - 4, Y + f.pq - 1], bout = X + 44, coeur = [bout - fourche - (arrondi ? 0 : 4) + arrondi, Y], t = [bout - 2, Y - haute], s = [bout - 2, Y + haute * 1.03], c = f.teinteBas === 'rouge' ? 'rouge' : f.nageoires;
  const bord = [0, 0.18, 0.36, 0.5].flatMap((k) => [[t[0] + (coeur[0] - t[0]) * k * 2, t[1] + (coeur[1] - t[1]) * k * 2], [s[0] + (coeur[0] - s[0]) * k * 2, s[1] + (coeur[1] - s[1]) * k * 2]]);
  const libre = arrondi ? `C${n(bout + arrondi)} ${n(Y - haute * 0.5)} ${n(bout + arrondi)} ${n(Y + haute * 0.5)} ${P([s])}` : `Q${n(coeur[0] + 2)} ${n(Y - haute * 0.35)} ${P([coeur])}Q${n(coeur[0] + 2)} ${n(Y + haute * 0.35)} ${P([s])}`;
  return [h('path', { class: `p-nageoire p-${c}`, d: `M${P([a])}Q${n(X + 14)} ${n(Y - f.pq - 2)} ${P([t])}${libre}Q${n(X + 14)} ${n(Y + f.pq + 2)} ${P([b])}Z` }), h('path', { class: 'p-rayons', d: bord.map((p) => `M${n(X + 2)} ${n(Y + (p[1] - Y) * 0.2)}L${P([p])}`).join('') }),
    f.queuePoints && h('g', { class: 'p-noir' }, [-1, 1].flatMap((k) => [[12, 5], [19, 9], [19, 3], [26, 13], [26, 6], [33, 18], [33, 10]].map(([dx, dy]) => h('circle', { cx: X + dx, cy: Y + k * dy, r: 1.4 }))))];
}
// La nageoire posée sur le flanc, derrière l'ouïe.
const pectorale = (X, y, long, classe) => [h('path', { class: `p-nageoire p-${classe}`, d: `M${n(X)} ${n(y - 3)}q${n(long * 0.7)} ${n(-long * 0.12)} ${n(long)} ${n(long * 0.42)}q${n(-long * 0.45)} ${n(long * 0.24)} ${n(-long)} ${n(6 - long * 0.42)}Z` }), h('path', { class: 'p-rayons', d: [0.36, 0.2, 0.46].map((k, i) => `M${n(X + 3)} ${n(y + i - 0.5)}l${n(long * [0.75, 0.7, 0.5][i])} ${n(long * [0.27, 0.12, 0.3][i])}`).join('') })];
// Des points toujours au même endroit : le dessin ne change jamais d'une fois à l'autre.
const semis = (k, graine) => Array.from({ length: k }, (_, i) => [(i * 0.7548777 + graine) % 1, (i * 0.5698403 + graine * 3) % 1]);
function marques(f) {
  const r = [];
  if (f.bandes) for (let i = 0; i < f.bandes; i += 1) { const u = 0.26 + (i * 0.66) / (f.bandes - 0.4), g = f.pales ? 4.5 : 6.5; r.push(h('path', { class: 'p-sombre', opacity: f.pales ? 0.3 : 0.62, d: `M${n(x(u) - g)} ${n(haut(f, u) - 4)}L${n(x(u) + g)} ${n(haut(f, u) - 4)}L${n(x(u) + 1.5)} ${n(Y + (f.pales ? 4 : 17 - i))}Z` })); }
  if (f.barres) semis(58, 0.13).forEach(([a, b]) => { const u = 0.2 + a * 0.76, y = haut(f, u) + 7 + b * (bas(f, u) - haut(f, u) - 14); r.push(h('ellipse', { class: 'p-creme', cx: n(x(u)), cy: n(y), rx: 4.2, ry: 1.7, opacity: 0.85 })); });
  if (f.zebrures) for (let i = 0; i < 17; i += 1) { const u = 0.17 + i * 0.048, y = haut(f, u) - 1, X = x(u); r.push(h('path', { class: 'p-trait-noir', 'stroke-width': 2.6, d: `M${n(X)} ${n(y)}q6 5 1 9t3 ${n(Math.max(2, 9 - i * 0.35))}` })); }
  if (f.bande) { const pts = Array.from({ length: 22 }, (_, i) => [x(f.bande[0] + ((f.bande[1] - f.bande[0]) * i) / 21), Y + 2 + (i % 2 ? 2.2 : -2.2)]); r.push(h('path', { class: 'p-trait-noir', 'stroke-width': 7, opacity: 0.6, d: `M${P(pts)}` })); }
  if (f.rose) r.push(h('path', { class: 'p-trait-rose', 'stroke-width': 13, opacity: 0.55, d: `M${n(x(0.1))} ${Y + 4}Q${n(x(0.5))} ${Y - 1} ${n(x(1))} ${Y}` }));
  if (f.points) semis(f.points === 'noirs' ? 95 : f.points === 'peu' ? 16 : 46, 0.31).forEach(([a, b], i) => { const peu = f.points === 'peu', u = 0.16 + a * (peu ? 0.3 : 0.8), t = haut(f, u), k = f.points === 'noirs' ? b * 0.72 : 0.08 + b * 0.62, rouge = f.points === 'rouges' && i % 3 === 0 && k > 0.24, y = t + 4 + k * (bas(f, u) - t - 6);
    if (u < 0.22 && Math.abs(y - Y) < 14 && u < 0.16) return; r.push(rouge ? h('circle', { class: 'p-rouge p-halo', cx: n(x(u)), cy: n(y), r: 2.7 }) : h('circle', { class: 'p-noir', cx: n(x(u)), cy: n(y), r: f.points === 'noirs' ? 1.35 : peu ? 1.4 : 2.1 })); });
  if (f.taches === 'rang') for (let i = 0; i < 8; i += 1) r.push(h('ellipse', { class: 'p-sombre', cx: n(x(0.24 + i * 0.095)), cy: Y - 1, rx: 6, ry: 3.6, opacity: 0.55 }));
  if (f.marbre) semis(26, 0.4).forEach(([a, b]) => { const u = 0.2 + a * 0.76, t = haut(f, u); r.push(h('ellipse', { class: 'p-olive', cx: n(x(u)), cy: n(t + 5 + b * (bas(f, u) - t) * 0.6), rx: 6, ry: 2.6, opacity: 0.5 })); });
  return r;
}
function ecailles(f, id) {
  if (!f.ecailles) return null;
  const s = 6.4 * f.ecailles, t = n(s), m = n(s / 2);
  return [h('pattern', { id: `${id}-e`, width: t, height: t, patternUnits: 'userSpaceOnUse' }, h('path', { class: 'p-ecaille', d: `M${t} 0A${m} ${m} 0 0 0 ${t} ${t}M${m} ${n(-m)}A${m} ${m} 0 0 0 ${m} ${m}M${m} ${m}A${m} ${m} 0 0 0 ${m} ${n(s * 1.5)}` })),
    h('rect', { x: x(0.2), y: 0, width: L * 0.82, height: 176, fill: `url(#${id}-e)` })];
}
const oeil = (X, y, r, iris) => [h('circle', { class: `p-iris p-iris-${iris ?? 'clair'}`, cx: n(X), cy: n(y), r }), h('circle', { class: 'p-noir', cx: n(X), cy: n(y), r: n(r * 0.52) }), h('circle', { class: 'p-blanc', cx: n(X - r * 0.2), cy: n(y - r * 0.22), r: n(r * 0.17) })];
const degrade = (f, id) => h('linearGradient', { id: `${id}-d`, x1: 0, y1: 0, x2: 0, y2: 1 }, f.teintes.map((t, i) => h('stop', { class: `p-stop-${t}`, offset: [0.04, 0.46, 0.94][i] })));

function serpent(f, id) { // l'anguille : un long corps qui ondule, une seule nageoire tout autour de la queue
  const axe = (t) => [26 + 262 * t, Y + 15 * Math.sin(t * 5.6 + 0.2) * (0.35 + t)], ep = (t) => (t < 0.12 ? 5 + 60 * t : t < 0.5 ? 12.2 : 12.2 * (1 - ((t - 0.5) / 0.5) ** 1.5) + 0.6);
  const bord = (s, plus, de = 0) => Array.from({ length: 41 }, (_, i) => { const t = de + (1 - de) * (i / 40), [X, y] = axe(t); return [X, y + s * (ep(t) + (t > de ? plus * Math.min(1, (t - de) * 8, (1 - t) * 5) : 0))]; });
  const d = `M${P(bord(-1, 0))}L${P(bord(1, 0).reverse())}Z`, nage = `M${P(bord(-1, 8, 0.36))}L${P(bord(1, 8, 0.46).reverse())}Z`, [ox, oy] = axe(0.055), [px, py] = axe(0.15);
  return { dessin: [h('defs', {}, degrade(f, id)), h('path', { class: `p-nageoire p-${f.nageoires}`, d: nage }), h('path', { class: 'p-corps', d, fill: `url(#${id}-d)` }), oeil(ox, oy - 4, f.r, 'or'), h('path', { class: 'p-bouche', d: `M23 ${n(axe(0)[1] + 2)}L${n(ox + 4)} ${n(oy + 4)}` }), pectorale(px, py, 15, 'olive')],
    ou: { oeil: [ox, oy - 4], bouche: [30, axe(0)[1] + 3], flanc: axe(0.4), dorsale: [axe(0.62)[0], axe(0.62)[1] - 16], pectorale: [px + 6, py + 8], queue: [288, axe(1)[1]] } };
}
let numero = 0;
function poisson(nom) {
  const f = { ...base, ...F[nom] }, id = `p${numero += 1}`;
  if (f.serpent) return serpent(f, id);
  const basse = f.teinteBas ?? f.nageoires, d = contour(f), yn = Y + f.museau, bx = X0 + 1, by = yn + (f.bouche - f.museau) * 0.6, ouie = 0.225, ym = (haut(f, ouie) + bas(f, ouie)) / 2;
  const [ou, oy] = f.oeil, ox = x(ou), oeilY = Math.max(haut(f, ou) + f.r + 1.5, Y + f.museau * 0.6 + oy), v = [x(f.v), bas(f, f.v)], coinBouche = [bx + L * (f.grande ?? 0.045), by + (f.menton ? 5 : f.grande ? 4 : 3)];
  const dessous = (a, sens, c, i) => nageoire([x(a[0]), sens < 0 ? haut(f, a[0]) : bas(f, a[0])], [x(a[1]), sens < 0 ? haut(f, a[1]) : bas(f, a[1])], a[2], a[3], a[4], sens, c, a[5], f.ronde || (nom === 'brochet'), i);
  const barb = (f.barbillons ?? []).map(([u, dy, long]) => (long < 0 ? h('path', { class: 'p-barbillon long', d: `M${n(x(u))} ${n(by - 3)}q-26-16-14-34t48-22` }) : h('path', { class: 'p-barbillon', d: `M${n(x(u))} ${n(Math.min(bas(f, u), yn + dy) - 1)}q${n(-1 - long * 0.3)} ${n(long * 0.7)} ${n(-long * 0.55)} ${n(long + 4)}` })));
  const dors = f.d.map((a) => dessous(a, -1, f.dorsale ?? (nom === 'rotengle' ? 'bronze' : f.nageoires))), d1 = f.d[0], mil = (a) => (a[0] + a[1]) / 2, k = f.a[0], pinnules = f.pinnules && [-1, 1].map((s) => [0.76, 0.81, 0.86, 0.91, 0.96].map((u) => { const y = s < 0 ? haut(f, u) : bas(f, u); return h('path', { class: 'p-nageoire p-ardoise', d: `M${n(x(u))} ${n(y)}l7 ${s * 5}l-1 ${s * -5}Z` }); }));
  const dessin = [h('defs', {}, degrade(f, id), h('clipPath', { id: `${id}-c` }, h('path', { d }))), queue(f), dors, f.a.map((a) => dessous(a, 1, basse)), pinnules, nageoire([v[0], v[1] - 1], [v[0] + 14, bas(f, f.v + 0.062) - 1], nom === 'silure' ? 11 : 19, 0.62, 1, 1, basse, 0, f.ronde),
    f.adipeuse && h('path', { class: `p-nageoire p-${f.adipeuseRouge ? 'orange' : f.nageoires}`, d: `M${n(x(f.adipeuse))} ${n(haut(f, f.adipeuse) + 3)}q4-12 14-11q-2 5-5 12Z` }), barb.filter((_, i) => f.barbillons[i][2] >= 0),
    h('path', { class: 'p-corps', d, fill: `url(#${id}-d)` }),
    h('g', { 'clip-path': `url(#${id}-c)` }, ecailles(f, id), marques(f), f.ligne && h('path', { class: f.ligne === 2 ? 'p-trait-noir' : 'p-ligne', 'stroke-width': f.ligne === 2 ? 2 : 1.3, d: f.ligne === 2 ? `M${n(x(0.2))} ${Y - 11}C${n(x(0.36))} ${Y - 15} ${n(x(0.4))} ${Y + 3} ${n(x(0.52))} ${Y + 3}L${n(x(1))} ${Y}` : `M${n(x(0.22))} ${Y - 9}Q${n(x(0.5))} ${Y - 8} ${n(x(1))} ${Y}` }),
      h('path', { class: 'p-ouie', d: `M${n(x(ouie) - 6)} ${n(haut(f, ouie) + 8)}Q${n(x(ouie) + 8)} ${n(ym)} ${n(x(ouie) - 9)} ${n(bas(f, ouie) - 3)}` }), f.ouie && h('ellipse', { class: 'p-noir', cx: n(x(ouie) + 2), cy: n(Y - 12), rx: nom === 'daurade' ? 6 : 3.4, ry: nom === 'daurade' ? 8 : 4, opacity: 0.75 }),
      f.or && h('path', { class: 'p-trait-or', 'stroke-width': 5.5, d: `M${n(ox - 9)} ${n(oeilY - 10)}q7-7 15-1` })),
    f.tacheDorsale && h('ellipse', { class: 'p-noir', cx: n(x(0.58)), cy: n(haut(f, 0.58) - 7), rx: 5.5, ry: 4, opacity: 0.8 }),
    f.pointsDorsale && h('g', { class: 'p-noir', opacity: 0.6 }, f.d.flatMap((a) => [0.25, 0.42, 0.59, 0.76].flatMap((t) => [0.32, 0.58].map((q) => { const u = a[0] + (a[1] - a[0]) * t; return h('circle', { cx: n(x(u) + a[2] * q * 0.35), cy: n(haut(f, u) - a[2] * q * (1 - (1 - a[3]) * t)), r: 1.3 }); })))),
    f.pointsNageoires && h('g', { class: 'p-noir', opacity: 0.55 }, [[12, -8], [20, -14], [20, 14], [12, 8], [28, -19], [28, 19]].map(([dx, dy]) => h('circle', { cx: x(1) + dx, cy: Y + dy, r: 1.3 }))),
    pectorale(x(0.25), Y + f.ventre * 0.42, 14 + f.ventre * 0.3, nom === 'perche' ? 'orange' : nom === 'gardon' ? 'clair' : f.nageoires),
    h('path', { class: 'p-bouche', d: `M${n(bx)} ${n(by)}Q${n((bx + coinBouche[0]) / 2)} ${n(by + (f.bouche > 4 ? 4 : 1))} ${n(coinBouche[0])} ${n(coinBouche[1])}` }), f.crocs && h('path', { class: 'p-blanc', d: `M${n(bx + 4)} ${n(by + 1)}l1.6 5l1.8-4.6Z` }),
    oeil(ox, oeilY, f.r, f.iris), barb.filter((_, i) => f.barbillons[i][2] < 0)];
  const s = f.a.at(-1);
  return { dessin, ou: { oeil: [ox, oeilY], bouche: [bx + 5, by + 2], barbillon: [x(f.barbillons?.at(-1)[0] ?? 0.05), yn + (nom === 'silure' ? -40 : 17)], dorsale: [x(mil(d1)) + d1[2] * 0.3, haut(f, mil(d1)) - d1[2] * 0.62], anale: [x(mil(k)) + 5, bas(f, mil(k)) + k[2] * 0.42], ventrale: [v[0] + 9, v[1] + 9], queue: [x(1) + 24, Y - 5], adipeuse: [x(f.adipeuse ?? 0.8) + 8, haut(f, f.adipeuse ?? 0.8) - 4], flanc: [x(0.6), Y + 3], dos: [x(0.45), haut(f, 0.45) + 9], ouie: [x(ouie) + 2, Y - 12], front: [ox - 1, oeilY - 14], ligne: [x(0.34), Y - 6], pinnule: [x(0.86) + 4, haut(f, 0.86) - 3], pedoncule: [x(0.93), Y], dorsale2: [x(mil(f.d.at(-1))), haut(f, mil(f.d.at(-1))) - 9], anale2: [x(s[0]) + 8, bas(f, s[0]) + 8] } };
}
// reperes : les endroits à regarder, dans l'ordre des numéros.
export function dessinPoisson(nom, titre = '', reperes = []) {
  const { dessin, ou } = poisson(nom);
  return h('svg', { class: 'dessin-poisson', viewBox: '0 -16 312 176', role: 'img', 'aria-label': titre }, dessin, reperes.map((r, i) => { const [X, y] = ou[r], cx = Math.min(300, Math.max(12, X)), cy = y < Y ? Math.max(-4, y - 24) : Math.min(148, y + 26); return h('g', { class: 'p-repere' }, h('path', { d: `M${n(X)} ${n(y)}L${n(cx)} ${n(cy)}` }), h('circle', { class: 'p-point', cx: n(X), cy: n(y), r: 2.4 }), h('circle', { cx: n(cx), cy: n(cy), r: 9.5 }), h('text', { x: n(cx), y: n(cy + 4.4) }, String(i + 1))); }));
}
