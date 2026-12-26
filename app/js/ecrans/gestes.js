// Les gestes de muscu en dessins : la liste, et la page d'un exercice.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { animerMuscu, dessinMuscu, DESSINS_MUSCU } from '../interface/dessins-muscu.js';
import { GESTES } from '../config/coach.js';
import { EXERCICES } from '../config/exercices.js';

const conseil = (id) => GESTES[id].split(' : ').slice(1).join(' : ').replace(/^./, (x) => x.toUpperCase());
const voir = (id) => { const dessin = dessinMuscu(id, `${conseil(id)} À gauche le bon geste, à droite l’erreur.`), jouer = () => animerMuscu(dessin, id); return [dessin, jouer, h('button', { type: 'button', class: 'lien', id: 'rejouer', onclick: jouer }, icone('jouer'), 'Rejouer')]; };
export function carteGeste(id) {
  if (!DESSINS_MUSCU.includes(id)) return null;
  const [dessin, jouer, rejouer] = voir(id);
  setTimeout(jouer, 250);
  return h('section', { class: 'carte pas-noeud' }, dessin, h('p', { class: 'consigne-noeud' }, conseil(id)), rejouer);
}
// Pendant la séance : replié, sauf la première fois. Il reste comme on l'a laissé.
const ouverts = new Map();
export function gesteReplie(id, premiere) {
  if (!DESSINS_MUSCU.includes(id)) return null;
  const [dessin, jouer, rejouer] = voir(id), ouvert = ouverts.get(id) ?? premiere;
  if (!ouverts.has(id) && ouvert) setTimeout(jouer, 250);
  ouverts.set(id, ouvert);
  return h('details', { class: 'geste-dessin', id: `geste-${id}`, open: ouvert, ontoggle: (e) => { if (e.target.open !== ouverts.get(id)) { ouverts.set(id, e.target.open); if (e.target.open) jouer(); } } },
    h('summary', { class: 'lien au-bord' }, 'Le geste en dessin'), dessin, h('p', {}, conseil(id)), rejouer);
}
export function ecranGestes() {
  return { titre: 'Les bons gestes', retour: '#/muscu', contenu: [...new Set(EXERCICES.map((e) => e.groupe))].map((g) => h('section', { class: 'carte' }, h('h2', {}, g), h('div', { class: 'grille-gestes' }, EXERCICES.filter((e) => e.groupe === g).map((e) =>
    h('a', { href: `#/geste/${e.id}` }, h('span', { class: 'mini-geste', 'aria-hidden': 'true' }, dessinMuscu(e.id, '')), h('span', { class: 'fort' }, e.nom)))))) };
}
export function ecranGeste({ id }) {
  const e = EXERCICES.find((x) => x.id === id);
  return e ? { titre: e.nom, retour: '#/muscu/gestes', contenu: carteGeste(id) } : null;
}
