// Deux écrans d'un même onglet : on passe de l'un à l'autre en haut (Moi / Mes amis, Journal / Planning).
import { h } from './dom.js';
export const vues = (nom, liste) => h('nav', { class: 'segments', 'aria-label': nom }, liste.map(([href, texte, alerte]) =>
  h('a', { href, 'aria-current': location.hash === href ? 'page' : null }, texte, alerte && h('span', { class: 'point-texte', role: 'img', 'aria-label': alerte }))));
export const vuesSuivi = () => vues('Suivi', [['#/journal', 'Journal'], ['#/planning', 'Planning']]);
