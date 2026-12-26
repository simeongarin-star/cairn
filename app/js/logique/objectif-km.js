// Un objectif en kilomètres par mois et par sport : « 100 km de vélo ce mois-ci ». Il recommence chaque mois.
import { jourVersNombre } from './dates.js';
import { sortiePossible } from './humain.js';

export const KM_MAX = { velo: 3000, course: 500, rando: 500, marche: 500, natation: 100 };
const premier = (jour) => `${jour.slice(0, 7)}-01`;
const suivant = (jour) => { const [a, m] = jour.split('-').map(Number); return m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, '0')}-01`; };
const avant = (jour) => { const [a, m] = jour.split('-').map(Number); return m === 1 ? `${a - 1}-12-01` : `${a}-${String(m - 1).padStart(2, '0')}-01`; };
export const kmDuMois = (activites, sport, jour) => activites.reduce((t, a) => t + (a.sport === sport && a.distance > 0 && a.debut.slice(0, 7) === jour.slice(0, 7) && a.debut.slice(0, 10) <= jour && sortiePossible(a) ? a.distance : 0), 0);
// reste : jours restants, aujourd'hui compris. etat : 'atteint', 'avance', 'bon' ou 'retard'.
export function lireKm(but, activites, sport, jour) {
  const faits = kmDuMois(activites, sport, jour), total = jourVersNombre(suivant(jour)) - jourVersNombre(premier(jour)), passes = jourVersNombre(jour) - jourVersNombre(premier(jour));
  const part = Math.min(1, faits / but), temps = passes / total;
  return { faits, reste: total - passes, manque: Math.max(0, but - faits), part, etat: faits >= but ? 'atteint' : part >= temps + 0.15 ? 'avance' : part >= temps - 0.15 ? 'bon' : 'retard' };
}
// Le mois le plus long des trois derniers mois complets.
export function meilleurMois(activites, sport, jour) {
  let m = premier(jour), haut = 0;
  for (let i = 0; i < 3; i++) { m = avant(m); haut = Math.max(haut, kmDuMois(activites, sport, `${m.slice(0, 7)}-31`)); }
  return haut;
}
// Une fois et demie ton meilleur mois récent : c'est beaucoup d'un coup. Sans historique, un départ prudent par sport.
const DEPART = { velo: 100, course: 30, rando: 40, marche: 60, natation: 6 };
export const kmConseilles = (activites, sport, jour) => Math.max(DEPART[sport], Math.round(1.5 * meilleurMois(activites, sport, jour)));
export function erreurKm(sport, km) { return km >= 1 && km <= KM_MAX[sport] ? null : `Entre 1 et ${KM_MAX[sport]} km.`; }
