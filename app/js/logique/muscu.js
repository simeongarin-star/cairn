import { EXERCICES } from '../config/exercices.js';
import { estimerMax, REPS_MAX } from './mesures.js';
import { trierRecentes } from './journal.js';
import { nombre } from './nombres.js';

export const exerciceParId = (id, perso = []) =>
  [...EXERCICES, ...perso].find((e) => e.id === id) ?? { id, nom: 'Exercice supprimé', type: 'charge' };

// Ce que vaut une série, pour comparer 60 kg × 8 et 65 kg × 5.
export function valeurSerie(exo, { poids, reps, secondes }) {
  if (exo.type === 'temps') return secondes ?? null;
  if (exo.type === 'corps') return reps;
  if (reps === 1) return poids;
  return reps <= REPS_MAX && poids > 0 ? estimerMax(poids, reps) : null; // trop de répétitions : estimation fausse
}
export function meilleureSerie(exo, series) {
  let mieux = null;
  for (const serie of series) {
    const valeur = valeurSerie(exo, serie);
    if (valeur !== null && (!mieux || valeur > mieux.valeur)) mieux = { serie, valeur };
  }
  return mieux;
}

// Les séances passées d'un exercice, la plus récente d'abord.
export const historiqueExercice = (activites, exoId, saufActivite = null) =>
  trierRecentes(activites.filter((a) => a.muscu && a.id !== saufActivite))
    .map((a) => ({ id: a.id, date: a.debut.slice(0, 10), series: a.muscu.exercices.filter((e) => e.exo === exoId).flatMap((e) => e.series) }))
    .filter((s) => s.series.length);

export function bilanExercice(exo, historique) {
  const points = historique.map((s) => ({ ...s, mieux: meilleureSerie(exo, s.series) }));
  const notes = points.filter((p) => p.mieux);
  return {
    derniere: historique[0] ?? null,
    record: notes.reduce((r, p) => (!r || p.mieux.valeur > r.mieux.valeur ? p : r), null),
    progression: notes.map((p) => ({ date: p.date, valeur: p.mieux.valeur })).reverse(),
  };
}

export const texteSerie = (exo, { poids, reps, secondes }) =>
  secondes ? `${secondes} s` : exo.type === 'corps' ? `${reps} rép.${poids ? ` (+${nombre(poids, 2)} kg)` : ''}` : `${nombre(poids, 2)} kg × ${reps}`;
export function texteSeries(exo, series) { // « 60 kg × 8, 8, 7 · 65 kg × 5 »
  if (series[0]?.secondes) return `${series.map((s) => s.secondes).join(', ')} s`;
  const groupes = [];
  for (const s of series) {
    const g = groupes.at(-1);
    if (g && g.poids === s.poids) g.reps.push(s.reps); else groupes.push({ poids: s.poids, reps: [s.reps] });
  }
  return groupes.map((g) => (exo.type === 'corps'
    ? `${g.reps.join(', ')} rép.${g.poids ? ` (+${nombre(g.poids, 2)} kg)` : ''}`
    : `${nombre(g.poids, 2)} kg × ${g.reps.join(', ')}`)).join(' · ');
}

export function erreursSerie(exo, { poids, reps, secondes }) {
  const e = {};
  if (exo.type === 'temps') {
    if (!(Number.isInteger(secondes) && secondes >= 1 && secondes <= 3600)) e.secondes = 'Entre un nombre de secondes.';
    return e;
  }
  if (!(Number.isFinite(poids) && poids <= 600 && (exo.type === 'corps' ? poids >= 0 : poids > 0))) {
    e.poids = exo.type === 'corps' ? 'Laisse vide, ou entre un lest en kg.' : 'Entre le poids en kg.';
  }
  if (!(Number.isInteger(reps) && reps >= 1 && reps <= 200)) e.reps = 'Entre un nombre de répétitions.';
  return e;
}
