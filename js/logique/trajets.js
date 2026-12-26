import { SPORTS_TRAJET } from '../config/cartes.js';
import { distance, longueur, montee } from './geo.js';
import { sortiePossible } from './humain.js';

export const sportTrajet = (id) => SPORTS_TRAJET.find((s) => s.id === id) ?? SPORTS_TRAJET[0];
const effort = (s, km, denivele) => km + (denivele || 0) * s.effortParMetre;

// Ta vraie vitesse : la médiane de tes 10 dernières sorties, montées comprises.
export function vitessePerso(activites, sport) {
  const s = sportTrajet(sport);
  const v = activites.filter((a) => a.sport === sport && a.distance >= 0.5 && a.duree >= 5 && sortiePossible(a))
    .sort((a, b) => b.debut.localeCompare(a.debut)).slice(0, 10)
    .map((a) => effort(s, a.distance, a.denivele) / ((a.secondes ?? a.duree * 60) / 3600)).sort((a, b) => a - b);
  return v.length >= 2 ? { vitesse: v[Math.floor(v.length / 2)], sorties: v.length } : { vitesse: s.vitesse, sorties: 0 };
}
// Durée estimée en minutes.
export function tempsEstime(trajet, activites) {
  const { vitesse, sorties } = vitessePerso(activites, trajet.sport);
  return { minutes: (effort(sportTrajet(trajet.sport), trajet.distance, trajet.denivele) / vitesse) * 60, perso: sorties > 0 };
}

// Réponse de BRouter (GeoJSON) vers un trajet de l'appli.
export function lireBrouter(json) {
  const f = json?.features?.[0], c = f?.geometry?.coordinates;
  if (!Array.isArray(c) || c.length < 2) throw new Error('Réponse BRouter illisible');
  const points = c.map(([lon, lat, alt]) => [lat, lon, Number.isFinite(alt) ? Math.round(alt) : null]);
  const p = f.properties ?? {};
  return {
    points,
    distance: (Number(p['track-length']) || longueur(points)) / 1000,
    denivele: Number(p['filtered ascend'] ?? NaN) >= 0 ? Number(p['filtered ascend']) : Math.round(montee(points.map((x) => x[2]))),
    indications: (p.voicehints ?? []).filter((v) => v[0] < points.length).map(([i, code, sortie]) => ({ i, code, sortie })),
  };
}
// Les boucles de BRouter ont parfois des culs-de-sac : on part, demi-tour, on revient. On les retire.
export function sansCulDeSac(t) {
  const pile = [], coupes = new Set(); // pile : numéros des points gardés
  const pareil = (i, j) => t.points[i][0] === t.points[j][0] && t.points[i][1] === t.points[j][1];
  t.points.forEach((_, i) => {
    if (pile.length && pareil(pile.at(-1), i)) return;
    if (pile.length > 1 && pareil(pile.at(-2), i)) { pile.pop(); coupes.add(pile.at(-1)); return; }
    pile.push(i);
  });
  if (!coupes.size || pile.length < 10) return t;
  const points = pile.map((i) => t.points[i]), avant = new Map(t.indications.map((x) => [x.i, x]));
  const distanceKm = longueur(points) / 1000;
  if (distanceKm < t.distance * 0.5) return t; // un vrai aller-retour, pas un cul-de-sac
  const indications = [];
  pile.forEach((ancien, i) => {
    if (coupes.has(ancien) && i > 0 && i < points.length - 1) { const code = codeVirage(points[i - 1], points[i], points[i + 1]); if (code !== 1) indications.push({ i, code, sortie: 0 }); }
    else if (avant.has(ancien)) indications.push({ ...avant.get(ancien), i });
  });
  const part = distanceKm / t.distance;
  return { points, indications, distance: distanceKm, denivele: Math.round(Math.min(t.denivele, montee(points.map((p) => p[2])) || t.denivele * part)) };
}
export function codeVirage(a, b, c) { // même numérotation que BRouter
  const k = Math.cos((b[0] * Math.PI) / 180), cap = (p, q) => Math.atan2((q[1] - p[1]) * k, q[0] - p[0]);
  const angle = ((((cap(b, c) - cap(a, b)) * 180) / Math.PI + 540) % 360) - 180, x = Math.abs(angle), droite = angle > 0;
  return x < 20 ? 1 : x < 45 ? (droite ? 6 : 3) : x < 135 ? (droite ? 5 : 2) : droite ? 7 : 4;
}
export const lonlat = ([lat, lon]) => `${lon.toFixed(5)},${lat.toFixed(5)}`;
export const urlTrajet = (points, profil, variante = 0) => `https://brouter.de/brouter?lonlats=${points.map(lonlat).join('|')}&profile=${profil}&alternativeidx=${variante}&format=geojson&timode=2`;
export const urlBoucle = (depart, profil, rayon, direction) =>
  `https://brouter.de/brouter?lonlats=${lonlat(depart)}&profile=${profil}&alternativeidx=0&format=geojson&timode=2&engineMode=4&roundTripDistance=${Math.round(rayon)}&direction=${Math.round(direction)}`;
