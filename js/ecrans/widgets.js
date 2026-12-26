// Les widgets de l'écran d'accueil Android. Dans l'APK seulement : un site n'a pas le droit d'en poser.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { message } from '../interface/message.js';
import { abonner, etat } from '../donnees/magasin.js';
import { donneesWidgets, pecheWidget } from '../logique/widgets.js';
import { jourLocal } from '../logique/dates.js';
import { android, saitFaire } from '../plateforme/android.js';
import { positionActuelle } from '../plateforme/position.js';
import { objectifSemaine, reponsePosition } from '../plateforme/preferences.js';
import { meteoPeche } from '../plateforme/reseau.js';
import { lancer, sportsTries } from './lancer.js';

export const widgetsPossibles = () => saitFaire('poserWidget');

const donner = () => { if (etat.profil) android('widgets', JSON.stringify(donneesWidgets(etat, { aujourdhui: jourLocal(), objectif: objectifSemaine(), sports: sportsTries() }))); };
// Avant de tout effacer : les widgets de l'écran d'accueil se vident aussi.
export const viderWidgets = () => { if (saitFaire('widgets')) android('widgets', JSON.stringify(donneesWidgets({ profil: null, activites: [], mesures: [], seances: [], trajets: [], spots: [], terrains: [], brouillons: {} }, { aujourdhui: jourLocal(), objectif: 3, sports: sportsTries() }))); };
let attente = 0;
const bientot = () => { clearTimeout(attente); attente = setTimeout(donner, 800); }; // plusieurs changements d'affilée : un seul envoi

export function suivreWidgets() {
  if (!saitFaire('widgets')) return;
  abonner(bientot);
  document.addEventListener('visibilitychange', bientot); // en quittant l'appli (objectif changé…) et en y revenant (nouveau jour)
  // L'APK demande la météo seulement si le widget Pêche est posé. Sans accord pour la position, on ne demande rien.
  addEventListener('cairn-meteo', async () => {
    if (reponsePosition() !== 'oui') return;
    try { const p = await positionActuelle(); android('widgetPeche', JSON.stringify(pecheWidget(await meteoPeche([p.lat, p.lon]), jourLocal()))); } catch (e) { console.warn('Widget Pêche :', e.message); }
  });
  addEventListener('cairn-widget', (e) => { if (e.detail === 'impossible') message('Ton écran d’accueil ne le permet pas d’ici. Appuie longtemps sur l’écran d’accueil, puis « Widgets ».', null, null, 8); });
  bientot();
}

const LISTE = [['Demarrer', 'Démarrer', 'Lance une séance en un appui', 'jouer'], ['Semaine', 'Ma semaine', 'Une pierre par jour où tu bouges', 'accueil'], ['Seance', 'Prochaine séance', 'Ce qui t’attend au planning', 'planning'],
  ['Rang', 'Mon rang', 'Ton rang et tes stats', 'profil'], ['Detente', 'Ma détente', 'Tes derniers sauts', 'suivi'], ['Peche', 'Pêche', 'Les bonnes heures près de toi', 'peche']];
export const ecranWidgets = () => (widgetsPossibles() ? { titre: 'Widgets', retour: '#/reglages', contenu: [
  h('section', { class: 'carte' }, h('p', {}, 'Touche un widget pour le poser sur ton écran d’accueil. Tu peux ensuite changer sa taille.'),
    h('ul', { class: 'liste' }, LISTE.map(([id, nom, detail, dessin]) => h('li', { class: 'ligne' }, icone(dessin),
      h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, nom), h('span', { class: 'discret' }, detail)),
      h('button', { type: 'button', class: 'lien', 'aria-label': `Ajouter le widget ${nom}`, onclick: () => android('poserWidget', id) }, 'Ajouter'))))),
  h('section', { class: 'carte' }, h('h2', {}, 'Bon à savoir'),
    h('p', {}, 'Pour le rendre transparent : appuie longtemps dessus, puis sur le crayon.'),
    h('p', { class: 'discret' }, 'Ils se mettent à jour quand tu ouvres Cairn. Rien n’est envoyé.')),
] } : null);

// Un widget ouvre #/lancer/basket : on prépare la séance, puis on remplace l'adresse pour que « retour » ne la relance pas.
export function ecranLancer({ id }) {
  lancer(id, (adresse) => location.replace(adresse));
  return { titre: 'Cairn', contenu: h('p', { class: 'attente', role: 'status' }, 'Je prépare ta séance…') };
}
