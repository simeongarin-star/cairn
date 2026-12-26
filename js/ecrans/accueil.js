// Les nouveaux arrivants : la bienvenue, puis une courte visite de l'appli.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { pastille } from '../interface/rang.js';
import { animerDecor, decor } from '../interface/scene.js';
import { dessins } from '../interface/dessins-visite.js';
import { essayer } from '../interface/message.js';
import { etat, enregistrerProfil } from '../donnees/magasin.js';
import { RANGS, STATS_MIN_POUR_RANG_GLOBAL } from '../config/seuils.js';
import { POSTES, SPORTS } from '../config/sports.js';
import { champ, choix } from '../interface/champs.js';
import { montrerPremiersPas } from '../plateforme/preferences.js';
import { aInstaller, surIphone } from '../plateforme/installation.js';
import { amisPossibles } from '../donnees/amis.js';

export function ecranBienvenue() {
  const installerAvant = aInstaller(); // l'appli installée ne voit pas ce qui est noté dans le navigateur
  const scene = h('section', { class: 'scene' },
    h('div', { class: 'scene-horizon' }), decor(),
    h('div', { class: 'scene-texte' }, h('h2', {}, 'Pose ta première pierre'),
      h('ul', { class: 'atouts' }, [['muscu', 'Note tes séances de sport'], ['fleche', 'Gagne des rangs, de E à S'], ['carte', 'Trouve où courir, marcher, pêcher']].map(([i, x]) => h('li', {}, icone(i), x)))),
    h('div', { class: 'scene-actions' },
      installerAvant ? h('a', { class: 'bouton', href: '#/installer' }, 'Installer Cairn', icone('droite')) : h('a', { class: 'bouton', href: '#/profil/modifier' }, 'Créer mon profil', icone('droite')),
      h('a', { class: 'bouton secondaire', href: '#/reglages' }, 'J’ai déjà une sauvegarde'),
      h('p', {}, installerAvant ? `Installe l’appli avant de créer ton profil : elle ne voit pas ce que tu notes dans ${surIphone ? 'Safari' : 'le navigateur'}.` : 'Gratuit, sans compte. Tout reste sur ton téléphone.')));
  requestAnimationFrame(() => scene.isConnected && animerDecor(scene)); // une fois l'écran affiché
  return { titre: 'Cairn', sansOnglets: true, scene: true, contenu: scene };
}

const ou = (onglet, nom, texte) => h('p', { class: 'visite-ou' }, icone(onglet), h('span', {}, h('span', { class: 'fort' }, `${nom} : `), texte));

const etapes = (choisis, basculer) => [
  { titre: `Salut ${etat.profil.pseudo} !`, contenu: [
    h('p', {}, 'Je te montre Cairn en une minute. D’abord, quels sports tu fais ?'),
    h('div', { class: 'visite-sports', role: 'group', 'aria-label': 'Tes sports' }, SPORTS.map((s) => h('button', { type: 'button', class: 'puce', id: `mon-sport-${s.id}`, 'data-sport': s.id, 'aria-pressed': String(choisis.has(s.id)), onclick: () => basculer(s.id) }, icone(s.id), s.nom))),
    h('p', { class: 'discret' }, 'Ils seront en premier sur l’accueil. Ils décident de tes stats, et le coach en tient compte.'),
    choisis.has('basket') && champ('Ton poste au basket', choix([['', 'Je ne sais pas encore'], ...POSTES.map((x) => [x, x])], etat.profil.poste, { onchange: (e) => essayer(() => enregistrerProfil({ poste: e.target.value })) }), { id: 'poste', aide: 'Facultatif. Tu peux le changer dans ton profil.' })] },
  { titre: 'Tu montes de rang, de E à S', dessin: 'rangs', contenu: [h('p', { class: 'six-rangs' }, RANGS.map((r) => pastille(r))),
    h('p', {}, `Tes stats suivent tes sports, chacune avec son rang. À chaque rang global gagné, une pierre se pose sur ton cairn. Il en faut ${STATS_MIN_POUR_RANG_GLOBAL} pour commencer.`),
    ou('profil', 'Onglet Profil', 'touche une stat pour la mesurer, même avec la caméra.')] },
  { titre: 'Chaque séance compte', dessin: 'seance', contenu: [
    h('p', {}, 'Lance ta séance, note, enregistre. Tes rangs et tes records suivent.'),
    ou('jouer', 'La pierre Démarrer', 'au milieu en bas, sur tous les écrans.')] },
  { titre: 'Trouve où aller', dessin: 'carte', contenu: [
    h('p', {}, 'Des circuits partout en France, des boucles sur mesure et un GPS qui parle. Pour la pêche : la météo et tes spots secrets.'),
    ou('carte', 'Onglet Carte', '« Circuits » ou « Créer un trajet », en haut.')] },
  { titre: 'Un programme à ta mesure', dessin: 'planning', contenu: [
    h('p', {}, 'Tes séances placées autour des cours et du club, et un coach qui te dit quand lever le pied.'),
    ou('suivi', 'Onglet Suivi', 'ton journal et ton planning, côte à côte.')] },
  amisPossibles() && { titre: 'Tes amis, si tu veux', dessin: 'amis', contenu: [
    h('p', {}, 'Publie une sortie ou une prise en photo. Facultatif : rien ne part sans que tu appuies sur Publier.'),
    ou('amis', 'Onglet Accueil', 'touche « Mes amis », juste sous l’affiche.')] },
  { titre: 'Tes données restent chez toi', dessin: 'donnees', contenu: [
    h('p', {}, 'Tout reste sur ce téléphone. Pense à faire une sauvegarde de temps en temps.'),
    ou('reglages', 'Onglet Profil', 'les réglages sont en haut à droite. Tu peux y revoir cette visite.')] },
].filter(Boolean);

let numero = 0;
// Pas de compte sur la version simple en ligne : l'étape « Tes amis » n'apparaît alors pas.
export const commencerVisite = () => { numero = 0; montrerPremiersPas(); };
export function ecranVisite({ aller, rafraichir }) {
  const choisis = new Set(etat.profil.sports ?? []);
  const basculer = (id) => essayer(() => enregistrerProfil({ sports: choisis.has(id) ? [...choisis].filter((x) => x !== id) : [...choisis, id] }));
  const liste = etapes(choisis, basculer), n = Math.min(numero, liste.length - 1), e = liste[n], derniere = n === liste.length - 1;
  const finir = () => { numero = 0; aller('#/accueil'); };
  const bouger = (x) => { numero = x; rafraichir(); scrollTo(0, 0); document.getElementById('visite-titre')?.focus({ preventScroll: true }); };
  return { titre: 'Découvrir Cairn', sansOnglets: true, contenu: [
    h('div', { class: 'visite-avance', role: 'img', 'aria-label': `Étape ${n + 1} sur ${liste.length}` }, liste.map((_, i) => h('span', { class: i <= n ? 'faite' : '' }))),
    h('section', { class: 'carte visite' }, e.dessin && dessins[e.dessin](), h('div', { class: 'visite-texte' }, h('h2', { id: 'visite-titre', tabindex: -1 }, e.titre), e.contenu)),
    h('button', { type: 'button', class: 'bouton', id: 'visite-suite', onclick: () => (derniere ? finir() : bouger(n + 1)) }, derniere ? 'C’est parti' : 'Suivant', icone('droite')),
    h('div', { class: 'entre' }, n > 0 ? h('button', { type: 'button', class: 'lien', onclick: () => bouger(n - 1) }, 'Retour') : h('span', {}),
      !derniere && h('button', { type: 'button', class: 'lien', onclick: finir }, 'Passer'))] };
}
