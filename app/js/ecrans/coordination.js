// Les exercices de coordination : pour sauter ou avec un ballon, à faire tout de suite ou à mettre dans son programme.
import { h } from '../interface/dom.js';
import { segments } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { pluriel } from '../interface/textes.js';
import { etat, enregistrerSeance, changerSeances, nouvelId } from '../donnees/magasin.js';
import { GENRES_COORDINATION, NIVEAUX } from '../config/coordination.js';
import { SEANCES } from '../config/programme.js';
import { exercicesCoordination, etapeCoordination, sansCoordination } from '../logique/coordination.js';
import { genreDe, estFaite } from '../logique/programme.js';
import { jourLocal } from '../logique/dates.js';
import { commencerGuidee } from './consignes.js';

const vue = { pour: 'detente', niveau: 1, minutes: 5 };
const aCompleter = () => sansCoordination(etat.seances, jourLocal(), genreDe, (s) => estFaite(s, etat.activites));
// Proposé tant que le programme en cours date d'avant la coordination.
export function carteAjoutCoordination() {
  const l = aCompleter();
  return l.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Ajoute la coordination'),
    h('p', {}, `5 minutes juste après l’échauffement, dans ${l.length > 1 ? `tes ${pluriel(l.length, 'séance')} à venir` : 'ta prochaine séance'} de sauts ou de tirs. Le reste ne bouge pas.`),
    h('button', { type: 'button', class: 'bouton', id: 'ajouter-coordination', onclick: () => essayer(async () => {
      const annuler = await changerSeances(l.map(([avant]) => avant), l.map(([, apres]) => apres));
      message(`Ajoutée à ${pluriel(l.length, 'séance')}.`, 'Annuler', annuler, 12);
    }) }, 'Ajouter à mon programme'));
}

export function ecranCoordination({ id, aller, rafraichir }) {
  if (id && GENRES_COORDINATION[id]) vue.pour = id;
  const g = GENRES_COORDINATION[vue.pour], liste = exercicesCoordination(vue.pour, vue.niveau), choisir = (x) => { Object.assign(vue, x); rafraichir(); };
  const commencer = () => essayer(async () => {
    const genre = g.seance, m = SEANCES[genre], jour = jourLocal(), deja = etat.seances.find((s) => s.date === jour && s.genre === genre && !estFaite(s, etat.activites));
    const s = { ...deja, id: deja?.id ?? nouvelId(), date: jour, titre: m.titre, genre, sport: m.sport, ...(!deja && { libre: true }), duree: vue.minutes + 5, etapes: ['Échauffement 5 min', etapeCoordination(vue.pour, vue)] };
    if (!etat.brouillons.guidee) await enregistrerSeance(s);
    const bonne = await commencerGuidee(s);
    aller('#/guidee');
    if (!bonne) message('Termine d’abord cette séance.');
  });
  return { titre: 'Coordination', retour: '#/basket', contenu: [
    segments('Pour quoi', Object.entries(GENRES_COORDINATION).map(([x, { nom }]) => [x, nom]), vue.pour, (pour) => (id ? aller(`#/coordination/${pour}`) : choisir({ pour }))),
    h('section', { class: 'carte' }, h('p', {}, g.phrase),
      segments('Niveau', NIVEAUX, vue.niveau, (niveau) => choisir({ niveau })),
      h('ol', { class: 'exos-coordination' }, liste.map((e, i) => h('li', {}, h('span', { class: 'discret' }, g.travaux[i][1]), h('span', { class: 'fort bloc' }, e.nom), h('span', {}, e.conseil), e.cotes && h('span', { class: 'discret bloc' }, `${e.cotes[0][0].toUpperCase()}${e.cotes[0].slice(1)}, puis ${e.cotes[1]}`)))),
      segments('Durée', [[5, '5 min'], [10, '10 min, deux tours']], vue.minutes, (minutes) => choisir({ minutes })),
      h('button', { type: 'button', class: 'bouton haut', id: 'commencer-coordination', onclick: commencer }, 'Commencer, avec la voix'),
      h('p', { class: 'discret' }, 'Avec 5 minutes d’échauffement avant. Le chrono avance tout seul.')),
    carteAjoutCoordination(),
    h('section', { class: 'carte' }, h('h2', {}, 'Bien s’en servir'), h('ul', { class: 'puces' }, [
      'Au début de la séance, quand tu es frais. Fatigué, tu apprends les mauvais gestes.',
      '2 ou 3 fois par semaine, 5 minutes suffisent.',
      'Propre d’abord, vite ensuite. Passe au niveau suivant quand tout est facile.',
      'Tu as mal ? Tu arrêtes cet exercice.'].map((t) => h('li', {}, t))),
      h('p', { class: 'discret' }, 'Ce que ça change : chez de jeunes basketteurs, 10 minutes d’échauffement avec équilibre, appuis et réceptions ont donné 36 % de blessures de cheville et de genou en moins (',
        h('a', { class: 'lien-texte', href: 'https://ucalgary.ca/shred-injuries/all-sports/basketball', target: '_blank', rel: 'noopener' }, 'SHRED, université de Calgary'), '). Pour sauter plus haut, ce sont surtout les sauts et la force qui comptent : la coordination aide à bien les utiliser.'))] };
}
