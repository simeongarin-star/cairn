// La carte « Le temps pendant ta sortie », avant de partir.
import { h } from '../interface/dom.js';
import { segments } from '../interface/champs.js';
import { boutonEnvoi } from '../interface/boutons.js';
import { icone } from '../interface/icones.js';
import { etat } from '../donnees/magasin.js';
import { tempsEstime } from '../logique/trajets.js';
import { EAU } from '../config/temps.js';
import { previsionSortie } from '../logique/meteo-sortie.js';
import { meteoSortie } from '../plateforme/reseau.js';
import { accordPosition, positionActuelle } from '../plateforme/position.js';

const vue = { heures: 1, lieu: null, meteo: null, quand: 0, erreur: null, cherche: false, demande: null };
const DEMI_HEURE = 1800000;
async function chercher(point) {
  vue.cherche = true; vue.erreur = null;
  try {
    const ici = point ?? await positionActuelle().then((p) => [p.lat, p.lon]);
    vue.meteo = await meteoSortie(ici); vue.quand = Date.now();
  } catch (e) { vue.meteo = null; vue.quand = Date.now(); vue.erreur = e?.message ?? 'Prévisions indisponibles.'; }
  vue.cherche = false;
}
// trajet : celui choisi, ou null. Avec un trajet, on sait où et pour combien de temps ; sans, on demande.
export function carteMeteoSortie(trajet, sport, rafraichir) {
  const depart = trajet?.points[0], lieu = depart ? `${depart[0].toFixed(1)}/${depart[1].toFixed(1)}` : 'ici', ouvert = () => location.hash === '#/gps' && document.getElementById('meteo-sortie');
  if (vue.lieu !== lieu || Date.now() - vue.quand > DEMI_HEURE) { if (!vue.cherche) Object.assign(vue, { lieu, meteo: null, erreur: null, quand: Date.now(), demande: null }); }
  const lancer = async () => { await chercher(depart?.slice(0, 2)); if (ouvert()) rafraichir(); };
  if (!vue.meteo && !vue.erreur && !vue.cherche && vue.demande !== lieu) {
    vue.demande = lieu;
    // Sans trajet, on ne déclenche jamais la question du téléphone : seulement si la position est déjà permise.
    if (depart) lancer(); else accordPosition().then((a) => { if (a === 'granted') lancer(); });
  }
  const minutes = trajet ? tempsEstime({ ...trajet, sport }, etat.activites).minutes : vue.heures * 60, p = vue.meteo && previsionSortie(vue.meteo, minutes, Date.now(), sport);
  return h('div', { class: 'encadre meteo-sortie', id: 'meteo-sortie', 'aria-live': 'polite' }, h('p', { class: 'fort' }, 'Le temps pendant ta sortie'),
    !trajet && segments('Je pars pour', [[1, '1 h'], [2, '2 h'], [4, '4 h'], [6, '6 h']], vue.heures, (x) => { vue.heures = x; rafraichir(); }),
    p ? [p.alertes.map((a) => h('div', { class: `alerte-temps${a.fort ? ' forte' : ''}` }, icone(a.genre), h('div', { class: 'pousse' }, h('p', { class: 'fort' }, a.titre), h('p', {}, a.conseil)))),
      !p.alertes.length && h('p', {}, icone('coche'), ' Rien de gênant : ni orage, ni pluie, ni nuit, ni gros vent.'),
      p.eau > 0 && h('div', { class: 'alerte-temps', id: 'eau' }, icone('goutte'), h('div', { class: 'pousse' }, h('p', { class: 'fort' }, `Eau : environ ${String(p.eau).replace('.', ',')} L`), h('p', {}, `Quelques gorgées toutes les 15 à 20 min, avant d’avoir soif.${p.eau >= EAU.sucree ? ' Sur une aussi longue sortie, prends aussi de quoi manger et une boisson pour le sport : trop d’eau pure, ce n’est pas bon non plus.' : ''}`))),
      h('p', { class: 'discret' }, [`Retour vers ${p.retour}`, p.resume, 'prévision, pas une promesse'].filter(Boolean).join(' · '), '. ', h('a', { class: 'lien-texte', href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener' }, 'Open-Meteo'))]
      : vue.cherche ? h('p', { class: 'discret' }, 'Je regarde le ciel…')
        : [vue.erreur && h('p', { class: 'discret' }, vue.erreur), boutonEnvoi(vue.erreur ? 'Réessayer' : 'Voir la météo et la nuit', lancer)]);
}
