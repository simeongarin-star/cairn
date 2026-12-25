// Ce que ton corps a encaissé ces dernières semaines. Rien ne sort du téléphone.
import { ALLEGEE, BORNES, CLUB, COURSE, MATCH, PAR_GENRE, PAR_SPORT, POINTS } from '../config/charge.js';
import { ajouterJours, debutSemaine, jourVersNombre } from './dates.js';
import { genreDe, numeroJour } from './programme.js';

const minutesDe = (a) => Math.min(600, Math.max(a.match ? MATCH.minutes : 0, a.duree || 60));
function pointsParMinute(a, seances) {
  if (a.douce) return 0;
  if (POINTS[a.effort]) return POINTS[a.effort];
  if (a.match) return MATCH.points;
  const prevue = a.prevue && seances.find((s) => s.id === a.prevue), genre = prevue && (genreDe(prevue) ?? prevue.genre);
  return PAR_GENRE[genre] ?? (a.tirs ? PAR_GENRE.shoot : PAR_SPORT[a.sport] ?? PAR_SPORT.autre);
}
export const pointsActivite = (a, seances = []) => (a.match?.minutes > 0 ? a.match.minutes * pointsParMinute(a, seances) + MATCH.chauffe : minutesDe(a) * pointsParMinute(a, seances));
export const pointsSeance = (s) => (s.duree || 60) * (PAR_GENRE[genreDe(s) ?? s.genre] ?? PAR_SPORT[s.sport] ?? PAR_SPORT.autre) * (s.allegee ? ALLEGEE : 1);
const minutesClub = (c) => { const [a, b] = [c.debut, c.fin].map((t) => { const [h, m] = (t ?? '').split(':').map(Number); return h * 60 + m; }), n = b - a; return n > 0 ? Math.min(240, n) : CLUB.minutes; };

// { points, minutes, faits } d'une journée. Un entraînement en club compte même s'il n'est pas noté, sauf si tu as noté du basket ce jour-là (hors séance du planning), ou une semaine de pause.
function journee({ parJour, faites, activites, seances, clubs, pauses }, date) {
  let points = 0, minutes = 0;
  for (const a of parJour.get(date) ?? []) { const x = pointsActivite(a, seances); points += x; if (x > 0) minutes += minutesDe(a); }
  for (const s of faites) if (s.date === date && !activites.some((a) => a.prevue === s.id)) { points += pointsSeance(s); minutes += s.duree || 60; } // cochée sans détails
  const faits = points;
  if (!pauses.includes(debutSemaine(date)) && !(parJour.get(date) ?? []).some((a) => a.sport === 'basket' && !a.tirs && !a.prevue)) for (const c of clubs) if (c.jour === numeroJour(date)) { points += minutesClub(c) * CLUB.points; minutes += minutesClub(c); }
  return { date, points, minutes, faits };
}
export function bilanCharge({ activites = [], seances = [], emploi = [], pauses = [] }, jour) {
  const parJour = new Map(), debut = ajouterJours(jour, -34), clubs = emploi.filter((c) => c.type === 'club');
  let premiere = null, dernier = null;
  for (const a of activites) {
    const d = a.debut.slice(0, 10);
    if (a.douce || a.sport === 'peche') continue;
    if (!premiere || d < premiere) premiere = d;
    if (d < jour && (!dernier || d > dernier)) dernier = d;
    if (d >= debut && d <= jour) parJour.set(d, [...(parJour.get(d) ?? []), a]);
  }
  const donnees = { parJour, activites, seances, clubs, pauses, faites: seances.filter((s) => s.fait && s.date >= debut && s.date <= jour) };
  const jours = Array.from({ length: 35 }, (_, i) => journee(donnees, ajouterJours(debut, i)));
  const somme = (l, c) => l.reduce((t, x) => t + x[c], 0), bloc = (i) => { const l = jours.slice(i * 7, i * 7 + 7); return { debut: l[0].date, points: somme(l, 'points'), minutes: somme(l, 'minutes') }; };
  const semaines = [0, 1, 2, 3, 4].map(bloc), cette = semaines[4];
  const connues = premiere ? Math.max(0, Math.min(4, Math.floor((jourVersNombre(cette.debut) - jourVersNombre(premiere)) / 7))) : 0;
  const club = clubs.reduce((t, c) => t + minutesClub(c) * CLUB.points, 0), avant = semaines.slice(4 - connues, 4);
  const base = Math.max(BORNES.plancher, club && club + BORNES.enPlusDuClub, connues >= 2 ? somme(avant, 'points') / connues : 0);
  let daffilee = 0, gros = 0;
  while (daffilee < 34 && jours[33 - daffilee].points >= BORNES.jourActif) daffilee += 1; // jusqu'à hier
  while (gros < 34 && jours[33 - gros].points >= BORNES.grosJour) gros += 1;
  const dernierClub = jours.slice(0, 34).findLast((x) => x.points > 0)?.date ?? null, fin = [dernier, dernierClub].filter(Boolean).sort().at(-1);
  return { semaines, points: cette.points, minutes: cette.minutes, base, part: cette.points / base, connue: connues >= 2, faits: jours[34].faits, daffilee, gros, arret: fin ? jourVersNombre(jour) - jourVersNombre(fin) : null };
}
// Les minutes à ne pas dépasser à la course aujourd'hui, d'après la plus longue des 30 derniers jours.
export function plafondCourse(activites, jour) {
  const debut = ajouterJours(jour, -COURSE.jours), l = activites.filter((a) => a.sport === 'course' && a.debut.slice(0, 10) >= debut && a.debut.slice(0, 10) < jour).map((a) => a.duree || 0), longue = Math.max(0, ...l);
  return { longue, minutes: Math.max(COURSE.depart, Math.floor(longue * COURSE.plus + 1e-6)) };
}
// Combien de minutes court-on dans cette séance du programme ? null : ce n'en est pas une.
export function minutesCourse(s) {
  const t = s.etapes?.join('\n') ?? '';
  if (genreDe(s) === 'rythme') { const n = Number(t.match(/^(\d+) fois/m)?.[1]); return n ? 15 + 2 * n : null; }
  return ['facile', 'longue'].includes(genreDe(s)) ? Number(t.match(/^(\d+) min/m)?.[1]) || null : null;
}
// Tes jours de sport par semaine, en moyenne sur les 4 dernières semaines.
export function joursHabituels(activites, jour) {
  const debut = ajouterJours(jour, -28);
  return new Set(activites.filter((a) => pointsActivite(a) >= BORNES.jourActif && a.debut.slice(0, 10) >= debut && a.debut.slice(0, 10) < jour).map((a) => a.debut.slice(0, 10))).size / 4;
}
