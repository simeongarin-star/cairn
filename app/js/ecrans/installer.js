// Installer Cairn depuis le navigateur, sans magasin d'applis.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { etat } from '../donnees/magasin.js';
import { copierTexte } from '../plateforme/fichiers.js';
import { refuserInstallation } from '../plateforme/preferences.js';
import { installee, installer, lienApk, navigateurCache, peutInstaller, quandInstallable, surAndroid, surIphone } from '../plateforme/installation.js';

const etape = (nom, titre, detail) => h('li', {}, icone(nom), h('div', { class: 'pousse' }, h('p', { class: 'fort' }, titre), h('p', { class: 'discret' }, detail)));
const adresse = () => location.origin + location.pathname;
const copier = () => essayer(async () => { await copierTexte(adresse()); message('Adresse copiée.'); });

const IPHONE = () => [
  etape('partager', 'Touche « Partager »', 'Le carré avec une flèche vers le haut. Tu ne le vois pas ? Il est dans le menu ⋯ de Safari.'),
  etape('ajouter', 'Choisis « Sur l’écran d’accueil »', 'Descends dans la liste. Si l’iPhone parle d’« app web » ou de « web app », laisse activé.'),
  etape('profil', 'Ouvre Cairn depuis son icône', etat.profil ? 'Puis importe ta sauvegarde dans les réglages.' : 'Crée ton profil là, pas dans Safari.'),
];
// L'APK, pour ceux qui n'ont jamais installé une appli hors du Play Store.
const APK = () => [
  etape('telecharger', 'Télécharge Cairn', 'Avec le bouton au-dessus. Si on te demande de confirmer, accepte.'),
  etape('fichier', 'Ouvre le fichier', 'Touche « Ouvrir ». Sinon, cherche Cairn.apk dans tes téléchargements.'),
  etape('reglages', 'Autorise une fois', 'Touche « Paramètres », active l’autorisation, puis reviens en arrière.'),
  etape('coche', 'Touche « Installer »', etat.profil ? 'Ouvre Cairn depuis son icône et importe ta sauvegarde.' : 'Ouvre Cairn depuis son icône et crée ton profil là.'),
];
const CHROME = () => [
  etape('points', 'Ouvre le menu ⋮ de Chrome', 'En haut à droite.'),
  etape('ajouter', 'Touche « Installer l’application »', 'Selon le téléphone : « Ajouter à l’écran d’accueil ».'),
];

const parChrome = (rafraichir) => (peutInstaller()
  ? h('button', { type: 'button', class: lienApk ? 'bouton secondaire' : 'bouton', onclick: () => essayer(async () => { if (await installer()) message('Cairn s’installe.'); rafraichir(); }) }, 'Installer avec le navigateur')
  : h('ol', { class: 'pas-a-pas' }, CHROME()));

export function ecranInstaller({ aller, rafraichir }) {
  quandInstallable(() => location.hash === '#/installer' && rafraichir());
  const retour = etat.profil ? '#/reglages' : '#/profil';
  if (installee()) return { titre: 'Installer Cairn', retour, contenu: h('section', { class: 'carte' }, h('p', {}, 'Cairn est déjà installée.')) };
  if (navigateurCache) {
    return { titre: 'Installer Cairn', retour, contenu: h('section', { class: 'carte' }, h('h2', {}, `Ouvre d’abord ${surIphone ? 'Safari' : 'Chrome'}`),
      h('p', {}, 'Tu es dans le navigateur d’une autre appli : l’installation n’y marche pas. Copie l’adresse et colle-la dans ' + (surIphone ? 'Safari.' : 'Chrome.')),
      h('p', { class: 'fort adresse' }, adresse()),
      h('button', { type: 'button', class: 'bouton', onclick: copier }, 'Copier l’adresse')) };
  }
  return { titre: 'Installer Cairn', retour, contenu: [
    (surIphone || lienApk) && etat.profil && h('section', { class: 'carte avis' }, h('h2', {}, 'Sauvegarde avant'),
      h('p', {}, `Déjà des séances dans ${surIphone ? 'Safari' : 'le navigateur'} ? Exporte-les dans les réglages, puis importe-les dans l’appli installée.`),
      h('a', { class: 'bouton secondaire', href: '#/reglages' }, 'Ouvrir les réglages')),
    h('section', { class: 'carte' }, h('h2', {}, surIphone ? 'Sur ton iPhone' : surAndroid ? 'Sur ton Android' : 'Sur ton téléphone'),
      surIphone ? h('ol', { class: 'pas-a-pas' }, IPHONE()) : !lienApk ? parChrome(rafraichir) : [
        h('a', { class: 'bouton', href: lienApk, download: 'Cairn.apk', onclick: () => message('Cairn se télécharge.') }, icone('telecharger'), 'Télécharger Cairn'),
        h('ol', { class: 'pas-a-pas' }, APK()),
        h('p', { class: 'discret' }, 'Android te prévient parce que Cairn n’est pas sur le Play Store.')],
      h('p', { class: 'discret' }, 'Gratuit, en plein écran et sans réseau.')),
    lienApk && h('section', { class: 'carte' }, h('h2', {}, 'Ça bloque ?'),
      h('p', {}, 'Certains téléphones, comme les Samsung récents, refusent ce fichier. Passe par ton navigateur : tu n’auras pas les widgets.'),
      parChrome(rafraichir)),
    h('button', { type: 'button', class: 'lien', onclick: () => { refuserInstallation(); aller(etat.profil ? '#/accueil' : '#/profil/modifier'); } }, 'Continuer sans installer'),
  ] };
}
