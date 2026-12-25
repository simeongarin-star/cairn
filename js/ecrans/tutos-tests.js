// Comment bien faire chaque test, sans le fausser sans le vouloir.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { segments } from '../interface/champs.js';
import { dessinTest } from '../interface/dessins-tests.js';
import { EFFETS, FACONS, PAREIL, TUTOS } from '../config/tutos-tests.js';
import { TOUTES_STATS } from '../config/seuils.js';

export const facons = { detente: 'vol', elan: 'toucher' }; // la façon choisie : la même dans le tuto et dans le test
const vue = { cle: '', etape: 0 };
export const lienTuto = (id) => FACONS[id] && h('a', { class: 'carte avis identite lien-tuto', id: 'lien-tuto', href: `#/tuto/${id}` }, icone('coche'), h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, 'Comment bien faire le test'), h('span', { class: 'discret' }, 'Le geste en images, et ce qui fausse le résultat')), icone('droite'));
const FAIRE = { detente: '#/test/detente', elan: '#/test/elan', vitesse: '#/test/vitesse', shoot: '#/basket' }; // la séance de shoot se lance depuis la page Basket;

export function ecranTuto({ id, aller, rafraichir }) {
  const possibles = FACONS[id], stat = TOUTES_STATS.find((s) => s.id === id);
  if (!possibles || !stat) return null;
  const facon = facons[id] ?? possibles[0][0], t = TUTOS[facon], etapes = t.etapes.map((e, i) => (id === 'elan' && t.elan?.[i]) || e);
  if (vue.cle !== `${id}/${facon}`) Object.assign(vue, { cle: `${id}/${facon}`, etape: 0 });
  const [dessin, texte] = etapes[vue.etape], dernier = etapes.length - 1, etape = (n) => { vue.etape = n; rafraichir(); };
  return { titre: `Bien faire : ${stat.nom.toLowerCase()}`, retour: `#/stat/${id}`, contenu: [
    possibles.length > 1 && segments('Façon', possibles, facon, (x) => { facons[id] = x; rafraichir(); }),
    h('section', { class: 'carte pas-noeud' }, dessinTest(dessin, `Étape ${vue.etape + 1} : ${texte}`),
      segments('Étape', etapes.map((_, i) => [i, String(i + 1)]), vue.etape, etape),
      h('p', { class: 'consigne-noeud', 'aria-live': 'polite' }, texte),
      h('div', { class: 'deux-boutons' }, h('button', { type: 'button', class: 'bouton secondaire', id: 'tuto-avant', disabled: vue.etape === 0, onclick: () => etape(vue.etape - 1) }, 'Avant'),
        h('button', { type: 'button', class: 'bouton', id: 'tuto-apres', onclick: () => { if (vue.etape < dernier) etape(vue.etape + 1); else { vue.etape = 0; aller(FAIRE[id] ?? `#/stat/${id}`); } } }, vue.etape < dernier ? 'Étape suivante' : FAIRE[id] ? 'Faire le test' : 'Noter mon résultat'))),
    h('section', { class: 'carte' }, h('h2', {}, 'Ce qui fausse le résultat'), h('ul', { class: 'liste' }, t.fausse.map(([quoi, effet, pourquoi]) => h('li', { class: 'erreur-test' },
      h('p', { class: 'fort' }, quoi), h('span', { class: `effet-test ${effet}` }, EFFETS[effet]), h('p', { class: 'discret' }, pourquoi))))),
    t.attention && h('p', { class: 'avertissement' }, t.attention),
    h('section', { class: 'carte' }, h('h2', {}, 'Toujours pareil'), h('p', {}, h('span', { class: 'fort' }, 'Combien d’essais : '), t.essais), h('ul', { class: 'puces' }, PAREIL.map((x) => h('li', {}, x)))),
    t.sources.length > 0 && h('p', { class: 'discret' }, 'Pour aller plus loin : ', t.sources.map(([nom, href], i) => [i > 0 && ', ', h('a', { class: 'lien-texte', href, target: '_blank', rel: 'noopener' }, nom)]), '.')] };
}
