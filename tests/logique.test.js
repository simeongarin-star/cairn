import test from 'node:test';
import assert from 'node:assert/strict';
import { STATS, RANGS } from '../app/js/config/seuils.js';
import { rang, score, manque, rangGlobal } from '../app/js/logique/rangs.js';
import { mesurer } from '../app/js/logique/mesures.js';
import { niveau, xpTotale, xpActivite } from '../app/js/logique/xp.js';
import { periode, debutSemaine, jourValide, dateHeureValide } from '../app/js/logique/dates.js';
import { bilan, regularite, erreursActivite, filtrer } from '../app/js/logique/journal.js';
import { calculerProfil, phraseManque } from '../app/js/logique/profil.js';
import { creerSauvegarde, lireSauvegarde, fusionner } from '../app/js/logique/sauvegarde.js';
import { lireNombre, duree } from '../app/js/logique/nombres.js';

const stat = (id) => STATS.find((s) => s.id === id);
const act = (id, debut, plus = {}) => ({ id, sport: 'basket', debut, duree: 60, ...plus });

test('détente : les seuils demandés', () => {
  const cas = [[34.9, 'E'], [35, 'D'], [44, 'D'], [45, 'C'], [55, 'B'], [65, 'A'], [74.9, 'A'], [75, 'S'], [110, 'S']];
  for (const [v, r] of cas) assert.equal(rang(stat('detente'), v), r, `${v} cm`);
});
test('vitesse : un temps plus court donne un meilleur rang', () => {
  assert.equal(rang(stat('vitesse'), 6), 'E');
  assert.equal(rang(stat('vitesse'), 5.5), 'D');
  assert.equal(rang(stat('vitesse'), 3.95), 'S');
  assert.equal(manque(stat('vitesse'), 5.2).rang, 'C');
});
test('chaque stat : seuils ordonnés, score entre 0 et 6 et toujours croissant', () => {
  for (const s of STATS) {
    let avant = -1;
    for (let i = 0; i <= 400; i++) {
      const t = s.sens === 'bas' ? 1 - i / 400 : i / 400;
      const v = s.min + t * (s.max - s.min);
      const sc = score(s, v);
      assert.ok(sc >= 0 && sc <= 6 && sc >= avant, `${s.id} ${v}`);
      assert.equal(RANGS[Math.min(5, Math.floor(sc))], rang(s, v), `${s.id} ${v}`);
      avant = sc;
    }
  }
});
test('ce qu’il manque', () => {
  assert.deepEqual(manque(stat('detente'), 40), { rang: 'C', cible: 45, ecart: 5 });
  assert.equal(manque(stat('detente'), 80), null);
});
test('rang global : à partir de 3 stats', () => {
  assert.equal(rangGlobal([3, 3]), null);
  assert.equal(rangGlobal([1.5, 2.5, 3.5]).rang, 'C');
  assert.equal(rangGlobal([6, 6, 6]).rang, 'S');
  assert.equal(rangGlobal([6, 6, 6]).suivant, null);
  assert.equal(rangGlobal([0, 0, 0]).rang, 'E');
});
test('mesures : force, tirs, demi-Cooper', () => {
  assert.equal(mesurer(stat('force'), 'serie', { charge: 60, reps: 10 }, { poids: 80 }).valeur, 1);
  for (const reps of [1, 2, 13, 5.5]) assert.ok(mesurer(stat('force'), 'serie', { charge: 60, reps }, { poids: 80 }).erreur);
  assert.match(mesurer(stat('force'), 'serie', { charge: 60, reps: 8 }, {}).erreur, /poids/);
  assert.equal(mesurer(stat('shoot'), 'tirs', { marques: 10, tentes: 25 }).valeur, 40);
  assert.ok(mesurer(stat('shoot'), 'tirs', { marques: 26, tentes: 25 }).erreur);
  assert.ok(mesurer(stat('shoot'), 'tirs', { marques: 5, tentes: 10 }).erreur);
  assert.equal(mesurer(stat('endurance'), 'demiCooper', { metres: 1400 }).valeur, 14);
  assert.ok(mesurer(stat('detente'), 'directe', { valeur: null }).erreur);
  assert.ok(mesurer(stat('detente'), 'directe', { valeur: 500 }).erreur);
});
test('niveaux et XP', () => {
  assert.deepEqual(niveau(0), { niveau: 1, acquis: 0, requis: 100 });
  assert.equal(niveau(99).niveau, 1);
  assert.equal(niveau(100).niveau, 2);
  assert.equal(niveau(250).niveau, 3);
  assert.equal(xpActivite(act('a', '2026-01-01T10:00')), 70);
  assert.equal(xpActivite(act('a', '2026-01-01T10:00', { duree: 600 })), 130);
  const m = (id, date, valeur) => ({ id, stat: 'detente', date, valeur });
  assert.equal(xpTotale([], [m('1', '2026-01-05', 46), m('2', '2026-01-06', 40)]), 115);
  assert.equal(xpTotale([], []), 0);
});
test('dates : semaines, mois, changement d’heure', () => {
  assert.equal(debutSemaine('2026-01-01'), '2025-12-29');
  assert.equal(debutSemaine('2026-03-29'), '2026-03-23');
  assert.equal(debutSemaine('2026-03-30'), '2026-03-30');
  assert.deepEqual(periode('semaine', '2026-01-01', -1), { debut: '2025-12-22', fin: '2025-12-28' });
  assert.deepEqual(periode('mois', '2026-01-31', -1), { debut: '2025-12-01', fin: '2025-12-31' });
  assert.deepEqual(periode('mois', '2028-03-31', -1), { debut: '2028-02-01', fin: '2028-02-29' });
  assert.equal(jourValide('2026-02-30'), false);
  assert.equal(dateHeureValide('2026-02-28T24:00'), false);
});
test('bilan, filtres et régularité', () => {
  const l = [act('a', '2026-01-05T10:00'), act('b', '2026-01-05T18:00', { sport: 'velo', distance: 20.5, denivele: 150 }),
    act('c', '2026-01-11T23:59'), act('d', '2026-01-12T00:00'), act('e', '2026-01-06T08:00', { sport: 'peche' })];
  const b = bilan(l, periode('semaine', '2026-01-07'));
  assert.equal(b.nombre, 4); assert.equal(b.duree, 240); assert.equal(b.distance, 20.5);
  assert.equal(b.joursActifs, 3); assert.equal(b.parSport[0].sport.id, 'basket');
  assert.equal(filtrer(l, { sport: 'velo' }).length, 1);
  assert.equal(regularite(l, '2026-01-12'), 3 / 4); // la pêche ne compte pas
  assert.equal(regularite(l, '2026-02-02'), 2 / 4); // fenêtre de 28 jours : du 6 janvier au 2 février
  assert.equal(regularite(l, '2026-06-01'), 0);
  assert.equal(regularite([], '2026-01-12'), null);
});
test('activité : champs vérifiés', () => {
  const t = '2026-01-10T12:00';
  assert.deepEqual(erreursActivite(act('a', '2026-01-10T11:00'), t), {});
  assert.ok(erreursActivite(act('a', '2026-01-10T13:00'), t).debut);
  assert.ok(erreursActivite(act('a', '2026-01-10T11:00', { duree: 0 }), t).duree);
  assert.ok(erreursActivite(act('a', '2026-01-10T11:00', { distance: NaN }), t).distance);
  assert.ok(erreursActivite(act('a', '', { sport: 'x' }), t).sport);
});
test('profil complet et phrases', () => {
  const mesures = [
    { id: '1', stat: 'detente', date: '2026-01-02', valeur: 50 }, { id: '2', stat: 'detente', date: '2026-01-09', valeur: 48 },
    { id: '3', stat: 'vitesse', date: '2026-01-02', valeur: 5.2 }, { id: '4', stat: 'force', date: '2026-01-02', valeur: 0.6 }];
  const p = calculerProfil({ mesures, activites: [] }, '2026-01-12');
  const s = (id) => p.stats.find((x) => x.stat.id === id);
  assert.equal(p.remplies, 3); assert.equal(p.global.rang, 'D');
  assert.equal(s('detente').valeur, 48); assert.equal(s('detente').record, 50); assert.equal(s('vitesse').record, 5.2);
  assert.equal(phraseManque(s('detente')), '7 cm pour le rang B');
  assert.match(phraseManque(s('force'), 80), /Rang C : une série de 8 à 45 kg/); // 56 kg de max → 44,2 → 45
  assert.equal(phraseManque(s('shoot')), 'Pas encore mesurée.');
});
test('sauvegarde : aller-retour exact, fichiers abîmés refusés', () => {
  const etat = { profil: { pseudo: 'Test', taille: 180, poids: 80, photo: null },
    mesures: [{ id: 'm', stat: 'detente', date: '2026-01-02', valeur: 50, details: { valeur: 50 } }],
    activites: [act('a', '2026-01-05T10:00', { notes: '<b>é</b>' })] };
  const s = creerSauvegarde(etat);
  assert.deepEqual(lireSauvegarde(JSON.stringify(s)).donnees, { ...etat, trajets: [], spots: [], seances: [] });
  const casse = (f) => { const c = structuredClone(s); f(c); return lireSauvegarde(JSON.stringify(c)).erreur; };
  assert.ok(lireSauvegarde('pas du json').erreur); assert.ok(lireSauvegarde('null').erreur);
  assert.match(casse((c) => { c.format = 99; }), /plus récente/);
  assert.ok(casse((c) => { c.application = 'autre'; }));
  assert.ok(casse((c) => { c.donnees.activites[0].debut = 'hier'; }));
  assert.ok(casse((c) => { c.donnees.mesures = {}; }));
  assert.ok(casse((c) => { c.donnees.profil.photo = 'https://exemple.fr/x.png'; }));
});
test('fusion : rien n’est perdu, le plus récent gagne', () => {
  const a = { profil: { pseudo: 'Ancien', modifieLe: 1 }, mesures: [], activites: [act('x', '2026-01-01T10:00', { modifieLe: 5 }), act('y', '2026-01-02T10:00')] };
  const b = { profil: { pseudo: 'Neuf', modifieLe: 2 }, mesures: [], activites: [act('x', '2026-01-01T10:00', { modifieLe: 3, duree: 10 }), act('z', '2026-01-03T10:00')] };
  const f = fusionner(a, b);
  assert.equal(f.profil.pseudo, 'Neuf'); assert.equal(f.activites.length, 3);
  assert.equal(f.activites.find((x) => x.id === 'x').duree, 60);
});
test('nombres français', () => {
  assert.equal(lireNombre('12,5'), 12.5); assert.equal(lireNombre(' '), null);
  assert.ok(Number.isNaN(lireNombre('12kg'))); assert.equal(duree(90), '1 h 30'); assert.equal(duree(45), '45 min');
});
