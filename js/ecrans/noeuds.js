// Le guide des nœuds et des montages. Tout est dans l'appli : ça marche au bord de l'eau, sans réseau.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { segments } from '../interface/champs.js';
import { animerNoeud, dessinNoeud } from '../interface/fil.js';
import { raccourcis } from '../interface/bandeau.js';
import { garderAllume } from '../plateforme/ecran.js';
import { BESOINS, BROCHET, CONSEILS, MONTAGES, NOEUDS } from '../config/noeuds.js';

const NIVEAU = (n) => `${n.niveau}, ${n.minutes} min`;
export function ecranNoeuds() {
  return { titre: 'Nœuds et montages', retour: '#/peche', contenu: [
    h('section', { class: 'carte' }, h('h2', {}, 'Je veux…'), h('div', { class: 'besoins' }, BESOINS.map(([nom, href]) => h('a', { class: 'bouton secondaire', href }, nom, icone('droite'))))),
    h('section', { class: 'carte' }, h('h2', {}, 'Les nœuds'), h('ul', { class: 'liste' }, NOEUDS.map((n) => h('li', {}, h('a', { class: 'ligne ligne-noeud', href: `#/noeud/${n.id}` }, h('span', { class: 'mini-noeud', 'aria-hidden': 'true' }, dessinNoeud(n.id, n.etapes.length - (n.id === 'fg' ? 3 : 2), '')),
      h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, n.nom), h('span', { class: 'discret bloc' }, n.pour), h('span', { class: 'discret bloc' }, NIVEAU(n))), icone('droite')))))),
    h('section', { class: 'carte' }, h('h2', {}, 'Les montages'), raccourcis(MONTAGES.map((m) => ['peche', 'peche', m.nom, m.pour, `#/montage/${m.id}`]))),
    h('section', { class: 'carte' }, h('h2', {}, 'À chaque nœud'), CONSEILS.map(([i, titre, texte]) => h('div', { class: 'alerte-temps' }, icone(i), h('div', { class: 'pousse' }, h('p', { class: 'fort' }, titre), h('p', {}, texte)))))] };
}

const vue = { id: null, etape: 0 };
export function ecranNoeud({ id, rafraichir }) {
  const n = NOEUDS.find((x) => x.id === id);
  if (!n) return null;
  if (vue.id !== id) {
    if (!vue.id) addEventListener('hashchange', function sortir() { if (location.hash.startsWith('#/noeud/')) return; removeEventListener('hashchange', sortir); garderAllume(false); vue.id = null; });
    Object.assign(vue, { id, etape: 0, jouer: true });
    garderAllume(true); // les mains sont prises : l'écran ne doit pas s'éteindre
  }
  const dernier = n.etapes.length - 1, texte = n.etapes[vue.etape], dessin = dessinNoeud(id, vue.etape, `Étape ${vue.etape + 1} : ${texte}`);
  const aller = (etape) => { Object.assign(vue, { etape, jouer: true }); rafraichir(); };
  if (vue.jouer) { vue.jouer = false; setTimeout(() => animerNoeud(dessin, id, vue.etape), 250); }
  return { titre: n.nom, retour: '#/peche/noeuds', contenu: [
    h('section', { class: 'carte pas-noeud' }, dessin,
      segments('Étape', n.etapes.map((_, i) => [i, String(i + 1)]), vue.etape, aller),
      h('p', { class: 'consigne-noeud', 'aria-live': 'polite' }, texte),
      h('div', { class: 'deux-boutons' }, h('button', { type: 'button', class: 'bouton secondaire', id: 'noeud-avant', disabled: vue.etape === 0, onclick: () => aller(vue.etape - 1) }, 'Avant'),
        vue.etape < dernier ? h('button', { type: 'button', class: 'bouton', id: 'noeud-apres', onclick: () => aller(vue.etape + 1) }, 'Étape suivante') : h('button', { type: 'button', class: 'bouton', id: 'noeud-apres', onclick: () => aller(0) }, 'Revoir du début')),
      h('button', { type: 'button', class: 'lien', id: 'rejouer', onclick: () => animerNoeud(dessin, id, vue.etape) }, icone('jouer'), 'Rejouer le geste')),
    h('section', { class: 'carte' }, h('h2', {}, 'À quoi il sert'), h('p', {}, `${n.pour}.`), h('p', {}, h('span', { class: 'fort' }, 'Quel fil : '), n.fil), n.astuce && h('p', {}, h('span', { class: 'fort' }, 'Astuce : '), n.astuce), h('p', { class: 'discret' }, `${NIVEAU(n)}. Le premier essai se fait chez toi, avec de la ficelle.`)),
    MONTAGES.some((m) => m.parties.some((p) => p.noeud === id)) && h('section', { class: 'carte' }, h('h2', {}, 'Dans ces montages'), raccourcis(MONTAGES.filter((m) => m.parties.some((p) => p.noeud === id)).map((m) => ['peche', 'peche', m.nom, m.pour, `#/montage/${m.id}`]))),
    h('p', { class: 'discret' }, 'Dessins de Cairn. Gestes vérifiés sur : ', n.sources.map(([nom, href], i) => [i > 0 && ', ', h('a', { class: 'lien-texte', href, target: '_blank', rel: 'noopener' }, nom)]), '.')] };
}

