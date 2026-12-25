import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { donneesWidgets, pecheWidget } from '../app/js/logique/widgets.js';
import { SPORTS } from '../app/js/config/sports.js';

const auj = '2026-12-23'; // un mercredi
const etat = {
  profil: { pseudo: 'Alex', poids: 71.5, taille: 180, pauses: [] },
  activites: [{ id: 'a', sport: 'rando', debut: '2026-12-21T10:00', duree: 120, titre: 'Tour secret', notes: 'privé', trace: [[45.9, 6.1]] }, { id: 'b', sport: 'peche', debut: '2026-12-22T10:00', duree: 60 }],
  mesures: [['2026-09-02', 44], ['2026-12-20', 52.04], ['2026-11-01', 48]].map(([date, valeur], i) => ({ id: `m${i}`, stat: 'detente', date, valeur, methode: 'toucher', details: {} })),
  seances: [{ id: 's2', date: '2026-12-26', heure: '09:00', titre: 'Randonnée', sport: 'rando' }, { id: 's1', date: auj, heure: '17:30', titre: 'Haut du corps', sport: 'muscu' }, { id: 's0', date: '2026-12-20', titre: 'Passée', sport: 'muscu' }, { id: 's3', date: auj, titre: 'Laissée', sport: 'muscu', laissee: true }],
};
const d = donneesWidgets(etat, { aujourdhui: auj, objectif: 3, sports: SPORTS });

test('les widgets reçoivent la semaine, les séances à venir et la détente', () => {
  assert.deepEqual([d.semaine.lundi, d.semaine.faits, d.semaine.but], ['2026-12-21', 1, 3]); // la pêche ne compte pas comme un jour actif
  assert.deepEqual(d.semaine.jours.map((j) => j && `${j.s} ${j.e}`), ['rando fait', 'peche fait', 'muscu prevu', null, null, 'rando prevu', null]);
  assert.deepEqual(d.prochaines.map((s) => s.id), ['s1', 's2']);
  assert.deepEqual(d.detente, { points: [44, 48, 52], gain: 8, depuis: 'septembre', rangVise: 'B', vise: '55 cm' });
  assert.equal(d.demarrer.length, 4);
  assert.equal(d.rang.rang, '');
  assert.equal(d.rang.manque, 1);
});
test('les widgets ne reçoivent rien de privé', () => {
  const texte = JSON.stringify(d);
  assert.doesNotMatch(texte, /Alex|71|45\.9|secret|privé/);
  assert.ok(texte.length < 20000);
  assert.doesNotThrow(() => donneesWidgets({ profil: {}, activites: [], mesures: [], seances: [] }, { aujourdhui: auj, objectif: 3, sports: SPORTS }));
});
test('le widget Pêche reçoit des heures et des créneaux, sans le lieu', () => {
  const heures = [], jours = [];
  for (let j = 0; j < 14; j += 1) {
    const jour = `2026-12-${String(12 + j).padStart(2, '0')}`;
    jours.push({ jour, lever: `${jour}T08:10`, coucher: `${jour}T16:50`, moyenne: 6 });
    for (let x = 0; x < 24; x += 1) heures.push({ quand: `${jour}T${String(x).padStart(2, '0')}:00`, air: 6, pluie: 0, risque: 0, code: j === 13 ? 95 : 3, vent: 10, rafales: 15, pression: 1015, nuages: 80 });
  }
  const p = pecheWidget({ heures, jours }, auj);
  assert.deepEqual(p.jours.map((x) => x.date), ['2026-12-23', '2026-12-24', '2026-12-25']);
  assert.ok(p.jours[0].creneaux.length > 0 && p.jours[0].heures.every(([h, n]) => h >= 0 && h < 24 && n >= 0 && n <= 95));
  assert.deepEqual(p.jours[2].creneaux, []); // orage toute la journée
  assert.doesNotMatch(JSON.stringify(p), /lat|lon/);
});
test('chaque champ lu par les widgets Android existe', () => {
  const java = readFileSync(new URL('../outils/android/java/Dessin.java', import.meta.url), 'utf8');
  for (const cle of Object.keys(d)) assert.match(java, new RegExp(`"${cle}"`), cle);
});
