// Les fausses stats : ce qui est refusé, ce qui est signalé aux amis, et ce qui ne doit pas gêner quelqu'un d'honnête.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STATS, TOUTES_STATS } from '../app/js/config/seuils.js';
import { mesurer } from '../app/js/logique/mesures.js';
import { calculerProfil } from '../app/js/logique/profil.js';
import { fichePublique, statsPubliques } from '../app/js/logique/partage.js';
import { source, saisieEtonnante, vitesseSixMinutes } from '../app/js/logique/fiabilite.js';
import { mesChiffres } from '../app/js/logique/modeles.js';
import { creerSauvegarde, lireSauvegarde } from '../app/js/logique/sauvegarde.js';
import { fiche, publication } from '../serveur/validation.mjs';

const JOUR = '2026-12-24', stat = (id) => TOUTES_STATS.find((s) => s.id === id);
let n = 0;
const m = (id, valeur, plus = {}) => ({ id: `m${n++}`, stat: id, valeur, date: '2026-12-20', methode: 'directe', details: { valeur }, ...plus });
const profil = (mesures, activites = []) => calculerProfil({ mesures, activites }, JOUR);
const src = (id, mesures, activites = []) => { const c = profil(mesures, activites); return source([...c.stats, ...c.plus].find((s) => s.stat.id === id), activites, JOUR); };
// Une course toute droite au bord du lac d'Annecy, à vitesse constante, un point toutes les 10 secondes.
const course = (kmh, minutes = 20, plus = {}) => ({ id: `c${n++}`, sport: 'course', debut: '2026-12-10T18:00', duree: minutes, distance: (kmh * minutes) / 60,
  trace: [Array.from({ length: minutes * 6 + 1 }, (_, i) => [45.86 + (i * 10 * kmh) / 3.6 / 111195, 6.17, 450, i * 10])], ...plus });

