// « Ce qui marche pour toi » : tes leurres, tes heures et tes spots, avec ton carnet et rien d'autre. Tout reste sur le téléphone.
import { h } from '../interface/dom.js';
import { choix } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { barre } from '../interface/jauge.js';
import { pluriel } from '../interface/textes.js';
import { etat } from '../donnees/magasin.js';
import { carnet, especesPechees } from '../logique/peche.js';
import { ceQuiMarche, MINIMUM } from '../logique/reussites.js';
import { nombre } from '../logique/nombres.js';

const vue = { espece: '' };
const parHeure = (v) => (v >= 1 ? `${nombre(v, 1)} prises par heure` : `1 prise toutes les ${v > 0 ? pluriel(Math.max(2, Math.round(1 / v)), 'heure') : '…'}`);
export const lienReussites = () => h('a', { class: 'carte identite', href: '#/peche/reussites' }, h('span', { class: 'jeton', 'data-sport': 'peche' }, icone('peche')), h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, 'Ce qui marche pour toi'), h('span', { class: 'discret' }, 'Tes meilleurs leurres, heures et spots')), icone('droite'));

const classement = (titre, liste, detail, note, vide) => h('section', { class: 'carte' }, h('h2', {}, titre),
  liste.length ? [h('ol', { class: 'classement' }, liste.slice(0, 5).map((x, i) => h('li', {}, h('p', { class: 'entre' }, h('span', { class: i ? null : 'fort' }, x.nom), h('span', { class: 'discret' }, pluriel(x.nombre, 'prise'))), barre(x.valeur / liste[0].valeur, x.nom), h('p', { class: 'discret note' }, detail(x))))), h('p', { class: 'discret' }, note)]
    : h('p', { class: 'discret' }, vide));

export function ecranReussites({ rafraichir }) {
  const prises = carnet(etat.activites), especes = especesPechees(prises);
  if (!especes.includes(vue.espece)) vue.espece = '';
  const r = ceQuiMarche(etat.activites, { espece: vue.espece, spots: etat.spots }), [leurre, heure, spot] = [r.leurres[0], r.heures[0], r.spots[0]];
  const resume = [leurre && ['Leurre', leurre.nom, leurre.nombre], heure && ['Moment', `${heure.nom}, ${heure.de} h à ${heure.a} h`, heure.nombre], spot && ['Spot', spot.nom, spot.nombre]].filter(Boolean), sur = resume.length > 0 && resume.every(([, , n]) => n >= MINIMUM.sur);
  return { titre: 'Ce qui marche', retour: '#/peche', contenu: [
    especes.length > 1 && choix([['', 'Toutes les espèces'], ...especes.map((x) => [x, x])], vue.espece, { id: 'reussites-espece', 'aria-label': 'Espèce', onchange: (e) => { vue.espece = e.target.value; rafraichir(); } }),
    r.manque > 0 ? h('section', { class: 'carte' }, h('h2', {}, 'Encore un peu de patience'), h('p', {}, `Il me faut ${MINIMUM.prises} prises${vue.espece ? ` de cette espèce` : ''} pour voir quelque chose. Il en manque ${r.manque}.`), h('p', { class: 'discret' }, 'Note le leurre et l’heure à chaque poisson, et enregistre aussi les sorties sans prise : elles comptent.'))
      : [resume.length > 0 && h('section', { class: 'carte' }, h('h2', {}, sur ? 'Ta meilleure recette' : 'Ta meilleure piste'), h('dl', { class: 'recette' }, resume.map(([nom, v]) => h('div', {}, h('dt', { class: 'discret' }, nom), h('dd', { class: 'fort' }, v)))),
        h('p', { class: 'discret' }, `Avec ${pluriel(r.prises, 'prise')} en ${pluriel(r.sorties, 'sortie')} et ${pluriel(Math.round(r.minutes / 60), 'heure')} de pêche. ${sur ? 'Plus tu notes, plus c’est juste.' : 'C’est encore peu : prends ça comme une idée à essayer.'}`)),
      classement('Leurres et appâts', r.leurres, (x) => [`en ${pluriel(x.sorties, 'sortie')}`, x.belle && `plus grande : ${nombre(x.belle, 1)} cm`].filter(Boolean).join(', '), 'Celui que tu mets le plus souvent est avantagé : Cairn ne sait pas combien de temps tu as gardé chaque leurre.', `Note le leurre sur au moins ${MINIMUM.prises} prises.`),
      classement('Moments de la journée', r.heures.map((x) => ({ ...x, nom: `${x.nom}, ${x.de} h à ${x.a} h` })), (x) => `${parHeure(x.valeur)}, en ${pluriel(Math.round(x.heures), 'heure')} de pêche`, 'Compté par heure passée au bord de l’eau, donc les moments où tu y vas souvent ne sont pas avantagés.', `Note l’heure sur au moins ${MINIMUM.prises} prises.`),
      classement('Spots', r.spots, (x) => `${parHeure(x.valeur)}, en ${pluriel(x.sorties, 'sortie')}`, 'Seulement les spots où tu es allé au moins deux fois.', 'Retourne deux fois au même spot, et enregistre-le dans ta sortie.')],
    h('p', { class: 'discret' }, 'Calculé sur ton téléphone. Tes spots ne sont envoyés à personne.')] };
}
