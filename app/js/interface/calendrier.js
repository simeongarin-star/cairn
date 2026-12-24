import { h } from './dom.js';
import { ajouterJours, jourVersNombre, debutSemaine } from '../logique/dates.js';
import { pluriel } from './textes.js';

// Une case par jour, du lundi au dimanche : 7 cases pour la semaine, une grille pour le mois.
export function calendrier({ debut, fin }, jours, aujourdhui) {
  const total = jourVersNombre(fin) - jourVersNombre(debut) + 1;
  const vides = jourVersNombre(debut) - jourVersNombre(debutSemaine(debut));
  const liste = Array.from({ length: total }, (_, i) => ajouterJours(debut, i));
  const actifs = liste.filter((j) => jours.has(j)).length;
  return h('div', { class: 'calendrier', role: 'img', 'aria-label': `${pluriel(actifs, 'jour')} avec une activité sur ${total}` },
    [...'LMMJVSD'].map((l) => h('span', { class: 'discret' }, l)),
    Array.from({ length: vides }, () => h('span')),
    liste.map((j) => h('span', { class: ['jour', jours.has(j) && 'actif', j === aujourdhui && 'aujourdhui', j > aujourdhui && 'futur'].filter(Boolean).join(' ') }, Number(j.slice(8)))));
}
