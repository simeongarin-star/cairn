// Ta charge : ce que tu demandes à ton corps, en un coup d'œil. Et l'avis du coach avant une séance.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { etat } from '../donnees/magasin.js';
import { BORNES, EFFORTS } from '../config/charge.js';
import { conseil } from '../logique/coach.js';
import { bilanCharge, plafondCourse } from '../logique/charge.js';
import { jourLocal } from '../logique/dates.js';
import { duree } from '../logique/nombres.js';

const NEUTRE = { douleur: 0, fatigue: 1, sommeil: 0 }; // tant que tu n'as pas répondu, le coach regarde seulement tes derniers jours
export const phrase = (raisons) => { const t = raisons.join(', '); return `${t[0].toUpperCase()}${t.slice(1)}.`; };
export const monde = () => ({ formes: etat.profil?.forme ?? [], activites: etat.activites, seances: etat.seances, emploi: etat.profil?.emploi ?? [], pauses: etat.profil?.pauses ?? [], reprise: etat.profil?.reprise ?? null });
export function avisDuJour(seance = null) {
  const jour = jourLocal(), forme = etat.profil?.forme?.find((f) => f.jour === jour);
  return conseil({ ...monde(), forme: forme ?? NEUTRE, seance }, jour);
}
// Sur la fiche d'une séance prévue aujourd'hui : seulement s'il y a quelque chose à dire.
export function avisSeance(seance) {
  if (['souplesse', 'reprise'].includes(seance.genre)) return null; // l'une ne fatigue pas, l'autre a ses propres règles
  const c = avisDuJour(seance);
  if (!c.nouvelle && !c.repos) return null;
  return h('div', { class: 'alerte-temps', id: 'avis-coach' }, icone('coeur'), h('div', { class: 'pousse' }, h('p', { class: 'fort' }, `Le coach : ${c.titre.toLowerCase()}`), h('p', {}, phrase(c.raisons)),
    h('a', { class: 'lien au-bord', href: '#/coach' }, 'Voir ce qu’il propose')));
}
// Avant de partir courir : jusqu'où aller sans dépasser d'un coup ce que tu connais.
export function avisCourse(minutes = null) {
  const p = plafondCourse(etat.activites, jourLocal());
  if (minutes && minutes <= p.minutes) return null;
  const quoi = p.longue ? `Ta plus longue course du mois : ${duree(p.longue)}.` : 'Tu n’as pas couru depuis un mois.';
  return h('div', { class: `alerte-temps${minutes > p.minutes * 1.3 ? ' forte' : ''}`, id: 'avis-course' }, icone('coeur'), h('div', { class: 'pousse' }, h('p', { class: 'fort' }, minutes ? `Ce trajet est long pour toi : environ ${duree(minutes)}` : `Aujourd’hui, reste sous ${duree(p.minutes)}`),
    h('p', {}, `${quoi} ${minutes ? `Le coach conseille de rester sous ${duree(p.minutes)}, ou de marcher une partie.` : 'Augmenter petit à petit protège tes tendons et tes tibias.'}`)));
}
export function carteCharge() {
  const c = bilanCharge(monde(), jourLocal()), max = Math.max(...c.semaines.map((s) => s.points), c.base), noms = ['Il y a 4 sem.', 'Il y a 3 sem.', 'Il y a 2 sem.', 'Avant', '7 jours'];
  if (!c.semaines.some((s) => s.points)) return null;
  const mot = c.part > BORNES.trop ? 'Trop pour toi en ce moment' : c.part > BORNES.attention ? 'Plus que d’habitude' : 'Dans tes habitudes';
  return h('section', { class: 'carte', id: 'ma-charge' }, h('div', { class: 'entre' }, h('h2', {}, 'Ma charge'), h('span', { class: `fort${c.part > BORNES.trop ? ' trop' : ''}` }, c.connue ? mot : 'J’apprends tes habitudes')),
    h('ul', { class: 'barres zones charge' }, c.semaines.map((s, i) => h('li', {}, h('span', {}, noms[i]), h('span', { class: 'piste piste-pleine' }, s.points > 0 && h('span', { class: `barre${i < 4 ? ' douce' : ''}`, largeur: `${(100 * s.points) / max}%` })), h('span', { class: 'valeur' }, s.minutes ? duree(s.minutes) : '–')))),
    h('p', { class: 'discret' }, c.daffilee > 1 ? `${c.daffilee} jours de sport de suite. Au bout de ${BORNES.daffilee}, repos.` : 'Le coach garde au moins un jour de repos par semaine.'),
    h('details', {}, h('summary', { class: 'lien au-bord' }, 'Comment c’est compté'), h('div', { class: 'pile' },
      h('p', {}, 'La barre, c’est le temps multiplié par la difficulté : une heure de match pèse plus qu’une heure de marche. Tes entraînements en club comptent, même sans les noter.'),
      h('p', {}, 'Si tu montes trop vite par rapport à tes 4 dernières semaines, le coach allège, puis propose du repos.'),
      h('p', { class: 'discret' }, 'C’est un repère prudent, pas une mesure médicale. Aucune appli ne peut éviter toutes les blessures : si tu as mal, c’est ton corps qui a raison.'))));
}
// « C'était comment ? » Un appui suffit, et on peut l'enlever.
export function choixEffort(valeur, change = () => {}) {
  let v = valeur ?? null;
  const cache = h('input', { type: 'hidden', name: 'effort', value: v ?? '' }), boutons = EFFORTS.map(([n, nom]) => h('button', { type: 'button', id: `effort-${n}`, 'aria-pressed': String(n === v), onclick: () => { v = v === n ? null : n; cache.value = v ?? ''; boutons.forEach((b, i) => b.setAttribute('aria-pressed', String(EFFORTS[i][0] === v))); change(v); } }, nom));
  return h('div', { class: 'champ' }, h('p', { class: 'fort', id: 'effort-titre' }, 'C’était comment ?'), h('div', { class: 'segments', role: 'group', 'aria-labelledby': 'effort-titre' }, boutons), cache, h('p', { class: 'discret' }, 'Facultatif. Ça aide le coach à doser la suite, et ça reste sur ton téléphone.'));
}
