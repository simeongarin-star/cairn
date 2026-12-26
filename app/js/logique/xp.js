// L'XP n'est jamais enregistrée : on la recalcule depuis le journal et les mesures.
// Elle reste donc toujours juste, même après une suppression.
import { XP, TOUTES_STATS } from '../config/seuils.js';
import { sportParId } from '../config/sports.js';
import { indiceRang } from './rangs.js';
import { debutSemaine } from './dates.js';

// Une sortie donne déjà ses XP : la stat qu'elle remplit n'en redonne pas chaque semaine.
const AUTOMATIQUES = new Set(TOUTES_STATS.filter((s) => !s.methodes.length).map((s) => s.id));
export const xpActivite = (a) =>
  XP.parActivite + Math.round(Math.min(a.duree, XP.minutesMaxComptees) * sportParId(a.sport).xpParMinute);

export function xpTotale(activites, mesures) {
  let total = activites.reduce((t, a) => t + xpActivite(a), 0);
  total += new Set(mesures.filter((m) => !AUTOMATIQUES.has(m.stat)).map((m) => `${m.stat}|${debutSemaine(m.date)}`)).size * XP.parMesure;
  for (const stat of TOUTES_STATS) {
    const rangs = mesures.filter((m) => m.stat === stat.id).map((m) => indiceRang(stat, m.valeur));
    total += Math.max(0, ...rangs) * XP.parRangAtteint;
  }
  return total;
}

export function niveau(xp) {
  let n = 1, reste = xp, cout = XP.premierNiveau;
  while (reste >= cout) { reste -= cout; cout += XP.enPlusParNiveau; n += 1; }
  return { niveau: n, acquis: reste, requis: cout };
}
