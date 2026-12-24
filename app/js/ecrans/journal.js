import { h } from '../interface/dom.js';
import { choix, segments } from '../interface/champs.js';
import { calendrier } from '../interface/calendrier.js';
import { icone } from '../interface/icones.js';
import { etat } from '../donnees/magasin.js';
import { bilan, filtrer, trierRecentes, objectifAtteint } from '../logique/journal.js';
import { barre } from '../interface/jauge.js';
import { objectifSemaine, choisirObjectif } from '../plateforme/preferences.js';
import { periode, jourLocal, ajouterJours } from '../logique/dates.js';
import { duree, nombre } from '../logique/nombres.js';
import { xpActivite } from '../logique/xp.js';
import { dateLongue, nomPeriode, resumeActivite, nomActivite } from '../interface/textes.js';
import { SPORTS, sportParId } from '../config/sports.js';
import { boutonPause, enPause, pauses } from './pauses.js';

// Gardé en mémoire pour retrouver ses filtres en revenant sur l'écran.
const vue = { type: 'semaine', decalage: 0, sport: '', jours: '', combien: 30 };

export function ecranJournal({ rafraichir }) {
  const changer = (x) => { Object.assign(vue, x); rafraichir(); };
  if (!etat.activites.length) {
    return { titre: 'Journal', contenu: h('section', { class: 'carte vide' }, h('h2', {}, 'Ton journal est vide'),
      h('p', {}, 'Ajoute ta première séance : elle te donne de l’XP et compte pour ta régularité.'),
      h('a', { class: 'bouton', href: '#/activite/nouvelle' }, 'Ajouter une activité')) };
  }
  const debut = vue.jours ? ajouterJours(jourLocal(), 1 - Number(vue.jours)) : '';
  const trouvees = trierRecentes(filtrer(etat.activites, { sport: vue.sport, debut }));
  const parJour = Map.groupBy ? Map.groupBy(trouvees.slice(0, vue.combien), (a) => a.debut.slice(0, 10)) : grouper(trouvees.slice(0, vue.combien));

  return { titre: 'Journal', contenu: [
    h('a', { class: 'bouton', href: '#/activite/nouvelle' }, 'Ajouter une activité'),
    carteObjectif(rafraichir),
    carteBilan(changer),
    h('section', { class: 'carte' }, h('h2', {}, 'Activités'),
      h('div', { class: 'filtres' },
        choix([['', 'Tous les sports'], ...SPORTS.map((s) => [s.id, s.nom])], vue.sport, { id: 'filtre-sport', 'aria-label': 'Sport', onchange: (e) => changer({ sport: e.target.value, combien: 30 }) }),
        choix([['', 'Toutes les dates'], ['7', '7 derniers jours'], ['30', '30 derniers jours'], ['90', '3 derniers mois'], ['365', '12 derniers mois']], vue.jours, { id: 'filtre-jours', 'aria-label': 'Période', onchange: (e) => changer({ jours: e.target.value, combien: 30 }) })),
      !trouvees.length && h('p', { class: 'discret' }, 'Aucune activité avec ces filtres.'),
      [...parJour].map(([jour, liste]) => [h('h3', {}, dateLongue(jour)),
        h('ul', { class: 'liste' }, liste.map((a) => h('li', {}, h('a', { class: 'ligne', href: `#/activite/${encodeURIComponent(a.id)}` },
          h('span', { class: 'jeton', 'data-sport': sportParId(a.sport).id }, icone(sportParId(a.sport).id)),
          h('span', { class: 'pousse' }, h('span', { class: 'fort' }, nomActivite(a)),
            h('span', { class: 'discret bloc' }, `${a.debut.slice(11).replace(':', ' h ')} · ${resumeActivite(a)}`),
            a.notes && h('span', { class: 'discret bloc note' }, a.notes)),
          h('span', { class: 'discret' }, `+${xpActivite(a)} XP`), icone('droite')))))]),
      trouvees.length > vue.combien && h('button', { type: 'button', class: 'bouton secondaire', id: 'voir-plus', onclick: () => changer({ combien: vue.combien + 30 }) }, 'Voir plus')),
  ] };
}

