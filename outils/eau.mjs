// Fabrique app/donnees/eau.json : les fontaines, robinets et sources d'eau potable de France, d'après OpenStreetMap (licence ODbL).
// À relancer une ou deux fois par an : node outils/eau.mjs (une minute), puis npm run preparer.
import { writeFileSync } from 'node:fs';
import { desserrer, saisonniere, serrer, sorteEau, SORTES } from '../app/js/logique/eau-potable.js';

// La France métropolitaine, Corse comprise. Une seule demande : ce service est tenu par des bénévoles.
const demande = '[out:json][timeout:240][maxsize:268435456];area(3601403916)->.f;(node["amenity"="drinking_water"](area.f);node["drinking_water"="yes"]["amenity"~"^(fountain|water_point)$"](area.f);node["drinking_water"="yes"]["man_made"~"^(water_tap|water_well|drinking_fountain)$"](area.f);node["drinking_water"="yes"]["natural"="spring"](area.f););out tags center qt;';
let j = null;
for (let essai = 1; !j; essai += 1) {
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'User-Agent': 'eau-potable-script/1.0', Accept: 'application/json' }, body: new URLSearchParams({ data: demande }), signal: AbortSignal.timeout(280000) });
  if (r.ok) j = await r.json();
  else if (essai === 4) throw new Error(`Overpass répond ${r.status}`);
  else await new Promise((ok) => { setTimeout(ok, 20000 * essai); });
}
const points = j.elements.filter((x) => Number.isFinite(x.lat ?? x.center?.lat)).map((x) => ({ lat: x.lat ?? x.center.lat, lon: x.lon ?? x.center.lon, sorte: sorteEau(x.tags), saison: saisonniere(x.tags) })).filter((x) => x.sorte !== null);
if (points.length < 20000) throw new Error(`Seulement ${points.length} points : quelque chose a changé, je ne remplace pas le fichier.`);
const nombres = serrer(points), lus = desserrer(nombres), lignes = [];
for (let i = 0; i < nombres.length; i += 300) lignes.push(nombres.slice(i, i + 300).join(','));
writeFileSync(new URL('../app/donnees/eau.json', import.meta.url), `{"date":"${(j.osm3s?.timestamp_osm_base ?? new Date().toISOString()).slice(0, 10)}","licence":"© contributeurs OpenStreetMap, ODbL 1.0","points":[\n${lignes.join(',\n')}\n]}\n`);
console.log(`${j.elements.length} reçus, ${lus.length} gardés :`, SORTES.map((s, i) => `${s} ${lus.filter((x) => x.sorte === i).length}`).join(', '), `; saisonniers : ${lus.filter((x) => x.saison).length}`);
