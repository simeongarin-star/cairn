import { h } from '../interface/dom.js';
import { segments } from '../interface/champs.js';
import { calendrier } from '../interface/calendrier.js';
import { icone } from '../interface/icones.js';
import { etat } from '../donnees/magasin.js';
import { bilan, parMois, filtrer, trierRecentes, objectifAtteint } from '../logique/journal.js';
import { barre } from '../interface/jauge.js';
import { objectifSemaine, choisirObjectif } from '../plateforme/preferences.js';
import { periode, jourLocal } from '../logique/dates.js';
import { duree, nombre } from '../logique/nombres.js';
import { jourCourt, nomMois, nomPeriode, resumeActivite, nomActivite } from '../interface/textes.js';
import { SPORTS } from '../config/sports.js';
import { vuesSuivi } from '../interface/vues.js';
import { jeton } from '../interface/seance.js';
import { cartesKm } from './objectif-km.js';
import { lienBilanImage } from './bilan-image.js';
import { boutonPause, enPause, pauses } from './pauses.js';

// Gardé en mémoire pour retrouver ses filtres en revenant sur l'écran.
const vue = { type: 'semaine', decalage: 0, sport: '', combien: 12 };

export function ecranJournal({ rafraichir }) {
  const changer = (x) => { Object.assign(vue, x); rafraichir(); };
  if (!etat.activites.length) {
    return { titre: 'Suivi', contenu: [vuesSuivi(), h('section', { class: 'carte vide' }, h('h2', {}, 'Ton journal est vide'),
      h('p', {}, 'Ta première séance s’affichera ici, avec tes temps, tes distances et tes progrès.'),
      h('a', { class: 'bouton', href: '#/sports' }, icone('jouer'), 'Lancer une séance'), h('a', { class: 'lien', href: '#/activite/nouvelle' }, 'Noter une séance déjà faite'))] };
  }
  const trouvees = trierRecentes(filtrer(etat.activites, { sport: vue.sport })), montrees = trouvees.slice(0, vue.combien);
  const presents = SPORTS.filter((s) => etat.activites.some((a) => a.sport === s.id));
  const mois = [...new Set(montrees.map((a) => a.debut.slice(0, 7)))].map((m) => [m, montrees.filter((a) => a.debut.startsWith(m))]);

  return { titre: 'Suivi', action: { href: '#/activite/nouvelle', nom: 'Noter une séance', icone: 'plus' }, contenu: [
    vuesSuivi(),
    carteBilan(changer),
    carteObjectif(rafraichir), cartesKm(),
    presents.length > 1 && h('div', { class: 'puces-ligne glisse', role: 'group', 'aria-label': 'Filtrer par sport' }, [{ id: '', nom: 'Tout' }, ...presents].map((s) =>
      h('button', { type: 'button', class: 'puce', id: `filtre-${s.id || 'tout'}`, 'data-sport': s.id || null, 'aria-pressed': String(vue.sport === s.id), onclick: () => changer({ sport: s.id, combien: 12 }) }, s.id && icone(s.id), s.nom))),
    mois.map(([m, liste]) => h('section', { class: 'carte serree' }, h('h2', {}, nomPeriode('mois', { debut: `${m}-01` })),
      h('ul', { class: 'liste' }, liste.map((a) => h('li', {}, h('a', { class: 'ligne', href: `#/activite/${encodeURIComponent(a.id)}` }, jeton(a.sport),
        h('span', { class: 'pousse' }, h('span', { class: 'entre' }, h('span', { class: 'fort' }, nomActivite(a)), h('span', { class: 'discret valeur' }, jourCourt(a.debut))),
          h('span', { class: 'discret bloc' }, resumeActivite(a)), a.notes && h('span', { class: 'discret bloc note' }, a.notes)))))))),
    trouvees.length > vue.combien && h('button', { type: 'button', class: 'bouton secondaire', id: 'voir-plus', onclick: () => changer({ combien: vue.combien + 24 }) }, 'Voir plus'),
  ] };
}

