import test from 'node:test';
import assert from 'node:assert/strict';
import { statsPubliques, tracePublique, fichePublique } from '../app/js/logique/partage.js';
import { calculerProfil } from '../app/js/logique/profil.js';
import { objectifAtteint } from '../app/js/logique/journal.js';
import { distance } from '../app/js/logique/geo.js';
import { publication } from '../serveur/validation.mjs';

const RAD = Math.PI / 180;
// Une boucle fictive de 12 km au bord du lac d'Annecy, qui part de la mairie et y revient.
const boucle = (lat, lon, r = 2000, n = 400) => [Array.from({ length: n + 1 }, (_, i) => { const a = (2 * Math.PI * i) / n; return [lat + (r * Math.sin(a)) / 111195, lon + (r * (1 - Math.cos(a))) / (111195 * Math.cos(lat * RAD)), 450, i * 10]; })];

test('le départ et l’arrivée restent cachés, où qu’on habite', () => {
  for (let i = 0; i < 300; i++) {
    const maison = [45.85 + Math.random() * 0.1, 6.1 + Math.random() * 0.1], t = tracePublique(boucle(...maison));
    assert.ok(t.flat().every((p) => p.length === 2 && distance(maison, p) > 250), 'trop près');
  }
});
test('dix sorties depuis la même maison ne permettent pas de la retrouver', () => {
  const maison = [45.8992, 6.1294], bouts = [];
  for (let i = 0; i < 40; i++) { const t = tracePublique(boucle(maison[0] + (Math.random() - 0.5) * 1e-5, maison[1], 1500 + i * 50)); bouts.push(t[0][0], t.at(-1).at(-1)); }
  const centre = [0, 1].map((k) => bouts.reduce((s, p) => s + p[k], 0) / bouts.length);
  assert.ok(distance(centre, maison) > 20); // le milieu des bouts coupés ne tombe pas sur la maison
});
test('une sortie trop courte ne montre pas son trajet', () => {
  assert.equal(tracePublique(boucle(45.9, 6.13, 150)), null);
  assert.equal(tracePublique([]), null);
  assert.equal(tracePublique(undefined), null);
});
test('une longue sortie reste sous la limite du serveur', () => {
  const t = tracePublique([Array.from({ length: 20000 }, (_, i) => [45 + i * 0.0001, 6 + Math.sin(i) * 0.002, 400, i])]);
  assert.ok(t.flat().length <= 1500);
});
test('mon poids ne peut pas être retrouvé depuis mes stats partagées', () => {
  // Même série publiée, trois poids différents dans le même rang : la fiche envoyée est identique.
  const fiches = [58, 62, 66].map((poids) => JSON.stringify(fichePublique(calculerProfil({ mesures: [{ id: 'm', stat: 'force', valeur: 60 / poids, date: '2026-12-20' }], activites: [] }, '2026-12-24'), [], '2026-12-24').scores));
  assert.equal(new Set(fiches).size, 1);
});
test('objectif de la semaine : jours actifs, et semaines d’affilée', () => {
  const a = (...jours) => jours.map((j) => ({ sport: 'course', debut: `${j}T18:00`, duree: 30 }));
  const avant = a('2026-12-14', '2026-12-16', '2026-12-18', '2026-12-08', '2026-12-10', '2026-12-13'); // deux semaines réussies à 3 jours
  assert.deepEqual(objectifAtteint([...avant, ...a('2026-12-21', '2026-12-21')], '2026-12-24', 3), { faits: 1, serie: 2 }); // deux séances le même jour = un jour
  assert.deepEqual(objectifAtteint([...avant, ...a('2026-12-21', '2026-12-22', '2026-12-24')], '2026-12-24', 3), { faits: 3, serie: 3 });
  assert.deepEqual(objectifAtteint([...avant, ...a('2026-12-21')], '2026-12-24', 4), { faits: 1, serie: 0 });
  assert.deepEqual(objectifAtteint([], '2026-12-24', 3), { faits: 0, serie: 0 });
});
test('ce qui part ne contient rien de privé, et le serveur l’accepte', () => {
  const peche = { id: 'a1', sport: 'peche', debut: '2026-12-20T08:00', duree: 180, notes: 'NOTE PRIVEE', peche: { spot: 'SPOT-ID', lieu: 'LIEU SECRET', meteo: 'METEO', prises: [{ espece: 'Perche', taille: 24, poids: 0.2, leurre: 'Cuillère', heure: '09:47', photo: 'data:image/jpeg;base64,AAAA' }] } };
  const muscu = { id: 'a2', sport: 'muscu', debut: '2026-12-21T18:00', duree: 60, notes: 'NOTE PRIVEE', muscu: { poidsCorps: 61.5, exercices: [{ exo: 'developpe-couche', series: [{ poids: 40, reps: 8 }, { poids: 45, reps: 6 }] }, { exo: 'pompes', series: [{ poids: null, reps: 20 }] }, { exo: 'dips', series: [] }] } };
  const velo = { id: 'a3', sport: 'velo', debut: '2026-12-22T18:00', duree: 60, secondes: 3610, distance: 21.3, denivele: 210, vitesseMax: 48.2, notes: 'NOTE PRIVEE', trace: boucle(45.9, 6.13) };
  const basket = { id: 'a4', sport: 'basket', debut: '2026-12-22T20:00', duree: 60, tirs: [{ x: 1, y: 1, ok: true }, { x: 1, y: 1, ok: false }], match: { points: 12, rebonds: null, passes: 3 }, terrain: 'TERRAIN-ID', avec: ['COEQUIPIER'] };
  for (const a of [peche, muscu, velo, basket]) {
    const envoi = JSON.parse(JSON.stringify({ cle: a.id, sport: a.sport, titre: 'Titre', texte: '', jour: a.debut.slice(0, 10), stats: statsPubliques(a), ...(a.trace && { trace: tracePublique(a.trace) }), photos: [] }));
    assert.doesNotMatch(JSON.stringify(envoi), /PRIVEE|SECRET|SPOT|METEO|TERRAIN|COEQUIPIER|09:47|61\.5|poidsCorps|data:image|:[0-5]\d"/);
    assert.ok(publication(envoi, '2026-12-24').p);
  }
  const f = fichePublique(calculerProfil({ mesures: [], activites: [peche, muscu, velo, basket] }, '2026-12-24'), [peche, muscu, velo, basket], '2026-12-24');
  assert.deepEqual(Object.keys(f), ['scores', 'sources', 'rang', 'niveau', 'semaine']);
  assert.equal(f.semaine, 3);
});
