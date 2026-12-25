// Le coach du jour : il regarde ta forme et tes derniers jours, puis garde, allège ou remplace la séance.
import { LIMITES, JAMBES } from '../config/coach.js';
import { EXERCICES } from '../config/exercices.js';
import { SEANCES } from '../config/programme.js';
import { ajouterJours } from './dates.js';
import { numeroJour, genreDe } from './programme.js';

const LEGER = { series: 2, contrebas: false, allegee: true, variante: 0 };
const NORMAL = { series: 2, contrebas: false, allegee: false, variante: 0 };
export const aDesSauts = (s) => Boolean(SEANCES[genreDe(s)]?.sauts);
export const fabriquer = (genre, lieu = 'maison', c = NORMAL) => {
  const m = SEANCES[genre], contenu = (m.toujours ?? m[lieu])(c);
  return { genre, titre: m.titre, sport: m.sport, duree: m.duree, etapes: contenu.etapes, exercices: contenu.exercices, allegee: c.allegee };
};
// Les jours des 6 derniers jours où tes jambes ont sauté : match, jeu, séance de sauts ou club.
export function joursSautes(activites, seances, emploi, jour) {
  const dates = new Set(), debut = ajouterJours(jour, -6);
  for (const a of activites) {
    const d = a.debut.slice(0, 10), prevue = a.prevue && seances.find((s) => s.id === a.prevue);
    if (d < debut || d >= jour) continue;
    if (prevue ? aDesSauts(prevue) : a.match || (a.sport === 'basket' && !a.tirs)) dates.add(d);
  }
  for (const s of seances) if (s.fait && s.date >= debut && s.date < jour && aDesSauts(s)) dates.add(s.date);
  for (let d = debut; d < jour; d = ajouterJours(d, 1)) if (emploi.some((c) => c.type === 'club' && c.jour === numeroJour(d))) dates.add(d);
  return dates;
}
const DES_JAMBES = new Set(EXERCICES.filter((e) => e.groupe === 'Jambes').map((e) => e.id));
const lourde = (s) => JAMBES.genres.includes(genreDe(s));
// Cette activité a-t-elle beaucoup fait travailler les jambes ? Renvoie ce que c'était, ou null.
export function grosseSeance(a, seances = []) {
  const series = (a.muscu?.exercices ?? []).filter((e) => DES_JAMBES.has(e.exo)).reduce((t, e) => t + e.series.length, 0);
  if (series >= JAMBES.seriesMuscu) return 'de la muscu pour les jambes';
  const limite = JAMBES.sorties[a.sport];
  if (limite && Object.entries(limite).some(([cle, v]) => a[cle] >= v)) return { course: 'une grosse course', velo: 'une grosse sortie à vélo', rando: 'une grosse randonnée', marche: 'une longue marche' }[a.sport];
  const prevue = !a.muscu && a.prevue && seances.find((s) => s.id === a.prevue);
  return prevue && lourde(prevue) ? 'une grosse séance de jambes' : null;
}
// Hier ou déjà aujourd'hui : « tu as fait une grosse course hier », ou null si les jambes ont récupéré.
function jambesFatiguees(activites, seances, jour) {
  for (const [d, quand] of [[jour, 'aujourd’hui'], [ajouterJours(jour, -1), 'hier']]) {
    const quoi = activites.filter((a) => a.debut.slice(0, 10) === d).map((a) => grosseSeance(a, seances)).find(Boolean) ?? (seances.some((s) => s.fait && s.date === d && lourde(s)) && 'une grosse séance de jambes');
    if (quoi) return `tu as fait ${quoi} ${quand}`;
  }
  return null;
}
const lieuDe = (seances) => (seances.some((s) => s.exercices?.some((e) => e === 'squat' || e === 'developpe-couche')) ? 'salle' : 'maison');