// Chaque pièce d'un montage, sur le fil qui descend.
const PIECES = {
  tresse: () => [], fluo: () => [],
  noeud: () => [h('ellipse', { class: 'piece-pleine', cx: 24, cy: 28, rx: 7, ry: 10 }), h('path', { class: 'piece-trait', d: 'M17 24l14 3M17 30l14 3' })],
  agrafe: () => [h('circle', { class: 'piece-metal', cx: 24, cy: 14, r: 5 }), h('rect', { class: 'piece-metal pleine', x: 20, y: 19, width: 8, height: 8, rx: 2 }), h('path', { class: 'piece-metal', d: 'M24 27c-7 5-7 18 0 18s7-9 2-14' })],
  cuillere: () => [h('circle', { class: 'piece-metal', cx: 24, cy: 6, r: 4 }), h('path', { class: 'piece-metal', d: 'M24 10v34' }), h('path', { class: 'piece-vive', d: 'M27 14c10 4 10 18 1 22c-4-7-4-15-1-22Z' }), h('path', { class: 'piece-metal', d: 'M24 44v4c0 7-9 7-9 0M24 48c0 7 9 7 9 0' })],
  tete: () => [h('circle', { class: 'piece-metal pleine', cx: 24, cy: 12, r: 6 }), h('path', { class: 'piece-vive', d: 'M18 18h12l-2 18c-1 5 5 8 7 12H13c2-4 8-7 7-12Z' }), h('path', { class: 'piece-metal', d: 'M30 20c10 6 8 18-1 16' })],
  texan: () => [h('path', { class: 'piece-vive', d: 'M20 10h8l2 34c-1 6-11 6-12 0Z' }), h('path', { class: 'piece-metal', d: 'M24 4v7l8 4v14c0 6-6 7-8 2' })],
  plomb: () => [h('path', { class: 'piece-metal pleine', d: 'M24 12c5 6 8 12 8 18a8 8 0 0 1-16 0c0-6 3-12 8-18Z' })],
  perle: () => [h('circle', { class: 'piece-vive', cx: 24, cy: 28, r: 7 })],
  flotteur: () => [h('path', { class: 'piece-metal', d: 'M24 2v14M24 40v12' }), h('path', { class: 'piece-vive', d: 'M24 12c9 6 9 20 0 30c-9-10-9-24 0-30Z' })],
  hamecon: () => [h('path', { class: 'piece-metal', d: 'M24 4v30c0 14-17 12-15-2l5 4' })],
};
export function ecranMontage({ id }) {
  const m = MONTAGES.find((x) => x.id === id);
  if (!m) return null;
  let fil = 'tresse';
  const lignes = m.parties.map((p, i) => {
    const haut = fil, suite = m.parties[i + 1]?.dessin, metal = p.dessin === 'agrafe', tenu = ['cuillere', 'tete'].includes(p.dessin) && m.parties[i - 1]?.dessin === 'agrafe', fin = !suite || (metal && ['cuillere', 'tete'].includes(suite)); // l'agrafe porte le leurre : plus de fil entre les deux
    if (p.dessin === 'fluo' || p.dessin === 'tresse') fil = p.dessin;
    return h('li', {}, h('svg', { class: 'piece', viewBox: '0 0 48 56', 'aria-hidden': 'true' }, !tenu && h('path', { class: `piece-fil ${i ? haut : fil}`, d: `M24 -400V${metal ? 9 : fin ? 4 : 28}` }), !fin && h('path', { class: `piece-fil ${fil}`, d: `M24 ${metal ? 45 : 28}V500` }), PIECES[p.dessin]()),
      h('div', { class: 'pousse' }, h('p', { class: 'fort' }, p.nom), h('p', {}, p.detail), p.noeud && h('a', { class: 'lien-texte', href: `#/noeud/${p.noeud}` }, `Voir le nœud : ${NOEUDS.find((n) => n.id === p.noeud).nom.toLowerCase()}`)));
  });
  return { titre: m.nom, retour: '#/peche/noeuds', contenu: [
    h('section', { class: 'carte' }, h('p', { class: 'fort' }, m.pour), h('p', { class: 'discret' }, 'De haut en bas : de ta canne jusqu’à l’eau.'), h('ol', { class: 'montage' }, lignes)),
    h('section', { class: 'carte' }, h('h2', {}, 'Dans l’eau'), h('p', {}, m.conseil)),
    ['cuillere', 'souple', 'texan'].includes(id) && h('div', { class: 'alerte-temps' }, icone('attention'), h('div', { class: 'pousse' }, h('p', { class: 'fort' }, 'Du brochet dans le coin ?'), h('p', {}, BROCHET))),
    h('p', { class: 'discret' }, 'Ces montages sont ceux qu’on voit partout ; les tailles sont un point de départ. Selon la rivière, les leurres, les appâts ou le nombre d’hameçons sont limités : ', h('a', { class: 'lien-texte', href: '#/peche/regles' }, 'regarde les règles'), '.')] };
}
