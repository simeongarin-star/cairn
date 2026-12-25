// Lancer une séance en un seul appui, quel que soit le sport.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { essayer } from '../interface/message.js';
import { etat } from '../donnees/magasin.js';
import { SPORTS, sportParId } from '../config/sports.js';
import { jeton } from '../interface/seance.js';
import { nouvelleSeance } from './fin-seance.js';
import { preparerSortie } from './sortie-prete.js';

// Séances commencées et pas encore enregistrées : [adresse, nom, sport].
const EN_COURS = { gps: ['#/gps', 'Ta sortie GPS'], shoot: ['#/shoot', 'Ta séance de shoot', 'basket'], muscu: ['#/seance', 'Ta séance de muscu', 'muscu'], peche: ['#/peche/sortie', 'Ta sortie pêche', 'peche'], guidee: ['#/guidee', 'Ta séance guidée'] };
// La sortie GPS qui tourne d'abord, puis la dernière touchée.
export function toutesEnCours() {
  const moment = (b) => (b.id === 'gps' && b.repriseLe ? Infinity : b.dernier ?? b.repriseLe ?? b.depart ?? 0);
  return Object.keys(EN_COURS).filter((x) => etat.brouillons[x]).sort((x, y) => (moment(etat.brouillons[y]) > moment(etat.brouillons[x]) ? 1 : -1))
    .map((cle) => { const [href, nom, sport] = EN_COURS[cle]; return { href, nom, sport: sportParId(sport ?? etat.brouillons[cle].sport).id }; });
}
export const enCours = () => toutesEnCours()[0] ?? null;
export const carteReprise = (x) => h('a', { class: 'carte avis identite', href: x.href }, jeton(x.sport), h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, x.nom), h('span', { class: 'discret' }, 'Pas encore enregistrée')), h('span', { class: 'fort' }, 'Reprendre'));
const DIRECT = { basket: ['shoot', '#/shoot', { tirs: [], position: null }], muscu: ['muscu', '#/seance', { exercices: [], actif: -1 }], peche: ['peche', '#/peche/sortie', { prises: [] }] };
export const lancer = (sport, aller) => essayer(async () => {
  if (DIRECT[sport]) {
    const [cle, adresse, depart] = DIRECT[sport];
    if (!etat.brouillons[cle]) await nouvelleSeance(cle, structuredClone(depart));
    aller(adresse);
  } else if (sportParId(sport).distance) { if (!etat.brouillons.gps) preparerSortie(sport); aller('#/gps');
  } else aller(`#/activite/nouvelle-${sport}`);
});
// Tes sports d'abord (ceux de la visite, sinon ceux que tu pratiques le plus), puis les autres.
export function sportsTries() {
  const miens = etat.profil?.sports ?? [], nombre = (s) => etat.activites.filter((a) => a.sport === s.id).length;
  const place = (s) => (miens.includes(s.id) ? miens.indexOf(s.id) - 100 : -nombre(s) / 1000);
  return [...SPORTS].sort((a, b) => place(a) - place(b));
}
export const court = (s) => (s.id === 'rando' ? 'Rando' : s.nom);
export const rangeeSports = (aller) => h('div', { class: 'rangee-sports glisse', role: 'group', 'aria-label': 'Lancer une séance tout de suite' }, sportsTries().map((s) =>
  h('button', { type: 'button', class: 'lance', 'data-sport': s.id, 'aria-label': `Lancer : ${s.nom}`, onclick: () => lancer(s.id, aller) }, h('span', { class: 'galet' }, icone(s.id)), h('span', {}, court(s)))));
