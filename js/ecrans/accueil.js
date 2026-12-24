// Les nouveaux arrivants : la bienvenue, puis une courte visite de l'appli.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { pastille } from '../interface/rang.js';
import { animerDecor, decor } from '../interface/scene.js';
import { etat } from '../donnees/magasin.js';
import { RANGS, STATS_MIN_POUR_RANG_GLOBAL } from '../config/seuils.js';
import { SPORTS } from '../config/sports.js';
import { noterVisite } from '../plateforme/preferences.js';
import { installee, surIphone } from '../plateforme/installation.js';
import { amisPossibles } from '../donnees/amis.js';

export function ecranBienvenue() {
  const installerAvant = surIphone && !installee(); // sur iPhone, l'appli installée ne voit pas ce qui est noté dans Safari
  const scene = h('section', { class: 'scene' },
    h('div', { class: 'scene-horizon' }), decor(),
    h('div', { class: 'scene-texte' }, h('h2', {}, 'Pose ta première pierre'), h('p', {}, 'Suis tes séances, monte du rang\u00a0E au rang\u00a0S et trouve des trajets.')),
    h('div', { class: 'scene-actions' },
      installerAvant ? h('a', { class: 'bouton', href: '#/installer' }, 'Installer Cairn') : h('a', { class: 'bouton', href: '#/profil/modifier' }, 'Créer mon profil'),
      h('a', { class: 'lien', href: '#/reglages' }, 'J’ai déjà une sauvegarde'),
      h('p', {}, installerAvant ? 'Installe l’appli avant de créer ton profil : elle ne voit pas ce que tu notes dans Safari.' : 'Ton profil sert à calculer tes rangs. Il reste sur ton téléphone.')));
  requestAnimationFrame(() => scene.isConnected && animerDecor(scene)); // une fois l'écran affiché
  return { titre: 'Cairn', sansOnglets: true, scene: true, contenu: scene };
}

const rangee = (...x) => h('div', { class: 'visite-image', 'aria-hidden': 'true' }, x);
const etapes = () => [
  { titre: 'Tes rangs, de E à S', image: rangee(RANGS.map((r) => pastille(r))),
    texte: `Tu as 6 stats : détente, shoot, force, vitesse, endurance et régularité. Remplis-en ${STATS_MIN_POUR_RANG_GLOBAL} pour avoir ton rang global.`, ou: 'Onglet Profil : touche une stat pour la mesurer.' },
  { titre: 'Tous tes sports', image: rangee(SPORTS.slice(0, 7).map((s) => icone(s.id))),
    texte: 'Note tes tirs, tes séries de muscu, tes sorties et tes prises de pêche. Chaque séance donne de l’XP.', ou: 'Onglet Sports : choisis ton sport, puis lance-toi.' },
  { titre: 'La carte et le GPS', image: rangee(icone('carte'), icone('position'), icone('fleche')),
    texte: 'Trouve une boucle à la distance que tu veux ou un circuit balisé, puis laisse-toi guider. Garde l’écran allumé pendant la sortie.', ou: 'Onglet Carte : « Créer un trajet » ou « Circuits ici ».' },
  { titre: 'Ton programme', image: rangee(icone('planning')),
    texte: 'L’assistant place tes séances autour des cours et du club, avec assez de repos.', ou: 'Onglet Planning : « Créer un programme ».' },
  amisPossibles() && { titre: 'Tes amis', image: rangee(icone('amis'), icone('photo'), icone('coeur')),
    texte: 'Publie une sortie ou une prise avec des photos, et vois celles de tes amis. Le compte est facultatif, et rien ne part sans que tu appuies sur Publier.', ou: 'Onglet Amis : crée un compte avec le code d’invitation.' },
  { titre: 'Garde tes données', image: rangee(icone('journal'), icone('reglages')),
    texte: 'Ton journal n’existe que sur ce téléphone. Fais une sauvegarde de temps en temps : l’appli te le rappelle.', ou: 'Profil, puis les réglages en haut à droite.' },
].filter(Boolean);

let numero = 0;
// Pas de compte sur la version simple en ligne : l'étape « Tes amis » n'apparaît alors pas.
export const commencerVisite = () => { numero = 0; };
export function ecranVisite({ aller, rafraichir }) {
  const liste = etapes(), e = liste[Math.min(numero, liste.length - 1)], derniere = numero >= liste.length - 1;
  const finir = (adresse) => { noterVisite(); numero = 0; aller(adresse); };
  const bouger = (n) => { numero = n; rafraichir(); document.getElementById('visite-titre')?.focus({ preventScroll: true }); };
  return { titre: 'Visite', sansOnglets: true, contenu: h('section', { class: 'carte visite' },
    h('p', { class: 'discret' }, `${numero + 1} sur ${liste.length}`),
    e.image, h('h2', { id: 'visite-titre', tabindex: -1 }, e.titre), h('p', {}, e.texte), h('p', { class: 'discret' }, e.ou),
    derniere
      ? [h('button', { type: 'button', class: 'bouton', onclick: () => finir(etat.activites.length ? '#/profil' : '#/sports') }, etat.activites.length ? 'Terminer' : 'Commencer ma première séance'),
        h('button', { type: 'button', class: 'bouton secondaire', onclick: () => finir('#/profil') }, 'Voir mon profil')]
      : [h('button', { type: 'button', class: 'bouton', onclick: () => bouger(numero + 1) }, 'Suivant'),
        h('div', { class: 'entre' }, numero > 0 ? h('button', { type: 'button', class: 'lien', onclick: () => bouger(numero - 1) }, 'Retour') : h('span', {}),
          h('button', { type: 'button', class: 'lien', onclick: () => finir('#/profil') }, 'Passer la visite'))]) };
}
