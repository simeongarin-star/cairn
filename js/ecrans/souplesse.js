// Souplesse et retour au calme : 5 ou 8 minutes guidées, après la séance ou le soir.
import { h } from '../interface/dom.js';
import { segments } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { etat, enregistrerSeance, nouvelId } from '../donnees/magasin.js';
import { ROUTINES } from '../config/souplesse.js';
import { exercicesSouplesse, etapeSouplesse } from '../logique/souplesse.js';
import { jourLocal } from '../logique/dates.js';
import { commencerGuidee } from './consignes.js';

const vue = { id: 'tout', minutes: 5 };
const lien = (href, texte) => h('a', { class: 'lien-texte', href, target: '_blank', rel: 'noopener' }, texte);
export function ecranSouplesse({ aller, rafraichir }) {
  const r = ROUTINES.find((x) => x.id === vue.id), choisir = (x) => { Object.assign(vue, x); rafraichir(); };
  const commencer = () => essayer(async () => {
    const jour = jourLocal(), s = { id: nouvelId(), date: jour, titre: 'Souplesse', genre: 'souplesse', sport: 'autre', libre: true, duree: vue.minutes, etapes: [etapeSouplesse(vue.id, vue.minutes)] };
    if (!etat.brouillons.guidee) await enregistrerSeance(s);
    const bonne = await commencerGuidee(s);
    aller('#/guidee');
    if (!bonne) message('Termine d’abord cette séance.');
  });
  return { titre: 'Souplesse', retour: '#/planning', contenu: [
    segments('Zone', ROUTINES.map((x) => [x.id, x.nom]), vue.id, (id) => choisir({ id })),
    h('section', { class: 'carte' }, h('p', {}, r.phrase),
      segments('Durée', [[5, '5 min'], [8, '8 min']], vue.minutes, (minutes) => choisir({ minutes })),
      h('ol', { class: 'exos-coordination' }, exercicesSouplesse(vue.id, vue.minutes).map((e) => h('li', {}, h('span', { class: 'fort bloc' }, e.nom), h('span', {}, e.conseil), e.cotes && h('span', { class: 'discret bloc' }, `${e.cotes[0][0].toUpperCase()}${e.cotes[0].slice(1)}, puis ${e.cotes[1]}`)))),
      h('button', { type: 'button', class: 'bouton haut', id: 'commencer-souplesse', onclick: commencer }, 'Commencer, avec la voix')),
    h('section', { class: 'carte' }, h('h2', {}, 'Bien s’en servir'), h('ul', { class: 'puces' }, [
      'Après la séance ou le soir, jamais juste avant de sauter.', 'Ça tire un peu, ça ne fait pas mal. Si ça pince, tu relâches.', 'Sans à-coups, en respirant lentement.', 'Pas sur une zone blessée.'].map((t) => h('li', {}, t))),
      h('p', { class: 'discret' }, 'À quoi ça sert vraiment : à gagner en souplesse au fil des semaines, et à redescendre au calme. ', lien('https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12521117/', 'Les études'), ' ne trouvent presque aucun effet sur les courbatures. Et tenir un étirement une minute ou plus ', lien('https://pubmed.ncbi.nlm.nih.gov/21659901/', 'juste avant l’effort'), ' fait perdre un peu de force.'))] };
}
