// Prépare ce qui part chez les amis. Tout ce qui n'est pas écrit ici reste sur le téléphone :
// notes, lieu et spot de pêche, heure des prises, météo, terrain de basket, noms des coéquipiers, poids, taille, heures de passage.
import { distance, simplifier } from './geo.js';
import { compter } from './basket.js';
import { exerciceParId, meilleureSerie } from './muscu.js';
import { debutSemaine } from './dates.js';
import { source, suiviGps, RANG_S } from './fiabilite.js';
import { rangGlobal } from './rangs.js';
import { TOUTES_STATS } from '../config/seuils.js';

export const RAYON_CACHE = 600, CASE = 400; // mètres
const POINTS_MAX = 1500, RESTE_MIN = 300;

// Cache le début et la fin du trajet. Le cercle est centré sur une grille fixe, pas sur le vrai départ :
// sinon son centre donnerait l'adresse. Et comme la grille ne bouge pas, dix sorties n'en disent pas plus qu'une.
export function centreCache([lat, lon]) {
  const pasLat = CASE / 111195, latC = (Math.floor(lat / pasLat) + 0.5) * pasLat;
  const pasLon = pasLat / Math.max(0.05, Math.cos(latC * Math.PI / 180));
  return [latC, (Math.floor(lon / pasLon) + 0.5) * pasLon];
}
// Renvoie des segments de [lat, lon], ou null s'il ne reste presque rien à montrer.
export function tracePublique(trace) {
  const segments = (trace ?? []).filter((s) => s.length > 1);
  if (!segments.length) return null;
  const caches = [segments[0][0], segments.at(-1).at(-1)].map(centreCache);
  const cache = (p) => caches.some((c) => distance(c, p) < RAYON_CACHE);
  let visibles = [];
  for (const s of segments) {
    let suite = [];
    for (const p of s) {
      if (cache(p)) { if (suite.length > 1) visibles.push(suite); suite = []; } else suite.push([p[0], p[1]]);
    }
    if (suite.length > 1) visibles.push(suite);
  }
  const metres = visibles.reduce((t, s) => t + s.slice(1).reduce((u, p, i) => u + distance(s[i], p), 0), 0);
  if (metres < RESTE_MIN) return null;
  visibles = visibles.sort((a, b) => b.length - a.length).slice(0, 60);
  for (let tolerance = 5; ; tolerance *= 2) {
    const leger = visibles.map((s) => simplifier(s, tolerance));
    if (leger.reduce((t, s) => t + s.length, 0) <= POINTS_MAX) return leger;
  }
}

const garder = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== ''));
// Suivi au GPS ? Oui si le trajet existe et colle à la distance écrite, à 15 % près. Seule la réponse part, pas le trajet.
const suivi = (a) => (a.distance ? suiviGps(a) : null);
export function statsPubliques(a, exercices = []) {
  return garder({
    duree: Math.max(1, Math.round(a.duree)), secondes: a.secondes ? Math.round(a.secondes) : null,
    distance: a.distance || null, denivele: a.denivele || null, vitesseMax: a.vitesseMax || null, gps: suivi(a),
    match: a.match ? garder({ points: a.match.points, rebonds: a.match.rebonds, passes: a.match.passes }) : null,
    tirs: a.tirs?.length ? (({ marques, tentes }) => ({ marques, tentes }))(compter(a.tirs)) : null,
    muscu: a.muscu ? { exercices: a.muscu.exercices.filter((e) => e.series.length).slice(0, 20).map((e) => {
      const exo = exerciceParId(e.exo, exercices), mieux = meilleureSerie(exo, e.series)?.serie;
      return garder({ nom: exo.nom, series: e.series.length, poids: mieux?.poids || null, reps: mieux?.reps, secondes: mieux?.secondes });
    }) } : null,
    prises: a.peche?.prises.length ? a.peche.prises.slice(0, 40).map((p) => garder({ espece: p.espece, taille: p.taille, poids: p.poids, leurre: p.leurre })) : null,
  });
}
// Mes stats pour mes amis : seulement le rang de chacune. La position exacte dans le rang permettrait de recalculer
// mes mesures et, avec mes charges de muscu, mon poids. On envoie donc toujours le milieu du rang.
// sources : filmée ou suivie au GPS, tapée à la main, ou à confirmer. Un rang S à confirmer s'affiche A.
export function fichePublique(profil, activites, aujourdhui) {
  const lundi = debutSemaine(aujourdhui), rempli = (s) => s.score !== null && s.coef > 0, montrees = profil.stats.filter(rempli);
  const enPlus = (profil.plus ?? []).filter((s) => rempli(s) && (s.stat.id !== 'elan' || profil.stats.some((x) => x.stat.id === 'detente' && x.coef > 0))); // « pas pour moi » cache les deux détentes
  const sources = Object.fromEntries([...montrees, ...enPlus].map((s) => [s.stat.id, source(s, activites, aujourdhui)]));
  const score = (s) => (sources[s.stat.id] === 'confirmer' ? Math.min(RANG_S - 0.001, s.score) : s.score);
  return {
    scores: Object.fromEntries(TOUTES_STATS.map(({ id }) => { const s = sources[id] && [...montrees, ...enPlus].find((x) => x.stat.id === id); return [id, s ? Math.min(5, Math.floor(score(s))) + 0.5 : null]; })),
    sources: Object.fromEntries(TOUTES_STATS.filter(({ id }) => sources[id]).map(({ id }) => [id, sources[id]])), // le même ordre que le serveur
    rang: rangGlobal(montrees.map(score), montrees.map((s) => s.coef))?.rang ?? null,
    niveau: Math.min(200, profil.niveau),
    semaine: Math.min(50, activites.filter((a) => a.debut.slice(0, 10) >= lundi && a.debut.slice(0, 10) <= aujourdhui).length),
  };
}
