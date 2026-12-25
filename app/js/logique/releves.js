// Les relevés de poissons de l'État : [latitude, longitude, catégorie (1, 2 ou 0 = inconnue), année, espèces, rivière, commune].
// espèces : un nombre dont chaque bit dit si l'espèce de ce rang (config/peche.js, RELEVES) a été trouvée.
const joli = (t) => (t ? t.toLocaleLowerCase('fr').replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('fr')).replace(/(?<=.)\b(De|Du|Des|La|Le|Les|Et|Sur|Sous|En|D|L|Au|Aux)\b(?=[\s'’-])/gu, (x) => x.toLowerCase()) : '');

// Réunit les pêches d'un même endroit. parEspece : pour chaque espèce, Map(station → dernière année où on l'a trouvée).
export function rassembler(operations, parEspece) {
  const stations = new Map();
  for (const o of [...operations].sort((a, b) => a.date_operation.localeCompare(b.date_operation))) {
    if (o.libelle_qualification_operation === 'Incorrecte' || !Number.isFinite(o.latitude) || !Number.isFinite(o.longitude)) continue;
    const s = stations.get(o.code_station) ?? { categorie: 0 };
    Object.assign(s, { lat: +o.latitude.toFixed(4), lon: +o.longitude.toFixed(4), an: Number(o.date_operation.slice(0, 4)), cours: o.libelle_entite_hydrographique ?? s.cours, commune: o.libelle_commune ?? s.commune });
    if (['1', '2'].includes(o.code_categorie_piscicole)) s.categorie = Number(o.code_categorie_piscicole); // la plus récente gagne
    stations.set(o.code_station, s);
  }
  const lieux = [];
  for (const [code, s] of stations) {
    const especes = parEspece.reduce((n, vus, i) => (vus.has(code) ? n | (1 << i) : n), 0);
    if (especes) lieux.push([s.lat, s.lon, s.categorie, s.an, especes, (s.cours ?? '').slice(0, 50), joli(s.commune).slice(0, 40)]);
  }
  return lieux.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

// Une ligne du fichier → un lieu lisible.
export const lireLieu = ([lat, lon, categorie, an, especes, cours, commune]) => ({ type: 'releve', cle: `r${lat},${lon}`, lat, lon, categorie: categorie ? String(categorie) : null, an, especes, cours, commune });
export const especesDe = (lieu, noms) => noms.filter((_, i) => lieu.especes & (1 << i));
export const dansZone = ({ lat, lon }, [[s, o], [n, e]]) => lat >= s && lat <= n && lon >= o && lon <= e;

// Le relevé le plus proche fait sur la même rivière : un indice pour la catégorie là où l'État ne publie pas ses traits.
export function releveVoisin(lieux, nom, point, { cle, distance, metres = 15000 }) {
  const voulu = cle(nom);
  if (!voulu) return null;
  let mieux = null;
  for (const l of lieux) {
    if (!l.categorie || Math.abs(l.lat - point[0]) > 0.2 || Math.abs(l.lon - point[1]) > 0.3 || cle(l.cours) !== voulu) continue;
    const m = distance(point, [l.lat, l.lon]);
    if (m <= metres && (!mieux || m < mieux.metres)) mieux = { ...l, metres: m };
  }
  return mieux;
}

// Les poissons trouvés autour d'un point, du plus répandu au plus rare. null = aucun relevé dans le coin.
export function poissonsAutour(lieux, point, noms, { distance, metres = 10000 }) {
  const proches = lieux.filter((l) => Math.abs(l.lat - point[0]) < 0.1 && Math.abs(l.lon - point[1]) < 0.2 && distance(point, [l.lat, l.lon]) <= metres);
  if (!proches.length) return null;
  const combien = noms.map((x, i) => [x, proches.filter((l) => l.especes & (1 << i)).length]).filter(([, n]) => n);
  return { especes: combien.sort((a, b) => b[1] - a[1]).map(([x]) => x), releves: proches.length };
}

// Trop de points l'un sur l'autre : on les réunit en une bulle. projeter : point → [x, y] en pixels.
export function grouper(lieux, projeter, taille) {
  const cases = new Map();
  for (const l of lieux) {
    const [x, y] = projeter(l), k = `${Math.floor(x / taille)},${Math.floor(y / taille)}`;
    (cases.get(k) ?? cases.set(k, []).get(k)).push(l);
  }
  return [...cases.values()].map((l) => ({ lieux: l, lat: l.reduce((t, a) => t + a.lat, 0) / l.length, lon: l.reduce((t, a) => t + a.lon, 0) / l.length,
    un: l.filter((a) => a.categorie === '1').length / l.length, deux: l.filter((a) => a.categorie === '2').length / l.length, eau: l.filter((a) => a.type !== 'releve').length / l.length }));
}

// Les plans d'eau de l'IGN : un point posé dans l'eau, même si l'étang est en forme de croissant.
function pointDans(anneau) {
  let aire = 0, x = 0, y = 0;
  const [ox, oy] = anneau[0];
  for (let i = 1; i < anneau.length; i += 1) {
    const ax = anneau[i - 1][0] - ox, ay = anneau[i - 1][1] - oy, bx = anneau[i][0] - ox, by = anneau[i][1] - oy, c = ax * by - bx * ay;
    aire += c; x += (ax + bx) * c; y += (ay + by) * c;
  }
  if (!aire) return { point: [oy, ox], aire: 0 };
  const lat = oy + y / (3 * aire), coupes = [];
  for (let i = 1; i < anneau.length; i += 1) { const [a, b] = [anneau[i - 1], anneau[i]]; if ((a[1] > lat) !== (b[1] > lat)) coupes.push(a[0] + ((lat - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
  coupes.sort((a, b) => a - b);
  const lon = ox + x / (3 * aire); let large = null;
  for (let i = 0; i + 1 < coupes.length; i += 2) { if (lon >= coupes[i] && lon <= coupes[i + 1]) return { point: [lat, lon], aire: Math.abs(aire) }; if (!large || coupes[i + 1] - coupes[i] > large[1] - large[0]) large = [coupes[i], coupes[i + 1]]; }
  return { point: [lat, large ? (large[0] + large[1]) / 2 : lon], aire: Math.abs(aire) };
}
const PAS_DE_PECHE = /marais|glacier|n[ée]v[ée]|lagune|inconnu/i;
export function lirePlans(fiches) {
  return fiches.filter((f) => f.properties?.toponyme && f.geometry && !PAS_DE_PECHE.test(f.properties.nature ?? '')).map((f) => {
    const morceaux = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates, { point } = morceaux.map((p) => pointDans(p[0])).sort((a, b) => b.aire - a.aire)[0];
    const lat = +point[0].toFixed(5), lon = +point[1].toFixed(5), nom = f.properties.toponyme;
    return { type: 'plan', cle: `p${lat},${lon}`, nom: (nom[0].toLocaleUpperCase('fr') + nom.slice(1)).slice(0, 60), ville: '', lat, lon };
  });
}
// Le recensement du ministère d'abord ; un étang de l'IGN à moins de 250 m avec un nom proche est le même.
export function reunirEtangs(sites, plans, distance) {
  return [...sites.map((s) => ({ type: 'site', ...s })), ...plans.filter((p) => !sites.some((s) => distance([s.lat, s.lon], [p.lat, p.lon]) < 250))].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}
