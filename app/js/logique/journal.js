import { SPORTS, sportParId } from '../config/sports.js';
import { dateHeureValide, dateHeureLocale, jourVersNombre, debutSemaine, ajouterJours } from './dates.js';

export const trierRecentes = (liste, champ = 'debut') =>
  [...liste].sort((a, b) => b[champ].localeCompare(a[champ]) || (b.modifieLe ?? 0) - (a.modifieLe ?? 0) || String(b.id).localeCompare(String(a.id)));

export function filtrer(activites, { sport = '', debut = '', fin = '' } = {}) {
  return activites.filter((a) => {
    const jour = a.debut.slice(0, 10);
    return (!sport || a.sport === sport) && (!debut || jour >= debut) && (!fin || jour <= fin);
  });
}

export function bilan(activites, { debut, fin }) {
  const liste = filtrer(activites, { debut, fin });
  const somme = (l, champ) => l.reduce((t, a) => t + (a[champ] || 0), 0);
  const parSport = SPORTS
    .map((s) => {
      const siennes = liste.filter((a) => sportParId(a.sport).id === s.id);
      return { sport: s, nombre: siennes.length, duree: somme(siennes, 'duree') };
    })
    .filter((x) => x.nombre)
    .sort((a, b) => b.duree - a.duree);
  return {
    nombre: liste.length,
    duree: somme(liste, 'duree'),
    distance: somme(liste, 'distance'),
    denivele: somme(liste, 'denivele'),
    joursActifs: new Set(liste.map((a) => a.debut.slice(0, 10))).size,
    parSport,
  };
}

// Le temps de sport de chaque mois d'une année : 12 valeurs, en minutes.
export const parMois = (activites, annee) => Array.from({ length: 12 }, (_, i) => { const m = `${annee}-${String(i + 1).padStart(2, '0')}`; return { mois: `${m}-01`, duree: activites.reduce((t, a) => t + (a.debut.startsWith(m) ? a.duree : 0), 0) }; });

// Quelques minutes d'étirements (douce) font du bien, mais ne font pas un jour de sport.
const jourActif = (a) => sportParId(a.sport).regularite && !a.douce;
// Jours actifs par semaine sur 28 jours, aujourd'hui compris. null = pas encore d'activité.
// Indulgent : on saute les semaines de pause (blessure, examens…), puis on oublie la moins bonne des 4 semaines.
export function regularite(activites, aujourdhui, pauses = []) {
  // Une pause peut faire remonter une vieille semaine moins bonne : on garde toujours le meilleur des deux calculs.
  if (pauses.length) { const sans = regularite(activites, aujourdhui); return sans === null ? null : Math.max(sans, moyenneSemaines(activites, aujourdhui, pauses)); }
  return moyenneSemaines(activites, aujourdhui, pauses);
}
// Minutes de sport par semaine, avec la même indulgence. JOUR_MAX : au-delà de 2 h dans la journée, ça ne compte plus.
const JOUR_MAX = 120;
export function tempsActif(activites, aujourdhui, pauses = []) {
  const parJour = new Map();
  for (const a of activites.filter(jourActif)) { const j = a.debut.slice(0, 10); parJour.set(j, Math.min(JOUR_MAX, (parJour.get(j) ?? 0) + a.duree)); }
  const lire = (p) => moyenneSemaines(activites, aujourdhui, p, (jour) => parJour.get(jour) ?? 0), v = lire([]);
  return v === null ? null : Math.round(Math.max(v, pauses.length ? lire(pauses) : 0));
}
function moyenneSemaines(activites, aujourdhui, pauses, lire = null) {
  const comptees = activites.filter(jourActif);
  if (!comptees.length) return null;
  const actifs = new Set(comptees.map((a) => a.debut.slice(0, 10))), semaines = [0, 0, 0, 0];
  for (let jour = aujourdhui, vus = 0, comptes = 0; comptes < 28 && vus < 364; jour = ajouterJours(jour, -1), vus += 1) {
    if (pauses.includes(debutSemaine(jour))) continue;
    if (actifs.has(jour)) semaines[Math.floor(comptes / 7)] += lire ? lire(jour) : 1;
    comptes += 1;
  }
  const gardees = semaines.sort((a, b) => b - a).slice(0, 3);
  return gardees.reduce((t, n) => t + n, 0) / 3;
}

// Jours actifs cette semaine, et nombre de semaines d'affilée où l'objectif est atteint.
// La semaine en cours compte dès que l'objectif est atteint, et ne casse jamais la série avant dimanche soir.
// Une semaine de pause ne compte pas, mais ne casse rien non plus.
export function objectifAtteint(activites, aujourdhui, objectif, pauses = []) {
  const semaines = new Map();
  for (const a of activites) {
    const jour = a.debut.slice(0, 10), lundi = debutSemaine(jour);
    if (jourActif(a) && jour <= aujourdhui) semaines.set(lundi, (semaines.get(lundi) ?? new Set()).add(jour));
  }
  const jours = (lundi) => semaines.get(lundi)?.size ?? 0, cette = debutSemaine(aujourdhui), faits = jours(cette);
  let serie = faits >= objectif ? 1 : 0;
  for (let lundi = ajouterJours(cette, -7); jours(lundi) >= objectif || pauses.includes(lundi); lundi = ajouterJours(lundi, -7)) if (jours(lundi) >= objectif) serie += 1;
  return { faits, serie };
}

// Renvoie les erreurs par champ ; un objet vide = tout va bien.
export function erreursActivite(a, maintenant = dateHeureLocale()) {
  const e = {};
  const hors = (v, max) => v !== null && v !== undefined && !(Number.isFinite(v) && v >= 0 && v <= max);
  if (!SPORTS.some((s) => s.id === a.sport)) e.sport = 'Choisis un sport.';
  if (!dateHeureValide(a.debut)) e.debut = 'Date ou heure manquante.';
  else if (a.debut > maintenant) e.debut = 'Cette date est dans le futur.';
  if (!(Number.isFinite(a.duree) && a.duree >= 1 && a.duree <= 1440)) e.duree = 'Indique une durée entre 1 min et 24 h.';
  if (hors(a.distance, 1000)) e.distance = 'Entre une distance entre 0 et 1 000 km.';
  if (hors(a.denivele, 15000)) e.denivele = 'Entre un dénivelé entre 0 et 15 000 m.';
  return e;
}
