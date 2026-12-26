// Tous les sports au même endroit, et la page des sports avec distance.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { altitude } from '../interface/altitude.js';
import { dateCourte, jourCourt, pluriel, resumeActivite, nomActivite } from '../interface/textes.js';
import * as carte from '../interface/carte.js';
import { etat, enregistrerActivite, nouvelId } from '../donnees/magasin.js';
import { SPORTS, sportParId, aDistance } from '../config/sports.js';
import { monteePossible, sortiePossible, vitesseMoyenne } from '../logique/humain.js';
import { carteKm } from './objectif-km.js';
import { bandeau } from '../interface/bandeau.js';
import { trierRecentes, filtrer, bilan } from '../logique/journal.js';
import { jourLocal, ajouterJours, debutSemaine, dateHeureLocale } from '../logique/dates.js';
import { tempsParKm, recordsCourse, chronoCourt } from '../logique/kilometres.js';
import { pasAnnonce } from '../logique/gps.js';
import { vitesse, nombre, duree } from '../logique/nombres.js';
import { lireGpx, ecrireGpx, activiteGpx } from '../logique/gpx.js';
import { exporterFichier, tropGros } from '../plateforme/fichiers.js';
import { preparerSortie } from './sortie-prete.js';
import { choisirSport, trajetDepuis, montrerTrajet } from './carte.js';
import { lancer, toutesEnCours, carteReprise, sportsTries, court } from './lancer.js';
import { enTete, chiffre, jeton, troisChiffres } from '../interface/seance.js';
import { compter } from '../logique/basket.js';
import { boutonSos } from './sos.js';
import { lienCouper } from './couper.js';
import { choisirQuand } from './quand.js';
import { surCeParcours, secondesDe } from '../logique/parcours.js';

const ADRESSES = { basket: '#/basket', muscu: '#/muscu', peche: '#/peche' };

const PHRASES = { course: 'Le GPS mesure ta distance et ton allure, et garde tes records.', velo: 'Le GPS mesure ta distance, ta vitesse et ta montée.', rando: 'Choisis un circuit ou un trajet, la voix te guide au GPS.', marche: 'Une balade compte aussi : lance le GPS et pars.' };
const OFFRE = { basket: 'Note tes tirs, vois d’où tu marques', muscu: 'Séries, repos et records', course: 'Distance et allure au GPS', velo: 'Vitesse et montée au GPS', rando: 'Des circuits, et la voix qui te guide', marche: 'Une balade compte aussi', peche: 'Tes prises et tes meilleures heures', natation: 'Ta distance et ton temps dans l’eau', foot: 'Matchs et entraînements', tennis: 'Tes parties et tes entraînements', autre: 'Escalade, danse, ski… avec son nom' };
const SANS_GPS = { natation: 'Note ta distance : une longueur de piscine fait 25 ou 50 m.', foot: 'Note tes matchs et tes entraînements. Le coach en tient compte.', tennis: 'Note tes parties. Le coach en tient compte.', autre: 'Escalade, danse, ski… Donne son nom à ta séance.' };
// Ce qui donne envie d'y retourner : un record à battre, sinon la dernière fois.
function accroche(s) {
  const siennes = trierRecentes(etat.activites.filter((x) => x.sport === s.id));
  if (!siennes.length) return OFFRE[s.id];
  const longue = Math.max(0, ...siennes.filter(sortiePossible).map((a) => a.distance || 0)), prise = Math.max(0, ...siennes.flatMap((a) => (a.peche?.prises ?? []).map((p) => p.taille || 0)));
  const tirs = compter(siennes.slice(0, 5).flatMap((a) => a.tirs ?? []));
  return longue ? `À battre : ${nombre(longue, 1)} km` : prise ? `À battre : ${nombre(prise, 1)} cm` : tirs.tentes ? `${nombre(tirs.pct)} % de réussite, fais mieux` : `${pluriel(siennes.length, 'séance')}, la dernière le ${jourCourt(siennes[0].debut)}`;
}
const adresse = (s) => ADRESSES[s.id] ?? `#/sport/${s.id}`;
export function ecranSports({ aller }) {
  const tries = sportsTries(), miens = etat.profil?.sports?.length || Math.min(3, new Set(etat.activites.map((a) => a.sport)).size) || 3, grands = tries.slice(0, Math.max(2, Math.min(4, miens)));
  return { titre: 'Démarrer', contenu: [
    toutesEnCours().map(carteReprise),
    grands.map((s) => h('section', { class: 'lanceur', 'data-sport': s.id }, h('div', { class: 'depart-icone' }, icone(s.id)),
      h('a', { class: 'depart-texte', href: adresse(s) }, h('h2', {}, s.nom), h('span', {}, accroche(s)), h('span', { class: 'depart-voir' }, 'Tout voir', icone('droite'))),
      h('button', { type: 'button', class: 'depart-jouer', id: `lancer-${s.id}`, 'aria-label': `Lancer : ${s.nom}`, onclick: () => lancer(s.id, aller) }, icone('jouer')))),
    h('div', { class: 'petits-sports' }, tries.slice(grands.length).map((s) => h('a', { class: 'petit-sport', 'data-sport': s.id, href: adresse(s) }, jeton(s.id), h('span', { class: 'fort' }, court(s))))),
    h('a', { class: 'bouton secondaire', href: '#/activite/nouvelle' }, icone('plus'), 'Noter une séance déjà faite'), boutonSos('lien sos')] };
}

