import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RELEVES, ESPECES } from '../app/js/config/peche.js';
import { rassembler, lireLieu, especesDe, dansZone, grouper, releveVoisin, lirePlans, reunirEtangs } from '../app/js/logique/releves.js';
import { cleCours } from '../app/js/logique/peche.js';
import { distance } from '../app/js/logique/geo.js';

const op = (code, date, x = {}) => ({ code_station: code, date_operation: `${date}T10:00:00Z`, latitude: 45.9, longitude: 6.1, libelle_entite_hydrographique: 'Le Fier', libelle_commune: 'DINGY-SAINT-CLAIR', code_categorie_piscicole: '1', libelle_qualification_operation: 'Correcte', ...x });
test('les relevés d’un endroit sont réunis : dernière année, dernière catégorie connue, espèces trouvées', () => {
  const l = rassembler([op('a', '2024-06-01', { code_categorie_piscicole: null }), op('a', '2018-06-01'), op('b', '2020-01-01', { code_categorie_piscicole: '2', latitude: 45.8 }), op('c', '2020-01-01'), op('d', '2020-01-01', { libelle_qualification_operation: 'Incorrecte' })],
    [new Map([['a', 2018], ['d', 2020]]), new Map([['b', 2020]]), new Map([['a', 2024]])]);
  assert.deepEqual(l, [[45.8, 6.1, 2, 2020, 2, 'Le Fier', 'Dingy-Saint-Clair'], [45.9, 6.1, 1, 2024, 5, 'Le Fier', 'Dingy-Saint-Clair']]); // « c » n'a aucun de nos poissons
  const x = lireLieu(l[1]);
  assert.equal(x.categorie, '1'); assert.deepEqual(especesDe(x, ['truite', 'arc', 'ombre']), ['truite', 'ombre']);
  assert.equal(lireLieu([1, 2, 0, 2020, 1, '', '']).categorie, null);
});
test('indice de catégorie : seulement la même rivière, et pas trop loin', () => {
  const lieu = (lat, cat, cours) => lireLieu([lat, 6.1, cat, 2022, 1, cours, 'X']), o = { cle: cleCours, distance };
  const l = [lieu(45.95, 1, 'Le Fier'), lieu(45.91, 0, 'Le Fier'), lieu(45.901, 2, 'La Fillière'), lieu(46.08, 2, 'Le Fier')];
  const v = releveVoisin(l, 'le Fier', [45.9, 6.1], o);
  assert.equal(v.categorie, '1'); assert.ok(Math.abs(v.metres - 5560) < 50);
  assert.equal(releveVoisin(l, 'le Fier', [46.5, 6.1], o), null); assert.equal(releveVoisin(l, null, [45.9, 6.1], o), null);
});
test('les points trop serrés se réunissent, sans en perdre un seul', () => {
  const l = [0, 1, 2, 50].map((x, i) => ({ lat: x, lon: 0, type: i === 1 ? 'plan' : 'releve', categorie: i === 0 ? '1' : i === 1 ? null : '2' }));
  const g = grouper(l, (p) => [p.lat, p.lon], 10);
  assert.deepEqual(g.map((x) => x.lieux.length), [3, 1]); assert.ok(Math.abs(g[0].un + g[0].deux + g[0].eau - 1) < 1e-9);
  assert.ok(dansZone({ lat: 1, lon: 1 }, [[0, 0], [2, 2]]) && !dansZone({ lat: 3, lon: 1 }, [[0, 0], [2, 2]]));
});
test('un étang en croissant : le point est dans l’eau, pas au milieu de la terre', () => {
  const u = [[0, 0], [10, 0], [10, 10], [8, 10], [8, 2], [2, 2], [2, 10], [0, 10], [0, 0]], f = (nom, nature, anneau) => ({ properties: { toponyme: nom, nature }, geometry: { type: 'MultiPolygon', coordinates: [[anneau]] } });
  const [p, ...reste] = lirePlans([f('étang du U', 'Retenue', u), f('Marais noir', 'Marais', u), f(null, 'Lac', u)]);
  assert.equal(reste.length, 0); assert.equal(p.nom, 'Étang du U');
  assert.ok((p.lon >= 0 && p.lon <= 2) || (p.lon >= 8 && p.lon <= 10) || p.lat <= 2, `${p.lat} ${p.lon}`);
  const r = reunirEtangs([{ cle: 's', nom: 'Lac', lat: 45, lon: 6 }], [{ type: 'plan', cle: 'p', nom: 'Lac bis', lat: 45.001, lon: 6 }, { type: 'plan', cle: 'q', nom: 'Autre', lat: 45.1, lon: 6 }], distance);
  assert.deepEqual(r.map((x) => x.nom), ['Autre', 'Lac']);
});
test('le fichier des poissons est complet et correspond aux espèces de l’appli', () => {
  const j = JSON.parse(readFileSync(new URL('../app/donnees/poissons.json', import.meta.url), 'utf8'));
  assert.deepEqual(j.especes, RELEVES.map((x) => x.id)); assert.ok(j.lieux.length > 3000, `${j.lieux.length} lieux`);
  assert.ok(RELEVES.length <= 30 && RELEVES.every((x) => ['truite', 'carnassier', 'carpe'].includes(x.cible)));
  for (const l of j.lieux) { assert.equal(l.length, 7); assert.ok(l[4] > 0 && l[4] < 2 ** RELEVES.length && [0, 1, 2].includes(l[2]) && Number.isFinite(l[0]) && l[3] >= 2014 && !/[<>]/.test(l[5] + l[6]), JSON.stringify(l)); }
  for (const x of RELEVES) assert.ok(ESPECES.some((e) => e.toLowerCase().startsWith(x.nom.toLowerCase().slice(0, 5))), x.nom);
});
test('le bon moment : aujourd’hui, sinon demain, et l’orage seulement s’il y en a', async () => {
  const { prochainMoment } = await import('../app/js/logique/meteo-peche.js');
  const jours = ['2026-12-25', '2026-12-26'].map((jour) => ({ jour, lever: `${jour}T08:15`, coucher: `${jour}T16:55`, moyenne: 5 }));
  const meteo = (code) => ({ jours, heures: jours.flatMap(({ jour }) => Array.from({ length: 24 }, (_, i) => ({ quand: `${jour}T${String(i).padStart(2, '0')}:00`, air: 6, pluie: 0, chance: 0, code, vent: 10, rafales: 15, pression: 1015, nuages: 70 }))) });
  const f = (code, h) => prochainMoment(meteo(code), 'riviere', 'carnassier', '2026-12-25', `2026-12-25T${h}`);
  assert.equal(f(3, '09:00').jour, '2026-12-25');
  const tard = f(3, '17:10'); assert.equal(tard.jour, '2026-12-26'); assert.ok(!tard.orage && tard.de >= 7); // il ne reste qu'une heure : pas d'orage inventé
  assert.deepEqual(f(95, '09:00'), { jour: '2026-12-25', orage: true });
  assert.equal(prochainMoment({ jours: [], heures: [] }, 'riviere', 'truite', '2026-12-25', '2026-12-25T09:00'), null);
});
test('les poissons du coin viennent du fichier : du plus répandu au plus rare', async () => {
  const { poissonsAutour } = await import('../app/js/logique/releves.js'), l = (lat, especes) => lireLieu([lat, 6.1, 1, 2022, especes, 'x', 'y']);
  const r = poissonsAutour([l(45.9, 3), l(45.95, 2), l(46.05, 4)], [45.92, 6.1], ['truite', 'perche', 'carpe'], { distance });
  assert.deepEqual(r, { especes: ['perche', 'truite'], releves: 2 });
  assert.equal(poissonsAutour([l(45.9, 3)], [47, 6.1], ['truite'], { distance }), null);
});
