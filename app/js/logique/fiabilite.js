// D'où vient chaque stat, pour que les amis sachent si elle a été filmée ou juste tapée à la main.
// On ne peut pas empêcher de tricher : les mesures se font sur le téléphone de chacun. On rend la triche visible.
import { distance, longueur } from './geo.js';
import { jourVersNombre } from './dates.js';
import { MARGE_VIDEO } from './tests-filmes.js';

export const SOURCES = { mesure: 'Mesuré', declare: 'Déclaré', confirmer: 'À prouver' };
export const RANG_S = 5, TIRS_POUR_S = 100, JOURS_PROGRES = 45, JOURS_GPS = 90;

const filmee = (m) => m.methode === 'filme' || m.methode === 'sprintFilme' || (m.methode === 'toucher' && m.details?.marge >= MARGE_VIDEO);
const mieux = (stat, a, b) => (stat.sens === 'bas' ? b - a : a - b); // positif si a est meilleur que b
const jours = (a, b) => jourVersNombre(b) - jourVersNombre(a);

// Progrès trop rapide : bien plus que ce qu'on gagne en quelques semaines d'entraînement.
export function progresSuspect(stat, valeur, date, historique) {
  const avant = historique.filter((m) => m.date <= date && jours(m.date, date) <= JOURS_PROGRES).map((m) => m.valeur);
  if (!stat.progresMax || !avant.length) return false;
  const meilleur = stat.sens === 'bas' ? Math.min(...avant) : Math.max(...avant);
  return mieux(stat, valeur, meilleur) > stat.progresMax;
}
// Une saisie étonnante demande un deuxième appui. Renvoie la phrase à montrer, ou null.
export function saisieEtonnante(stat, valeur, date, historique) {
  if (progresSuspect(stat, valeur, date, historique)) return 'C’est un très gros progrès en peu de temps. Vérifie tes chiffres.';
  if (stat.preuve && mieux(stat, valeur, stat.seuils.S) >= 0) return `C’est le rang S, un niveau rare. ${COMMENT[stat.preuve]}`;
  return null;
}
const COMMENT = {
  film: 'Tes amis verront A tant que tu n’as pas fait le test avec la caméra.',
  gps: 'Tes amis verront A tant que tu n’as pas une course au GPS, presque à cette vitesse pendant 6 minutes.',
  tirs: `Tes amis verront A tant que tu n’as pas noté ${TIRS_POUR_S} tirs sur tes 5 dernières séances.`,
  trace: 'Tes amis verront A tant que tu ne l’as pas fait avec le GPS.',
  repeter: 'Tes amis verront A tant que tu ne l’as pas refait un autre jour.',
};
export const commentConfirmer = (stat) => COMMENT[stat.preuve] ?? '';

// Le trajet existe et colle à la distance écrite, à 15 % près ?
export const suiviGps = (a) => Boolean(a?.distance) && Math.abs((a.trace ?? []).reduce((t, s) => t + longueur(s), 0) / 1000 - a.distance) <= 0.15 * a.distance;
// Meilleure vitesse tenue 6 minutes de suite dans un trajet, en km/h. Point : [lat, lon, altitude, secondes].
const dejaLu = new WeakMap();
export function vitesseSixMinutes(trace) {
  if (dejaLu.has(trace)) return dejaLu.get(trace);
  let record = 0;
  for (const seg of trace) {
    if (seg.length < 2 || !seg.every((p) => Number.isFinite(p[3]))) continue;
    const m = [0];
    for (let i = 1; i < seg.length; i++) m.push(m[i - 1] + distance(seg[i - 1], seg[i]));
    for (let fin = 1, i = 0; fin < seg.length; fin++) {
      const debut = seg[fin][3] - 360;
      if (debut < seg[0][3]) continue;
      while (seg[i + 1][3] <= debut) i++;
      const part = (debut - seg[i][3]) / (seg[i + 1][3] - seg[i][3]);
      record = Math.max(record, (m[fin] - (m[i] + part * (m[i + 1] - m[i]))) / 100);
    }
  }
  dejaLu.set(trace, record);
  return record;
}
function confirmee({ stat, valeur, historique }, activites, aujourdhui) {
  if (stat.preuve === 'gps') return activites.some((a) => a.sport === 'course' && a.trace?.length && jours(a.debut.slice(0, 10), aujourdhui) <= JOURS_GPS && vitesseSixMinutes(a.trace) >= 0.9 * valeur);
  if (stat.preuve === 'tirs') return historique.slice(0, 5).reduce((t, m) => t + (m.details?.tentes ?? 0), 0) >= TIRS_POUR_S;
  if (stat.preuve === 'repeter') return new Set(historique.filter((m) => m.valeur >= 0.9 * valeur).map((m) => m.date)).size >= 2;
  return false;
}
// s : une stat calculée par calculerProfil. Renvoie 'mesure', 'declare', 'confirmer', ou null si elle est vide.
export function source(s, activites, aujourdhui) {
  const { stat, valeur, historique, score } = s;
  if (valeur === null) return null;
  if (stat.id === 'regularite' || stat.id === 'temps') {
    const recentes = activites.filter((a) => { const j = jours(a.debut.slice(0, 10), aujourdhui); return j >= 0 && j < 28; });
    const nb = (l) => new Set(l.map((a) => a.debut.slice(0, 10))).size;
    return recentes.length && nb(recentes.filter((a) => a.trace?.length)) * 2 >= nb(recentes) ? 'mesure' : 'declare';
  }
  const m = historique.find((x) => x.valeur === valeur) ?? historique[0];
  if (filmee(m) || (stat.preuve === 'trace' && suiviGps(activites.find((a) => a.id === m.activite)))) return 'mesure';
  const ok = confirmee(s, activites, aujourdhui);
  if (ok && stat.preuve === 'gps') return 'mesure';
  if (!ok && Math.floor(score) >= RANG_S) return 'confirmer';
  return progresSuspect(stat, m.valeur, m.date, historique.filter((x) => x !== m)) ? 'confirmer' : 'declare';
}