test('les chiffres impossibles sont refusés dès la saisie', () => {
  for (const [id, v] of [['detente', 220], ['detente', 120], ['elan', 130], ['endurance', 26], ['vitesse', 3.2]]) assert.ok(mesurer(stat(id), 'directe', { valeur: v }).erreur, `${id} ${v}`);
  for (const [id, v] of [['detente', 60], ['elan', 72], ['endurance', 15], ['vitesse', 4.4]]) assert.equal(mesurer(stat(id), 'directe', { valeur: v }).valeur, v);
});
test('un chiffre étonnant demande un deuxième appui, un progrès normal non', () => {
  const avant = [m('detente', 50, { date: '2026-12-01' })];
  assert.match(saisieEtonnante(stat('detente'), 62, JOUR, avant), /gros progrès/);
  assert.equal(saisieEtonnante(stat('detente'), 53, JOUR, avant), null);
  assert.equal(saisieEtonnante(stat('detente'), 62, JOUR, [m('detente', 50, { date: '2026-06-01' })]), null, 'six mois plus tard, c’est possible');
  assert.match(saisieEtonnante(stat('detente'), 90, JOUR, []), /caméra/);
  assert.match(saisieEtonnante(stat('vitesse'), 3.9, JOUR, []), /rang S/);
  assert.match(saisieEtonnante(stat('vitesse'), 4.2, JOUR, [m('vitesse', 5, { date: '2026-12-01' })]), /gros progrès/, 'pour un temps, moins c’est mieux');
  assert.equal(saisieEtonnante(stat('vitesse'), 5.4, JOUR, [m('vitesse', 4.5, { date: '2026-12-01' })]), null);
});
test('mesuré, déclaré ou à confirmer', () => {
  assert.equal(src('detente', []), null);
  assert.equal(src('detente', [m('detente', 55)]), 'declare');
  assert.equal(src('detente', [m('detente', 55, { methode: 'filme' })]), 'mesure');
  assert.equal(src('detente', [m('detente', 90)]), 'confirmer');
  assert.equal(src('detente', [m('detente', 80, { methode: 'filme' })]), 'mesure');
  assert.equal(src('detente', [m('detente', 55, { methode: 'toucher', details: { allonge: 230, touche: 285, marge: 7 } })]), 'declare', 'touché du doigt, sans vidéo');
  assert.equal(src('elan', [m('elan', 70, { methode: 'toucher', details: { allonge: 230, touche: 300, marge: 8 } })]), 'mesure');
  assert.equal(src('detente', [m('detente', 45, { date: '2026-12-05' }), m('detente', 60)]), 'confirmer', '15 cm en deux semaines');
  assert.equal(src('shoot', [m('shoot', 90, { methode: 'tirs', details: { marques: 18, tentes: 20 } })]), 'confirmer');
  assert.equal(src('shoot', [m('shoot', 60, { methode: 'tirs', details: { marques: 72, tentes: 120 } })]), 'declare');
  assert.equal(src('force', [m('force', 1.5)]), 'confirmer');
  assert.equal(src('force', [m('force', 1.5), m('force', 1.45, { date: '2026-12-13' })]), 'declare');
});
test('endurance : confirmée par une vraie course au GPS', () => {
  assert.ok(Math.abs(vitesseSixMinutes(course(15).trace) - 15) < 0.1);
  assert.equal(vitesseSixMinutes(course(15, 4).trace), 0, 'moins de 6 minutes');
  assert.equal(vitesseSixMinutes([[[45.86, 6.17, null, null], [45.9, 6.17, null, null]]]), 0, 'trajet sans horaire');
  assert.equal(src('endurance', [m('endurance', 19)]), 'confirmer');
  assert.equal(src('endurance', [m('endurance', 19)], [course(12)]), 'confirmer', 'une course bien plus lente ne prouve rien');
  assert.equal(src('endurance', [m('endurance', 19)], [course(18)]), 'mesure');
  assert.equal(src('endurance', [m('endurance', 19)], [course(18, 20, { sport: 'velo' })]), 'confirmer', 'à vélo, ça ne compte pas');
  assert.equal(src('endurance', [m('endurance', 19)], [course(18, 20, { debut: '2026-05-01T18:00' })]), 'confirmer', 'trop vieux');
});
test('régularité : on voit si les séances sont suivies au GPS', () => {
  const main = Array.from({ length: 28 }, (_, i) => ({ id: `t${i}`, sport: 'basket', debut: `2026-12-${String(Math.max(1, 24 - i)).padStart(2, '0')}T18:00`, duree: 60 }));
  assert.equal(src('regularite', [], main), 'declare');
  assert.equal(src('regularite', [], [course(10)]), 'mesure');
});
test('les amis voient A, pas S, tant que ce n’est pas prouvé', () => {
  const triche = profil([m('detente', 100), m('force', 1.2), m('vitesse', 4.4)]), f = fichePublique(triche, [], JOUR);
  assert.equal(f.scores.detente, 4.5); assert.equal(f.sources.detente, 'confirmer');
  assert.deepEqual(fiche(JSON.parse(JSON.stringify(f))).scores, { ...f.scores });
  const saut = fichePublique(profil([m('detente', 50), m('elan', 95)]), [], JOUR), recu = fiche(JSON.parse(JSON.stringify(saut)));
  assert.equal(saut.scores.elan, 4.5); assert.equal(recu.scores.elan, 4.5); assert.equal(recu.rang, null, 'la détente avec élan ne compte pas dans le rang');
  assert.equal(fichePublique(calculerProfil({ mesures: [m('elan', 70)], activites: [], profil: { coefs: { detente: 0 } } }, JOUR), [], JOUR).scores.elan, null, 'laissée de côté');
  const vrai = fichePublique(profil([m('detente', 80, { methode: 'filme' })]), [], JOUR);
  assert.equal(vrai.scores.detente, 5.5); assert.equal(vrai.sources.detente, 'mesure');
});
test('le serveur ne croit pas un rang S sans preuve, même si l’appli est trafiquée', () => {
  const base = { detente: 5.5, shoot: null, force: null, vitesse: null, endurance: null, regularite: null };
  for (const sources of [undefined, {}, { detente: 'declare' }, { detente: 'confirmer' }]) {
    const f = fiche({ scores: base, sources, niveau: 1, semaine: 0 });
    assert.equal(f.scores.detente, 4.5); assert.equal(f.sources.detente, 'confirmer');
  }
  assert.equal(fiche({ scores: base, sources: { detente: 'mesure' }, niveau: 1, semaine: 0 }).scores.detente, 5.5);
  for (const sources of [{ detente: 'officiel' }, { detente: 1 }, { poids: 'mesure' }, 'mesure', []]) if (!(Array.isArray(sources) && !sources.length)) assert.throws(() => fiche({ scores: base, sources, niveau: 1, semaine: 0 }));
});
test('publications : vitesses de course impossibles refusées, records du monde acceptés', () => {
  const envoyer = (distance, secondes, plus = {}) => publication({ cle: 'x', sport: 'course', titre: 'Course', texte: '', jour: JOUR, stats: { duree: Math.round(secondes / 60), secondes, distance, ...plus }, photos: [] }, JOUR).p.stats;
  for (const [km, s] of [[1.5, 206], [5, 755], [10, 1571], [42.195, 7170]]) assert.ok(envoyer(km, s), `${km} km`);
  for (const [km, s] of [[5, 660], [10, 1380], [42.195, 6600], [100, 18000]]) assert.throws(() => envoyer(km, s), /vitesse/, `${km} km`);
  assert.equal(envoyer(5, 1500, { gps: true }).gps, true); assert.equal(envoyer(5, 1500, { gps: false }).gps, false); assert.equal('gps' in envoyer(5, 1500), false);
  assert.throws(() => envoyer(5, 1500, { gps: 'oui' }));
});
test('publications : « suivi au GPS » seulement si le trajet colle à la distance', () => {
  assert.equal(statsPubliques(course(12)).gps, true);
  assert.equal(statsPubliques({ ...course(12), distance: 10 }).gps, false, 'distance gonflée à la main');
  assert.equal(statsPubliques({ ...course(12), trace: undefined }).gps, false);
  assert.equal('gps' in statsPubliques({ sport: 'basket', duree: 60 }), false);
});
test('détente avec élan : son rang à part, hors du rang global, comparée aux joueurs', () => {
  const sans = profil([m('detente', 50), m('force', 0.9), m('vitesse', 4.6)]), avec = profil([m('detente', 50), m('force', 0.9), m('vitesse', 4.6), m('elan', 91)]);
  assert.equal(avec.global.moyenne, sans.global.moyenne); assert.equal(avec.stats.length, STATS.length);
  const elan = avec.plus.find((s) => s.stat.id === 'elan');
  assert.equal(elan.rang, 'S'); assert.equal(sans.plus[0].rang, null);
  assert.equal(mesChiffres([], [...avec.stats, ...avec.plus]).detente, 91);
  assert.equal(mesChiffres([], [...sans.stats, ...sans.plus]).detente, null, 'on ne compare pas une détente sèche à une détente avec élan');
  for (const r of ['D', 'C', 'B', 'A', 'S']) assert.ok(stat('elan').seuils[r] > stat('detente').seuils[r]);
  assert.equal(lireSauvegarde(JSON.stringify(creerSauvegarde({ profil: null, mesures: [m('elan', 70)], activites: [] }))).donnees.mesures[0].stat, 'elan');
});
