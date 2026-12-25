// Les consignes d'une séance du planning, visibles pendant qu'on la fait.
import { h } from '../interface/dom.js';
import { etat } from '../donnees/magasin.js';
import { BIEN_SAUTER, GESTES } from '../config/coach.js';
import { aDesSauts } from '../logique/coach.js';
import { nouvelleSeance, formulaireFin } from './fin-seance.js';
import { carteGuide } from './guide.js';

export const seancePrevue = (id) => etat.seances.find((s) => s.id === id);
const bienFaire = (s) => { const l = [...(aDesSauts(s) ? BIEN_SAUTER : []), ...(s.exercices ?? []).map((e) => GESTES[e]).filter(Boolean)]; return l.length > 0 && [h('h3', {}, 'Bien faire'), h('ul', { class: 'puces' }, l.map((t) => h('li', {}, t)))]; };
const bascules = new Map(); // ce que tu as ouvert ou fermé toi-même

export const listeEtapes = (s) => h('ol', { class: 'etapes' }, s.etapes.map((t) => h('li', {}, t)));
export function consignes(id, { ouvert = true, classe = 'carte' } = {}) {
  const s = id && seancePrevue(id);
  if (!s?.etapes?.length) return null;
  const bloc = h('details', { class: `consignes ${classe}`, open: bascules.get(id) ?? ouvert },
    h('summary', { onclick: () => bascules.set(id, !bloc.open) }, s.titre),
    s.allegee && h('p', { class: 'discret' }, 'Semaine légère : fais-en moins, c’est voulu.'),
    listeEtapes(s), bienFaire(s));
  return bloc;
}

// Séance sans suivi en direct (sauts avec élan…) : les consignes, puis la durée à enregistrer.
export async function commencerGuidee(s) {
  const b = etat.brouillons.guidee;
  if (!b) await nouvelleSeance('guidee', { sport: s.sport, prevue: s.id });
  return !b || b.prevue === s.id; // false : une autre séance était déjà en cours
}
export function ecranGuidee({ aller }) {
  const b = etat.brouillons.guidee;
  if (!b) return null;
  const s = seancePrevue(b.prevue), retour = { reprise: '#/reprise', souplesse: '#/souplesse' }[s?.genre] ?? '#/planning';
  return { titre: s?.titre ?? 'Séance en cours', retour: '#/planning', contenu: [
    carteGuide('guidee', s?.etapes, { toutes: true }),
    consignes(b.prevue, { ouvert: !b.guide }),
    // Aucun appui pendant la séance, donc pas de vrai chrono : on propose la durée prévue.
    formulaireFin({ ...b, duree: b.duree ?? (s && String(s.duree)) }, { retour, aller, effort: s?.genre !== 'souplesse', details: () => ({ sport: b.sport, ...(s?.genre === 'souplesse' && { titre: s.titre, douce: true }) }) })] }; // une reprise reste sans titre : le journal peut être publié, la blessure ne regarde que toi
}
