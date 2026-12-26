// « Préparer une grande sortie » : une sortie longue par semaine, un peu plus longue à chaque fois, sans jamais bousculer ton programme.
import { GRANDE, REMPLACE, RYTHME } from '../config/grande-sortie.js';
import { JAMBES } from '../config/coach.js';
import { REGLES } from '../config/programme.js';
import { ajouterJours, debutSemaine, jourVersNombre } from './dates.js';
import { estFaite, genreDe, heureLibre, numeroJour } from './programme.js';
import { sortiePossible } from './humain.js';
import { vitessePerso } from './trajets.js';

// Toujours vers le bas : un arrondi ne doit pas faire dépasser la hausse permise.
const arrondi = (km) => { const pas = km >= 20 ? 1 : km >= 10 ? 2 : 10; return Math.floor(km * pas + 1e-9) / pas; };
// Ta plus longue sortie de ces 6 dernières semaines, en km. 0 : rien.
export function plusLongueRecente(activites, sport, jour) {
  const debut = ajouterJours(jour, -RYTHME.recentes);
  return Math.max(0, ...activites.filter((a) => a.sport === sport && a.distance > 0 && sortiePossible(a) && a.debut.slice(0, 10) >= debut && a.debut.slice(0, 10) <= jour).map((a) => a.distance));
}
// Les distances semaine par semaine, avant la grande sortie. n : le nombre de semaines disponibles. La dernière est légère.
// Renvoie { km: [...], assez, plusLongue }.
export function paliers(base, cible, sport, n) {
  const { depart, plus, part } = GRANDE[sport], premiere = arrondi(Math.min(cible, base || depart)), but = Math.max(premiere, arrondi(part * cible)), genres = Array.from({ length: n }, (_, i) => (i === n - 1 && n > 1 ? 'veille' : (i + 1) % RYTHME.legereToutesLes === 0 ? 'legere' : 'monte'));
  const essai = (f) => {
    let forme = premiere, deja = Boolean(base); // sans sortie récente, la première se fait à la distance de départ
    const km = genres.map((g) => {
      if (g === 'veille') return arrondi(Math.max(1, forme * RYTHME.veille));
      if (g === 'legere') return arrondi(Math.max(1, forme * RYTHME.legere));
      if (deja) forme = Math.min(but, arrondi(forme * f)); // on repart de la distance écrite, pas d'une distance cachée
      deja = true;
      return forme;
    });
    return { km, genres, plusLongue: forme, assez: forme >= but };
  };
  // La hausse la plus douce qui suffit, sans jamais dépasser la limite.
  for (let f = 1; f < plus; f += 0.01) { const e = essai(f); if (e.assez) return e; }
  return essai(plus);
}
export function semainesPour(base, cible, sport) {
  for (let n = 1; n <= RYTHME.semainesMax; n += 1) if (paliers(base, cible, sport, n).assez) return n;
  return null;
}
// La plus grande distance raisonnable en n semaines.
export function distancePossible(base, sport, n) {
  const { min, max, pas } = GRANDE[sport];
  let mieux = 0;
  for (let km = min; km <= max; km += pas) if (paliers(base, km, sport, n).assez) mieux = km;
  return mieux;
}
// Les semaines pleines entre aujourd'hui et la date voulue.
export const semainesAvant = (aujourdhui, date) => Math.max(0, Math.floor((jourVersNombre(date) - jourVersNombre(aujourdhui)) / 7));

