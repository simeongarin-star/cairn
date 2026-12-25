// Une séance en un coup d'œil : le sport, la date et trois grands chiffres.
import { h } from './dom.js';
import { icone } from './icones.js';
import { dessinTrace } from './dessin-trace.js';
import { dateLongue, nomActivite } from './textes.js';
import { sportParId } from '../config/sports.js';
import { compter } from '../logique/basket.js';
import { nombre, duree } from '../logique/nombres.js';
import { jourLocal, ajouterJours } from '../logique/dates.js';

export const chiffre = (nom, v) => h('div', {}, h('dt', { class: 'discret' }, nom), h('dd', {}, v));
export const jeton = (sport) => h('span', { class: 'jeton', 'data-sport': sportParId(sport).id }, icone(sportParId(sport).id));
export const quand = (debut) => {
  const jour = debut.slice(0, 10), nom = jour === jourLocal() ? 'Aujourd’hui' : jour === ajouterJours(jourLocal(), -1) ? 'Hier' : dateLongue(jour);
  return `${nom}, ${debut.slice(11, 16).replace(/^0/, '').replace(':', ' h ').replace(/ 00$/, '')}`;
};
export function troisChiffres(a) {
  const temps = ['Temps', duree(a.duree)];
  if (a.match) return [['Points', nombre(a.match.points)], ['Rebonds', nombre(a.match.rebonds)], ['Passes', nombre(a.match.passes)]];
  if (a.tirs) { const c = compter(a.tirs); return [['Tirs marqués', `${c.marques} sur ${a.tirs.length}`], ['Réussite', `${nombre(a.tirs.length ? (100 * c.marques) / a.tirs.length : 0)} %`], temps]; }
  if (a.muscu) return [['Exercices', nombre(a.muscu.exercices.length)], ['Séries', nombre(a.muscu.exercices.reduce((t, e) => t + e.series.length, 0))], temps];
  if (a.peche) return [['Prises', nombre(a.peche.prises.length)], temps];
  return [a.distance > 0 && ['Distance', `${nombre(a.distance, 1)} km`], temps, a.denivele > 0 && ['Montée', `${nombre(a.denivele)} m`]].filter(Boolean);
}
export const enTete = (a, balise = 'h2', fin = null) => h('div', { class: 'identite' }, jeton(a.sport), h('div', { class: 'pousse' }, h(balise, { class: 'titre-seance' }, nomActivite(a)), h('p', { class: 'discret' }, quand(a.debut))), fin);
// 120 points suffisent pour reconnaître la forme : la liste reste légère même après une longue sortie.
const allegee = (trace) => { const pas = Math.max(1, Math.floor(trace.flat().length / 120)); return trace.map((s) => s.filter((_, i) => i % pas === 0 || i === s.length - 1)).filter((s) => s.length > 1); };
export function carteSeance(a) {
  const trace = a.trace?.length ? allegee(a.trace) : [], valeurs = troisChiffres(a), seule = valeurs.length === 1; // un seul chiffre tient à côté du nom
  return h('a', { class: 'carte carte-seance', 'data-sport': sportParId(a.sport).id, href: `#/activite/${encodeURIComponent(a.id)}` },
    enTete(a, 'h3', a.photos?.length ? h('img', { class: 'mini-photo', src: a.photos[0], alt: '' }) : seule && h('span', { class: 'valeur' }, valeurs[0][1])), (!seule || a.photos?.length > 0) && h('dl', { class: 'chiffres' }, valeurs.map(([n, v]) => chiffre(n, v))), trace.length > 0 && dessinTrace(trace, a.sport));
}
