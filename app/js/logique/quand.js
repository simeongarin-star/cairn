// « Quel jour sortir ? » : la meilleure heure de chaque jour, d'après la météo, le soleil, tes cours, ton club et tes grosses séances.
import { NIVEAUX_JOUR, NOTES } from '../config/quand.js';
import { BORNES } from '../config/charge.js';
import { previsionSortie } from './meteo-sortie.js';
import { pointsSeance } from './charge.js';
import { ajouterJours, debutSemaine, jourVersNombre } from './dates.js';
import { numeroJour } from './programme.js';

const MIN = 60000, JOUR = 86400000, PAS = 30, MARGE = 30;
const minutes = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
export const heureDe = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const niveauJour = (note) => NIVEAUX_JOUR.find((n) => note >= n.des);

// La note d'un départ, sur 100, et ce qui l'a fait baisser.
export function noterDepart(meteo, depart, duree, sport) {
  const p = previsionSortie(meteo, duree, depart - meteo.decalage, sport), fin = depart + duree * MIN;
  const heures = meteo.heures.filter((h) => h.t > depart && h.t - 3600000 < fin), airs = heures.map((h) => h.ressenti ?? h.air).filter(Number.isFinite);
  if (!airs.length) return null;
  let note = 100;
  for (const a of p.alertes) note -= (NOTES.alertes[a.genre] ?? [15, 40])[a.fort ? 1 : 0] * (a.genre === 'pluie' && sport === 'basket' ? 1.6 : 1);
  const [froid, chaud] = NOTES.confort[sport] ?? NOTES.confort.autre, moyenne = airs.reduce((t, x) => t + x, 0) / airs.length;
  note -= Math.min(35, Math.max(0, froid - moyenne, moyenne - chaud) * 3); // 3 °C à vélo, ça se fait, mais ce n’est pas « Super »
  note -= Math.min(15, Math.max(0, Math.max(0, ...heures.map((h) => h.rafales ?? 0)) - 25) * (sport === 'velo' ? 0.6 : 0.3));
  note -= Math.max(0, ...heures.map((h) => (h.pluie > 0 ? h.risque : 0))) / 10; // un peu de pluie possible, sans alerte
  return { note: Math.max(0, Math.round(note)), prevision: p };
}
// Renvoie un objet par jour : { date, note, niveau, heure, prevision, raisons } ; heure null quand tu n'as pas le temps ce jour-là.
export function comparerJours({ meteo, duree, sport, emploi = [], vacances = [], seances = [] }, aujourdhui, maintenant) {
  return meteo.jours.map((soleil, i) => {
    const date = ajouterJours(aujourdhui, i), jour = numeroJour(date), minuit = jourVersNombre(date) * JOUR, libre = vacances.includes(debutSemaine(date));
    if (soleil.lever < minuit || soleil.lever >= minuit + JOUR) return null; // la météo ne commence pas aujourd'hui
    const occupe = [...emploi.filter((c) => c.jour === jour && !(libre && c.type !== 'club')).map((c) => [minutes(c.debut), minutes(c.fin)]), ...seances.filter((s) => s.date === date && s.heure).map((s) => [minutes(s.heure), minutes(s.heure) + (s.duree || 60)])].map(([a, b]) => [a - MARGE, b + MARGE]);
    const lever = Math.ceil((soleil.lever - minuit) / MIN / PAS) * PAS, coucher = (soleil.coucher - minuit) / MIN, debut = Math.max(lever, (NOTES.tot[sport] ?? NOTES.tot.autre) * 60, i ? 0 : Math.ceil((minutes(maintenant) + 10) / PAS) * PAS);
    let mieux = null;
    for (let m = debut; m + duree <= coucher; m += PAS) {
      if (occupe.some(([a, b]) => m < b && m + duree > a)) continue;
      const x = noterDepart(meteo, minuit + m * MIN, duree, sport);
      if (x && sport === 'peche' && m > lever + NOTES.bord && m + duree < coucher - NOTES.bord) x.note = Math.max(0, x.note - NOTES.milieu); // en plein milieu de journée, ça mord souvent moins
      if (x && (!mieux || x.note > mieux.note + 2)) mieux = { ...x, m }; // à note presque égale, le plus tôt
    }
    if (!mieux) return { date, note: 0, niveau: null, heure: null, prevision: null, raisons: [occupe.length ? 'pas assez de temps libre avant la nuit' : 'plus assez de jour pour cette durée'], loin: i >= NOTES.loin };
    const raisons = [], club = (d) => emploi.some((c) => c.type === 'club' && c.jour === d), gros = (d) => seances.some((s) => s.date === d && !s.fait && pointsSeance(s) >= BORNES.grosJour * 0.75);
    let { note } = mieux;
    if (club(jour)) { note -= 20; raisons.push('tu as club ce jour-là'); } else if (gros(date)) { note -= 20; raisons.push('tu as déjà une séance prévue'); }
    if (duree >= NOTES.longue && club((jour + 6) % 7)) { note -= 10; raisons.push('tes jambes sortent du club de la veille'); }
    note = Math.max(0, note);
    return { date, note, niveau: niveauJour(note), heure: heureDe(mieux.m), prevision: mieux.prevision, raisons, loin: i >= NOTES.loin };
  }).filter(Boolean);
}
export const meilleurJour = (jours) => jours.filter((j) => j.heure).reduce((m, j) => (!m || j.note > m.note + 3 ? j : m), null); // à égalité, le plus proche : sa météo est la plus sûre
