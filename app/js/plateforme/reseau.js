// Les seuls échanges avec l'extérieur, toujours à ta demande : un trajet, une recherche, un sentier, la météo,
// l'eau que tu touches sur la carte ou les terrains de basket et les étangs de la zone affichée. Ton profil, ton journal et la liste de tes spots ne partent jamais.
import { urlTrajet, urlBoucle, lireBrouter, sansCulDeSac, rayonDepart, rayonCorrige, assembler, sansDetour } from '../logique/trajets.js';
import { depuisMercator, versMercator } from '../logique/geo.js';
import { lireEau, lireCategorie, lireSites } from '../logique/peche.js';
import { lireCircuits, echantillon, poserAltitudes } from '../logique/circuits.js';
import { lireMeteo } from '../logique/meteo-peche.js';
import { lireMeteoSortie } from '../logique/meteo-sortie.js';
import { regrouperTerrains } from '../logique/terrains.js';
import { lireLieu, lirePlans } from '../logique/releves.js';
import { desserrer } from '../logique/eau-potable.js';
import { DEPARTEMENTS, adresseCategorie } from '../config/peche.js';

export class ErreurReseau extends Error {}
const memoire = new Map(); // évite de redemander deux fois la même chose
let file = Promise.resolve();
const attendre = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

async function demander(url, secondes = 25, enTexte = false) {
  if (memoire.has(url)) return memoire.get(url);
  if (navigator.onLine === false) throw new ErreurReseau('Pas de réseau. Réessaie quand tu auras de la connexion.');
  let r;
  try { r = await fetch(url, { signal: AbortSignal.timeout(secondes * 1000), credentials: 'omit' }); } catch {
    throw new ErreurReseau('Le service ne répond pas. Vérifie ta connexion et réessaie.');
  }
  const texte = await r.text();
  if (!r.ok) {
    const e = new ErreurReseau(r.status === 429 ? 'Trop de demandes d’un coup. Attends une minute.' : 'Le service n’a pas trouvé de réponse. Réessaie, ou essaie un autre endroit.');
    e.retenter = r.status !== 429 && !/not mapped|not found|no track/i.test(texte); // BRouter surchargé : souvent, le deuxième essai passe
    throw e;
  }
  let json = texte;
  if (!enTexte) try { json = JSON.parse(texte); } catch { throw new ErreurReseau('Aucun chemin trouvé ici. Rapproche le départ d’une route ou d’un sentier.'); }
  if (memoire.size > 60) memoire.delete(memoire.keys().next().value);
  if (json) memoire.set(url, json); // une réponse vide n'est pas une réponse
  return json;
}
// BRouter est offert par des bénévoles : une seule demande à la fois, avec une pause.
function poliment(action) {
  const suite = file.then(action);
  file = suite.catch(() => {}).then(() => attendre(300));
  return suite;
}
const brouter = (url) => poliment(async () => {
  try { return lireBrouter(await demander(url, 40)); } catch (e) {
    if (!e.retenter) throw e;
    await attendre(1500);
    return lireBrouter(await demander(url, 40));
  }
});

export const itineraire = (points, profil, variante) => brouter(urlTrajet(points, profil, variante));

export async function boucle(depart, profil, km, direction) {
  let rayon = rayonDepart(km), mieux = null;
  for (let essai = 0; essai < 2; essai++) {
    const t = sansCulDeSac(await brouter(urlBoucle(depart, profil, rayon, direction)));
    if (!mieux || Math.abs(t.distance - km) < Math.abs(mieux.distance - km)) mieux = t;
    if (Math.abs(mieux.distance - km) / km < 0.15) break;
    rayon = rayonCorrige(rayon, km, t.distance);
  }
  return mieux;
}

