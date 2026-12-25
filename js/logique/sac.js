// Ce qu'il faut prendre pour une sortie, selon sa durée, le sport et le temps annoncé.
import { AFFAIRES, MANGER, POUR_TOUS, REPAS } from '../config/sac.js';
import { eauAPrendre } from './meteo-sortie.js';

const litres = (n) => `${String(n).replace('.', ',')} L`;
export const quoiManger = (minutes) => (minutes >= REPAS.repas ? 'repas' : minutes >= REPAS.casseCroute ? 'casseCroute' : minutes >= REPAS.encas ? 'encas' : null);
// prevision : ce que renvoie previsionSortie, ou null. Renvoie [{ id, genre, nom, detail }], le plus important d'abord.
export function sac(sport, minutes, prevision = null) {
  const eau = prevision?.eau ?? eauAPrendre(minutes, null), annonces = new Set(prevision?.alertes.map((a) => a.genre) ?? []), repas = quoiManger(minutes), l = [];
  l.push({ genre: 'goutte', nom: eau ? `Eau : ${litres(eau)}` : 'Une petite gourde', detail: eau ? 'Quelques gorgées toutes les 15 à 20 min, avant d’avoir soif.' : 'Même pour une petite sortie, surtout s’il fait chaud.' });
  if (repas) l.push({ genre: 'repas', nom: MANGER[repas][0], detail: MANGER[repas][1] });
  for (const x of [...(AFFAIRES[sport] ?? []), ...POUR_TOUS]) if (minutes >= (x.des ?? 0) && (!x.si || annonces.has(x.si))) l.push({ genre: 'sac', nom: x.nom, detail: x.detail });
  return l.map((x) => ({ id: x.nom.replace(/\d.*/, ''), ...x }));
}
// La phrase courte, pour une séance du planning.
export function phraseSac(sport, minutes) {
  const eau = eauAPrendre(minutes, null), repas = quoiManger(minutes);
  return `Pense à prendre ${eau ? `${litres(eau)} d’eau` : 'une petite gourde'}${repas ? ` et ${MANGER[repas][0][0].toLowerCase()}${MANGER[repas][0].slice(1)}` : ''}.`;
}
