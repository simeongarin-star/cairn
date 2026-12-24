import { STATS } from '../config/seuils.js';
import { score, rang, manque, rangGlobal } from './rangs.js';
import { regularite, trierRecentes } from './journal.js';
import { xpTotale, niveau } from './xp.js';
import { chargePour } from './mesures.js';
import { mesuresDerivees } from './derivees.js';
import { nombre } from './nombres.js';

// Tout ce que l'écran Profil affiche, calculé à partir des données brutes.
export function calculerProfil({ mesures: saisies, activites }, aujourdhui) {
  const mesures = [...saisies, ...mesuresDerivees(activites)];
  const stats = STATS.map((stat) => {
    const historique = trierRecentes(mesures.filter((m) => m.stat === stat.id), 'date');
    const valeur = stat.id === 'regularite' ? regularite(activites, aujourdhui) : historique[0]?.valeur ?? null;
    if (valeur === null) return { stat, valeur, historique, score: null, rang: null, manque: null, record: null };
    const meilleur = stat.sens === 'bas' ? Math.min : Math.max;
    return {
      stat, valeur, historique,
      score: score(stat, valeur), rang: rang(stat, valeur), manque: manque(stat, valeur),
      record: historique.length ? meilleur(...historique.map((m) => m.valeur)) : null,
    };
  });
  const remplies = stats.filter((s) => s.score !== null);
  const xp = xpTotale(activites, mesures);
  return { stats, remplies: remplies.length, global: rangGlobal(remplies.map((s) => s.score)), xp, ...niveau(xp) };
}

export const afficherValeur = (stat, v) => `${nombre(v, stat.decimales)} ${stat.unite}`;

// Arrondit l'écart vers le haut : « il te manque 0 » alors qu'il manque un peu serait faux.
const plafond = (v, d) => Math.ceil(v * 10 ** d - 1e-6) / 10 ** d;

export function phraseManque({ stat, valeur, manque: m }, poids) {
  if (valeur === null) return stat.id === 'regularite' ? 'Ajoute une activité pour commencer.' : 'Pas encore mesurée.';
  if (!m) return 'Rang maximum atteint.';
  const ecart = nombre(plafond(m.ecart, stat.decimales), stat.decimales);
  switch (stat.id) {
    case 'vitesse': return `${ecart} s à gagner pour le rang ${m.rang}`;
    case 'shoot': return `${ecart} point${plafond(m.ecart, 1) >= 2 ? 's' : ''} pour le rang ${m.rang}`;
    case 'regularite': {
      const jours = Math.ceil(m.ecart * 4 - 1e-6);
      return `${jours} jour${jours > 1 ? 's' : ''} actif${jours > 1 ? 's' : ''} de plus pour le rang ${m.rang}`;
    }
    case 'force':
      if (!poids) return `${ecart} × ton poids pour le rang ${m.rang}`;
      // On traduit en série de 8 : un objectif d'entraînement, pas un max à tenter.
      return `Rang ${m.rang} : une série de 8 à ${nombre(plafond(chargePour(m.cible * poids, 8) / 2.5, 0) * 2.5, 1)} kg`;
    default: return `${ecart} ${stat.unite} pour le rang ${m.rang}`;
  }
}
