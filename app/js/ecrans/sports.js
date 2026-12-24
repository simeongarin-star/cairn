// Tous les sports au même endroit, et la page des sports avec distance.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { altitude } from '../interface/altitude.js';
import { dateCourte, jourCourt, pluriel, resumeActivite, nomActivite } from '../interface/textes.js';
import * as carte from '../interface/carte.js';
import { etat, enregistrerActivite, nouvelId } from '../donnees/magasin.js';
import { SPORTS, sportParId } from '../config/sports.js';
import { bandeau } from '../interface/bandeau.js';
import { trierRecentes, filtrer, bilan } from '../logique/journal.js';
import { jourLocal, ajouterJours, debutSemaine, dateHeureLocale } from '../logique/dates.js';
import { nombre, duree } from '../logique/nombres.js';
import { lireGpx, ecrireGpx, activiteGpx } from '../logique/gpx.js';
import { exporterFichier, tropGros } from '../plateforme/fichiers.js';
import { preparerSortie } from './gps.js';
import { choisirSport, trajetDepuis, montrerTrajet } from './carte.js';

const ADRESSES = { basket: '#/basket', muscu: '#/muscu', peche: '#/peche' };

const PHRASES = { course: 'Le GPS mesure ta distance et ton allure, et garde tes records.', velo: 'Le GPS mesure ta distance, ta vitesse et ta montée.', rando: 'Choisis un circuit ou un trajet, la voix te guide au GPS.', marche: 'Une balade compte aussi : lance le GPS et pars.' };
const OFFRE = { basket: 'Shoot, matchs, terrains', muscu: 'Séries, repos, records', course: 'GPS, trajets, records', velo: 'GPS, trajets, records', rando: 'Circuits et GPS', marche: 'GPS et balades', peche: 'Météo, carte, spots', autre: 'Note ce que tu veux' };
export function ecranSports() {
  const miens = etat.profil?.sports ?? [], rang = (s) => (miens.includes(s.id) ? miens.indexOf(s.id) : 100);
  const semaine = bilan(etat.activites, { debut: debutSemaine(jourLocal()), fin: jourLocal() });
  const chiffre = (nom, v) => h('div', {}, h('dt', { class: 'discret' }, nom), h('dd', {}, v));
  return { titre: 'Sports', contenu: [
    etat.activites.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Cette semaine'), h('dl', { class: 'chiffres' }, chiffre('Séances', nombre(semaine.nombre)), chiffre('Temps', duree(semaine.duree)), semaine.distance > 0 && chiffre('Distance', `${nombre(semaine.distance, 1)} km`))),
    h('div', { class: 'tuiles' }, [...SPORTS].sort((x, y) => rang(x) - rang(y)).map((s) => {
      const siennes = trierRecentes(etat.activites.filter((x) => x.sport === s.id));
      return h('a', { class: 'tuile', 'data-sport': s.id, href: ADRESSES[s.id] ?? `#/sport/${s.id}` }, icone(s.id), h('span', { class: 'fort' }, s.nom),
        h('span', { class: 'discret' }, siennes.length ? `${pluriel(siennes.length, 'séance')} · ${jourCourt(siennes[0].debut)}` : OFFRE[s.id]));
    }))] };
}

const kmh = (a) => (a.distance && a.duree ? a.distance / ((a.secondes ?? a.duree * 60) / 3600) : 0);
export const listeActivites = (liste) => h('ul', { class: 'liste' }, liste.map((a) => h('li', {}, h('a', { class: 'ligne', href: `#/activite/${encodeURIComponent(a.id)}` },
  h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, a.titre || dateCourte(a.debut)), h('span', { class: 'discret' }, [a.titre && dateCourte(a.debut), resumeActivite(a)].filter(Boolean).join(' · '))), icone('droite')))));

