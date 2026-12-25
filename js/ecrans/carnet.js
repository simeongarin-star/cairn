// Le carnet de prises : toutes les photos au même endroit, et la fiche de chaque prise.
import { h } from '../interface/dom.js';
import { choix } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { dateCourte, dateLongue, pluriel } from '../interface/textes.js';
import { etat } from '../donnees/magasin.js';
import { carnet, trierPrises, especesPechees, heuresPrises } from '../logique/peche.js';
import { nombre } from '../logique/nombres.js';

const vue = { espece: '', tri: 'date' };
const mesures = (p) => [p.taille && `${nombre(p.taille, 1)} cm`, p.poids && `${nombre(p.poids, 2)} kg`].filter(Boolean).join(' · ');
const adresse = (p) => `#/prise/${encodeURIComponent(`${p.sortie}~${p.place}`)}`;

export const galerie = (prises) => h('ul', { class: 'galerie' }, prises.map((p) => h('li', {}, h('a', { href: adresse(p) },
  p.photo ? h('img', { src: p.photo, alt: '', loading: 'lazy' }) : h('span', { class: 'sans-photo' }, icone('peche')),
  h('span', { class: 'fort note bloc' }, p.espece), h('span', { class: 'discret note bloc' }, mesures(p) || dateCourte(p.jour))))));

export function ecranCarnet({ rafraichir }) {
  const toutes = carnet(etat.activites), especes = especesPechees(toutes);
  if (!especes.includes(vue.espece)) vue.espece = '';
  const montrees = trierPrises(toutes, vue.espece, vue.tri), heures = heuresPrises(etat.activites);
  const regler = (cle) => (e) => { vue[cle] = e.target.value; rafraichir(); };
  if (!toutes.length) return { titre: 'Carnet de prises', retour: '#/peche', contenu: h('section', { class: 'carte vide' }, h('p', {}, 'Tes prises et leurs photos s’afficheront ici.'), h('a', { class: 'bouton', href: '#/peche' }, 'Commencer une sortie')) };
  return { titre: 'Carnet de prises', retour: '#/peche', contenu: [
    h('div', { class: 'filtres' },
      choix([['', 'Toutes les espèces'], ...especes.map((x) => [x, x])], vue.espece, { id: 'carnet-espece', 'aria-label': 'Espèce', onchange: regler('espece') }),
      choix([['date', 'Les plus récentes'], ['taille', 'Les plus grandes'], ['poids', 'Les plus lourdes']], vue.tri, { id: 'carnet-tri', 'aria-label': 'Ordre', onchange: regler('tri') })),
    h('p', { class: 'discret' }, [pluriel(montrees.length, 'prise'), montrees.some((p) => p.gardee === false) && `dont ${pluriel(montrees.filter((p) => p.gardee === false).length, 'relâchée')}`].filter(Boolean).join(', ')),
    montrees.length ? galerie(montrees) : h('p', {}, vue.tri === 'taille' ? 'Aucune taille notée.' : 'Aucun poids noté.'),
    heures && h('section', { class: 'carte' }, h('h2', {}, 'Tes meilleures heures'), h('p', {}, `${heures.part} % de tes prises entre ${heures.debut} h et ${heures.fin} h`),
      h('p', { class: 'discret' }, `Sur ${pluriel(heures.total, 'prise')} avec l’heure notée. Ça dépend aussi des heures où tu pêches.`))] };
}

export function ecranPrise({ id }) {
  const coupe = id.lastIndexOf('~'), p = carnet(etat.activites).find((x) => x.sortie === id.slice(0, coupe) && x.place === Number(id.slice(coupe + 1)));
  if (!p) return null;
  const spot = etat.spots.find((s) => s.id === p.spot), ligne = (nom, v) => v && h('tr', {}, h('th', { scope: 'row' }, nom), h('td', {}, v));
  return { titre: p.espece, retour: '#/peche/carnet', contenu: [
    p.photo && h('img', { class: 'photo-entiere', src: p.photo, alt: `Photo : ${p.espece}` }),
    h('section', { class: 'carte' }, h('table', {}, h('tbody', {},
      ligne('Taille', p.taille && `${nombre(p.taille, 1)} cm`), ligne('Poids', p.poids && `${nombre(p.poids, 2)} kg`), ligne('Leurre ou appât', p.leurre), ligne('Ensuite', p.gardee === true ? 'Gardé' : p.gardee === false && 'Relâché'),
      ligne('Date', dateLongue(p.jour)), ligne('Heure', p.heure && p.heure.replace(/^0/, '').replace(':', ' h ')), ligne('Spot', spot ? h('a', { class: 'lien-texte', href: `#/spot/${encodeURIComponent(spot.id)}` }, spot.nom) : p.lieu)))),
    h('a', { class: 'bouton secondaire', href: `#/activite/${encodeURIComponent(p.sortie)}` }, 'Voir la sortie')] };
}
