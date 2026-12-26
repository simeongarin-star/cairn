// L'assistant de programme : des règles simples et visibles, pas de service extérieur.
import { REGLES, SEANCES, SUITES } from '../config/programme.js';
import { HAUT, JAMBES } from '../config/coach.js';
import { COURSE } from '../config/charge.js';
import { seanceCalme } from './profil-coach.js';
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
    const gene = (j) => 6 * club.includes(j) + 3 * club.includes((j + 6) % 7) + club.includes((j + 1) % 7); // jour de club, lendemain, veille
    const note = ecart(a, b) - gene(a) - gene(b);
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
// Range les séances dans la semaine pour qu'un gros jour soit suivi d'un jour plus calme. fixes : les jours de sauts, déjà choisis.
const estLourd = (g) => JAMBES.genres.includes(g), estHaut = (g) => HAUT.genres.includes(g);
function placer(jours, genres, fixes, club) {
  const note = (plan) => { let t = 0;
    for (let j = 0; j < 7; j++) {
      const a = plan.get(j), b = plan.get((j + 1) % 7), clubA = club.includes(j), clubB = club.includes((j + 1) % 7);
      if ((estLourd(a) || clubA) && estLourd(b)) t += clubA ? 4 : 6; // les jambes n'ont pas récupéré
      if (estLourd(a) && clubA) t += 5;
      if (estLourd(a) && clubB) t += 1;
      if ((estHaut(a) || a === 'complet') && (estHaut(b) || b === 'complet') && (estHaut(a) || estHaut(b))) t += 5; // les bras non plus
    }
    return t; };
  let mieux = null;
  const essayer = (plan, i, libres) => {
    if (mieux?.t === 0) return;
    if (i === jours.length) { const t = note(plan); if (!mieux || t < mieux.t) mieux = { t, plan: new Map(plan) }; return; }
    libres.forEach((g, k) => { if (libres.indexOf(g) !== k) return; plan.set(jours[i], g); essayer(plan, i + 1, libres.filter((_, x) => x !== k)); plan.delete(jours[i]); });
  };
  essayer(new Map(fixes), 0, genres);
  return new Map([...mieux.plan].sort(([a], [b]) => a - b));
}
// Renvoie { seances, sansPlace, plan, paliers, enleves } : la liste complète, prête à mettre au planning.
// habitude : { jours, course }, tes jours de sport par semaine et ta plus longue course (min) ces dernières semaines. On part de là, et on monte peu à peu.
export function creerProgramme({ objectif, jours, semaines, lieu, douleur, vacances = [], debut, habitude = {}, sports = [] }, emploi = []) {
  // Pas de basket dans tes sports : une balade remplace les tirs, elle demande moins.
  const adapter = (l) => l.map((g) => (g === 'shoot' ? seanceCalme(sports) : g));
  const club = [...new Set(emploi.filter((c) => c.type === 'club').map((c) => c.jour))], [reste, garder] = [SUITES[objectif].reste, SUITES[objectif].garder].map(adapter);
  let tries = [...jours].sort((a, b) => a - b);
  // Sept jours de sport avec le club : on libère un jour.
  const enleves = new Set([...tries, ...club]).size > REGLES.joursMax ? tries.filter((j) => !club.includes(j)).slice(-1) : [];
  tries = tries.filter((j) => !enleves.includes(j));
  // Jamais de gros sauts un jour de club ni le lendemain : le coach les annulerait. Et le club fait déjà sauter.
  const surs = tries.filter((j) => !club.includes(j) && !club.includes((j + 6) % 7)), place = Math.min(REGLES.sautsParSemaine, REGLES.sautsAvecClub - club.length);
  const sauts = objectif === 'detente' && !douleur && surs.length && place > 0 ? joursDeSauts(surs, club).slice(0, place) : [];
  const fixes = new Map(sauts.map((j, i) => [j, i === 0 ? 'force' : 'dunk'])), autres = tries.filter((j) => !fixes.has(j));
  // Genou douloureux : ni sauts, ni course, ni jambes chargées. Pas de place pour les sauts à cause du club : de la force à la place.
  const suite = douleur ? ['haut', 'velo', 'haut', 'velo', 'haut', 'velo'] : objectif === 'detente' && !sauts.length ? adapter(['complet', 'haut', 'shoot', 'facile', 'haut', 'velo']) : reste;
  const plan = placer(autres, autres.map((_, i) => suite[i % suite.length]), fixes, club);
  const rang = (g) => { const i = garder.indexOf(g); return i < 0 ? 99 : i; }, moinsUtiles = [...plan].filter(([j]) => !club.includes(j)).sort((a, b) => rang(b[1]) - rang(a[1]) || b[0] - a[0]);
  const actifs = new Set([...plan.keys(), ...club]).size, depart = Math.max(REGLES.joursAuDebut, Math.ceil(habitude.jours ?? 0) + 1);
  const seances = [], sansPlace = new Set(), paliers = [], lundi = debutSemaine(debut);
  let course = Math.max(COURSE.depart, Math.floor((habitude.course ?? 0) * COURSE.plus + 1e-6));
  for (let s = 0; s < semaines; s++) {
    const allegee = (s + 1) % REGLES.allegeeToutesLes === 0;
    const c = { allegee, series: allegee || s < 2 ? 2 : 3, contrebas: s + 1 >= REGLES.contrebasDes && !allegee, variante: Math.floor(s / 2), semaine: s + 1, course };
    const enTrop = Math.max(0, actifs - depart - Math.floor(s / 2)), laisses = new Set(moinsUtiles.slice(0, enTrop).map(([j]) => j));
    paliers.push(plan.size - laisses.size);
    if (!allegee && [...plan.values()].some((g) => SEANCES[g].sport === 'course')) course = Math.floor(course * COURSE.plus + 1e-6);
    for (const [j, genre] of plan) {
      const date = ajouterJours(lundi, s * 7 + j);
      if (date < debut || laisses.has(j)) continue;
      const m = SEANCES[genre], contenu = (m.toujours ?? m[lieu])(c), h = heureLibre(emploi, j, m.duree, vacances.includes(debutSemaine(date)));
      if (!h) sansPlace.add(j);
      seances.push({ date, ...(h && { heure: h }), titre: m.titre, genre, sport: m.sport, duree: contenu.duree ?? m.duree, etapes: contenu.etapes, ...(contenu.exercices && { exercices: contenu.exercices }), semaine: s + 1, allegee, programme: true });
    }
  }
  return { seances, sansPlace: [...sansPlace], plan, paliers, enleves };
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
export const activiteDe = (s, activites) => activites.find((a) => a.prevue === s.id && s.id) ??
  activites.find((a) => !a.prevue && a.debut.slice(0, 10) === s.date && correspond(s, a));
export const estFaite = (s, activites) => Boolean(s.fait) || Boolean(activiteDe(s, activites));

// Les séances ratées des 7 derniers jours, sauf celles que tu as décidé de laisser.
export const seancesRatees = (seances, activites, aujourdhui) => seances
  .filter((s) => s.date < aujourdhui && s.date >= ajouterJours(aujourdhui, -7) && !s.laissee && !estFaite(s, activites))
  .sort((a, b) => a.date.localeCompare(b.date));
// Le premier jour où la rattraper sans danger, dans les 7 jours : { date, heure }, ou null s'il vaut mieux la laisser.
export function jourDeRattrapage(s, { seances, activites, emploi = [], vacances = [] }, aujourdhui, maintenant) {
  const sauts = (x) => Boolean(SEANCES[genreDe(x)]?.sauts), club = (j) => emploi.some((c) => c.type === 'club' && c.jour === (j + 7) % 7), jambes = (x) => estLourd(genreDe(x)), bras = (x) => estHaut(genreDe(x));
  const autres = seances.filter((x) => x.id !== s.id && (x.date >= aujourdhui || estFaite(x, activites)))
    .map((x) => ({ date: activiteDe(x, activites)?.debut.slice(0, 10) ?? x.date, sauts: sauts(x), jambes: jambes(x), bras: bras(x) }));
  for (let i = 0; i < 7; i++) {
    const date = ajouterJours(aujourdhui, i), jour = numeroJour(date), lundi = debutSemaine(date);
    const semaine = autres.filter((x) => debutSemaine(x.date) === lundi);
    const actifs = new Set([...semaine.map((x) => numeroJour(x.date)), ...[0, 1, 2, 3, 4, 5, 6].filter(club)]);
    if (semaine.some((x) => x.date === date) || (!actifs.has(jour) && actifs.size >= REGLES.joursMax)) continue;
    const voisins = autres.filter((x) => Math.abs(jourVersNombre(x.date) - jourVersNombre(date)) === 1);
    if ((jambes(s) && voisins.some((x) => x.jambes)) || (bras(s) && voisins.some((x) => x.bras))) continue; // deux gros jours de suite pour les mêmes muscles
    if (sauts(s)) {
      const proches = autres.some((x) => x.sauts && Math.abs(jourVersNombre(x.date) - jourVersNombre(date)) < REGLES.ecartSauts);
      if (proches || semaine.filter((x) => x.sauts).length >= REGLES.sautsParSemaine || club(jour) || club(jour - 1)) continue;
    }
    const h = heureLibre(emploi, jour, s.duree, vacances.includes(lundi), i ? undefined : maintenant);
    if (h) return { date, heure: h };
  }
  return null;
}

// Plusieurs séances ratées : chacune son jour, en comptant celles qu'on vient de placer. Renvoie [[séance, { date, heure } ou null], …].
export function joursDeRattrapage(ratees, monde, aujourdhui, maintenant) {
  let seances = monde.seances;
  return ratees.map((s) => { const jour = jourDeRattrapage(s, { ...monde, seances }, aujourdhui, maintenant); if (jour) seances = seances.map((x) => (x.id === s.id ? { ...x, ...jour } : x)); return [s, jour]; });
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
