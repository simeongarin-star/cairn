// « Où j'en suis » : les quatre mêmes tests toutes les 6 semaines, et l'avant/après. On relit les mesures : rien n'est noté deux fois.
import { STATS } from '../config/seuils.js';
import { ajouterJours, jourVersNombre } from './dates.js';

export const TESTS_POINT = ['detente', 'vitesse', 'shoot', 'force'];
export const TOUS_LES = 42, DUREE_POINT = 7; // jours : un test toutes les 6 semaines, à faire sur une semaine
const statDe = (id) => STATS.find((s) => s.id === id);
const mieux = (stat, l) => l.reduce((r, m) => (r === null || (stat.sens === 'bas' ? m.valeur < r : m.valeur > r) ? m.valeur : r), null);

// points : les jours où tu as commencé un test. Renvoie où tu en es aujourd'hui.
export function lirePoint({ points = [], mesures = [] }, jour) {
  const tries = [...new Set(points)].filter((d) => d <= jour).sort(), dernier = tries.at(-1) ?? null, avant = tries.at(-2) ?? null;
  const dans = (id, debut) => (debut ? mieux(statDe(id), mesures.filter((m) => m.stat === id && m.date >= debut && m.date < ajouterJours(debut, DUREE_POINT))) : null);
  const lignes = TESTS_POINT.map((id) => {
    const stat = statDe(id), apres = dans(id, dernier), v = dans(id, avant), ecart = apres === null || v === null ? null : Math.round((apres - v) * 1000) / 1000;
    return { stat, avant: v, apres, ecart, progres: ecart === null || ecart === 0 ? 0 : (ecart > 0) === (stat.sens === 'haut') ? 1 : -1 };
  });
  const faits = lignes.filter((l) => l.apres !== null).length, age = dernier ? jourVersNombre(jour) - jourVersNombre(dernier) : null, enCours = age !== null && age < DUREE_POINT;
  return { dernier, avant, lignes, faits, enCours, reste: enCours ? DUREE_POINT - age : 0, du: age === null || age >= TOUS_LES, prochain: dernier && ajouterJours(dernier, TOUS_LES) };
}
// L'écart, avec son signe : « +3 cm », « −0,12 s ».
export const signe = (ecart) => (ecart > 0 ? '+' : ecart < 0 ? '−' : '');