// forme : { douleur, fatigue, sommeil }. Renvoie { titre, raisons, medecin, repos, nouvelle } ; nouvelle = la séance à faire à la place, ou null.
export function conseil({ forme, formes = [], seance = null, activites = [], seances = [], emploi = [] }, jour) {
  const sautes = joursSautes(activites, seances, emploi, jour), hier = sautes.has(ajouterJours(jour, -1)), lieu = lieuDe(seances);
  const club = (d) => emploi.some((c) => c.type === 'club' && c.jour === numeroJour(d)), demain = ajouterJours(jour, 1);
  const genes = new Set(formes.filter((f) => f.jour > ajouterJours(jour, -7) && f.jour < jour && f.douleur > 0).map((f) => f.jour)).size + (forme.douleur > 0 ? 1 : 0);
  const medecin = forme.douleur === 2 || genes >= LIMITES.gene;
  const rend = (titre, raisons, plus = {}) => ({ titre, raisons: raisons.filter(Boolean), medecin, repos: false, nouvelle: null, ...plus });
  const jambes = seance && !['haut', 'shoot'].includes(genreDe(seance)) && seance.sport !== 'velo' && seance.sport !== 'peche';

  if (forme.douleur === 2) return rend('Pas de sport sur les jambes', ['tu as mal'], seance && !jambes ? {} : { nouvelle: fabriquer('haut', lieu, LEGER), repos: true });
  if (forme.fatigue === 2 && forme.sommeil === 2) return rend('Repos aujourd’hui', ['jambes lourdes et mauvaise nuit', 'c’est au repos que tu progresses'], { repos: true });
  if (forme.douleur === 1 && (jambes || !seance)) return rend('Pas de sauts ni de jambes', ['une gêne aujourd’hui, on ne force pas dessus'], { nouvelle: fabriquer('haut', lieu, NORMAL) });

  const fatiguees = jambesFatiguees(activites, seances, jour);
  const tropDeSauts = [hier && 'tu as déjà sauté hier', sautes.size >= LIMITES.joursDeSauts && `${sautes.size} jours de sauts ou de matchs cette semaine`, club(jour) && 'tu as club aujourd’hui'].filter(Boolean);
  if (!seance) {
    if (tropDeSauts.length) return rend('Tranquille aujourd’hui', tropDeSauts, { nouvelle: fabriquer('shoot') });
    if (fatiguees) return rend('Haut du corps', [fatiguees, 'laisse tes jambes récupérer'], { nouvelle: fabriquer('haut', lieu) });
    const sautsDemain = club(demain) || seances.some((s) => s.date === demain && aDesSauts(s));
    if (sautsDemain) return rend('Haut du corps', ['tu sautes demain, garde tes jambes'], { nouvelle: fabriquer('haut', lieu) });
    return rend('Tu peux t’entraîner', ['jambes reposées'], { nouvelle: fabriquer(seances.some(aDesSauts) ? 'force' : 'complet', lieu, forme.fatigue || forme.sommeil ? LEGER : NORMAL) });
  }
  if (aDesSauts(seance) && (tropDeSauts.length || fatiguees)) return rend('Pas de sauts aujourd’hui', tropDeSauts.length ? tropDeSauts : [fatiguees], { nouvelle: fabriquer('shoot') });
  const doucement = [lourde(seance) && fatiguees, forme.fatigue === 2 && 'jambes lourdes', forme.sommeil === 2 && 'mauvaise nuit', aDesSauts(seance) && club(demain) && 'tu as club demain'].filter(Boolean);
  if (doucement.length && !seance.allegee && genreDe(seance)) return rend('Séance allégée', doucement, { nouvelle: fabriquer(genreDe(seance), lieu, LEGER) });
  if (doucement.length) return rend('Vas-y doucement', doucement);
  return rend('C’est bon, fais ta séance', ['rien ne t’en empêche']);
}
export const nombreDeSauts = (s) => SEANCES[genreDe(s)]?.nombre?.({ series: s.allegee ? 2 : 3, allegee: Boolean(s.allegee) }) ?? 0;
