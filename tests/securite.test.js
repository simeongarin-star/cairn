// Une faille corrigée = un test ici, pour qu'elle ne revienne pas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { lireGpx } from '../app/js/logique/gpx.js';
import { lireSauvegarde } from '../app/js/logique/sauvegarde.js';

const APP = new URL('../app/', import.meta.url);
const codes = readdirSync(APP, { recursive: true }).map((f) => f.replaceAll('\\', '/'))
  .filter((f) => f.endsWith('.js') && !f.startsWith('vendor/')).map((f) => [f, readFileSync(new URL(f, APP), 'utf8')]);
const sauvegarde = (d) => JSON.stringify({ application: 'cairn', format: 2, donnees: { profil: null, mesures: [], activites: [], ...d } });

test('aucun texte n’est transformé en HTML', () => {
  for (const [f, c] of codes) assert.doesNotMatch(c, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|bindPopup/, f);
  const carte = codes.find(([f]) => f === 'js/interface/carte.js')[1];
  for (const [, dedans] of carte.matchAll(/bindTooltip\((.*)/g)) assert.match(dedans, /^h\('span'/); // Leaflet 1.9.4 lit le texte brut comme du HTML
});
test('la page n’autorise que ses propres scripts', () => {
  const csp = readFileSync(new URL('index.html', APP), 'utf8').match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(csp, /default-src 'none'; script-src 'self';/);
  assert.doesNotMatch(csp, /unsafe|\*(?!\.tile\.opentopomap)|http:/);
});
test('un GPX piégé ne bloque pas l’appli', () => {
  for (const b of ['<trkseg>', '<trkpt lat="1" lon="1">', '<name>', '<![CDATA[', '<ele>', '<a:', '<trkpt lat']) {
    const t = performance.now();
    lireGpx(`<gpx><trk><trkseg>${b.repeat(200000)}`);
    assert.ok(performance.now() - t < 1500, b);
  }
});
test('une sauvegarde piégée est refusée', () => {
  const refuse = (d) => assert.ok(lireSauvegarde(sauvegarde(d)).erreur, JSON.stringify(d).slice(0, 80));
  const a = { id: 'x', sport: 'velo', debut: '2026-12-01T10:00', duree: 10 };
  assert.ok(lireSauvegarde(sauvegarde({ activites: [a] })).donnees);
  refuse({ profil: { photo: 'data:image/svg+xml;base64,AAAA' } });
  refuse({ profil: { photo: 'https://exemple.fr/x.png' } });
  refuse({ activites: [{ ...a, duree: 1e300 }] });
  refuse({ activites: [{ ...a, titre: 'x'.repeat(300000) }] });
  refuse({ activites: [{ ...a, trace: [[['1', '2']]] }] });
  refuse({ spots: [{ id: 'a', nom: 'a', lat: '1', lon: [2] }] });
});
test('un trajet sans dénivelé importé ne casse pas la liste', () => {
  const t = { id: 't', nom: 'T', sport: 'velo', distance: 1, points: [[1, 1], [1, 2]] };
  assert.equal(lireSauvegarde(sauvegarde({ trajets: [t] })).donnees.trajets[0].denivele, null);
});
