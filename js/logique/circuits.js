// Les circuits de rando publiés par l'IGN : souvent dessinés en plusieurs morceaux, dans le désordre.
import { distance, longueur, simplifier, cumul } from './geo.js';

const TROU = 100; // mètres : en dessous, c'est la même trace
// Met les morceaux bout à bout en partant du plus long, et compte les vrais trous.
export function relier(parties) {
  const reste = parties.filter((p) => p.length > 1).sort((a, b) => longueur(b) - longueur(a));
  if (!reste.length) return { points: [], trous: 0 };
  let points = reste.shift(), trous = 0;
  while (reste.length) {
    let mieux = null;
    reste.forEach((p, i) => {
      for (const [ecart, avant, retourne] of [[distance(points.at(-1), p[0]), false, false], [distance(points.at(-1), p.at(-1)), false, true], [distance(points[0], p.at(-1)), true, false], [distance(points[0], p[0]), true, true]])
        if (!mieux || ecart < mieux.ecart) mieux = { i, ecart, avant, retourne };
    });
    const [p] = reste.splice(mieux.i, 1), sens = mieux.retourne ? [...p].reverse() : p;
    if (mieux.ecart > TROU) trous += 1;
    points = mieux.avant ? [...sens, ...points] : [...points, ...sens];
  }
  return { points, trous };
}
const majuscule = (t) => t[0].toLocaleUpperCase('fr') + t.slice(1);
export function lireCircuits(features) {
  return features.flatMap((f) => {
    const g = f.geometry, nom = f.properties?.toponyme?.trim();
    if (!g || !nom) return [];
    const parties = (g.type === 'MultiLineString' ? g.coordinates : [g.coordinates]).map((l) => simplifier(l.map(([lon, lat]) => [lat, lon]), 4)), { points, trous } = relier(parties);
    const km = parties.reduce((t, p) => t + longueur(p), 0) / 1000;
    if (km < 0.8) return []; // un bout de liaison, pas une balade
    return [{ id: f.properties.cleabs, nom: majuscule(nom), points, trous, distance: km, boucle: distance(points[0], points.at(-1)) < 300 }];
  });
}
const cle = (nom) => nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(le|la|les|l|du|de|des|d|circuit|sentier|boucle|tour)\b/g, '').replace(/[^a-z0-9]/g, '');
// Un même circuit peut venir des deux sources : on garde celui dont on connaît la longueur. D'abord les boucles complètes.
export function fusionner(mesures, balises) {
  const connus = new Set(mesures.map((c) => cle(c.nom)));
  const note = (c) => (c.boucle && !c.trous ? 0 : c.trous ? 2 : 1);
  return [...[...mesures].sort((a, b) => note(a) - note(b) || a.distance - b.distance), ...balises.filter((c) => !connus.has(cle(c.nom)))];
}
export const LONGUEURS = [['', 'Toutes'], ['court', '< 8 km'], ['moyen', '8 à 15'], ['long', '> 15 km']];
export const parLongueur = (liste, id) => (id ? liste.filter((c) => c.distance && (id === 'court' ? c.distance < 8 : id === 'moyen' ? c.distance >= 8 && c.distance <= 15 : c.distance > 15)) : liste);

// Les altitudes sont demandées pour quelques points seulement ; entre deux, on complète en ligne droite.
export function echantillon(points, n = 120) {
  const c = cumul(points), total = c.at(-1), choix = new Set([0, points.length - 1]);
  for (let k = 1, i = 0; k < n; k++) { while (i < points.length - 1 && c[i] < (total * k) / n) i++; choix.add(i); }
  return [...choix].sort((a, b) => a - b);
}
export function poserAltitudes(points, indices, altitudes) {
  const c = cumul(points);
  let k = 0;
  return points.map(([lat, lon], i) => {
    while (k < indices.length - 2 && i > indices[k + 1]) k++;
    const [a, b] = [indices[k], indices[k + 1]], part = c[b] > c[a] ? (c[i] - c[a]) / (c[b] - c[a]) : 0;
    return [lat, lon, Math.round((altitudes[k] + (altitudes[k + 1] - altitudes[k]) * part) * 10) / 10];
  });
}
