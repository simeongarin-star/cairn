import { STATS, STATS_EN_PLUS, STATS_SORTIES, COEFS, COEF_REGULARITE, PRIORITES_MAX } from '../config/seuils.js';
import { score, rang, manque, rangGlobal } from './rangs.js';
import { avecTests, sportsPratiques } from './profil-coach.js';
import { regularite, tempsActif, trierRecentes } from './journal.js';
import { xpTotale, niveau } from './xp.js';
import { chargePour } from './mesures.js';
import { mesuresDerivees } from './derivees.js';
import { nombre } from './nombres.js';

export const coefDe = (id, coefs) => (id === 'regularite' ? COEF_REGULARITE : COEFS.some(([c]) => c === coefs?.[id]) ? coefs[id] : 1);
// Change l'importance d'une stat : { coefs }, ou { erreur } s'il y a trop de stats « à bosser » ou laissées de côté.
// ids : les stats affichées, sans la régularité. Il en reste toujours au moins 3.
export const laisseesMax = (ids) => Math.max(0, ids.length - 3);
export function changerCoef(coefs, id, valeur, ids = STATS.map((s) => s.id).filter((x) => x !== 'regularite')) {
  const nouveaux = { ...coefs, [id]: valeur }, combien = (test) => ids.filter((x) => test(nouveaux[x] ?? 1)).length, max = laisseesMax(ids);
  if (combien((c) => c > 1) > PRIORITES_MAX) return { erreur: `Tu as déjà ${PRIORITES_MAX} stats à bosser. Repasses-en une en normal.` };
  if (combien((c) => c === 0) > max) return { erreur: max ? `Tu peux en laisser ${max} de côté au maximum, sinon le rang ne veut plus rien dire.` : 'Il te faut toutes ces stats pour avoir un rang.' };
  return { coefs: nouveaux };
}

// La valeur qui donne le rang. historique : de la mesure la plus récente à la plus ancienne.
export function valeurActuelle(stat, historique) {
  if (!historique.length) return null;
  if (!stat.recentes) return historique[0].valeur;
  const prises = historique.slice(0, stat.recentes.nombre), valeurs = prises.map((m) => m.valeur);
  if (stat.recentes.calcul === 'meilleure') return stat.sens === 'bas' ? Math.min(...valeurs) : Math.max(...valeurs);
  // Des tirs : on additionne tout, une séance de 100 tirs pèse donc plus qu'une de 20.
  const somme = (c) => prises.reduce((t, m) => t + m.details[c], 0);
  const v = prises.every((m) => m.details?.tentes > 0 && Number.isFinite(m.details.marques)) ? (100 * somme('marques')) / somme('tentes')
    : valeurs.reduce((t, x) => t + x, 0) / valeurs.length;
  return Math.round(v * 1000) / 1000;
}
export function phraseCalcul({ stat, historique }) {
  const n = Math.min(stat.recentes?.nombre ?? 0, historique.length);
  if (n < 2) return null;
  return stat.recentes.calcul === 'meilleure' ? `La meilleure de tes ${n} dernières ${stat.champ ? 'sorties' : 'mesures'}` : `Moyenne de tes ${n} dernières séances`;
}

// Quelles stats font le rang ? Celles de tes sports. Avec le basket, la muscu, ou rien de choisi : les six tests, comme toujours.
// lues : toutes les stats déjà calculées. Renvoie { stats, plus } ; plus : montrées à part, sans compter dans le rang.
export function statsPour(sports, lues) {
  const miens = sportsPratiques(sports), de = (liste) => lues.filter((s) => liste.includes(s.stat)), va = (s) => s.stat.sports?.some((x) => miens.includes(x)), notee = (s) => s.historique.length > 0;
  if (avecTests(sports)) return { stats: de(STATS), plus: [...de(STATS_EN_PLUS), ...de(STATS_SORTIES).filter(notee)] };
  const stats = [...de(STATS).filter((s) => va(s) || notee(s) || s.stat.id === 'regularite'), ...de(STATS_SORTIES).filter(va)];
  return { stats, plus: [...de(STATS_EN_PLUS).filter((s) => notee(s) || stats.some((x) => x.stat.id === 'detente')), ...de(STATS_SORTIES).filter((s) => !va(s) && notee(s))] };
}
// Tout ce que l'écran Profil affiche, calculé à partir des données brutes.
export function calculerProfil({ mesures: saisies, activites, profil }, aujourdhui) {
  const mesures = [...saisies, ...mesuresDerivees(activites)];
  const lire = (stat) => {
    const historique = trierRecentes(mesures.filter((m) => m.stat === stat.id), 'date');
    const valeur = stat.id === 'regularite' ? regularite(activites, aujourdhui, profil?.pauses) : stat.id === 'temps' ? tempsActif(activites, aujourdhui, profil?.pauses) : valeurActuelle(stat, historique);
    const coef = coefDe(stat.id, profil?.coefs);
    if (valeur === null) return { stat, coef, valeur, historique, score: null, rang: null, manque: null, record: null };
    const meilleur = stat.sens === 'bas' ? Math.min : Math.max;
    return {
      stat, coef, valeur, historique,
      score: score(stat, valeur), rang: rang(stat, valeur), manque: manque(stat, valeur),
      record: historique.length ? meilleur(...historique.map((m) => m.valeur)) : null,
    };
  };
  const toutes = [...STATS, ...STATS_EN_PLUS, ...STATS_SORTIES].map(lire), { stats, plus } = statsPour(profil?.sports, toutes);
  const remplies = stats.filter((s) => s.score !== null && s.coef > 0);
  const xp = xpTotale(activites, mesures);
  return { stats, plus, toutes, remplies: remplies.length, global: rangGlobal(remplies.map((s) => s.score), remplies.map((s) => s.coef)), xp, ...niveau(xp) };
}

export const afficherValeur = (stat, v) => `${nombre(v, stat.decimales)} ${stat.unite}`;

// Arrondit l'écart vers le haut : « il te manque 0 » alors qu'il manque un peu serait faux.
const plafond = (v, d) => Math.ceil(v * 10 ** d - 1e-6) / 10 ** d;

export function phraseManque({ stat, valeur, manque: m }, poids) {
  if (valeur === null) return stat.methodes.length ? 'Pas encore mesurée.' : stat.champ ? 'Se remplit avec tes sorties.' : 'Ajoute une activité pour commencer.';
  if (!m) return 'Rang maximum atteint.';
  const ecart = nombre(plafond(m.ecart, stat.decimales), stat.decimales);
  switch (stat.id) {
    case 'vitesse': return `${ecart} s à gagner pour le rang ${m.rang}`;
    case 'shoot': return `${ecart} point${plafond(m.ecart, 1) >= 2 ? 's' : ''} pour le rang ${m.rang}`;
    case 'temps': return `${ecart} min de plus par semaine pour le rang ${m.rang}`;
    case 'regularite': return `Vise ${m.cible} jour${m.cible > 1 ? 's' : ''} par semaine pour le rang ${m.rang}`;
    case 'force':
      if (!poids) return `${ecart} × ton poids pour le rang ${m.rang}`;
      // On traduit en série de 8 : un objectif d'entraînement, pas un max à tenter.
      return `Rang ${m.rang} : une série de 8 à ${nombre(plafond(chargePour(m.cible * poids, 8) / 2.5, 0) * 2.5, 1)} kg`;
    default: return `${ecart} ${stat.unite} pour le rang ${m.rang}`;
  }
}
