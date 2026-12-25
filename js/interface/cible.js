// Où partent les tirs ratés : la cible à toucher pendant la séance, et le bilan.
import { h } from './dom.js';
import { icone } from './icones.js';
import { pluriel } from './textes.js';
import { RATES } from '../config/shoot.js';
import { compterRates, pisteRates, RATES_MIN } from '../logique/shoot.js';

// Un seul appui par tir : le cercle au milieu si c'est marqué, autour si c'est raté. surTir(ok, sens) ; sens absent = raté, sans savoir où.
export const cible = (surTir, inactive = false) => h('div', { class: 'cible', role: 'group', 'aria-label': 'Le résultat du tir, vu par toi' },
  Object.entries(RATES).map(([sens, nom]) => h('button', { type: 'button', id: `rate-${sens}`, class: `cible-rate ${sens}`, disabled: inactive, 'aria-label': `Raté, ${nom.toLowerCase()}`, onclick: () => surTir(false, sens) }, icone('fleche'), h('span', {}, nom))),
  h('button', { type: 'button', id: 'tir-ok', class: 'cible-ok', disabled: inactive, onclick: () => surTir(true) }, 'Marqué'));

const PLACES = { long: [180, 34], gauche: [82, 100], droite: [278, 100], court: [180, 166] };
// Le bilan : plus la bulle est grosse, plus tes ratés partent là.
function bulles(c) {
  const max = Math.max(...Object.keys(RATES).map((s) => c[s]));
  return h('svg', { class: 'bulles-rates', viewBox: '0 0 360 200', role: 'img', 'aria-label': `${pluriel(c.total, 'raté')} : ${Object.entries(RATES).map(([s, nom]) => `${nom.toLowerCase()} ${c[s]}`).join(', ')}` },
    h('circle', { class: 'anneau', cx: 180, cy: 100, r: 28 }),
    Object.entries(PLACES).map(([s, [x, y]]) => h('g', {}, h('circle', { class: `bulle-rate${c[s] === max ? ' forte' : ''}`, cx: x, cy: y, r: 11 + 17 * Math.sqrt(c[s] / Math.max(1, max)) }), h('text', { class: `bulle-nombre${c[s] === max ? ' forte' : ''}`, x, y: y + 6, 'text-anchor': 'middle' }, String(c[s])),
      h('text', { class: 'bulle-nom', ...(s === 'gauche' || s === 'droite' ? { x, y: y + 48, 'text-anchor': 'middle' } : { x: x + 34, y: y + 5 }) }, RATES[s]))));
}
export function carteRates(tirs, titre = 'Mes ratés') {
  const c = compterRates(tirs), piste = pisteRates(c);
  if (!c.total) return null;
  return h('section', { class: 'carte', id: 'carte-rates' }, h('h2', {}, titre), bulles(c),
    piste ? [h('p', { class: 'fort' }, piste.titre), h('p', {}, piste.texte), h('a', { class: 'lien au-bord', href: `#/shoot/bases/${piste.base + 1}` }, 'Revoir ce geste')]
      : h('p', { class: 'discret' }, `Encore ${pluriel(RATES_MIN - c.total, 'raté')} à noter avant de te donner une piste : avec moins, ce serait du hasard.`),
    piste && h('p', { class: 'discret' }, 'C’est une piste à essayer, pas une vérité : Cairn ne voit pas ton geste.'));
}
