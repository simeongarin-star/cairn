// L'assistant de programme : des règles simples et visibles, pas de service extérieur.
import { REGLES, SEANCES, SUITES } from '../config/programme.js';
import { ajouterJours, debutSemaine, jourVersNombre } from './dates.js';

const minutes = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const heure = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const numeroJour = (jour) => (jourVersNombre(jour) + 3) % 7; // 0 = lundi

// Premier créneau libre de la journée, avec 30 min de marge autour des cours et du club. apres : pas avant cette heure.
export function heureLibre(emploi, jour, duree, vacances = false, apres = '00:00') {
  const pris = emploi.filter((c) => c.jour === jour && !(vacances && c.type !== 'club')).map((c) => [minutes(c.debut) - 30, minutes(c.fin) + 30]);
  const [de, a] = jour >= 5 || vacances ? [600, 1200] : [1020, 1230];
  for (let m = Math.max(de, Math.ceil(minutes(apres) / 15) * 15); m + duree <= a; m += 15) if (pris.every(([x, y]) => m + duree <= x || m >= y)) return heure(m);
  return null;
}
// Choisit les jours de sauts les plus espacés, en évitant les jours de club.
export function joursDeSauts(jours, club = []) {
  const ecart = (a, b) => Math.min(Math.abs(a - b), 7 - Math.abs(a - b)); // la semaine tourne : dimanche touche lundi
  let mieux = null;
  for (const a of jours) for (const b of jours) {
    if (b <= a || ecart(a, b) < REGLES.ecartSauts) continue;
    const colle = (j) => club.some((c) => ecart(c, j) === 1); // la veille ou le lendemain du club
    const note = ecart(a, b) - 3 * (club.includes(a) + club.includes(b)) - (colle(a) + colle(b));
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
    const c = { allegee, series: allegee || s < 2 ? 2 : 3, contrebas: s + 1 >= REGLES.contrebasDes && !allegee, variante: Math.floor(s / 2), semaine: s + 1 };
    for (const [j, genre] of plan) {
      const date = ajouterJours(lundi, s * 7 + j);
      if (date < debut) continue;
      const m = SEANCES[genre], contenu = (m.toujours ?? m[lieu])(c), h = heureLibre(emploi, j, m.duree, vacances.includes(debutSemaine(date)));
      if (!h) sansPlace.add(j);
      seances.push({ date, ...(h && { heure: h }), titre: m.titre, genre, sport: m.sport, duree: m.duree, etapes: contenu.etapes, ...(contenu.exercices && { exercices: contenu.exercices }), semaine: s + 1, allegee, programme: true });
    }
  }
  return { seances, sansPlace: [...sansPlace] };
}
// Le type de séance du programme. Les programmes créés avant ce champ se reconnaissent à leur titre.
export const genreDe = (s) => (SEANCES[s.genre] ? s.genre : s.programme ? Object.keys(SEANCES).find((g) => SEANCES[g].titre === s.titre) : undefined);
// Une activité du même sport ne suffit pas : un match n'est pas une séance de sauts.
function correspond(s, a) {
  if (a.sport !== s.sport) return false;
  const genre = genreDe(s);
  if (s.sport === 'basket' && genre) return !a.match && (genre === 'shoot' || !a.tirs);
  if (s.sport === 'muscu' && a.muscu && s.exercices?.length) return a.muscu.exercices.some((e) => e.exo !== 'gainage' && s.exercices.includes(e.exo));
  return true;
}
// L'activité lancée depuis cette séance compte, quel que soit le jour. Sinon, une activité qui lui ressemble ce jour-là.
const activiteDe = (s, activites) => activites.find((a) => a.prevue === s.id && s.id) ??
  activites.find((a) => !a.prevue && a.debut.slice(0, 10) === s.date && correspond(s, a));
export const estFaite = (s, activites) => Boolean(s.fait) || Boolean(activiteDe(s, activites));

// Les séances ratées des 7 derniers jours, sauf celles que tu as décidé de laisser.
export const seancesRatees = (seances, activites, aujourdhui) => seances
  .filter((s) => s.date < aujourdhui && s.date >= ajouterJours(aujourdhui, -7) && !s.laissee && !estFaite(s, activites))
  .sort((a, b) => a.date.localeCompare(b.date));
// Le premier jour où la rattraper sans danger, dans les 7 jours : { date, heure }, ou null s'il vaut mieux la laisser.
export function jourDeRattrapage(s, { seances, activites, emploi = [], vacances = [] }, aujourdhui, maintenant) {
  const sauts = (x) => Boolean(SEANCES[genreDe(x)]?.sauts);
  const autres = seances.filter((x) => x.id !== s.id && (x.date >= aujourdhui || estFaite(x, activites)))
    .map((x) => ({ date: activiteDe(x, activites)?.debut.slice(0, 10) ?? x.date, sauts: sauts(x) }));
  for (let i = 0; i < 7; i++) {
    const date = ajouterJours(aujourdhui, i), jour = numeroJour(date), lundi = debutSemaine(date);
    const semaine = autres.filter((x) => debutSemaine(x.date) === lundi);
    if (semaine.some((x) => x.date === date) || new Set(semaine.map((x) => x.date)).size >= REGLES.joursMax) continue;
    if (sauts(s)) {
      const proches = autres.some((x) => x.sauts && Math.abs(jourVersNombre(x.date) - jourVersNombre(date)) < REGLES.ecartSauts);
      if (proches || semaine.filter((x) => x.sauts).length >= REGLES.sautsParSemaine || emploi.some((c) => c.type === 'club' && c.jour === jour)) continue;
    }
    const h = heureLibre(emploi, jour, s.duree, vacances.includes(lundi), i ? undefined : maintenant);
    if (h) return { date, heure: h };
  }
  return null;
}

// Les exercices à préparer. Les programmes créés avant le gainage en secondes ne l'avaient pas dans leur liste.
export function exercicesPrevus(s) {
  const l = s.exercices ?? [];
  return l.length && !l.includes('gainage') && s.etapes?.some((t) => t.startsWith('Gainage')) ? [...l, 'gainage'] : l;
}
// La consigne d'un exercice : « Squat : 3 × 6 » donne « 3 × 6 ».
export function consigneExercice(etapes, nom) {
  for (const t of etapes ?? []) {
    const [debut, ...suite] = t.split(' : ');
    if (!suite.length || !(debut.startsWith(nom) || nom.startsWith(debut))) continue;
    return [suite.join(' : '), debut.slice(nom.length).trim()].filter(Boolean).join(', ');
  }
  return null;
}
export function erreurCreneau({ nom, debut, fin }) {
  const e = {};
  if (!nom?.trim()) e['c-nom'] = 'Donne un nom, par exemple « Cours ».';
  if (!debut) e['c-debut'] = 'Indique l’heure de début.';
  if (!fin || (debut && fin <= debut)) e['c-fin'] = 'La fin doit être après le début.';
  return e;
}