function carteObjectif(rafraichir) {
  const but = objectifSemaine(), { faits, serie } = objectifAtteint(etat.activites, jourLocal(), but, pauses());
  return h('section', { class: 'carte' }, h('div', { class: 'entre' }, h('h2', {}, 'Mon objectif'), h('span', { class: 'fort' }, `${faits} sur ${but}`)),
    barre(Math.min(1, faits / but), 'Objectif de la semaine'),
    h('p', { class: 'discret' }, [enPause(jourLocal()) ? 'Semaine de pause : ta série et ta régularité ne bougent pas.' : faits >= but ? 'Atteint. Pense à te reposer.' : 'Jours actifs cette semaine.', serie > 0 && (serie > 1 ? `${serie} semaines d’affilée.` : '1 semaine réussie.')].filter(Boolean).join(' ')),
    h('details', {}, h('summary', { class: 'lien au-bord' }, 'Changer ou mettre en pause'), boutonPause(jourLocal(), 'Pause cette semaine'),
      segments('Jours actifs par semaine', [['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']], String(but), (v) => { choisirObjectif(v); rafraichir(); }),
      h('p', { class: 'discret' }, 'Jours actifs par semaine, 5 au maximum : le repos compte aussi.')));
}

function carteBilan(changer) {
  const p = periode(vue.type, jourLocal(), vue.decalage);
  const b = bilan(etat.activites, p);
  const avant = bilan(etat.activites, periode(vue.type, jourLocal(), vue.decalage - 1));
  const max = Math.max(1, ...b.parSport.map((x) => x.duree));
  const ecart = b.duree - avant.duree;
  const nomAvant = { semaine: 'la semaine d’avant', mois: 'le mois d’avant', annee: 'l’année d’avant' }[vue.type];
  const annee = vue.type === 'annee' ? parMois(etat.activites, p.debut.slice(0, 4)).filter((x) => x.mois <= jourLocal()) : [], maxMois = Math.max(1, ...annee.map((x) => x.duree));
  const chiffre = (valeur, nom) => h('div', {}, h('dt', { class: 'discret' }, nom), h('dd', {}, valeur));
  return h('section', { class: 'carte' },
    segments('Période', [['semaine', 'Semaine'], ['mois', 'Mois'], ['annee', 'Année']], vue.type, (type) => changer({ type, decalage: 0 })),
    h('div', { class: 'periode' },
      h('button', { type: 'button', id: 'periode-avant', class: 'rond', 'aria-label': 'Période précédente', onclick: () => changer({ decalage: vue.decalage - 1 }) }, icone('gauche')),
      h('p', { class: 'fort', 'aria-live': 'polite' }, nomPeriode(vue.type, p)),
      h('button', { type: 'button', id: 'periode-apres', class: 'rond', 'aria-label': 'Période suivante', disabled: vue.decalage >= 0, onclick: () => changer({ decalage: vue.decalage + 1 }) }, icone('droite'))),
    vue.type === 'annee' ? b.nombre > 0 && h('ul', { class: 'barres' }, annee.map((x) => h('li', {}, h('span', {}, nomMois(x.mois)), h('span', { class: 'piste' }, x.duree > 0 && h('span', { class: 'barre', largeur: `${(100 * x.duree) / maxMois}%` })), h('span', { class: 'valeur' }, x.duree ? duree(x.duree) : '–'))))
      : calendrier(p, new Set(etat.activites.map((a) => a.debut.slice(0, 10))), jourLocal()),
    h('dl', { class: 'chiffres' },
      chiffre(nombre(b.nombre), 'Séances'), chiffre(duree(b.duree), 'Temps'), b.distance > 0 && chiffre(`${nombre(b.distance, 1)} km`, 'Distance'), b.denivele > 0 && vue.type !== 'semaine' && chiffre(`${nombre(b.denivele)} m`, 'Montée')),
    vue.type === 'annee' && b.parSport.length > 1 && h('h3', {}, 'Par sport'),
    b.parSport.length > 1 && h('ul', { class: 'barres' }, b.parSport.map((x) => h('li', {},
      h('span', {}, x.sport.nom), h('span', { class: 'piste' }, h('span', { class: 'barre', largeur: `${(100 * x.duree) / max}%` })), h('span', { class: 'valeur' }, duree(x.duree))))),
    h('p', { class: 'discret' }, !b.nombre ? 'Aucune activité sur cette période.'
      : !avant.nombre ? `Rien de noté ${nomAvant}.`
        : ecart === 0 ? `Autant que ${nomAvant}.` : `${duree(Math.abs(ecart))} de ${ecart > 0 ? 'plus' : 'moins'} que ${nomAvant}.`),
    vue.type !== 'semaine' && b.nombre > 0 && lienBilanImage(vue.type, p));
}
