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
import { lancer, enCours, sportsTries, court } from './lancer.js';
import { enTete, chiffre, jeton, troisChiffres } from '../interface/seance.js';
import { compter } from '../logique/basket.js';

const ADRESSES = { basket: '#/basket', muscu: '#/muscu', peche: '#/peche' };

const PHRASES = { course: 'Le GPS mesure ta distance et ton allure, et garde tes records.', velo: 'Le GPS mesure ta distance, ta vitesse et ta montée.', rando: 'Choisis un circuit ou un trajet, la voix te guide au GPS.', marche: 'Une balade compte aussi : lance le GPS et pars.' };
const OFFRE = { basket: 'Note tes tirs, vois d’où tu marques', muscu: 'Séries, repos et records', course: 'Distance et allure au GPS', velo: 'Vitesse et montée au GPS', rando: 'Des circuits, et la voix qui te guide', marche: 'Une balade compte aussi', peche: 'Tes prises et tes meilleures heures', autre: 'Tout ce qui n’a pas son sport à lui' };
// Ce qui donne envie d'y retourner : un record à battre, sinon la dernière fois.
function accroche(s) {
  const siennes = trierRecentes(etat.activites.filter((x) => x.sport === s.id));
  if (!siennes.length) return OFFRE[s.id];
  const longue = Math.max(0, ...siennes.map((a) => a.distance || 0)), prise = Math.max(0, ...siennes.flatMap((a) => (a.peche?.prises ?? []).map((p) => p.taille || 0)));
  const tirs = compter(siennes.slice(0, 5).flatMap((a) => a.tirs ?? []));
  return longue ? `À battre : ${nombre(longue, 1)} km` : prise ? `À battre : ${nombre(prise, 1)} cm` : tirs.tentes ? `${nombre(tirs.pct)} % de réussite, fais mieux` : `${pluriel(siennes.length, 'séance')}, la dernière le ${jourCourt(siennes[0].debut)}`;
}
const adresse = (s) => ADRESSES[s.id] ?? `#/sport/${s.id}`;
export function ecranSports({ aller }) {
  const tries = sportsTries(), miens = etat.profil?.sports?.length || Math.min(3, new Set(etat.activites.map((a) => a.sport)).size) || 3, grands = tries.slice(0, Math.max(2, Math.min(4, miens))), reprise = enCours();
  return { titre: 'Démarrer', contenu: [
    reprise && h('a', { class: 'carte avis identite', href: reprise.href }, jeton(reprise.sport), h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, reprise.nom), h('span', { class: 'discret' }, 'Pas encore enregistrée')), h('span', { class: 'fort' }, 'Reprendre')),
    grands.map((s) => h('section', { class: 'lanceur', 'data-sport': s.id }, h('div', { class: 'depart-icone' }, icone(s.id)),
      h('a', { class: 'depart-texte', href: adresse(s) }, h('h2', {}, s.nom), h('span', {}, accroche(s)), h('span', { class: 'depart-voir' }, 'Tout voir', icone('droite'))),
      h('button', { type: 'button', class: 'depart-jouer', id: `lancer-${s.id}`, 'aria-label': `Lancer : ${s.nom}`, onclick: () => lancer(s.id, aller) }, icone('jouer')))),
    h('div', { class: 'petits-sports' }, tries.slice(grands.length).map((s) => h('a', { class: 'petit-sport', 'data-sport': s.id, href: adresse(s) }, jeton(s.id), h('span', { class: 'fort' }, court(s))))),
    h('a', { class: 'bouton secondaire', href: '#/activite/nouvelle' }, icone('plus'), 'Noter une séance déjà faite')] };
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

// Le résumé d'une séance enregistrée, avec sa carte s'il y a un tracé.
export function resumeSeance(a) {
  let zone = null;
  if (a.trace) {
    const points = a.trace.flat();
    zone = carte.plan({ classe: 'plan-moyen plan-bord' });
    carte.tracer('sorties', a.trace, { classe: `sport-${a.sport}` });
    carte.repere('sorties', points.at(-1), { classe: 'arrivee', titre: 'Arrivée' });
    carte.repere('sorties', points[0], { classe: 'depart', titre: 'Départ' });
    carte.cadrer(points);
  }
  const plus = [kmh(a) > 0 && ['Moyenne', `${nombre(kmh(a), 1)} km/h`], a.vitesseMax > 0 && ['Max', `${nombre(a.vitesseMax, 1)} km/h`], a.match && ['Temps', duree(a.duree)]].filter(Boolean);
  return h('section', { class: 'carte' }, zone, enTete(a), h('dl', { class: 'chiffres' }, [...troisChiffres(a), ...plus].map(([n, v]) => chiffre(n, v))),
    a.avec?.length > 0 && h('p', { class: 'discret' }, `Avec ${a.avec.join(', ')}`), a.notes && h('p', { class: 'texte-libre' }, a.notes),
    a.trace && altitude(a.trace),
    a.trace && h('details', {}, h('summary', { class: 'lien au-bord' }, 'Exporter le tracé'),
      h('p', { class: 'discret' }, 'Ce fichier montre où tu pars et où tu arrives, donc peut-être ton adresse. Fais attention à qui tu l’envoies.'),
      h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(() => exporterFichier(`${a.sport}-${a.debut.slice(0, 10)}.gpx`, ecrireGpx(nomActivite(a), a.trace, new Date(a.debut).getTime()), 'application/gpx+xml')) }, 'Exporter en GPX')));
}
