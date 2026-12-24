import { h } from './dom.js';
export const barre = (part, nom) => h('div', { class: 'jauge', role: 'progressbar', 'aria-label': nom, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(part * 100) },
  h('div', { largeur: `${Math.round(part * 100)}%` }));
