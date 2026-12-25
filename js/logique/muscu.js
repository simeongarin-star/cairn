import { EXERCICES } from '../config/exercices.js';
import { estimerMax, REPS_MAX } from './mesures.js';
import { trierRecentes } from './journal.js';
import { nombre } from './nombres.js';
import { jourVersNombre } from './dates.js';

export const exerciceParId = (id, perso = []) =>
  [...EXERCICES, ...perso].find((e) => e.id === id) ?? { id, nom: 'Exercice supprimé', type: 'charge' };

// Les exercices d'une séance, sans doublon, dans l'ordre.
export const exercicesDe = (a) => [...new Set((a.muscu?.exercices ?? []).map((e) => e.exo))];
export const memeListe = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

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

// La prochaine série : on monte seulement si tout a été réussi, et jamais un jour de fatigue.
const PAS = 2.5, REPOS_LONG = 21; // kg ; jours sans l'exercice
const pasDe = (poids) => (poids < 20 ? 1 : PAS);
const bas = (poids) => Math.max(1, Math.floor(poids / pasDe(poids)) * pasDe(poids));
const poidsPour = (max, reps) => { let p = max; while (p > 1 && estimerMax(p, reps) > max) p -= 0.5; return bas(p); };
// consigne : « 3 × 6, garde… » (le planning). doux : semaine légère, fatigue ou gêne notée. Renvoie { serie, raison }, ou null la première fois.
export function prochaineSerie(exo, derniere, { consigne = '', doux = false, jour }) {
  if (!derniere?.series.length) return null;
  const vise = Number(consigne?.match(/\d+ × (\d+)/)?.[1]) || null, pause = jourVersNombre(jour) - jourVersNombre(derniere.date) > REPOS_LONG;
  if (exo.type === 'temps') {
    const fait = Math.min(...derniere.series.map((s) => s.secondes)), secondes = vise ?? (doux || pause || fait >= 60 ? fait : fait + 5);
    return { serie: { poids: 0, secondes }, raison: vise ? 'La durée prévue à ton planning.' : secondes > fait ? '5 secondes de plus que la dernière fois.' : 'Comme la dernière fois.' };
  }
  const poids = Math.max(...derniere.series.map((s) => s.poids)), lourdes = derniere.series.filter((s) => s.poids === poids), reps = Math.min(...lourdes.map((s) => s.reps));
  const rend = (p, n, raison) => ({ serie: { poids: p, reps: n }, raison });
  if (exo.type === 'corps') {
    if (doux) return rend(poids, Math.min(reps, vise ?? reps), 'Pas plus que la dernière fois : aujourd’hui, on y va doucement.');
    if (pause) return rend(0, Math.min(Math.max(1, Math.round(reps * 0.8)), vise ?? Infinity), 'Ça fait un moment : reprends tranquille.');
    if (vise) return rend(poids, vise, 'Les répétitions prévues à ton planning.');
    return reps >= 20 ? rend(poids, reps, 'Déjà 20 répétitions : ralentis la descente au lieu d’en ajouter.') : rend(poids, reps + 1, 'Une répétition de plus que la dernière fois.');
  }
  if (pause) return rend(bas(poids * 0.9), vise ?? reps, 'Ça fait plus de 3 semaines : reprends un peu plus léger.');
  const possible = reps <= REPS_MAX && vise && vise > reps + 2 ? poidsPour(estimerMax(poids, reps), vise + 2) : null; // bien plus de répétitions qu'avant : il faut alléger
  if (possible && possible < poids) return rend(possible, vise, `Plus léger, pour tenir ${vise} répétitions.`);
  if (doux) return rend(poids, Math.min(reps, vise ?? reps), 'Pas plus lourd : aujourd’hui, on y va doucement.');
  if (/léger/.test(consigne ?? '')) return rend(poids, vise ?? reps, 'Le même poids : ici, c’est la vitesse qui compte.');
  if (lourdes.length > 1 && reps >= (vise ?? 10)) return rend(poids + pasDe(poids), vise ?? 8, `+${nombre(pasDe(poids), 1)} kg : tu as réussi toutes tes séries la dernière fois.`);
  if (vise) return rend(poids, vise, reps >= vise ? 'Le même poids : réussis-le d’abord sur plusieurs séries.' : `Le même poids, jusqu’à réussir ${vise} répétitions à chaque série.`);
  return rend(poids, reps + 1, 'Le même poids, une répétition de plus.');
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
