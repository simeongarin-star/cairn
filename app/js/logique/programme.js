// L'assistant de programme : des règles simples et visibles, pas de service extérieur.
import { REGLES, SEANCES, SUITES } from '../config/programme.js';
import { ajouterJours, debutSemaine, jourVersNombre } from './dates.js';

const minutes = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const heure = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const numeroJour = (jour) => (jourVersNombre(jour) + 3) % 7; // 0 = lundi

// Premier créneau libre de la journée, avec 30 min de marge autour des cours et du club.
export function heureLibre(emploi, jour, duree, vacances = false) {
  const pris = emploi.filter((c) => c.jour === jour && !(vacances && c.type !== 'club')).map((c) => [minutes(c.debut) - 30, minutes(c.fin) + 30]);
  const [de, a] = jour >= 5 || vacances ? [600, 1200] : [1020, 1230];
  for (let m = de; m + duree <= a; m += 15) if (pris.every(([x, y]) => m + duree <= x || m >= y)) return heure(m);
  return null;
}
// Choisit les jours de sauts les plus espacés, en évitant les jours de club.
export function joursDeSauts(jours, club = []) {
  const ecart = (a, b) => Math.min(Math.abs(a - b), 7 - Math.abs(a - b)); // la semaine tourne : dimanche touche lundi
  let mieux = null;
  for (const a of jours) for (const b of jours) {
    if (b <= a || ecart(a, b) < REGLES.ecartSauts) continue;
    const note = ecart(a, b) - 3 * (club.includes(a) + club.includes(b));
    if (!mieux || note > mieux.note) mieux = { note, jours: [a, b] };
  }
  const seul = jours.find((j) => !club.includes(j)) ?? jours[0];
  return (mieux?.jours ?? [seul]).slice(0, REGLES.sautsParSemaine);
}
export function erreurProgramme({ jours, debut }, aujourdhui) {
  if (!jours.length) return 'Choisis au moins un jour.';
  if (jours.length > REGLES.joursMax) return 'Garde au moins un jour de repos : c’est là que ton corps progresse.';
  if (debut < aujourdhui) return 'Choisis une date de départ à partir d’aujourd’hui.';
  return null;
}
// Renvoie { seances, sansPlace } : la liste complète, prête à mettre au planning.
export function creerProgramme({ objectif, jours, semaines, lieu, douleur, vacances = [], debut }, emploi = []) {
  const tries = [...jours].sort((a, b) => a - b);
  const club = emploi.filter((c) => c.type === 'club').map((c) => c.jour);
  const sauts = objectif === 'detente' && !douleur ? joursDeSauts(tries, club) : [];
  let reste = SUITES[objectif].reste;
  // Genou douloureux : ni sauts, ni course, ni jambes chargées.
  if (douleur) reste = ['haut', 'velo', 'haut', 'velo'];
  const plan = new Map();
  let n = 0;
  for (const j of tries) plan.set(j, sauts.includes(j) ? (sauts.indexOf(j) === 0 ? 'force' : 'dunk') : reste[n++ % reste.length]);
  const seances = [], sansPlace = new Set(), lundi = debutSemaine(debut);
  for (let s = 0; s < semaines; s++) {
    const allegee = (s + 1) % REGLES.allegeeToutesLes === 0;
    const c = { allegee, series: allegee || s < 2 ? 2 : 3, contrebas: s + 1 >= REGLES.contrebasDes && !allegee };
    for (const [j, genre] of plan) {
      const date = ajouterJours(lundi, s * 7 + j);
      if (date < debut) continue;
      const m = SEANCES[genre], contenu = (m.toujours ?? m[lieu])(c), h = heureLibre(emploi, j, m.duree, vacances.includes(debutSemaine(date)));
      if (!h) sansPlace.add(j);
      seances.push({ date, ...(h && { heure: h }), titre: m.titre, sport: m.sport, duree: m.duree, etapes: contenu.etapes, ...(contenu.exercices && { exercices: contenu.exercices }), semaine: s + 1, allegee, programme: true });
    }
  }
  return { seances, sansPlace: [...sansPlace] };
}
// Faite si tu l'as cochée, ou si le journal contient ce sport ce jour-là.
export const estFaite = (s, activites) => Boolean(s.fait) || activites.some((a) => a.sport === s.sport && a.debut.slice(0, 10) === s.date);
export function erreurCreneau({ nom, debut, fin }) {
  const e = {};
  if (!nom?.trim()) e['c-nom'] = 'Donne un nom, par exemple « Cours ».';
  if (!debut) e['c-debut'] = 'Indique l’heure de début.';
  if (!fin || (debut && fin <= debut)) e['c-fin'] = 'La fin doit être après le début.';
  return e;
}
