// Cette sortie est-elle possible ? Une sortie impossible reste dans le journal, mais ne fait ni record ni rang.
import { ALLURES, HUMAIN, MONTEE } from '../config/humain.js';

export const allureMax = (sport, km) => (sport === 'course' ? ALLURES.find(([d]) => km <= d)[1] : HUMAIN[sport][1]);
const heures = (a) => (a.secondes ?? a.duree * 60) / 3600;
export const monteeMax = (h) => Math.max(MONTEE.base, h * MONTEE.parHeure);
export const vitesseMoyenne = (a) => (a.distance > 0 && a.duree > 0 ? a.distance / heures(a) : 0); // km/h
export const tropVite = (sport, km, h) => km > 0.2 && km / h > allureMax(sport, km);
export function sortiePossible(a) {
  if (!HUMAIN[a.sport] || !(a.distance > 0)) return true;
  return a.distance <= HUMAIN[a.sport][0] && !tropVite(a.sport, a.distance, heures(a));
}
// À faire vérifier : impossible, ou tout près des meilleurs du monde. Renvoie 'impossible', 'rapide' ou null.
export function douteSortie(a) {
  if (!sortiePossible(a) || !monteePossible(a)) return 'impossible';
  return HUMAIN[a.sport] && a.distance > 0.2 && vitesseMoyenne(a) > 0.8 * allureMax(a.sport, a.distance) ? 'rapide' : null;
}
export const monteePossible = (a) => !(a.denivele > 0) || (sortiePossible(a) && a.denivele <= monteeMax(heures(a)));