const kmh = vitesseMoyenne;
export const listeActivites = (liste) => h('ul', { class: 'liste' }, liste.map((a) => h('li', {}, h('a', { class: 'ligne', href: `#/activite/${encodeURIComponent(a.id)}` },
  h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, a.titre || dateCourte(a.debut)), h('span', { class: 'discret' }, [a.titre && dateCourte(a.debut), resumeActivite(a)].filter(Boolean).join(' · '))), icone('droite')))));

export function ecranSport({ id, aller }) {
  const s = SPORTS.find((x) => x.id === id);
  if (!s || ADRESSES[id]) return null;
  const liste = trierRecentes(etat.activites.filter((a) => a.sport === id));
  const ajouter = h('a', { class: `bouton${s.distance ? ' secondaire' : ''}`, href: `#/activite/nouvelle-${id}` }, 'Ajouter à la main');
  if (!s.distance) return { titre: s.nom, retour: '#/sports', sport: id, bandeau: true, contenu: [bandeau(id, SANS_GPS[id], ajouter),
    liste.length > 0 && carteTrente(s, liste), aDistance(s) && carteKm(id), liste.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Dernières séances'), listeActivites(liste.slice(0, 10)))] };
  const vraies = liste.filter(sortiePossible); // une faute de frappe ne fait pas un record
  const longue = vraies.filter((a) => a.distance).sort((a, b) => b.distance - a.distance)[0];
  const rapide = vraies.filter((a) => a.distance >= 1).sort((a, b) => kmh(b) - kmh(a))[0];
  const haute = vraies.filter((a) => a.denivele && monteePossible(a)).sort((a, b) => b.denivele - a.denivele)[0];
  const meilleurs = id === 'course' ? recordsCourse(vraies) : [];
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
      h('div', { class: 'deux-boutons' }, h('button', { type: 'button', class: 'bouton secondaire', onclick: () => { choisirSport(id); aller('#/carte/trajet'); } }, 'Trouver un trajet'), ajouter),
      h('a', { class: 'bouton secondaire', href: '#/quand', onclick: () => choisirQuand(id) }, icone('soleil'), 'Quel jour sortir ?')),
    carteTrente(s, liste), carteKm(id),
    longue && h('section', { class: 'carte' }, h('h2', {}, 'Mes records'), h('table', {}, h('tbody', {},
      meilleurs.map((m) => h('tr', {}, h('th', { scope: 'row' }, `Meilleur temps sur ${m.km} km`), h('td', {}, h('a', { href: `#/activite/${encodeURIComponent(m.activite.id)}` }, chronoCourt(m.secondes))))),
      h('tr', {}, h('th', { scope: 'row' }, 'Plus longue'), h('td', {}, `${nombre(longue.distance, 1)} km`)),
      rapide && h('tr', {}, h('th', { scope: 'row' }, 'Meilleure moyenne'), h('td', {}, vitesse(kmh(rapide), id))),
      haute && h('tr', {}, h('th', { scope: 'row' }, 'Plus de montée'), h('td', {}, `${nombre(haute.denivele)} m`)))), h('a', { class: 'lien', href: '#/records' }, 'Tous mes records')),
    liste.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Dernières sorties'), listeActivites(liste.slice(0, 8))),
    fichier, h('label', { class: 'bouton secondaire', for: 'import-gpx' }, 'Importer un fichier GPX')] };
}