// Tout le plan : { semaines, assez, besoin, dateSure, kmSur, base, sorties, retirees, sansPlace }.
// sorties : les séances à mettre au planning, la grande comprise. retirees : celles du programme qu'elles remplacent.
export function preparerGrande({ sport, km, date }, { activites = [], seances = [], emploi = [], vacances = [] }, aujourdhui) {
  const base = plusLongueRecente(activites, sport, aujourdhui), semaines = semainesAvant(aujourdhui, date), besoin = semainesPour(base, km, sport), p = paliers(base, km, sport, semaines), prete = base >= GRANDE[sport].part * km;
  const { vitesse } = vitessePerso(activites, sport), minutes = (x) => Math.min(600, Math.max(15, Math.round((x / vitesse) * 12) * 5));
  const club = [...new Set(emploi.filter((c) => c.type === 'club').map((c) => c.jour))], restantes = seances.filter((s) => !s.grande && s.date >= aujourdhui && !estFaite(s, activites)), lourde = (s) => JAMBES.genres.includes(genreDe(s));
  const sorties = [], retirees = [], sansPlace = [], prefere = numeroJour(date);
  const poser = (jour, x, titre, etapes) => { const n = minutes(x), heure = heureLibre(emploi, numeroJour(jour), n, vacances.includes(debutSemaine(jour)), '08:00'); sorties.push({ date: jour, ...(heure && { heure }), titre, sport, genre: 'sortie', grande: true, duree: n, km: x, etapes }); };
  p.km.forEach((x, i) => {
    const bloc = Array.from({ length: 7 }, (_, k) => ajouterJours(date, -7 * (p.km.length - i) + k - 3)).filter((d) => d > aujourdhui && d < ajouterJours(date, -2)); // de 3 jours avant à 3 jours après le même jour de la semaine
    const notes = bloc.map((d) => {
      const j = numeroJour(d), jourDe = (s) => s.date === d, voisin = (s) => Math.abs(jourVersNombre(s.date) - jourVersNombre(d)) === 1, autres = restantes.filter((s) => !retirees.includes(s)), ce = autres.filter(jourDe);
      const lundi = debutSemaine(d), semaine = autres.filter((s) => debutSemaine(s.date) === lundi), change = REMPLACE.map((g) => semaine.find((s) => s.programme && genreDe(s) === g)).find(Boolean) ?? null;
      const gardees = semaine.filter((s) => s !== change), actifs = new Set([...gardees.map((s) => numeroJour(s.date)), ...club, ...sorties.filter((s) => debutSemaine(s.date) === lundi).map((s) => numeroJour(s.date))]);
      if (club.includes(j) || ce.some((s) => s !== change) || (!actifs.has(j) && actifs.size >= REGLES.joursMax) || sorties.some((s) => Math.abs(jourVersNombre(s.date) - jourVersNombre(d)) < 4)) return null;
      const libre = heureLibre(emploi, j, minutes(x), vacances.includes(lundi), '08:00');
      return { d, change, gene: (libre ? 0 : 50) + (club.includes((j + 6) % 7) ? 6 : 0) + (club.includes((j + 1) % 7) ? 6 : 0) + 8 * autres.filter((s) => voisin(s) && lourde(s)).length + 2 * Math.abs(((j - prefere + 10) % 7) - 3) + (j < 5 ? 3 : 0) };
    }).filter(Boolean).sort((a, b) => a.gene - b.gene || a.d.localeCompare(b.d));
    if (!notes.length || notes[0].gene >= 50) { sansPlace.push(i); return; }
    const { d, change } = notes[0];
    if (change) retirees.push(change);
    poser(d, x, `Sortie longue : ${String(x).replace('.', ',')} km`, [`${String(x).replace('.', ',')} km à une allure où tu peux parler`, p.genres[i] === 'veille' ? 'Sortie courte, c’est voulu : tu arrives frais pour la grande' : p.genres[i] === 'legere' ? 'Semaine plus légère : ton corps récupère' : 'Pars doucement, et garde des forces pour la fin']);
  });
  poser(date, km, `Ma grande sortie : ${km} km`, [`${km} km, tranquille du début à la fin`, 'Pars plus lentement que tu n’en as envie', 'Mange et bois régulièrement', 'Une vraie pause au milieu']);
  const duJour = restantes.filter((s) => s.date === date && s.programme);
  return { semaines, assez: p.assez || prete, prete, besoin, dateSure: besoin === null ? null : ajouterJours(date, 7 * Math.max(0, besoin - semaines)), kmSur: distancePossible(base, sport, semaines), base, sorties, retirees: [...retirees, ...duJour], sansPlace, clubCeJour: club.includes(numeroJour(date)) };
}
