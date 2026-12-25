// Le planning dans le calendrier du téléphone, qui sait rappeler même quand Cairn est fermé.
// Une appli web ne peut pas y toucher ensuite : Cairn retient ce qu'elle a envoyé, et prévient quand ça ne correspond plus.
import { h } from '../interface/dom.js';
import { segments } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { dateLongue, pluriel } from '../interface/textes.js';
import { etat } from '../donnees/magasin.js';
import { estFaite } from '../logique/programme.js';
import { jourLocal } from '../logique/dates.js';
import { creerCalendrier, ecartCalendrier, retenirEnvoi, RAPPELS } from '../logique/calendrier.js';
import { exporterFichier } from '../plateforme/fichiers.js';
import { surIphone } from '../plateforme/installation.js';
import { rappelCalendrier, choisirRappelCalendrier, calendrierEnvoye, noterCalendrierEnvoye } from '../plateforme/preferences.js';

const faite = (s) => estFaite(s, etat.activites);
const seancesAVenir = () => etat.seances.filter((s) => s.date >= jourLocal() && !s.laissee && !faite(s)).sort((a, b) => a.date.localeCompare(b.date) || (a.heure ?? '99').localeCompare(b.heure ?? '99'));
// Ce qui a changé depuis l'envoi, en une phrase. '' si le calendrier est bon, ou s'il n'a jamais servi.
function changements() {
  const e = ecartCalendrier(calendrierEnvoye(), etat.seances, faite, jourLocal());
  return e ? [[e.ajoutees, 'ajoutée'], [e.modifiees, 'modifiée'], [e.enlevees, 'enlevée']].filter(([n]) => n).map(([n, mot], i) => (i ? pluriel(n, mot) : `${pluriel(n, 'séance')} ${mot}${n > 1 ? 's' : ''}`)).join(', ') : '';
}
export function avisCalendrier() {
  const quoi = changements();
  return quoi && h('a', { class: 'carte avis identite', id: 'avis-calendrier', href: '#/planning/calendrier' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, 'Ton calendrier n’est plus à jour'), h('span', { class: 'discret' }, `${quoi} depuis ton envoi.`)), icone('droite'));
}

export function ecranCalendrier({ rafraichir }) {
  const l = seancesAVenir(), quoi = changements(), envoi = calendrierEnvoye();
  const oublier = () => { noterCalendrierEnvoye(null); rafraichir(); message('C’est noté.', 'Annuler', () => { noterCalendrierEnvoye(envoi); rafraichir(); }); };
  const envoyer = () => essayer(async () => {
    if (!await exporterFichier('cairn-planning.ics', creerCalendrier(l, { rappel: rappelCalendrier() }), 'text/calendar')) return;
    noterCalendrierEnvoye(retenirEnvoi(l, jourLocal()));
    rafraichir();
    message('Fichier prêt. Ouvre-le avec ton calendrier.');
  });
  return { titre: 'Dans mon calendrier', retour: '#/planning', contenu: [
    quoi && h('section', { class: 'carte avis' }, h('h2', {}, 'Ton calendrier n’est plus à jour'), h('p', {}, `${quoi} depuis ton envoi du ${dateLongue(envoi.jour).toLowerCase()}. Les anciens rappels sonneront encore si tu ne les enlèves pas.`),
      h('ol', { class: 'etapes' }, [surIphone ? 'Ouvre l’appli Calendrier, puis « Calendriers » en bas. Touche le i à côté de Cairn, puis « Supprimer le calendrier ».' : 'Dans ton agenda, supprime le calendrier Cairn, ou les anciennes séances une par une.', l.length > 0 && 'Reviens ici et renvoie ton planning.'].filter(Boolean).map((x) => h('li', {}, x))),
      !l.length && h('button', { type: 'button', class: 'bouton', id: 'calendrier-vide', onclick: oublier }, 'C’est fait')),
    l.length ? h('section', { class: 'carte' }, h('p', {}, `${pluriel(l.length, 'séance')} à venir. Le calendrier de ton téléphone te préviendra, même si Cairn est fermé.`),
      h('h2', {}, 'Me rappeler'), segments('Rappel', RAPPELS, rappelCalendrier(), (x) => { choisirRappelCalendrier(x); rafraichir(); }),
      l.some((s) => !s.heure) && h('p', { class: 'discret' }, 'Les séances sans heure sont notées sur toute la journée, avec un rappel à 9 h.'),
      h('button', { type: 'button', class: 'bouton', id: 'exporter-calendrier', onclick: envoyer }, envoi ? 'Renvoyer mon planning' : 'Envoyer vers mon calendrier'),
      envoi && h('button', { type: 'button', class: 'lien', id: 'oublier-calendrier', onclick: oublier }, 'Je ne m’en sers plus'))
      : h('section', { class: 'carte vide' }, h('p', {}, 'Aucune séance à venir. Crée ton programme ou ajoute une séance.'), h('a', { class: 'bouton', href: '#/planning/programme' }, 'Créer mon programme')),
    l.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Comment faire'), h('ol', { class: 'etapes' }, ['Choisis Calendrier s’il est proposé. Sinon, enregistre le fichier, puis ouvre-le.', 'Range les séances dans un calendrier à part, nommé Cairn : tu pourras tout enlever d’un coup.',
      'Si ton planning change ensuite, Cairn te prévient sur l’accueil : il faudra le renvoyer.'].map((x) => h('li', {}, x))))] };
}