function carteTrente(s, liste) {
  const mois = filtrer(liste, { debut: ajouterJours(jourLocal(), -29) }), somme = (c) => mois.reduce((t, a) => t + (a[c] || 0), 0);
  return h('section', { class: 'carte' }, h('h2', {}, '30 derniers jours'),
    h('dl', { class: 'chiffres' }, chiffre(s.distance ? 'Sorties' : 'Séances', nombre(mois.length)), aDistance(s) && chiffre('Distance', `${nombre(somme('distance'), 1)} km`), chiffre('Temps', duree(somme('duree')))));
}
// Le temps de chaque kilomètre (tous les 5 à vélo). La barre la plus longue est le plus rapide.
export function tableauKm(a) {
  const l = tempsParKm(a, pasAnnonce(a.sport));
  if (l.length < 2) return null;
  const pas = pasAnnonce(a.sport) * 1000, allures = l.map((x) => x.secondes / x.metres), vite = Math.min(...allures), pleins = l.filter((x) => x.metres === pas), mieux = pleins.length > 1 ? pleins.reduce((m, x) => (x.secondes < m.secondes ? x : m)) : null;
  const lignes = l.map((x, i) => h('li', {}, h('span', {}, x.metres === pas ? `${x.km} km` : x.metres < 1000 ? `+ ${Math.round(x.metres / 10) * 10} m` : `+ ${nombre(x.metres / 1000, 1)} km`),
    h('span', { class: 'piste' }, h('span', { class: x === mieux ? 'barre' : 'barre douce', largeur: `${Math.max(8, Math.round((100 * vite) / allures[i]))}%` })),
    h('span', { class: 'valeur' }, chronoCourt(x.secondes), x === mieux && h('span', { class: 'invisible' }, ' (le plus rapide)'))));
  return h('div', { class: 'par-km' }, h('h3', {}, pasAnnonce(a.sport) > 1 ? `Tous les ${pasAnnonce(a.sport)} km` : 'Kilomètre par kilomètre'), h('ul', { class: 'barres zones' }, lignes.slice(0, 12)),
    lignes.length > 12 && h('details', {}, h('summary', { class: 'lien au-bord' }, `Voir les ${lignes.length - 12} suivants`), h('ul', { class: 'barres zones' }, lignes.slice(12))));
}
// Les autres fois sur ce parcours : le classement, et l'écart avec la dernière fois.
function carteParcours(a) {
  const p = a.trace?.length ? surCeParcours(a, etat.activites) : null;
  if (!p) return null;
  const temps = secondesDe(a), ecart = p.avant ? Math.round(temps - secondesDe(p.avant)) : 0;
  return h('section', { class: 'carte' }, h('h2', {}, 'Sur ce parcours'),
    h('p', { class: 'fort' }, p.rang === 1 ? `Ton meilleur temps sur ${pluriel(p.total, 'sortie')}` : `${p.rang}e temps sur ${p.total}`),
    p.avant && h('p', { class: 'discret' }, ecart === 0 ? 'Le même temps que la fois d’avant.' : `${chronoCourt(Math.abs(ecart))} de ${ecart < 0 ? 'moins' : 'plus'} que la fois d’avant, le ${dateCourte(p.avant.debut)}.`),
    h('ul', { class: 'liste' }, p.liste.map((x, i) => [x, i]).filter(([x, i]) => i < 5 || x === a).map(([x, i]) => h('li', {}, h('a', { class: 'ligne', href: `#/activite/${encodeURIComponent(x.id)}`, 'aria-current': x === a ? 'true' : null },
      h('span', { class: 'numero' }, i + 1), h('span', { class: 'pousse' }, h('span', { class: x === a ? 'fort bloc' : 'bloc' }, x === a ? 'Cette sortie' : dateCourte(x.debut)), h('span', { class: 'discret' }, vitesse(kmh(x), x.sport))), h('span', { class: 'valeur' }, chronoCourt(secondesDe(x))))))),
    h('p', { class: 'discret' }, 'Même chemin, même sens, au GPS près. Les pauses ne comptent pas.'));
}
// Le résumé d'une séance enregistrée, avec sa carte s'il y a un tracé.
export const resumeSeance = (a) => [resume(a), carteParcours(a)];
function resume(a) {
  let zone = null;
  if (a.trace) {
    const points = a.trace.flat();
    zone = carte.plan({ classe: 'plan-moyen plan-bord' });
    carte.tracer('sorties', a.trace, { classe: `sport-${a.sport}` });
    carte.repere('sorties', points.at(-1), { classe: 'arrivee', titre: 'Arrivée' });
    carte.repere('sorties', points[0], { classe: 'depart', titre: 'Départ' });
    carte.cadrer(points);
  }
  const plus = [kmh(a) > 0 && ['Moyenne', vitesse(kmh(a), a.sport)], a.vitesseMax > 0 && ['Max', vitesse(a.vitesseMax, a.sport)], a.match && ['Temps', duree(a.duree)]].filter(Boolean);
  return h('section', { class: 'carte' }, zone, enTete(a), h('dl', { class: 'chiffres' }, [...troisChiffres(a), ...plus].map(([n, v]) => chiffre(n, v))),
    a.avec?.length > 0 && h('p', { class: 'discret' }, `Avec ${a.avec.join(', ')}`), a.notes && h('p', { class: 'texte-libre' }, a.notes),
    a.trace && [altitude(a.trace), tableauKm(a), lienCouper(a)],
    a.trace && h('details', {}, h('summary', { class: 'lien au-bord' }, 'Exporter le tracé'),
      h('p', { class: 'discret' }, 'Ce fichier montre où tu pars et où tu arrives, donc peut-être ton adresse. Fais attention à qui tu l’envoies.'),
      h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(() => exporterFichier(`${a.sport}-${a.debut.slice(0, 10)}.gpx`, ecrireGpx(nomActivite(a), a.trace, new Date(a.debut).getTime()), 'application/gpx+xml')) }, 'Exporter en GPX')));
}