// Une boucle qui passe par les points choisis. Avec un seul point, le retour prend un autre chemin que l'aller.
export async function boucleParPoints(depart, etapes, profil) {
  if (etapes.length > 1) return sansDetour(await itineraire([depart, ...etapes, depart], profil), etapes);
  const allee = await itineraire([depart, etapes[0]], profil), retour = await itineraire([etapes[0], depart], profil, 1).catch(() => itineraire([etapes[0], depart], profil));
  return sansDetour(assembler(allee, retour), etapes);
}

export async function chercherLieu(texte) {
  const j = await demander(`https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(texte)}&index=address,poi&limit=6`, 10);
  return (j.features ?? []).map((f) => {
    const p = f.properties, nom = p.label ?? p.toponym ?? [p.name].flat()[0] ?? 'Lieu';
    return { nom, detail: [...new Set([[p.city].flat()[0], [p.postcode].flat()[0], p.label ? null : [p.category].flat().at(-1)])].filter((x) => x && !String(nom).includes(x)).join(' · '), point: [f.geometry.coordinates[1], f.geometry.coordinates[0]] };
  }).filter((x, i, l) => l.findIndex((y) => y.nom === x.nom && y.detail === x.detail) === i);
}

// Les étangs, lacs et rivières de l'IGN par leur nom. pres : le milieu de la carte, arrondi à 10 km, pour montrer d'abord les plus proches.
export async function chercherEaux(texte, pres) {
  const lire = async (category) => {
    const j = await demander(`https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(texte)}&index=poi&category=${encodeURIComponent(category)}&limit=5&lat=${pres[0].toFixed(1)}&lon=${pres[1].toFixed(1)}`, 10);
    return (j.features ?? []).map((f) => ({ nom: [f.properties.toponym ?? f.properties.name].flat()[0], ville: [f.properties.city].flat()[0] ?? null, point: [f.geometry.coordinates[1], f.geometry.coordinates[0]] })).filter((x, i, l) => x.nom && l.findIndex((y) => y.nom === x.nom && y.ville === x.ville) === i);
  };
  const [plans, cours] = await Promise.all([lire('plan d\'eau'), lire('cours d\'eau')]);
  return { plans, cours };
}

