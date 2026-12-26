// Certaines stats se remplissent toutes seules à partir des séances.
// Ces mesures ne sont pas enregistrées : si tu supprimes la séance, elles disparaissent aussi.
import { STATS, STATS_SORTIES } from '../config/seuils.js';
import { EXERCICE_FORCE } from '../config/exercices.js';
import { TIRS_MIN, mesurer } from './mesures.js';
import { tirsDuJeu, compter } from './basket.js';
import { monteePossible, sortiePossible } from './humain.js';

const stat = (id) => [...STATS, ...STATS_SORTIES].find((s) => s.id === id), DES_SORTIES = STATS_SORTIES.filter((s) => s.champ);

export function mesuresDerivees(activites) {
  const sorties = [];
  const ajouter = (a, id, methode, details, profil) => {
    const r = mesurer(stat(id), methode, details, profil);
    if (!r.erreur) sorties.push({ id: `auto:${id}:${a.id}`, stat: id, date: a.debut.slice(0, 10), valeur: r.valeur, methode, details, activite: a.id, modifieLe: a.modifieLe });
  };
  for (const a of activites) {
    for (const s of DES_SORTIES) if (a[s.champ] > 0 && s.sports.includes(a.sport) && (s.champ === 'denivele' ? monteePossible(a) : sortiePossible(a))) ajouter(a, s.id, 'directe', { valeur: a[s.champ] });
    if (a.tirs) {
      const { marques, tentes } = compter(tirsDuJeu(a.tirs));
      if (tentes >= TIRS_MIN) ajouter(a, 'shoot', 'tirs', { marques, tentes });
    }
    if (a.muscu?.poidsCorps) {
      const series = a.muscu.exercices.filter((e) => e.exo === EXERCICE_FORCE).flatMap((e) => e.series);
      const mesures = series.map((s) => ({ charge: s.poids, reps: s.reps }))
        .map((d) => ({ d, r: mesurer(stat('force'), 'serie', d, { poids: a.muscu.poidsCorps }) }))
        .filter((x) => !x.r.erreur).sort((x, y) => y.r.valeur - x.r.valeur);
      if (mesures[0]) ajouter(a, 'force', 'serie', mesures[0].d, { poids: a.muscu.poidsCorps });
    }
  }
  return sorties;
}
