import { h } from './dom.js';
import { RANGS } from '../config/seuils.js';

// Pastille d'un rang : sa couleur vient de variables.css (--rang-e à --rang-s).
export const pastille = (r, grand = false) =>
  h('span', { class: `rang${grand ? ' rang-grand' : ''}`, 'data-rang': r ?? null }, r ?? '–');

// Les six rangs côte à côte : ceux déjà passés sont pleins, l'actuel se remplit.
export function echelle({ rang, part, suivant }) {
  const ici = RANGS.indexOf(rang);
  const texte = suivant ? `Rang ${rang}, ${Math.floor(part * 100)} % du chemin vers le rang ${suivant}` : `Rang ${rang}, le maximum`;
  return h('div', { class: 'echelle', role: 'img', 'aria-label': texte }, RANGS.map((r, i) =>
    h('span', { class: i === ici ? 'ici' : null },
      h('span', { class: 'jauge' }, h('span', { largeur: `${i < ici ? 100 : i > ici ? 0 : Math.round(part * 100)}%` })), r)));
}
