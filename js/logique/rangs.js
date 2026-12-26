import { RANGS, STATS_MIN_POUR_RANG_GLOBAL } from '../config/seuils.js';

// Pour « plus petit = mieux », on change le signe : le reste du calcul est identique.
const signe = (stat) => (stat.sens === 'bas' ? -1 : 1);
const bornes = (stat) => RANGS.slice(1).map((r) => stat.seuils[r] * signe(stat));

export function indiceRang(stat, valeur) {
  const v = valeur * signe(stat);
  return bornes(stat).filter((b) => v >= b).length; // 0 = E … 5 = S
}
export const rang = (stat, valeur) => RANGS[indiceRang(stat, valeur)];

// Position continue de 0 à 6 : 2,5 = au milieu du rang C. Sert au radar et à la moyenne.
export function score(stat, valeur) {
  const v = valeur * signe(stat);
  const b = bornes(stat);
  const i = indiceRang(stat, valeur);
  // E et S n'ont qu'une borne : on leur donne la largeur du rang voisin.
  const bas = i === 0 ? b[0] - (b[1] - b[0]) : b[i - 1];
  const haut = i === 5 ? b[4] + (b[4] - b[3]) : b[i];
  const part = (v - bas) / (haut - bas);
  return i + Math.min(i === 5 ? 1 : 0.9999, Math.max(0, part));
}

export function manque(stat, valeur) {
  const i = indiceRang(stat, valeur);
  if (i === 5) return null; // déjà S
  const suivant = RANGS[i + 1];
  const cible = stat.seuils[suivant];
  return { rang: suivant, cible, ecart: Math.abs(cible - valeur) };
}

// coefs : le poids de chaque score, dans le même ordre. Sans coefs, tout compte pareil.
export function rangGlobal(scores, coefs = scores.map(() => 1)) {
  if (scores.length < STATS_MIN_POUR_RANG_GLOBAL) return null;
  const moyenne = scores.reduce((t, s, i) => t + s * coefs[i], 0) / coefs.reduce((a, b) => a + b, 0);
  const indice = Math.min(5, Math.floor(moyenne + 1e-9));
  return { rang: RANGS[indice], suivant: RANGS[indice + 1] ?? null, moyenne, part: Math.min(1, moyenne - indice) };
}

// Le rang global est monté ? Renvoie le nouveau rang et les pierres à poser sur le cairn (0 = la pierre E, tout en bas).
export function monteeDeRang(avant, apres) {
  const de = RANGS.indexOf(avant), a = RANGS.indexOf(apres);
  if (a < 0 || a <= de) return null;
  return { rang: apres, premier: de < 0, pierres: a + 1, nouvelles: Array.from({ length: a - de }, (_, i) => de + 1 + i) };
}
