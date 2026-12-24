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

// Jours actifs par semaine sur 28 jours, aujourd'hui compris. null = pas encore d'activité.
export function regularite(activites, aujourdhui) {
  const comptees = activites.filter((a) => sportParId(a.sport).regularite);
  if (!comptees.length) return null;
  const fin = jourVersNombre(aujourdhui);
  const jours = new Set(comptees.map((a) => jourVersNombre(a.debut)).filter((n) => n <= fin && n > fin - 28));
  return jours.size / 4;
}

// Jours actifs cette semaine, et nombre de semaines d'affilée où l'objectif est atteint.
// La semaine en cours compte dès que l'objectif est atteint, et ne casse jamais la série avant dimanche soir.
export function objectifAtteint(activites, aujourdhui, objectif) {
  const semaines = new Map();
  for (const a of activites) {
    const jour = a.debut.slice(0, 10), lundi = debutSemaine(jour);
    if (sportParId(a.sport).regularite && jour <= aujourdhui) semaines.set(lundi, (semaines.get(lundi) ?? new Set()).add(jour));
  }
  const jours = (lundi) => semaines.get(lundi)?.size ?? 0, cette = debutSemaine(aujourdhui), faits = jours(cette);
  let serie = faits >= objectif ? 1 : 0;
  for (let lundi = ajouterJours(cette, -7); jours(lundi) >= objectif; lundi = ajouterJours(lundi, -7)) serie += 1;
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
