// Tous tes records au même endroit. Rien n'est enregistré à part : tout est relu dans tes mesures et tes séances.
import { TOUTES_STATS } from '../config/seuils.js';
import { sportParId } from '../config/sports.js';
import { compter, tirsDuJeu } from './basket.js';
import { recordsCourse } from './kilometres.js';
import { exerciceParId, exercicesDe, historiqueExercice, bilanExercice } from './muscu.js';
import { monteePossible, sortiePossible, vitesseMoyenne } from './humain.js';
import { records as recordsPeche } from './peche.js';

const jourDe = (a) => a.debut.slice(0, 10);
// La plus grande valeur, et la première fois qu'elle a été faite.
function meilleure(activites, lire) {
  let r = null;
  for (const a of activites) { const v = lire(a); if (v > 0 && (!r || v > r.valeur || (v === r.valeur && a.debut < r.activite.debut))) r = { valeur: v, activite: a }; }
  return r && { valeur: r.valeur, jour: jourDe(r.activite), activite: r.activite.id };
}
export const TIRS_MIN = 20; // en dessous, 100 % ne veut rien dire
const pourcent = (a) => { const c = compter(tirsDuJeu(a.tirs ?? [])); return c.tentes >= TIRS_MIN ? (100 * c.marques) / c.tentes : 0; };
const vitesseDe = (a) => (a.distance >= 1 ? vitesseMoyenne(a) : 0);

// Renvoie [{ id, nom, sport, lignes: [{ cle, nom, valeur, unite, jour, activite?, stat?, exo?, serie? }] }], sans les parties vides.
// unite : 'stat', 'km', 'm', 'chrono', 'vitesse', 'pct', 'n', 'serie', 'cm', 'kg'. L'écran s'occupe de l'écriture.
export function tousLesRecords({ mesures, activites, profil }) {
  const tests = TOUTES_STATS.filter((s) => s.methodes.length).map((stat) => {
    const l = mesures.filter((m) => m.stat === stat.id), mieux = l.reduce((r, m) => (!r || (stat.sens === 'bas' ? m.valeur < r.valeur : m.valeur > r.valeur) || (m.valeur === r.valeur && m.date < r.date) ? m : r), null);
    return mieux && { cle: `stat-${stat.id}`, nom: stat.nom, valeur: mieux.valeur, unite: 'stat', stat, jour: mieux.date };
  });
  const basket = activites.filter((a) => a.sport === 'basket'), matchs = basket.filter((a) => a.match);
  const ligne = (cle, nom, unite, r, plus) => r && { cle, nom, unite, ...r, ...plus };
  const duBasket = [
    ligne('points', 'Points dans un match', 'n', meilleure(matchs, (a) => a.match.points)), ligne('rebonds', 'Rebonds dans un match', 'n', meilleure(matchs, (a) => a.match.rebonds)),
    ligne('passes', 'Passes dans un match', 'n', meilleure(matchs, (a) => a.match.passes)), ligne('adresse', `Réussite sur ${TIRS_MIN} tirs ou plus`, 'pct', meilleure(basket, pourcent)),
    ligne('paniers', 'Paniers dans une séance de tirs', 'n', meilleure(basket, (a) => compter(tirsDuJeu(a.tirs ?? [])).marques))];
  const deMuscu = [...new Set(activites.flatMap(exercicesDe))].map((id) => {
    const exo = exerciceParId(id, profil?.exercices), r = bilanExercice(exo, historiqueExercice(activites, id)).record;
    return r && { cle: `exo-${id}`, nom: exo.nom, unite: 'serie', valeur: r.mieux.valeur, serie: r.mieux.serie, exo, jour: r.date, activite: r.id };
  }).filter(Boolean).sort((a, b) => b.jour.localeCompare(a.jour));
  const sorties = ['course', 'velo', 'rando', 'marche'].map((id) => {
    const l = activites.filter((a) => a.sport === id && sortiePossible(a)); // une faute de frappe ne fait pas un record
    return { id, nom: sportParId(id).nom, sport: id, lignes: [
      ...(id === 'course' ? recordsCourse(l).map((m) => ({ cle: `course-${m.km}`, nom: `Meilleur temps sur ${m.km} km`, unite: 'chrono', valeur: m.secondes, jour: jourDe(m.activite), activite: m.activite.id })) : []),
      ligne(`${id}-longue`, 'Plus longue sortie', 'km', meilleure(l, (a) => a.distance)), ligne(`${id}-montee`, 'Plus de montée', 'm', meilleure(l.filter(monteePossible), (a) => a.denivele)), ligne(`${id}-vite`, 'Meilleure moyenne', 'vitesse', meilleure(l, vitesseDe), { sport: id })] };
  });
  const nage = activites.filter((a) => a.sport === 'natation' && sortiePossible(a));
  const dePeche = recordsPeche(activites).map((r) => { const x = r.taille ?? r.poids; return x && { cle: `peche-${r.espece}`, nom: r.espece, unite: r.taille ? 'cm' : 'kg', valeur: x.valeur, jour: x.date.slice(0, 10), activite: x.activite }; });
  return [{ id: 'tests', nom: 'Mes tests', sport: null, lignes: tests }, { id: 'basket', nom: 'Basket', sport: 'basket', lignes: duBasket }, { id: 'muscu', nom: 'Muscu', sport: 'muscu', lignes: deMuscu }, ...sorties, { id: 'natation', nom: 'Natation', sport: 'natation', lignes: [ligne('natation-longue', 'Plus longue distance', 'km', meilleure(nage, (a) => a.distance))] }, { id: 'peche', nom: 'Pêche', sport: 'peche', lignes: dePeche }]
    .map((g) => ({ ...g, lignes: g.lignes.filter(Boolean) })).filter((g) => g.lignes.length);
}
// Un record a moins de 30 jours : il est encore tout frais.
export const estRecent = (jour, aujourdhui) => (Date.parse(aujourdhui) - Date.parse(jour)) / 86400000 <= 30;
