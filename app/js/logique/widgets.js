// Ce que les widgets Android affichent. Le strict nécessaire : ni nom, ni poids, ni lieu, ni notes.
import { STATS } from '../config/seuils.js';
import { ajouterJours, debutSemaine } from './dates.js';
import { calculerProfil } from './profil.js';
import { eauEstimee, heuresPeche, meilleursCreneaux } from './meteo-peche.js';
import { estFaite } from './programme.js';
import { objectifAtteint, trierRecentes } from './journal.js';
import { nombre } from './nombres.js';
import { sportParId } from '../config/sports.js';

const COURTS = { shoot: 'Shoot' }; // les autres noms tiennent sous une pierre
const NOTEES = 8, PREVUES = 6;
const moisDe = (jour) => new Date(`${jour}T12:00`).toLocaleDateString('fr-FR', { month: 'long' });

export function donneesWidgets(etat, { aujourdhui, objectif, sports }) {
  const lundi = debutSemaine(aujourdhui), c = calculerProfil(etat, aujourdhui), { faits, serie } = objectifAtteint(etat.activites, aujourdhui, objectif, etat.profil?.pauses);
  const jours = Array.from({ length: 7 }, (_, i) => {
    const date = ajouterJours(lundi, i), faite = etat.activites.filter((a) => a.debut.slice(0, 10) === date).sort((a, b) => b.duree - a.duree)[0];
    if (faite) return { s: sportParId(faite.sport).id, e: 'fait' };
    const prevue = date >= aujourdhui && etat.seances.find((s) => s.date === date && !s.laissee);
    return prevue ? { s: sportParId(prevue.sport).id, e: 'prevu' } : null;
  });
  const prochaines = etat.seances.filter((s) => s.date >= aujourdhui && !s.laissee && !estFaite(s, etat.activites))
    .sort((a, b) => `${a.date}${a.heure ?? '99'}`.localeCompare(`${b.date}${b.heure ?? '99'}`)).slice(0, PREVUES)
    .map((s) => ({ id: s.id, date: s.date, heure: s.heure ?? '', titre: String(s.titre).slice(0, 60), sport: sportParId(s.sport).id }));
  const manquent = c.stats.filter((s) => s.coef > 0 && s.score === null).length;
  return {
    demarrer: sports.slice(0, 4).map(({ id, nom }) => ({ id, nom })),
    semaine: { lundi, but: objectif, faits, serie, jours },
    prochaines,
    rang: { rang: c.global?.rang ?? '', part: c.global?.suivant ? c.global.part : 1, niveau: c.niveau, manque: Math.max(1, Math.min(manquent, 3 - c.remplies)),
      stats: c.stats.filter((s) => s.coef > 0).map((s) => ({ nom: COURTS[s.stat.id] ?? s.stat.nom, rang: s.rang ?? '' })) },
    detente: sauts(c.stats.find((s) => s.stat.id === 'detente')),
  };
}
function sauts({ historique, valeur, manque }) {
  const stat = STATS.find((s) => s.id === 'detente'), liste = trierRecentes(historique, 'date').slice(0, NOTEES).reverse();
  if (!liste.length) return { points: [] };
  const arrondi = (v) => Number(v.toFixed(1)), gain = arrondi(valeur - liste[0].valeur);
  return { points: liste.map((m) => arrondi(m.valeur)), gain: Math.max(0, gain), depuis: moisDe(liste[0].date), ...(manque && { rangVise: manque.rang, vise: `${nombre(manque.cible)} ${stat.unite}` }) };
}

// La pêche sur les jours de la prévision : les notes de chaque heure et les meilleurs moments.
export const pecheWidget = (meteo, aujourdhui, { eau = 'etang', cible = 'carnassier' } = {}) => ({
  jours: meteo.jours.filter((j) => j.jour >= aujourdhui).map(({ jour }) => {
    const t = eauEstimee(meteo.jours, jour, eau), heures = heuresPeche(meteo, jour, t, cible);
    return { date: jour, ...(t !== null && { eau: t }), heures: heures.map((x) => [Number(x.quand.slice(11, 13)), x.danger ? 0 : x.note]),
      creneaux: meilleursCreneaux(heures).map(({ de, a, niveau }) => ({ de, a, niveau })).sort((x, y) => x.de - y.de) };
  }),
});
