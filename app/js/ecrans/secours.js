// Une fiche « que faire » : l'urgence d'abord, puis les gestes dans l'ordre. Tout est dans l'appli, rien à télécharger.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { FICHES } from '../config/secours.js';
import { boutonAppel } from './sos.js';

export function ecranSecours({ id }) {
  const f = FICHES.find((x) => x.id === id);
  if (!f) return null;
  return { titre: f.nom, retour: '#/sos', contenu: [
    h('section', { class: 'carte avis' }, h('h2', {}, f.urgence.numero ? 'Appelle le 112 si' : 'Va aux urgences si'), h('p', {}, f.urgence.quand), f.urgence.numero ? boutonAppel() : h('p', { class: 'discret' }, 'Personne pour t’emmener, ou tu hésites ? Le 15 te conseille, jour et nuit.')),
    h('section', { class: 'carte' }, h('h2', {}, 'Ce que tu fais'), h('ol', { class: 'sos-dire gestes' }, f.etapes.map((t) => h('li', {}, t)))),
    h('section', { class: 'carte' }, h('h2', {}, 'Ce que tu ne fais pas'), h('ul', { class: 'interdits' }, f.non.map((t) => h('li', {}, icone('croix'), h('span', {}, t)))),
      h('p', {}, h('span', { class: 'fort' }, 'Ensuite. '), f.apres), f.lien && h('a', { class: 'bouton secondaire', href: f.lien[1] }, f.lien[0])),
    h('p', { class: 'discret' }, 'Source : ', h('a', { class: 'lien-texte', href: f.source[1], target: '_blank', rel: 'noopener' }, f.source[0]), '. Cette fiche aide en attendant, elle ne remplace pas les secours ni un médecin. Pour apprendre les gestes pour de vrai : la formation PSC, en une journée.')] };
}