export function ecranSport({ id, aller }) {
  const s = SPORTS.find((x) => x.id === id);
  if (!s || ADRESSES[id]) return null;
  const liste = trierRecentes(etat.activites.filter((a) => a.sport === id));
  const ajouter = h('a', { class: `bouton${s.distance ? ' secondaire' : ''}`, href: `#/activite/nouvelle-${id}` }, 'Ajouter à la main');
  if (!s.distance) return { titre: s.nom, retour: '#/sports', sport: id, bandeau: true, contenu: [bandeau(id, 'Escalade, natation, danse… Note tout ce qui n’a pas son sport à lui.', ajouter), liste.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Dernières séances'), listeActivites(liste.slice(0, 10)))] };
  const mois = filtrer(liste, { debut: ajouterJours(jourLocal(), -29) });
  const somme = (c) => mois.reduce((t, a) => t + (a[c] || 0), 0);
  const chiffre = (nom, v) => h('div', {}, h('dt', { class: 'discret' }, nom), h('dd', {}, v));
  const longue = liste.filter((a) => a.distance).sort((a, b) => b.distance - a.distance)[0];
  const rapide = liste.filter((a) => a.distance >= 1).sort((a, b) => kmh(b) - kmh(a))[0];
  const haute = liste.filter((a) => a.denivele).sort((a, b) => b.denivele - a.denivele)[0];
  const fichier = h('input', { type: 'file', accept: '.gpx,application/gpx+xml', id: 'import-gpx', class: 'invisible', onchange: () => essayer(async () => {
    const f = fichier.files[0];
    if (!f) return;
    if (tropGros(f, 25)) { message('Ce fichier est trop gros.'); return; }
    const g = lireGpx(await f.text());
    if (g.erreur) { message(g.erreur); return; }
    if (g.debut === null) { // un tracé sans heures est un trajet à faire, pas une sortie déjà faite
      montrerTrajet(trajetDepuis(g.segments.flat().map((p) => p.slice(0, 3)), g.nom || f.name.replace(/\.gpx$/i, ''), id));
      aller('#/carte/resultat'); message('Ce fichier n’a pas d’heures : je l’ouvre comme un trajet à suivre.'); return;
    }
    const a = { ...activiteGpx(g, id), id: nouvelId(), debut: dateHeureLocale(new Date(g.debut)), titre: g.nom || undefined, notes: '' };
    if (etat.activites.some((x) => x.sport === id && x.debut === a.debut)) { message('Cette sortie est déjà dans ton journal.'); return; }
    await enregistrerActivite(a);
    aller(`#/activite/${encodeURIComponent(a.id)}`); message('Sortie importée.');
  }) });
  return { titre: s.nom, retour: '#/sports', sport: id, bandeau: true, contenu: [
    bandeau(id, PHRASES[id], h('button', { type: 'button', class: 'bouton', onclick: () => { preparerSortie(id); aller('#/gps'); } }, etat.brouillons.gps ? 'Revenir à ma sortie en cours' : 'Démarrer avec le GPS'),
      h('div', { class: 'deux-boutons' }, h('button', { type: 'button', class: 'bouton secondaire', onclick: () => { choisirSport(id); aller('#/carte/trajet'); } }, 'Trouver un trajet'), ajouter)),
    h('section', { class: 'carte' }, h('h2', {}, '30 derniers jours'),
      h('dl', { class: 'chiffres' }, chiffre('Sorties', nombre(mois.length)), chiffre('Distance', `${nombre(somme('distance'), 1)} km`), chiffre('Temps', duree(somme('duree'))))),
    longue && h('section', { class: 'carte' }, h('h2', {}, 'Mes records'), h('table', {}, h('tbody', {},
      h('tr', {}, h('th', { scope: 'row' }, 'Plus longue'), h('td', {}, `${nombre(longue.distance, 1)} km`)),
      rapide && h('tr', {}, h('th', { scope: 'row' }, 'Meilleure moyenne'), h('td', {}, `${nombre(kmh(rapide), 1)} km/h`)),
      haute && h('tr', {}, h('th', { scope: 'row' }, 'Plus de montée'), h('td', {}, `${nombre(haute.denivele)} m`))))),
    liste.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Dernières sorties'), listeActivites(liste.slice(0, 8))),
    fichier, h('label', { class: 'bouton secondaire', for: 'import-gpx' }, 'Importer un fichier GPX')] };
}

// Carte et profil d'une sortie enregistrée.
export function carteTrace(a) {
  const points = a.trace.flat(), zone = carte.plan({ classe: 'plan-moyen' });
  carte.tracer('sorties', a.trace, { classe: `sport-${a.sport}` });
  carte.repere('sorties', points.at(-1), { classe: 'arrivee', titre: 'Arrivée' });
  carte.repere('sorties', points[0], { classe: 'depart', titre: 'Départ' });
  carte.cadrer(points);
  const chiffre = (nom, v) => h('div', {}, h('dt', { class: 'discret' }, nom), h('dd', {}, v));
  return h('section', { class: 'carte' }, h('h2', {}, nomActivite(a)), zone,
    h('dl', { class: 'chiffres' }, chiffre('Distance', `${nombre(a.distance, 2)} km`), chiffre('Temps', duree(a.duree)), a.denivele > 0 && chiffre('Montée', `${nombre(a.denivele)} m`),
      chiffre('Moyenne', `${nombre(kmh(a), 1)} km/h`), a.vitesseMax > 0 && chiffre('Max', `${nombre(a.vitesseMax, 1)} km/h`)),
    altitude(a.trace),
    h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(() => exporterFichier(`${a.sport}-${a.debut.slice(0, 10)}.gpx`, ecrireGpx(nomActivite(a), a.trace, new Date(a.debut).getTime()), 'application/gpx+xml')) }, 'Exporter en GPX'),
    h('p', { class: 'discret' }, 'Ce fichier montre où tu pars et où tu arrives, donc peut-être ton adresse. Fais attention à qui tu l’envoies.'));
}
