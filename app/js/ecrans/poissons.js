// Reconnaître un poisson : par une photo, ou en choisissant ce qu'on voit. Tout est dans le téléphone.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { essayer } from '../interface/message.js';
import { dessinPoisson } from '../interface/dessins-poissons.js';
import { etat, modifierBrouillon } from '../donnees/magasin.js';
import { ouvrirImage, tropGros } from '../plateforme/fichiers.js';
import { iaPrete, reconnaitre } from '../plateforme/ia-poissons.js';
import { avisPhoto } from '../logique/poissons.js';
import { POISSONS, SOURCES, TRAITS } from '../config/poissons.js';
import { PHOTOS_POISSONS } from '../config/photos-poissons.js';

let trait = 'tous', vue = null, prete = false; // vue : la photo du moment, oubliée en quittant l'écran
const enPeche = () => Boolean(etat.brouillons.peche), nomDe = (id) => POISSONS.find((x) => x.id === id)?.nom;
const image = (id, alt = '') => h('img', { class: 'photo-poisson', src: `photos/${id}.webp`, alt, width: 480, height: 320, loading: 'lazy', decoding: 'async' });
const oublier = () => { if (vue) URL.revokeObjectURL(vue.url); vue = null; };
addEventListener('hashchange', () => { if (!/^#\/(peche\/poissons|poisson\/)/.test(location.hash)) oublier(); });

function cartePhoto(rafraichir) {
  const regarder = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    await essayer(async () => {
      if (tropGros(f, 40)) throw new Error('Cette photo est trop lourde.');
      oublier();
      const v = vue = { url: URL.createObjectURL(f), avis: null };
      rafraichir();
      try { v.avis = avisPhoto(await reconnaitre(await ouvrirImage(v.url))); prete = true; } catch (x) { if (vue === v) oublier(); throw x; } finally { if (/poissons$/.test(location.hash)) rafraichir(); }
    });
  };
  if (!prete) iaPrete().then((oui) => { if (oui && !prete) { prete = true; if (/poissons$/.test(location.hash) && !vue) rafraichir(); } });
  const a = vue?.avis;
  return h('section', { class: 'carte photo-ia' }, h('h2', {}, !vue ? 'Montre-le en photo' : !a ? 'Je regarde…' : a.titre),
    vue ? h('img', { class: 'photo-poisson', src: vue.url, alt: 'Ta photo' }) : h('p', {}, 'De côté, en entier. La photo reste dans ton téléphone.'),
    h('div', { 'aria-live': 'polite' }, a?.conseil && h('p', {}, a.conseil),
      a?.choix.map(({ id, sur }) => h('a', { class: 'piege', href: `#/poisson/${id}` }, h('span', { class: 'mini-poisson' }, image(id)), h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, nomDe(id)), h('span', { class: 'bloc discret' }, sur)), icone('droite')))),
    h('input', { type: 'file', accept: 'image/*', id: 'photo-ia', class: 'invisible', onchange: regarder, disabled: Boolean(vue && !a) }),
    h('label', { class: a ? 'bouton secondaire' : 'bouton', for: 'photo-ia' }, icone('photo'), vue ? 'Une autre photo' : 'Prendre une photo'),
    !prete && !vue && h('p', { class: 'discret' }, 'La première fois, il faut du réseau (9 Mo).'));
}
export function ecranPoissons({ rafraichir }) {
  const vus = POISSONS.filter((p) => trait === 'tous' || p.traits.includes(trait));
  return { titre: 'Quel poisson ?', retour: enPeche() ? '#/peche/sortie' : '#/peche', contenu: [
    cartePhoto(rafraichir),
    h('section', { class: 'carte' }, h('h2', {}, 'Ou cherche toi-même'), h('div', { class: 'traits', role: 'group', 'aria-label': 'Ce que tu vois sur le poisson' }, TRAITS.map(([id, nom]) =>
      h('button', { type: 'button', class: 'puce-choix', id: `trait-${id}`, 'aria-pressed': String(id === trait), onclick: () => { trait = id; rafraichir(); } }, nom)))),
    h('section', { class: 'grille-poissons', 'aria-label': 'Les poissons' }, vus.map((p) => h('a', { class: 'carte-poisson', href: `#/poisson/${p.id}` }, image(p.id), h('span', { class: 'fort' }, p.nom))))] };
}
export function ecranPoisson({ id, aller }) {
  const p = POISSONS.find((x) => x.id === id);
  if (!p) return null;
  const [auteur, licence, observation] = PHOTOS_POISSONS[id];
  return { titre: p.nom, retour: '#/peche/poissons', contenu: [
    h('figure', { class: 'grande-photo' }, image(id, p.nom), h('figcaption', { class: 'discret' }, 'Photo : ', h('a', { class: 'lien-texte', href: `https://www.inaturalist.org/observations/${observation}`, target: '_blank', rel: 'noopener' }, auteur), ', ', licence === 'CC0' ? 'CC0' : h('a', { class: 'lien-texte', href: 'https://creativecommons.org/licenses/by/4.0/deed.fr', target: '_blank', rel: 'noopener' }, 'CC BY'), licence === 'CC0' ? '.' : ', recadrée.')),
    enPeche() && h('button', { type: 'button', class: 'bouton', id: 'cest-lui', onclick: async () => { await modifierBrouillon('peche', { espece: p.nom }, { silencieux: true }); oublier(); aller('#/peche/sortie'); } }, 'C’est lui, je note ma prise'),
    h('section', { class: 'carte' }, h('h2', {}, 'Où regarder'), dessinPoisson(id, `${p.nom} : ${p.reperes.map(([, t]) => t.toLowerCase()).join(', ')}.`, p.reperes.map(([ou]) => ou)),
      h('ol', { class: 'reperes' }, p.reperes.map(([, texte], i) => h('li', {}, h('span', { class: 'numero', 'aria-hidden': 'true' }, String(i + 1)), texte))),
      h('p', { class: 'discret' }, `Souvent ${p.taille}`), p.note && h('p', {}, p.note)),
    p.pieges.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Ne le confonds pas avec'), p.pieges.map(([autre, texte]) => h('a', { class: 'piege', href: `#/poisson/${autre}` }, h('span', { class: 'mini-poisson' }, image(autre)),
      h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, nomDe(autre)), h('span', { class: 'bloc' }, texte)), icone('droite')))),
    h('p', { class: 'discret' }, 'Dans le doute, relâche-le. Sources : ', SOURCES.map(([nom, href], i) => [i > 0 && ', ', h('a', { class: 'lien-texte', href, target: '_blank', rel: 'noopener' }, nom)]), '.')] };
}
