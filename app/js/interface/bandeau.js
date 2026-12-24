// Le haut coloré d'un écran de sport : à quoi il sert, et le bouton principal.
import { h } from './dom.js';
import { icone } from './icones.js';
export const bandeau = (sport, phrase, ...actions) => h('section', { class: 'bandeau' },
  h('div', { class: 'bandeau-icone' }, icone(sport)), h('p', { class: 'phrase' }, phrase), ...actions);

// Une liste de liens avec une icône de couleur : [icone, sport, titre, détail, adresse].
export const raccourcis = (liste) => h('ul', { class: 'liste' }, liste.map(([dessin, sport, titre, detail, href]) => h('li', {}, h('a', { class: 'ligne', href },
  h('span', { class: 'jeton', 'data-sport': sport }, icone(dessin)), h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, titre), h('span', { class: 'discret' }, detail)), icone('droite')))));
