// Installer Cairn depuis le navigateur, sans magasin d'applis.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { etat } from '../donnees/magasin.js';
import { copierTexte } from '../plateforme/fichiers.js';
import { installee, installer, navigateurCache, peutInstaller, surIphone } from '../plateforme/installation.js';

const etape = (nom, titre, detail) => h('li', {}, icone(nom), h('div', { class: 'pousse' }, h('p', { class: 'fort' }, titre), h('p', { class: 'discret' }, detail)));
const adresse = () => location.origin + location.pathname;
const copier = () => essayer(async () => { await copierTexte(adresse()); message('Adresse copiée.'); });

const IPHONE = () => [
  etape('partager', 'Touche « Partager »', 'Le carré avec une flèche vers le haut. Tu ne le vois pas ? Il est dans le menu ⋯ de Safari.'),
  etape('ajouter', 'Choisis « Sur l’écran d’accueil »', 'Descends dans la liste. Si l’iPhone parle d’« app web » ou de « web app », laisse activé.'),
  etape('profil', 'Ouvre Cairn depuis son icône', etat.profil ? 'Puis importe ta sauvegarde dans les réglages.' : 'Crée ton profil là, pas dans Safari.'),
];
const ANDROID = () => [
  etape('points', 'Ouvre le menu ⋮ de Chrome', 'En haut à droite.'),
  etape('ajouter', 'Touche « Installer l’application »', 'Selon le téléphone : « Ajouter à l’écran d’accueil ».'),
];

export function ecranInstaller({ rafraichir }) {
  const retour = etat.profil ? '#/reglages' : '#/profil';
  if (installee()) return { titre: 'Installer Cairn', retour, contenu: h('section', { class: 'carte' }, h('p', {}, 'Cairn est déjà installée.')) };
  if (navigateurCache) {
    return { titre: 'Installer Cairn', retour, contenu: h('section', { class: 'carte' }, h('h2', {}, 'Ouvre d’abord Safari'),
      h('p', {}, 'Tu es dans le navigateur d’une autre appli : l’installation n’y marche pas. Copie l’adresse et colle-la dans Safari.'),
      h('p', { class: 'fort adresse' }, adresse()),
      h('button', { type: 'button', class: 'bouton', onclick: copier }, 'Copier l’adresse')) };
  }
  return { titre: 'Installer Cairn', retour, contenu: [
    surIphone && etat.profil && h('section', { class: 'carte avis' }, h('h2', {}, 'Sauvegarde avant'),
      h('p', {}, 'L’appli installée ne voit pas ce que tu as noté dans Safari. Exporte tes données dans les réglages, puis importe-les dans l’appli installée.'),
      h('a', { class: 'bouton secondaire', href: '#/reglages' }, 'Ouvrir les réglages')),
    h('section', { class: 'carte' }, h('h2', {}, surIphone ? 'Sur ton iPhone' : 'Sur ton téléphone'),
      !surIphone && peutInstaller()
        ? h('button', { type: 'button', class: 'bouton', onclick: () => essayer(async () => { if (await installer()) message('Cairn s’installe.'); rafraichir(); }) }, 'Installer')
        : h('ol', { class: 'pas-a-pas' }, (surIphone ? IPHONE : ANDROID)()),
      h('p', { class: 'discret' }, 'C’est gratuit, sans App Store ni compte. Cairn s’ouvre alors en plein écran, marche sans réseau et se met à jour seule.')),
    !etat.profil && h('a', { class: 'lien', href: '#/profil/modifier' }, 'Continuer sans installer'),
  ] };
}