function carteObjectif(rafraichir) {
  const but = objectifSemaine(), { faits, serie } = objectifAtteint(etat.activites, jourLocal(), but, pauses());
  return h('section', { class: 'carte' }, h('h2', {}, 'Mon objectif'),
    h('p', {}, enPause(jourLocal()) ? 'Semaine de pause : ta série et ta régularité ne bougent pas.' : faits >= but ? 'Objectif de la semaine atteint. Pense à te reposer.' : `${faits} ${faits > 1 ? 'jours actifs' : 'jour actif'} sur ${but} cette semaine`),
    barre(Math.min(1, faits / but), 'Objectif de la semaine'),
    serie > 0 && h('p', { class: 'discret' }, serie > 1 ? `${serie} semaines d’affilée` : '1 semaine réussie'),
    boutonPause(jourLocal(), 'Pause cette semaine'),
    h('details', {}, h('summary', { class: 'lien' }, 'Changer mon objectif'),
      segments('Jours actifs par semaine', [['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']], String(but), (v) => { choisirObjectif(v); rafraichir(); }),
      h('p', { class: 'discret' }, 'Jours actifs par semaine. 5 au maximum : le repos fait partie de l’entraînement.')));
}
function grouper(liste) { // pour les téléphones sans Map.groupBy
  const m = new Map();
  for (const a of liste) { const j = a.debut.slice(0, 10); m.set(j, [...(m.get(j) ?? []), a]); }
  return m;
}

function carteBilan(changer) {
  const p = periode(vue.type, jourLocal(), vue.decalage);
  const b = bilan(etat.activites, p);
  const avant = bilan(etat.activites, periode(vue.type, jourLocal(), vue.decalage - 1));
  const max = Math.max(1, ...b.parSport.map((x) => x.duree));
  const ecart = b.duree - avant.duree;
  const nomAvant = vue.type === 'semaine' ? 'la semaine d’avant' : 'le mois d’avant';
  const chiffre = (valeur, nom) => h('div', {}, h('dt', { class: 'discret' }, nom), h('dd', {}, valeur));
  return h('section', { class: 'carte' }, h('h2', {}, 'Bilan'),
    segments('Bilan', [['semaine', 'Semaine'], ['mois', 'Mois']], vue.type, (type) => changer({ type, decalage: 0 })),
    h('div', { class: 'periode' },
      h('button', { type: 'button', id: 'periode-avant', class: 'rond', 'aria-label': 'Période précédente', onclick: () => changer({ decalage: vue.decalage - 1 }) }, icone('gauche')),
      h('p', { class: 'fort', 'aria-live': 'polite' }, nomPeriode(vue.type, p)),
      h('button', { type: 'button', id: 'periode-apres', class: 'rond', 'aria-label': 'Période suivante', disabled: vue.decalage >= 0, onclick: () => changer({ decalage: vue.decalage + 1 }) }, icone('droite'))),
    calendrier(p, new Set(etat.activites.map((a) => a.debut.slice(0, 10))), jourLocal()),
    h('dl', { class: 'chiffres' },
      chiffre(duree(b.duree), 'Temps'), chiffre(nombre(b.nombre), 'Activités'), chiffre(nombre(b.joursActifs), 'Jours actifs'),
      b.distance > 0 && chiffre(`${nombre(b.distance, 1)} km`, 'Distance'), b.denivele > 0 && chiffre(`${nombre(b.denivele)} m`, 'Dénivelé +')),
    b.parSport.length > 0 && h('ul', { class: 'barres' }, b.parSport.map((x) => h('li', {},
      h('span', {}, x.sport.nom), h('span', { class: 'piste' }, h('span', { class: 'barre', largeur: `${(100 * x.duree) / max}%` })), h('span', { class: 'valeur' }, duree(x.duree))))),
    h('p', { class: 'discret' }, !b.nombre ? 'Aucune activité sur cette période.'
      : !avant.nombre ? `Rien de noté ${nomAvant}.`
        : ecart === 0 ? `Autant que ${nomAvant}.` : `${duree(Math.abs(ecart))} de ${ecart > 0 ? 'plus' : 'moins'} que ${nomAvant}.`));
}
