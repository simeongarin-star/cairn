// Juste après avoir enregistré : ce que la séance a changé, et où la retrouver.
import { h } from '../interface/dom.js';
import { barre } from '../interface/jauge.js';
import { pluriel } from '../interface/textes.js';
import { feterRang } from '../interface/montee.js';
import { icone } from '../interface/icones.js';
import { pastille } from '../interface/rang.js';
import { etat } from '../donnees/magasin.js';
import { sportParId } from '../config/sports.js';
import { EXERCICE_FORCE } from '../config/exercices.js';
import { TIRS_MIN } from '../logique/mesures.js';

let dernier = null;
export function noterBilan(a, avant, apres, retour) {
  const montees = apres.stats.map((s) => ({ s, avant: avant.toutes.find((x) => x.stat.id === s.stat.id).rang })).filter(({ s, avant: r }) => !['regularite', 'temps'].includes(s.stat.id) && s.coef > 0 && s.rang && s.rang !== r).map(({ s, avant: r }) => ({ nom: s.stat.nom, avant: r, rang: s.rang }));
  dernier = { id: a.id, quand: Date.now(), xp: apres.xp - avant.xp, niveau: apres.niveau, monte: apres.niveau > avant.niveau, acquis: apres.acquis, requis: apres.requis, montees, retour };
  feterRang(avant, apres);
}
function details(a) {
  const l = [], tirs = a.tirs?.filter((t) => !t.lf).length;
  if (a.peche) l.push(a.peche.prises.length ? `${pluriel(a.peche.prises.length, 'prise')} dans ton carnet. Tes records par espèce sont à jour.` : 'Pas de prise cette fois, mais la sortie compte dans l’historique du spot.');
  if (a.muscu) l.push(a.muscu.exercices.some((e) => e.exo === EXERCICE_FORCE) ? 'Ton développé couché met ton rang de force à jour.' : 'Tes records et tes courbes par exercice sont à jour.');
  if (a.tirs) l.push(tirs >= TIRS_MIN ? 'Tes tirs mettent ton rang d’adresse à jour.' : `Il faut ${TIRS_MIN} tirs dans le jeu pour compter dans ton rang d’adresse.`);
  if (a.trace) l.push('Le tracé est gardé sur ton téléphone, avec tes records de distance.');
  l.push(a.douce ? 'Les étirements donnent un peu d’XP, mais ne comptent pas comme un jour de sport.' : sportParId(a.sport).regularite ? 'Ça compte comme un jour actif pour ta régularité.' : 'La pêche donne un peu d’XP, mais ne compte pas dans ta régularité.');
  return l;
}
export function carteBilan(a, aller) {
  if (dernier?.id !== a.id || Date.now() - dernier.quand > 600000) { dernier = null; return null; }
  const { xp, niveau, monte, acquis, requis, montees, retour } = dernier;
  return h('section', { class: 'carte avis', role: 'status' }, h('h2', {}, 'Bien joué'),
    xp > 0 && h('p', { class: 'resultat-test' }, `+${xp} XP`),
    h('div', { class: 'niveau' }, h('p', {}, h('span', { class: 'fort' }, monte ? `Tu passes niveau ${niveau}` : `Niveau ${niveau}`), h('span', { class: 'discret' }, `${acquis} / ${requis} XP`)), barre(acquis / requis, 'XP vers le niveau suivant')),
    montees.map((m) => h('p', { class: 'montee-stat' }, m.avant && [pastille(m.avant), icone('droite')], h('span', { class: 'arrivee' }, pastille(m.rang)), h('span', { class: 'fort' }, `${m.nom} : rang ${m.rang}`))),
    h('ul', { class: 'puces' }, [...details(a), 'Tu la retrouves dans l’onglet Suivi.'].map((t) => h('li', {}, t))),
    h('button', { type: 'button', class: 'bouton', onclick: () => { dernier = null; aller(retour); } }, 'Terminé'),
    !a.douce && a.sport !== 'peche' && h('a', { class: 'bouton secondaire', href: '#/souplesse' }, 'Finir par 5 min de souplesse'));
}