// BRouter demande un rayon, pas une longueur : on part d'une moyenne puis on corrige avec le résultat.
export const rayonDepart = (km) => (km * 1000) / 7.5;
export const rayonCorrige = (rayon, vouluKm, obtenuKm) => rayon * Math.min(2, Math.max(0.4, vouluKm / obtenuKm));

const TEXTES = { 1: 'Continue tout droit', 2: 'Tourne à gauche', 3: 'Tourne légèrement à gauche', 4: 'Tourne franchement à gauche', 5: 'Tourne à droite', 6: 'Tourne légèrement à droite', 7: 'Tourne franchement à droite',
  8: 'Reste à gauche', 9: 'Reste à droite', 10: 'Fais demi-tour', 11: 'Fais demi-tour', 15: 'Fais demi-tour', 16: 'Continue tout droit', 17: 'Sors à gauche', 18: 'Sors à droite' };
export const texteIndication = ({ code, sortie }) => (code === 13 || code === 14)
  ? `Au rond-point, prends la ${Math.abs(sortie) === 1 ? '1re' : `${Math.abs(sortie) || '?'}e`} sortie` : TEXTES[code] ?? 'Suis le tracé';
// Angle de la flèche à dessiner.
export const angleIndication = ({ code }) => ({ 2: -90, 3: -45, 4: -135, 5: 90, 6: 45, 7: 135, 8: -30, 9: 30, 10: 180, 11: 180, 15: 180, 17: -45, 18: 45 })[code] ?? 0;

// Rejoint un trajet en cours de route : le détour, puis la suite du trajet d'origine.
export function raccorder(detour, trajet, iReprise) {
  const n = detour.points.length;
  const points = [...detour.points, ...trajet.points.slice(iReprise + 1)];
  return { ...trajet, points, distance: longueur(points) / 1000,
    indications: [...detour.indications, ...(trajet.indications ?? []).filter((x) => x.i > iReprise).map((x) => ({ ...x, i: x.i - iReprise - 1 + n }))] };
}
// Le côté où part une boucle. Sans choix, on regarde tout autour ; avec un choix, on reste dans ce quart.
export const COTES = [['', 'Tous'], ['0', 'Nord'], ['90', 'Est'], ['180', 'Sud'], ['270', 'Ouest']];
export function directionBoucle(cote, i) {
  const ecarts = cote === '' ? [0, 180, 90, 270, 45, 225, 135, 315] : [0, 30, -30, 15, -15, 42, -42];
  return (Number(cote || 0) + ecarts[i % ecarts.length] + Math.floor(i / ecarts.length) * 8 + 360) % 360;
}
const VERS = ['vers le nord', 'vers le nord-est', 'vers l’est', 'vers le sud-est', 'vers le sud', 'vers le sud-ouest', 'vers l’ouest', 'vers le nord-ouest'];
export function coteDe(points) {
  const [a, b] = points[0], n = points.length, lat = points.reduce((t, p) => t + p[0], 0) / n - a, lon = (points.reduce((t, p) => t + p[1], 0) / n - b) * Math.cos((a * Math.PI) / 180);
  return VERS[Math.round(((Math.atan2(lon, lat) * 180) / Math.PI + 360) / 45) % 8];
}
// Range les propositions sans changer leur numéro. La montée se compare par kilomètre.
export const TRIS = [['', 'Toutes'], ['plat', 'Plus plates'], ['monte', 'Plus de montée']];
export function ranger(options, tri) {
  const pente = (i) => (options[i].denivele ?? 0) / Math.max(0.1, options[i].distance), ordre = options.map((_, i) => i);
  return tri ? ordre.sort((a, b) => (tri === 'plat' ? 1 : -1) * (pente(a) - pente(b)) || a - b) : ordre;
}
// Le doigt tombe vite dans une petite rue : on retire l'aller-retour, sauf si le chemin ne passe plus assez près d'un point choisi.
export function sansDetour(t, etapes, metres = 300) {
  const net = sansCulDeSac(t);
  return etapes.every((e) => net.points.some((p) => distance(p, e) < metres)) ? net : t;
}
// Met deux morceaux de chemin bout à bout.
export const assembler = (a, b) => ({ ...a, points: [...a.points, ...b.points.slice(1)], distance: a.distance + b.distance, denivele: (a.denivele ?? 0) + (b.denivele ?? 0),
  indications: [...a.indications, ...b.indications.filter((x) => x.i > 0).map((x) => ({ ...x, i: x.i - 1 + a.points.length }))] });
export const estBoucle = (t) => distance(t.points[0], t.points.at(-1)) < 150;