const wmt = (type) => `https://${type}.waymarkedtrails.org/api/v1`;
export async function sentiersIci(type, sudOuest, nordEst) {
  const [a, b] = [versMercator(sudOuest), versMercator(nordEst)];
  const j = await demander(`${wmt(type)}/list/by_area?bbox=${[...a, ...b].map((n) => Math.round(n)).join(',')}&limit=100`, 15);
  return (j.results ?? []).filter((r) => r.name || r.ref).map((r) => ({ id: r.id, nom: r.name ?? r.ref, ref: r.name ? r.ref : null, groupe: r.group }));
}
// Les circuits nommés de l'IGN, partout en France. Les très longs (GR, grandes traversées) sont laissés de côté : trop lourds.
const NATURES = { hiking: 'Itinéraire de randonnée pédestre', cycling: 'Itinéraire cyclable' };
export const CIRCUITS_MAX = 150;
export async function circuitsIgn(type, sudOuest, nordEst) {
  if (!NATURES[type]) return [];
  const boite = [...sudOuest, ...nordEst].map((x) => x.toFixed(3)).join(',');
  const j = await demander(`https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:itineraire_autre&OUTPUTFORMAT=application/json&COUNT=${CIRCUITS_MAX}&PROPERTYNAME=cleabs,toponyme,geometrie&CQL_FILTER=${encodeURIComponent(`BBOX(geometrie,${boite}) AND nature='${NATURES[type]}' AND toponyme IS NOT NULL AND geomLength(geometrie)<0.6`)}`, 25);
  return lireCircuits(j.features ?? []);
}
// Ajoute l'altitude à un circuit. Sans réponse, le circuit reste utilisable.
export async function avecAltitudes(points) {
  const choix = echantillon(points), liste = (k) => choix.map((i) => points[i][k].toFixed(5)).join('|');
  try {
    const j = await demander(`https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json?resource=ign_rge_alti_wld&zonly=true&delimiter=%7C&lon=${encodeURIComponent(liste(1))}&lat=${encodeURIComponent(liste(0))}`, 15);
    if (j.elevations.length === choix.length && j.elevations.every((z) => Number.isFinite(z) && z > -100)) return poserAltitudes(points, choix, j.elevations);
  } catch { /* pas d'altitude */ }
  return points.map(([lat, lon]) => [lat, lon, null]);
}
export async function sentier(type, id) {
  const base = `${wmt(type)}/details/relation/${Number(id)}`;
  const d = await demander(base, 20);
  const alt = await demander(`${base}/way-elevation`, 20).catch(() => null);
  const ways = [];
  const parcourir = (x) => { for (const w of x?.ways ?? []) ways.push(w); for (const m of x?.main ?? []) parcourir(m); for (const f of x?.forward ?? []) parcourir(Array.isArray(f) ? { main: f } : f); };
  parcourir(d.route);
  const points = [];
  for (const w of ways) {
    const releves = alt?.segments?.[w.id]?.elevation;
    let c = releves?.length > 1 ? releves.map((e) => [...depuisMercator(e.x, e.y), e.ele]) : (w.geometry?.coordinates ?? []).map(([x, y]) => [...depuisMercator(x, y), null]);
    if (releves?.length > 1 && w.geometry?.coordinates?.length) { // même sens que la carte
      const [x] = w.geometry.coordinates[0], y = w.geometry.coordinates[0][1], bout = releves.at(-1), tete = releves[0];
      if (Math.hypot(bout.x - x, bout.y - y) < Math.hypot(tete.x - x, tete.y - y)) c = c.reverse();
    }
    points.push(...c);
  }
  if (points.length < 2) throw new ErreurReseau('Le tracé de ce circuit n’est pas disponible.');
  return { nom: d.name ?? d.ref ?? 'Circuit', operateur: d.operator ?? null, points, distance: (d.route?.length ?? 0) / 1000 };
}

