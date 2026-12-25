import test from 'node:test';
import assert from 'node:assert/strict';
import { STATS } from '../app/js/config/seuils.js';
import { ATHLETES, METRIQUES } from '../app/js/config/athletes.js';
import { positions, zoneTir, parZone, moyennesMatchs, erreursMatch, FIN_CORNER } from '../app/js/logique/basket.js';
import { mesurer, hauteurSaut } from '../app/js/logique/mesures.js';
import { mesuresDerivees } from '../app/js/logique/derivees.js';
import { calculerProfil } from '../app/js/logique/profil.js';
import { exerciceParId, historiqueExercice, bilanExercice, texteSeries, erreursSerie, valeurSerie } from '../app/js/logique/muscu.js';
import { statsPubliques } from '../app/js/logique/partage.js';
import { mesChiffres, comparer } from '../app/js/logique/modeles.js';
import { creerSauvegarde, lireSauvegarde } from '../app/js/logique/sauvegarde.js';

const stat = (id) => STATS.find((s) => s.id === id);
const act = (id, debut, plus = {}) => ({ id, sport: 'basket', debut, duree: 60, ...plus });
const serie = (n, ok, t) => Array.from({ length: n }, (_, i) => ({ ...t, ok: i < ok }));

test('zones du terrain', () => {
  const cas = [[7.5, 1.6, 'raquette'], [7.5, 5.8, 'raquette'], [7.5, 5.9, 'mi'], [4.9, 3, 'mi'], [0.5, 1, 'corner'], [14.5, 2.9, 'corner'],
    [1.2, 1, 'mi'], [0.95, 0, 'mi'], [7.5, 8.2, 'mi'], [7.5, 8.4, 'trois'], [0.5, 4, 'trois'], [2, 6.6, 'trois']];
  for (const [x, y, z] of cas) assert.equal(zoneTir({ x, y }), z, `${x} ; ${y}`);
  assert.equal(zoneTir({ lf: true }), 'lf');
  assert.ok(FIN_CORNER > 2.98 && FIN_CORNER < 3);
});
test('pourcentages par zone', () => {
  const z = parZone([...serie(10, 6, { x: 7.5, y: 2 }), ...serie(4, 1, { x: 0.5, y: 1 }), ...serie(5, 5, { lf: true })]);
  assert.deepEqual(z.map((x) => [x.marques, x.tentes, x.pct]), [[6, 10, 60], [0, 0, null], [1, 4, 25], [0, 0, null], [5, 5, 100]]);
});
test('détente par temps de vol', () => {
  assert.ok(Math.abs(hauteurSaut(0.6) - 44.145) < 1e-9);
  assert.equal(mesurer(stat('detente'), 'ralenti', { images: 144, ips: 240 }).valeur, 44.145);
  assert.ok(mesurer(stat('detente'), 'tempsDeVol', { secondes: 6 }).erreur);
  assert.ok(mesurer(stat('detente'), 'ralenti', { images: 100, ips: 0 }).erreur);
});
test('matchs', () => {
  const m = moyennesMatchs([act('a', '2026-01-01T10:00', { match: { points: 10, rebonds: 4, passes: 2 }, duree: 20 }),
    act('b', '2026-01-02T10:00', { match: { points: 15, rebonds: 5, passes: 4 }, duree: 30 }), act('c', '2026-01-02T10:00')]);
  assert.deepEqual([m.nombre, m.duree, m.points, m.rebonds, m.passes], [2, 25, 12.5, 4.5, 3]);
  assert.deepEqual([m.interceptions, m.contres, m.paniers, m.resultats], [null, null, [], [0, 0, 0]]); // rien de noté en plus
  assert.equal(moyennesMatchs([]), null);
  assert.deepEqual(Object.keys(erreursMatch({ points: 1.5, rebonds: null, passes: 0 })), ['points', 'rebonds']);
});
const seance = (id, jour, series, exo = 'developpe-couche', poidsCorps = 80) => act(id, `${jour}T10:00`, { sport: 'muscu', muscu: { poidsCorps, exercices: [{ exo, series }] } });
test('muscu : dernière perf, record, progression', () => {
  const l = [seance('a', '2026-01-01', [{ poids: 60, reps: 8 }, { poids: 60, reps: 8 }, { poids: 65, reps: 5 }]),
    seance('b', '2026-01-08', [{ poids: 60, reps: 6 }, { poids: 40, reps: 25 }]), seance('c', '2026-01-09', [{ poids: 0, reps: 9 }], 'tractions')];
  const dc = exerciceParId('developpe-couche');
  const b = bilanExercice(dc, historiqueExercice(l, dc.id));
  assert.equal(b.derniere.id, 'b'); assert.equal(b.record.id, 'a'); assert.deepEqual(b.record.mieux.serie, { poids: 60, reps: 8 });
  assert.deepEqual(b.progression.map((p) => p.date), ['2026-01-01', '2026-01-08']);
  assert.equal(historiqueExercice(l, dc.id, 'b').length, 1);
  assert.equal(texteSeries(dc, l[0].muscu.exercices[0].series), '60 kg × 8, 8 · 65 kg × 5');
  const tr = exerciceParId('tractions');
  assert.equal(bilanExercice(tr, historiqueExercice(l, tr.id)).record.mieux.valeur, 9);
  assert.equal(valeurSerie(dc, { poids: 40, reps: 25 }), null);
  assert.equal(bilanExercice(dc, []).record, null);
  assert.deepEqual(erreursSerie(tr, { poids: 0, reps: 10 }), {});
  assert.ok(erreursSerie(dc, { poids: 0, reps: 10 }).poids); assert.ok(erreursSerie(dc, { poids: 50, reps: 0 }).reps);
});
test('gainage : en secondes, du téléphone à la sauvegarde', () => {
  const g = exerciceParId('gainage'), l = [seance('a', '2026-01-01', [{ poids: 0, secondes: 30 }, { poids: 0, secondes: 45 }], 'gainage')];
  const b = bilanExercice(g, historiqueExercice(l, 'gainage'));
  assert.equal(b.record.mieux.valeur, 45); assert.equal(texteSeries(g, l[0].muscu.exercices[0].series), '30, 45 s');
  assert.deepEqual(erreursSerie(g, { poids: 0, secondes: 30 }), {}); assert.ok(erreursSerie(g, { poids: 0, secondes: null }).secondes); assert.ok(erreursSerie(g, { poids: 0, secondes: 1.5 }).secondes);
  const etat = { profil: null, mesures: [], activites: l }, lu = lireSauvegarde(JSON.stringify(creerSauvegarde(etat)));
  assert.deepEqual(lu.donnees.activites, l);
  assert.deepEqual(statsPubliques(l[0]).muscu.exercices, [{ nom: 'Gainage', series: 2, secondes: 45 }]);
});
test('stats remplies toutes seules', () => {
  const l = [seance('a', '2026-01-01', [{ poids: 100, reps: 1 }, { poids: 60, reps: 10 }]), seance('s', '2026-01-01', [{ poids: 60, reps: 10 }], 'squat'),
    act('t', '2026-01-02T10:00', { tirs: [...serie(20, 9, { x: 7.5, y: 2 }), ...serie(30, 30, { lf: true })] }), act('u', '2026-01-03T10:00', { tirs: serie(19, 19, { x: 7.5, y: 2 }) })];
  const m = mesuresDerivees(l);
  assert.deepEqual(m.map((x) => [x.stat, x.valeur, x.activite]), [['force', 1, 'a'], ['shoot', 45, 't']]); // la répétition unique est ignorée
  const p = calculerProfil({ mesures: [], activites: l }, '2026-01-05');
  assert.equal(p.stats.find((s) => s.stat.id === 'shoot').rang, 'B');
  assert.equal(calculerProfil({ mesures: [], activites: [] }, '2026-01-05').xp, 0);
});
test('deux mesures le même jour : la dernière saisie compte', () => {
  const mesures = [{ id: 'z', stat: 'detente', date: '2026-01-02', valeur: 40, modifieLe: 1 }, { id: 'a', stat: 'detente', date: '2026-01-02', valeur: 50, modifieLe: 2 }];
  assert.equal(calculerProfil({ mesures, activites: [] }, '2026-01-05').stats[0].valeur, 50);
});
test('athlètes : fiches complètes et comparaison', () => {
  for (const a of ATHLETES) {
    assert.ok(a.nom && a.quoi && a.source && a.exemple && a.idee, a.id);
    assert.ok(Object.keys(a.chiffres).length && Object.keys(a.chiffres).every((k) => METRIQUES[k]), a.id);
  }
  const activites = [act('t', '2026-01-02T10:00', { tirs: serie(25, 10, { x: 7.5, y: 9 }) }), act('r', '2026-01-02T10:00', { sport: 'course', duree: 30, distance: 6 })];
  const moi = mesChiffres(activites, calculerProfil({ mesures: [{ id: 'v', stat: 'vitesse', date: '2026-01-02', valeur: 5.04 }], activites }, '2026-01-05').stats);
  assert.equal(moi.pct3, 40); assert.equal(moi.pctLF, null); assert.equal(moi.vitesseCourse, 12); assert.equal(Math.round(moi.vitesseSprint), 20); assert.equal(moi.points, null);
  const c = comparer({ pct3: 41, vitesseCourse: 21, pctLF: 90 }, moi);
  assert.deepEqual(c.map((x) => [x.id, x.palier]), [['pct3', 41], ['pctLF', null], ['vitesseCourse', 12.5]]);
  assert.equal(comparer({ pct3: 40 }, moi)[0].atteint, true);
});
test('sauvegarde : nouveaux détails gardés et vérifiés', () => {
  const etat = { profil: { pseudo: 'T', modeles: ['curry'], athletes: [{ id: 'p', nom: 'X', chiffres: { points: 5 } }], exercices: [{ id: 'e', nom: 'Y', type: 'corps' }] }, mesures: [],
    activites: [seance('a', '2026-01-01', [{ poids: 60, reps: 8 }]), act('t', '2026-01-02T10:00', { tirs: serie(2, 1, { x: 1, y: 1 }) }), act('m', '2026-01-02T10:00', { match: { points: 1, rebonds: 2, passes: 3 } })] };
  const s = creerSauvegarde(etat);
  assert.deepEqual(lireSauvegarde(JSON.stringify(s)).donnees, { ...etat, trajets: [], spots: [], seances: [], terrains: [] });
  for (const f of [(d) => { d.activites[0].muscu.exercices = null; }, (d) => { d.activites[1].tirs[0].x = 'a'; }, (d) => { d.activites[2].match.points = -1; }, (d) => { d.profil.modeles = [3]; }]) {
    const c = structuredClone(s); f(c.donnees); assert.ok(lireSauvegarde(JSON.stringify(c)).erreur);
  }
});
test('tirs regroupés par position', () => {
  const g = positions([...serie(3, 2, { x: 5, y: 5 }), { x: 5.3, y: 5, ok: true }, { x: 9, y: 5, ok: false }, { lf: true, ok: true }], 0.6);
  assert.deepEqual(g.map((p) => [p.marques, p.tentes]), [[3, 4], [0, 1]]);
});
