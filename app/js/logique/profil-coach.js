// Ce que le coach sait de toi : { age, niveau, blessures: [{ zone, etat }] } dans le profil. Ça reste sur le téléphone.
// Règle d'or : ce profil ne sait qu'alléger, remplacer par plus doux ou conseiller. Il n'ajoute jamais d'effort.
import { LIMITES, SEANCE_DU_SPORT, ZONES_CORPS } from '../config/coach.js';
import { SPORTS_A_TESTS } from '../config/seuils.js';
import { ajouterJours } from './dates.js';

export const sportsPratiques = (sports) => (sports ?? []).filter((s) => s !== 'peche');
export const avecTests = (sports) => { const l = sportsPratiques(sports); return !l.length || l.some((s) => SPORTS_A_TESTS.includes(s)); };
const zones = (coach, etat) => (coach?.blessures ?? []).filter((b) => b.etat === etat).map((b) => ZONES_CORPS.find((z) => z.id === b.zone)).filter(Boolean);
export const zonesFragiles = (coach) => zones(coach, 'fragile');
export const zonesGueries = (coach) => zones(coach, 'guerie');
// « Je débute » s'efface tout seul après deux mois réguliers : inutile de revenir changer la réponse.
export const debute = (coach, activites, jour) => coach?.niveau === 'debut' && activites.filter((a) => !a.douce && a.debut.slice(0, 10) > ajouterJours(jour, -56) && a.debut.slice(0, 10) <= jour).length < LIMITES.finDesDebuts;
// Une ancienne blessure aux jambes, même guérie : un jour de sauts de moins par semaine.
export const joursDeSautsMax = (coach) => LIMITES.joursDeSauts - ([...zonesFragiles(coach), ...zonesGueries(coach)].some((z) => z.bas) ? 1 : 0);
// La séance libre qui te ressemble : parmi tes sports, celui que tu as fait le moins récemment. null : pas de sport choisi.
export function seanceDuSport(sports, activites, sauf = []) {
  const dernier = (s) => activites.reduce((m, a) => (a.sport === s && a.debut > m ? a.debut : m), '');
  const possibles = sportsPratiques(sports).filter((s) => SEANCE_DU_SPORT[s] && !sauf.includes(SEANCE_DU_SPORT[s]));
  return possibles.length ? SEANCE_DU_SPORT[possibles.reduce((m, s) => (dernier(s) < dernier(m) ? s : m))] : null;
}
// La séance tranquille qui remplace une séance trop dure. Les tirs, sauf si le basket n'est pas dans tes sports.
export const seanceCalme = (sports) => { const l = sportsPratiques(sports); return !l.length || l.includes('basket') ? 'shoot' : 'balade'; };
export const seancesDouces = (sports) => (seanceCalme(sports) === 'shoot' ? ['shoot', 'velo', 'haut'] : [...(sports.includes('velo') ? ['velo'] : []), 'balade', 'haut']);
// À qui montrer une douleur : on ne parle pas des parents à un adulte.
export const aQuiMontrer = (coach) => ({ mineur: 'Parles-en à un parent et à un médecin ou un kiné.', majeur: 'Montre-la à un médecin ou un kiné.' }[coach?.age] ?? 'Montre-la à un médecin ou un kiné, et parles-en à un parent si tu es mineur.');