const TEMPS = [[0, 'Soleil'], [2, 'Éclaircies'], [3, 'Nuageux'], [48, 'Brouillard'], [57, 'Bruine'], [67, 'Pluie'], [77, 'Neige'], [82, 'Averses'], [86, 'Neige'], [99, 'Orage']];
// La position est arrondie à 10 km près : le service météo ne connaît pas ton spot.
export async function meteoIci([lat, lon]) {
  const c = (await demander(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(1)}&longitude=${lon.toFixed(1)}&current=temperature_2m,weather_code,wind_speed_10m,surface_pressure`, 10)).current;
  memoire.clear();
  return `${TEMPS.find(([n]) => c.weather_code <= n)?.[1] ?? 'Variable'}, ${Math.round(c.temperature_2m)} °C, vent ${Math.round(c.wind_speed_10m)} km/h, ${Math.round(c.surface_pressure)} hPa`;
}

// Avant une sortie : orage, pluie et coucher du soleil, aujourd'hui et demain (ou 7 jours). Position arrondie à 10 km elle aussi.
export async function meteoSortie([lat, lon], jours = 2) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(1)}&longitude=${lon.toFixed(1)}&hourly=temperature_2m,apparent_temperature,precipitation,precipitation_probability,weather_code,wind_speed_10m,wind_gusts_10m&daily=sunrise,sunset&forecast_days=${jours}&timezone=auto`;
  const meteo = lireMeteoSortie(await demander(url, 12));
  memoire.delete(url);
  return meteo;
}

// Prévisions pour la pêche : 60 jours passés (pour estimer l'eau) et 3 jours à venir. Gardées 30 minutes.
const previsions = new Map();
export async function meteoPeche([lat, lon]) {
  const ici = `${lat.toFixed(1)}/${lon.toFixed(1)}`, gardee = previsions.get(ici); // arrondi à 10 km, comme au-dessus
  if (gardee && Date.now() - gardee.lue < 1_800_000) return gardee.meteo;
  const [a, b] = ici.split('/'), url = `https://api.open-meteo.com/v1/forecast?latitude=${a}&longitude=${b}&hourly=temperature_2m,precipitation,precipitation_probability,weather_code,wind_speed_10m,wind_gusts_10m,surface_pressure,cloud_cover&daily=sunrise,sunset,temperature_2m_mean&past_days=60&forecast_days=3&timezone=auto`;
  const meteo = lireMeteo(await demander(url, 15));
  memoire.delete(url);
  previsions.set(ici, { meteo, lue: Date.now() });
  return meteo;
}

// L'eau à l'endroit touché : son nom vient de l'IGN, sa catégorie des services de l'État quand ils la publient.
const ign = async (couche, champs, [lat, lon], metres) => (await demander(`https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:${couche}&OUTPUTFORMAT=application/json&COUNT=8&PROPERTYNAME=${champs}&CQL_FILTER=${encodeURIComponent(`DWITHIN(geometrie,POINT(${lat} ${lon}),${metres},meters)`)}`, 12)).features.map((f) => f.properties);
// Une réponse sur six de ce service arrive vide, après 5 secondes : on redemande sans attendre, la première bonne réponse gagne.
async function insister(url) {
  let fini = false;
  try {
    return await Promise.any([0, 1200, 3000, 5500].map(async (ms, i) => {
      if (ms) await attendre(ms);
      if (fini) throw new Error('déjà répondu');
      const texte = await demander(i ? `${url}&essai=${i}` : url, 9, true);
      if (!texte.trim()) throw new Error('réponse vide');
      return texte;
    }));
  } finally { fini = true; }
}
export async function eauIci([lat, lon], autour = 80) {
  const p = [+lat.toFixed(4), +lon.toFixed(4)];
  let eau = null;
  for (const marge of [15, Math.round(autour)]) { // mètres : d'abord sous le doigt, puis juste à côté
    const [surfaces, troncons, noms] = await Promise.all([ign('surface_hydrographique', 'nature,persistance,salinite,cpx_toponyme_de_plan_d_eau,cpx_toponyme_de_cours_d_eau', p, marge), ign('troncon_hydrographique', 'nature,persistance,salinite,cpx_toponyme_de_cours_d_eau', p, marge), ign('cours_d_eau', 'toponyme', p, marge)]);
    eau = lireEau(surfaces, troncons, noms.map((n) => n.toponyme));
    if (eau) break;
  }
  if (!eau) return null;
  const commune = communeIci(p);
  const dep = DEPARTEMENTS.filter((d) => p[0] >= d.boite[0] && p[0] <= d.boite[2] && p[1] >= d.boite[1] && p[1] <= d.boite[3]);
  const [x, y] = versMercator(p), m = 800, boite = [x - m, y - m, x + m, y + m].map(Math.round).join(',');
  const lues = await Promise.all(dep.flatMap((d) => d.couches.map(async (c) => {
    const url = `${adresseCategorie(c)}&SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS=${c[2]}&QUERY_LAYERS=${c[2]}&STYLES=&CRS=EPSG:3857&FORMAT=image/png&INFO_FORMAT=text/plain&FEATURE_COUNT=5&WIDTH=101&HEIGHT=101&I=50&J=50&BBOX=${boite}`;
    try {
      const categorie = lireCategorie(await insister(url));
      return categorie && { categorie, source: d };
    } catch { return 'muet'; }
  })));
  const trouvee = lues.find((x) => x?.categorie);
  return { ...eau, categorie: trouvee?.categorie ?? null, source: trouvee?.source ?? null, muet: !trouvee && lues.includes('muet'), ...await commune };
}
// La commune et le département, pour trouver le bon règlement.
export async function communeIci([lat, lon]) {
  try {
    const [f] = (await demander(`https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:commune&OUTPUTFORMAT=application/json&COUNT=1&PROPERTYNAME=nom_officiel,code_insee_du_departement&CQL_FILTER=${encodeURIComponent(`INTERSECTS(geometrie,POINT(${lat} ${lon}))`)}`, 10)).features;
    return { commune: f?.properties.nom_officiel ?? null, departement: f?.properties.code_insee_du_departement ?? null };
  } catch { return { commune: null, departement: null }; } // le reste de la fiche s'affiche quand même
}

// Terrains de basket de la zone affichée (recensement du ministère des Sports, Licence Ouverte 2.0).
export async function terrainsAutour([s, o], [n, e]) {
  const q = new URLSearchParams({ limit: '100', select: 'inst_nom,equip_nom,equip_coordonnees,equip_nature,equip_sol,equip_eclair,equip_acc_libre,new_name',
    where: `in_bbox(equip_coordonnees,${[Math.floor(s * 100), Math.floor(o * 100), Math.ceil(n * 100), Math.ceil(e * 100)].map((x) => x / 100).join(',')}) and equip_type_name like 'basket'` });
  return regrouperTerrains((await demander(`https://equipements.sports.gouv.fr/api/explore/v2.1/catalog/datasets/data-es/records?${q}`, 15)).results ?? []);
}
// Étangs, lacs et rives où l'on pêche (même recensement).
export async function sitesPeche([s, o], [n, e]) {
  const q = new URLSearchParams({ limit: '100', select: 'inst_nom,equip_nom,equip_coordonnees,equip_acc_libre,new_name,aps_name',
    where: `in_bbox(equip_coordonnees,${[Math.floor(s * 100), Math.floor(o * 100), Math.ceil(n * 100), Math.ceil(e * 100)].map((x) => x / 100).join(',')}) and (equip_type_name like 'pêche' or aps_name like 'eau douce' or aps_name like 'mouche')` });
  return lireSites((await demander(`https://equipements.sports.gouv.fr/api/explore/v2.1/catalog/datasets/data-es/records?${q}`, 15)).results ?? []);
}
// Les lacs et étangs qui ont un nom sur la carte de l'IGN. Le cadre est arrondi à 1 km.
export const PLANS_MAX = 200;
export async function plansEau([s, o], [n, e]) {
  const boite = [Math.floor(s * 100), Math.floor(o * 100), Math.ceil(n * 100), Math.ceil(e * 100)].map((x) => x / 100).join(',');
  const j = await demander(`https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:plan_d_eau&OUTPUTFORMAT=application/json&COUNT=${PLANS_MAX}&PROPERTYNAME=cleabs,nature,toponyme,geometrie&CQL_FILTER=${encodeURIComponent(`BBOX(geometrie,${boite}) AND toponyme IS NOT NULL`)}`, 20);
  return lirePlans(j.features ?? []);
}
// Les relevés de poissons de toute la France sont dans l'appli (donnees/poissons.json) : chercher un poisson ne dit à personne où tu regardes.
// Pareil pour l'eau potable (donnees/eau.json).
const fichiers = new Map();
function fichierFrance(nom, quoi, lire) {
  if (!fichiers.has(nom)) fichiers.set(nom, (async () => {
    const r = await fetch(new URL(`../../donnees/${nom}.json`, import.meta.url)).catch(() => null);
    if (!r?.ok) throw new ErreurReseau(`${quoi} ne se chargent pas. Réessaie.`);
    return lire(await r.json());
  })().catch((e) => { fichiers.delete(nom); throw e; }));
  return fichiers.get(nom);
}
export const relevesFrance = () => fichierFrance('poissons', 'Les relevés de poissons', (j) => ({ date: j.date, lieux: j.lieux.map(lireLieu) }));
export const eauFrance = () => fichierFrance('eau', 'Les points d’eau', (j) => ({ date: j.date, points: desserrer(j.points) }));
