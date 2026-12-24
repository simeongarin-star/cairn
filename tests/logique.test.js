import test from 'node:test';
import assert from 'node:assert/strict';
import { STATS, RANGS } from '../app/js/config/seuils.js';
import { rang, score, manque, rangGlobal } from '../app/js/logique/rangs.js';
import { mesurer } from '../app/js/logique/mesures.js';
import { niveau, xpTotale, xpActivite } from '../app/js/logique/xp.js';
import { periode, debutSemaine, ajouterJours, jourValide, dateHeureValide } from '../app/js/logique/dates.js';
import { bilan, regularite, objectifAtteint, erreursActivite, filtrer } from '../app/js/logique/journal.js';
import { calculerProfil, phraseManque, phraseCalcul, changerCoef, coefDe } from '../app/js/logique/profil.js';
import { creerSauvegarde, lireSauvegarde, fusionner } from '../app/js/logique/sauvegarde.js';
import { fichePublique } from '../app/js/logique/partage.js';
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
  assert.equal(regularite(l, '2026-01-12'), 1); // 3 jours, la moins bonne des 4 semaines oubliée ; la pêche ne compte pas
  assert.equal(regularite(l, '2026-02-02'), 2 / 3); // fenêtre de 28 jours : du 6 janvier au 2 février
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
  assert.deepEqual(lireSauvegarde(JSON.stringify(s)).donnees, { ...etat, trajets: [], spots: [], seances: [], terrains: [] });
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
test('régularité indulgente : semaine ratée et pauses', () => {
  const jours = (...l) => l.map((j) => act(j, `${j}T10:00`));
  // 4 séances par semaine pendant 3 semaines, puis une semaine à zéro : le rang ne bouge pas.
  const l = jours('2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08', '2026-01-12', '2026-01-13', '2026-01-14', '2026-01-15', '2026-01-19', '2026-01-20', '2026-01-21', '2026-01-22');
  assert.equal(regularite(l, '2026-02-01'), 4);
  // Blessé un mois : sans pause le rang tombe, avec pause il reste.
  const pauses = ['2026-01-26', '2026-02-02', '2026-02-09', '2026-02-16'];
  assert.equal(regularite(l, '2026-02-22'), 0); assert.equal(regularite(l, '2026-02-22', pauses), 4);
  assert.equal(regularite(l, '2026-02-22', Array.from({ length: 60 }, (_, i) => ajouterJours('2026-02-16', -7 * i))), 0); // tout en pause : pas de boucle sans fin
  // Mettre en pause une bonne semaine ne fait jamais baisser la note.
  assert.equal(regularite(jours('2026-01-20', '2026-01-21', '2026-01-22'), '2026-01-25', ['2026-01-19']), 1);
  assert.equal(objectifAtteint(l, '2026-02-22', 4, pauses).serie, 3); assert.equal(objectifAtteint(l, '2026-02-22', 4).serie, 0);
});
test('une mauvaise séance ne fait plus tomber le rang', () => {
  const tirs = (j, marques, tentes = 60) => ({ id: j, stat: 'shoot', date: j, valeur: (100 * marques) / tentes, methode: 'tirs', details: { marques, tentes } });
  const shoot = (mesures) => calculerProfil({ mesures, activites: [] }, '2026-02-01').stats.find((s) => s.stat.id === 'shoot');
  const bonnes = ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04', '2026-01-05'].map((j) => tirs(j, 30));
  assert.equal(shoot(bonnes).rang, 'A');
  const s = shoot([...bonnes, tirs('2026-01-06', 9)]); // une séance à 15 %
  assert.equal(s.valeur, 43); assert.equal(s.rang, 'B'); assert.equal(phraseCalcul(s), 'Moyenne de tes 5 dernières séances');
  assert.equal(shoot([tirs('2026-01-06', 9)]).rang, 'E'); assert.equal(phraseCalcul(shoot([tirs('2026-01-06', 9)])), null);
  const force = calculerProfil({ activites: [], mesures: [1, 0.95, 0.6].map((valeur, i) => ({ id: String(i), stat: 'force', date: `2026-01-0${i + 1}`, valeur })) }, '2026-02-01').stats.find((x) => x.stat.id === 'force');
  assert.equal(force.valeur, 1); // semaine légère
});
test('coefficients : 2 priorités au plus, une stat jamais mesurée ne compte pas', () => {
  const mesures = [['detente', 60], ['vitesse', 6], ['endurance', 9]].map(([stat, valeur]) => ({ id: stat, stat, valeur, date: '2026-01-01' }));
  const moyenne = (coefs) => calculerProfil({ mesures, activites: [], profil: { coefs } }, '2026-02-01').global.moyenne;
  assert.ok(moyenne({ detente: 2 }) > moyenne({})); assert.ok(moyenne({ vitesse: 2 }) < moyenne({}));
  assert.equal(moyenne({ force: 2 }), moyenne({})); assert.equal(moyenne({ detente: 99 }), moyenne({}));
  const suite = (...l) => l.reduce((c, [id, v]) => changerCoef(c, id, v).coefs, {}), deux = suite(['detente', 2], ['shoot', 2]);
  assert.ok(changerCoef(deux, 'force', 2).erreur); assert.equal(changerCoef(deux, 'detente', 1).coefs.detente, 1);
  assert.ok(changerCoef(suite(['force', 0], ['shoot', 0]), 'vitesse', 0).erreur);
  // « Pas pour moi » : la stat sort du rang et n'est plus montrée aux amis, mais les mesures restent.
  const avec = [...mesures, { id: 'force', stat: 'force', valeur: 0.3, date: '2026-01-01' }];
  const p = calculerProfil({ mesures: avec, activites: [], profil: { coefs: { force: 0 } } }, '2026-02-01');
  assert.equal(p.global.moyenne, moyenne({})); assert.equal(p.remplies, 3); assert.equal(p.stats.find((s) => s.stat.id === 'force').valeur, 0.3);
  assert.equal(fichePublique(p, [], '2026-02-01').scores.force, null);
  assert.equal(coefDe('regularite', { regularite: 2 }), 0.5);
});
