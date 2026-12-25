// Météo de pêche. Tout est une estimation : la note aide à choisir une heure, elle ne promet pas de poisson.
import { CIBLES, INERTIE } from '../config/peche.js';
import { ajouterJours } from './dates.js';

// Range la réponse d'Open-Meteo heure par heure et jour par jour.
export function lireMeteo({ hourly: x, daily: j }) {
  const n = (v) => (Number.isFinite(v) ? v : null);
  return {
    heures: x.time.map((quand, i) => ({ quand, air: n(x.temperature_2m[i]), pluie: n(x.precipitation[i]) ?? 0, risque: n(x.precipitation_probability[i]), code: n(x.weather_code[i]) ?? 0,
      vent: n(x.wind_speed_10m[i]) ?? 0, rafales: n(x.wind_gusts_10m[i]) ?? 0, pression: n(x.surface_pressure[i]), nuages: n(x.cloud_cover[i]) ?? 0 })).filter((h) => h.air !== null),
    jours: j.time.map((jour, i) => ({ jour, lever: j.sunrise[i], coucher: j.sunset[i], moyenne: n(j.temperature_2m_mean[i]) })),
  };
}
// L'eau suit l'air avec du retard. On part de la moyenne des premiers jours, puis elle rattrape une part de l'écart chaque jour.
export function eauEstimee(jours, jour, eau = 'etang') {
  const inertie = INERTIE[eau];
  if (!inertie) return null; // lac ou mer
  const airs = jours.filter((x) => x.jour <= jour && x.moyenne !== null).map((x) => x.moyenne);
  if (airs.length < 10) return null;
  const depart = airs.slice(0, 7);
  let t = depart.reduce((a, b) => a + b, 0) / depart.length;
  for (const air of airs) t += (Math.max(0, air) - t) * inertie;
  return Math.max(1, Math.round(t));
}
const minutes = (t) => Number(t.slice(11, 13)) * 60 + Number(t.slice(14, 16));
const EAU_FROIDE = 8;

// Note de 0 à 100, avec les raisons. x : une heure de lireMeteo ; j : son jour ; eau : température estimée ou null.
export function noterHeure(x, j, eau, idCible) {
  if (x.code >= 95) return { note: 0, danger: true, raisons: ['orage : reste loin de l’eau, une canne attire la foudre'] };
  const c = CIBLES.find((k) => k.id === idCible) ?? CIBLES[0], milieu = minutes(x.quand) + 30, raisons = [];
  let note = 45;
  const ajouter = (points, raison) => { note += points; if (raison) raisons.push([Math.abs(points), raison]); };
  if (eau !== null && eau < EAU_FROIDE) { if (milieu >= 720 && milieu < 960) ajouter(20, 'l’eau froide se réchauffe un peu l’après-midi'); }
  else if (Math.min(Math.abs(milieu - minutes(j.lever)), Math.abs(milieu - minutes(j.coucher))) <= 90) ajouter(25, 'lumière basse, les poissons sortent');
  else if (x.nuages < 30 && milieu > 660 && milieu < 1020) ajouter(-10, 'grand soleil');
  if (x.nuages >= 60) ajouter(10, 'ciel couvert');
  if (x.vent > 35 || x.rafales > 55) ajouter(-30, 'vent trop fort'); else if (x.vent >= 5 && x.vent <= 20) ajouter(8, 'petit vent qui brouille la surface');
  if (x.pluie >= 3) ajouter(-20, 'grosse pluie'); else if (x.pluie > 0) ajouter(4, 'pluie fine');
  if (eau !== null) {
    if (c.tropChaud && eau > c.tropChaud) ajouter(-35, 'eau trop chaude : la truite souffre, laisse-la tranquille');
    else if (eau >= c.min && eau <= c.max) ajouter(12, 'bonne température d’eau');
    else if (eau < c.min - 5 || eau > c.max + 3) ajouter(-15, eau < c.min ? 'eau froide, poissons lents' : 'eau très chaude');
  }
  return { note: Math.max(5, Math.min(95, note)), danger: false, raisons: raisons.sort((a, b) => b[0] - a[0]).map((r) => r[1]) };
}
export const niveauNote = (note) => (note >= 70 ? 'Bon' : note >= 45 ? 'Moyen' : 'Faible');

// Les heures où la pêche est permise ce jour-là, notées. depuis : on oublie ce qui est déjà passé.
export function heuresPeche(meteo, jour, eau, cible, depuis = '') {
  const j = meteo.jours.find((x) => x.jour === jour);
  if (!j?.lever || !j.coucher) return [];
  return meteo.heures.filter((x) => x.quand.startsWith(jour) && x.quand.slice(0, 13) >= depuis.slice(0, 13) && minutes(x.quand) + 60 > minutes(j.lever) - 30 && minutes(x.quand) < minutes(j.coucher) + 30)
    .map((x) => ({ ...x, ...noterHeure(x, j, eau, cible) }));
}
// Le meilleur créneau de 2 heures, puis un deuxième qui ne le touche pas s'il n'est pas faible.
export function meilleursCreneaux(heures) {
  const paires = heures.slice(0, -1).map((x, i) => ({ i, debut: x, fin: heures[i + 1], note: Math.min(x.note, heures[i + 1].note) * 0.5 + (x.note + heures[i + 1].note) * 0.25 })).filter((p) => !p.debut.danger && !p.fin.danger);
  const [un] = [...paires].sort((a, b) => b.note - a.note || a.i - b.i);
  if (!un) return [];
  const deux = paires.filter((p) => Math.abs(p.i - un.i) > 2 && p.note >= 45).sort((a, b) => b.note - a.note || a.i - b.i)[0];
  return [un, deux].filter(Boolean).map((p) => ({ de: Number(p.debut.quand.slice(11, 13)), a: Number(p.fin.quand.slice(11, 13)) + 1, note: Math.round(p.note), niveau: niveauNote(p.note), raisons: [...new Set([...p.debut.raisons, ...p.fin.raisons])].slice(0, 3) }));
}
// Le meilleur créneau d'aujourd'hui ou, s'il est trop tard, celui de demain. orage : aucun créneau sans danger. null = pas de prévision.
export function prochainMoment(meteo, eau, cible, jour, maintenant) {
  for (const j of [jour, ajouterJours(jour, 1)]) {
    const heures = heuresPeche(meteo, j, eauEstimee(meteo.jours, j, eau), cible, maintenant), [mieux] = meilleursCreneaux(heures);
    if (mieux) return { jour: j, ...mieux };
    if (heures.length > 1) return { jour: j, orage: true };
  }
  return null;
}
// La pression sur 6 heures : beaucoup de pêcheurs la suivent, mais les preuves manquent. On la montre sans la compter.
export function tendancePression(heures, quand) {
  const i = heures.findIndex((x) => x.quand.slice(0, 13) === quand.slice(0, 13));
  if (i < 6 || heures[i].pression === null || heures[i - 6].pression === null) return null;
  const d = heures[i].pression - heures[i - 6].pression;
  return d <= -2 ? 'en baisse' : d >= 2 ? 'en hausse' : 'stable';
}
