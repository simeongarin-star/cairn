import test from 'node:test';
import assert from 'node:assert/strict';
import { COORDINATION, GENRES_COORDINATION } from '../app/js/config/coordination.js';
import { SEANCES } from '../app/js/config/programme.js';
import { exercicesCoordination, etapeCoordination, estCoordination, momentsCoordination, sansCoordination } from '../app/js/logique/coordination.js';
import { moments } from '../app/js/logique/guidee.js';
import { creerProgramme, genreDe } from '../app/js/logique/programme.js';
import { fabriquer, sansZones, conseil } from '../app/js/logique/coach.js';
import { ZONES_CORPS } from '../app/js/config/coach.js';

test('un exercice par travail et par niveau, relu sans se tromper, une minute chacun', () => {
  assert.equal(new Set(COORDINATION.map((e) => e.nom)).size, COORDINATION.length);
  for (const e of COORDINATION) { assert.ok(!/[,:]/.test(e.nom), e.nom); assert.ok(e.conseil.length > 20 && e.conseil.length < 130, e.nom); }
  for (const pour of Object.keys(GENRES_COORDINATION)) for (const niveau of [1, 2, 3]) {
    const l = exercicesCoordination(pour, niveau);
    assert.ok(l.length === 5 && l.every(Boolean), `${pour} ${niveau}`);
    for (const minutes of [3, 5, 10]) for (const decalage of [0, 4]) {
      const t = etapeCoordination(pour, { niveau, minutes, decalage }), m = momentsCoordination(t);
      assert.ok(estCoordination(t)); assert.equal(m.reduce((s, x) => s + x.secondes, 0), minutes * 60);
      assert.ok(m.every((x) => x.genre === 'repos' || x.conseil), t);
      if (minutes === 3) assert.equal(new Set(t.split(' : ')[1].split(', ')).size, 3);
    }
  }
});
test('au ballon, on ne saute jamais : c’est ce que le coach donne les jours de repos des jambes', () => {
  for (const e of COORDINATION.filter((x) => x.pour === 'basket')) assert.ok(!/saut|bond|corde/i.test(e.nom + e.conseil), e.nom);
});
test('dans le programme : après l’échauffement, plus dur au fil des semaines, plus court les semaines légères', () => {
  const { seances } = creerProgramme({ objectif: 'detente', jours: [0, 2, 4, 5], semaines: 8, lieu: 'salle', douleur: false, debut: '2027-01-04' });
  for (const s of seances) assert.equal(s.etapes.findIndex(estCoordination), ['force', 'dunk', 'shoot'].includes(s.genre) ? 1 : -1, s.titre);
  const de = (n) => seances.find((s) => s.semaine === n && s.genre === 'force').etapes[1];
  assert.match(de(1), /équilibre sur un pied/); assert.match(de(3), /balance sur un pied/); assert.match(de(7), /étoile sur un pied/); assert.match(de(4), /^Coordination 3 min/);
  assert.ok(!creerProgramme({ objectif: 'detente', jours: [0, 2], semaines: 8, lieu: 'salle', douleur: true, debut: '2027-01-04' }).seances.some((s) => s.etapes.some(estCoordination)));
});
test('un programme déjà posé peut la recevoir, sans toucher au reste ni au passé', () => {
  const vieux = (x) => ({ id: 'a', programme: true, date: '2027-01-10', semaine: 3, duree: 60, ...x, etapes: ['Échauffement 10 min : footing', 'Squat : 3 × 6'] });
  const l = [vieux({ genre: 'force' }), vieux({ id: 'b', genre: 'haut' }), vieux({ id: 'c', genre: 'dunk', date: '2027-01-01' }), vieux({ id: 'd', genre: 'shoot', programme: false })];
  const r = sansCoordination(l, '2027-01-05', genreDe, () => false);
  assert.equal(r.length, 1); const [avant, apres] = r[0];
  assert.equal(avant.etapes.length, 2); assert.deepEqual([apres.etapes[0], apres.etapes[2], apres.duree, apres.id], [...avant.etapes, 65, 'a']);
  assert.equal(sansCoordination([apres], '2027-01-05', genreDe, () => false).length, 0);
});
test('mal à la jambe : la coordination part avec les sauts', () => {
  const genou = ZONES_CORPS.find((z) => z.id === 'genou'), force = fabriquer('force', 'salle');
  assert.ok(force.etapes.some(estCoordination)); const x = sansZones(force, [genou], 'salle');
  assert.ok(!x.etapes.some(estCoordination)); assert.ok(x.retirees.includes('Coordination'));
  const seance = { ...fabriquer('ballon'), id: 'z', date: '2027-01-05' };
  for (const zone of ZONES_CORPS) assert.ok(!conseil({ forme: { douleur: 1, fatigue: 0, sommeil: 0, zones: [zone.id] }, seance }, '2027-01-05').nouvelle?.etapes?.some(estCoordination), zone.id);
  assert.ok(moments(SEANCES.appuis.toujours({}).etapes).length > 10);
});
