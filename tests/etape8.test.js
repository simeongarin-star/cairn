// Reprise après blessure, météo avant une sortie, bug, souplesse, réussites à la pêche.
import test from 'node:test';
import assert from 'node:assert/strict';
import { situer, enReprise, etatDuJour, seanceReprise, noter, zoneAMenager } from '../app/js/logique/reprise.js';
import { ETAPES } from '../app/js/config/reprise.js';
import { conseil, aDesSauts } from '../app/js/logique/coach.js';
import { SEANCES } from '../app/js/config/programme.js';
import { moments, phraseMoment } from '../app/js/logique/guidee.js';
import { ETIREMENTS, ROUTINES } from '../app/js/config/souplesse.js';
import { etapeSouplesse, exercicesSouplesse } from '../app/js/logique/souplesse.js';
import { lireMeteoSortie, previsionSortie } from '../app/js/logique/meteo-sortie.js';
import { ceQuiMarche, heuresPechees } from '../app/js/logique/reussites.js';
import { lireTelephone, messageBug } from '../app/js/logique/telephone.js';
import { nettoyer, noterSouci, derniersSoucis } from '../app/js/plateforme/soucis.js';
import { creerSauvegarde, lireSauvegarde } from '../app/js/logique/sauvegarde.js';
import { regularite, objectifAtteint } from '../app/js/logique/journal.js';
import { calculerProfil } from '../app/js/logique/profil.js';
import { fichePublique } from '../app/js/logique/partage.js';

const jour = (n) => `2026-06-${String(n).padStart(2, '0')}`, bon = (n) => ({ jour: jour(n), mal: 0, apres: 0 });
const rep = (notes = [], zone = 'cheville') => ({ zone, debut: jour(1), notes });

test('reprise : deux séances sans mal font avancer, le lendemain compte', () => {
  assert.equal(situer(rep()).etape, 0);
  assert.equal(situer(rep([{ jour: jour(1), mal: 0 }])).reussies, 0, 'sans réponse du lendemain, ça ne compte pas encore');
  assert.deepEqual([situer(rep([bon(1)])).reussies, situer(rep([bon(1), bon(3)])).etape], [1, 1]);
  assert.equal(situer(rep([bon(1), { jour: jour(3), mal: 0, apres: 1 }])).etape, 0, 'gonflé le lendemain : on refait');
  assert.equal(situer(rep([bon(1), { jour: jour(3), mal: 0, apres: 1 }, bon(5)])).reussies, 1, 'une gêne remet le compte à zéro');
  const huit = [1, 3, 5, 7, 9, 11, 13, 15].map(bon);
  assert.equal(situer(rep(huit)).finie, true); assert.equal(enReprise(rep(huit)), false); assert.equal(enReprise(rep(huit.slice(1))), true);
  assert.equal(enReprise({ ...rep(), arretee: true }), false); assert.equal(enReprise(null), false); assert.equal(enReprise(rep([], 'inconnue')), false);
});
test('reprise : une vraie douleur fait reculer, demande un médecin et deux jours de repos', () => {
  const r = rep([bon(1), bon(3), { jour: jour(5), mal: 2, apres: 0 }]), s = situer(r);
  assert.deepEqual([s.etape, s.recul, s.medecin], [0, true, true]);
  assert.deepEqual([6, 7, 8].map((n) => etatDuJour(r, null, jour(n))), ['repos', 'repos', 'oui']);
  assert.equal(situer(rep([{ jour: jour(1), mal: 2, apres: 2 }])).etape, 0, 'jamais sous la première étape');
  assert.equal(situer(rep([1, 3, 5].map((n) => ({ jour: jour(n), mal: 1, apres: 0 })))).medecin, true, 'trois gênes de suite : à montrer');
});
test('reprise : une séance par jour, et pas le jour où on a mal', () => {
  const r = rep([{ jour: jour(4), mal: 0 }]);
  assert.equal(etatDuJour(r, null, jour(4)), 'demain'); assert.equal(etatDuJour(r, null, jour(5)), 'repondre');
  const libre = rep([bon(1)]);
  assert.equal(etatDuJour(libre, { douleur: 1, zones: ['cheville'] }, jour(3)), 'mal'); assert.equal(etatDuJour(libre, { douleur: 1, zones: ['epaule'] }, jour(3)), 'oui'); assert.equal(etatDuJour(libre, { douleur: 1 }, jour(3)), 'mal');
  assert.equal(noter(r, { jour: jour(4), mal: 0, apres: 0 }).notes.length, 1);
});
test('reprise : chaque séance se suit au chrono, sans saut avant l’étape des sauts', () => {
  for (const [ou, etapes] of Object.entries(ETAPES)) for (const [i, e] of etapes.entries()) for (const [n, s] of e.seances.entries()) {
    const l = moments(s);
    assert.ok(l.length >= 3, `${ou} ${e.id}`); assert.ok(l.every((m) => m.titre && (m.genre === 'faire' || m.secondes > 0)), e.id);
    const total = l.reduce((t, m) => t + (m.secondes ?? 30), 0) / 60;
    assert.ok(Math.abs(total - e.duree[n]) <= 8, `${ou} ${e.id} ${n} : ${Math.round(total)} min pour ${e.duree[n]}`);
    if (ou === 'bas' && i < 2) assert.doesNotMatch(s.join(' '), /saut|bond/i, e.id);
  }
  const courir = moments(ETAPES.bas[1].seances[0]);
  assert.equal(courir.filter((m) => m.titre === 'En trottinant').length, 6); assert.equal(courir[1].secondes, 60);
  assert.equal(aDesSauts(seanceReprise(rep([1, 3, 5, 7].map(bon)))), true); assert.equal(aDesSauts(seanceReprise(rep())), false);
});
test('coach : pendant une reprise, il ménage la zone et rend les séances peu à peu', () => {
  const forme = { douleur: 0, fatigue: 0, sommeil: 0 }, seances = (genre) => ({ id: 's', date: jour(20), genre, titre: SEANCES[genre].titre, sport: SEANCES[genre].sport, duree: 40, ...(SEANCES[genre].toujours ?? SEANCES[genre].maison)({ series: 3, variante: 0 }) });
  const activites = [{ id: 'c', sport: 'course', debut: `${jour(12)}T10:00`, duree: 30 }]; // il a déjà couru ce mois-ci
  const voir = (genre, reprise, f = forme) => conseil({ forme: f, seance: genre && seances(genre), reprise, activites }, jour(20));
  const etape = (n) => rep(Array.from({ length: n * 2 }, (_, i) => bon(i + 1)));
  assert.equal(voir('dunk', null).nouvelle, null);
  for (const n of [0, 1, 2]) { const c = voir('dunk', etape(n)); assert.ok(c.nouvelle && !aDesSauts(c.nouvelle), `étape ${n}`); assert.match(c.raisons.join(), /tu reprends après une blessure à la cheville/); assert.equal(c.medecin, false); }
  assert.ok(voir('facile', etape(1)).nouvelle, 'pas encore de vraie course'); assert.equal(voir('facile', etape(2)).nouvelle, null, 'la course revient à l’étape des sauts');
  assert.equal(voir('dunk', etape(3)).nouvelle, null, 'dernière étape : plus rien d’interdit'); assert.equal(zoneAMenager(etape(3)), null);
  assert.equal(voir('haut', etape(0)).nouvelle, null, 'le haut du corps ne touche pas la cheville');
  const epaule = rep([], 'epaule');
  assert.equal(voir(null, epaule, { ...forme, douleur: 1 }).repos, true); assert.equal(voir('shoot', epaule).nouvelle?.genre, 'facile');
  assert.equal(voir(null, etape(0), { ...forme, douleur: 2, zones: ['epaule'] }).repos, true);
});
test('sauvegarde : la reprise y va, une abîmée est refusée, les amis ne la voient jamais', () => {
  const lire = (reprise) => lireSauvegarde(JSON.stringify(creerSauvegarde({ profil: { pseudo: 'Test', reprise }, mesures: [], activites: [] })));
  assert.deepEqual(lire(rep([bon(1), { jour: jour(2), mal: 1 }])).donnees.profil.reprise.notes.length, 2);
  for (const r of [{}, rep([], 'coude'), rep([{ jour: 'hier', mal: 0 }]), rep([{ jour: jour(1), mal: 3 }]), { ...rep(), notes: null }, { ...rep(), vu: 'oui' }]) assert.ok(lire(r).erreur, JSON.stringify(r));
  assert.doesNotMatch(JSON.stringify(fichePublique(calculerProfil({ profil: { pseudo: 'Test', reprise: rep([bon(1)]), forme: [{ jour: jour(1), douleur: 2, fatigue: 0, sommeil: 0, zones: ['genou'] }] }, mesures: [], activites: [] }, jour(2)), [], jour(2))), /cheville|genou|reprise|douleur/);
});

test('souplesse : une minute par exercice, et des noms qui se relisent', () => {
  for (const e of ETIREMENTS) assert.doesNotMatch(e.nom, /,| : /);
  for (const r of ROUTINES) for (const minutes of [5, 8]) {
    const l = moments([etapeSouplesse(r.id, minutes)]);
    assert.equal(l.reduce((t, m) => t + m.secondes, 0), minutes * 60, `${r.id} ${minutes}`); assert.equal(l.at(-1).titre, 'Respiration sur le dos');
    assert.ok(l.filter((m) => m.genre === 'chrono' && m !== l.at(-1)).every((m) => m.conseil && m.secondes < 60), 'jamais une minute tenue');
  }
  assert.equal(new Set(exercicesSouplesse('tout', 5).map((e) => e.zone)).size, 4);
  assert.match(phraseMoment(moments([etapeSouplesse('chevilles', 5)])[0]), /^Genou vers le mur, jambe gauche\. Pied à plat/);
});
test('souplesse : quelques étirements ne font pas un jour de sport', () => {
  const a = (douce) => [{ sport: 'autre', debut: '2026-06-03T18:00', duree: 5, ...(douce && { douce }) }];
  assert.equal(objectifAtteint(a(true), '2026-06-03', 3).faits, 0); assert.equal(objectifAtteint(a(false), '2026-06-03', 3).faits, 1); assert.equal(regularite(a(true), '2026-06-03'), null);
});

// Un jour inventé à Annecy : UTC+2, soleil de 6 h à 21 h.
const ciel = (plus = {}) => { const time = Array.from({ length: 48 }, (_, i) => `2026-06-${i < 24 ? '10' : '11'}T${String(i % 24).padStart(2, '0')}:00`); const l = (v) => time.map((_, i) => v[i] ?? 0);
  return lireMeteoSortie({ utc_offset_seconds: 7200, hourly: { time, weather_code: l(plus.code ?? {}), precipitation: l(plus.pluie ?? {}), precipitation_probability: time.map(() => 80), temperature_2m: time.map((_, i) => 10 + (i % 24) / 2) }, daily: { time: ['2026-06-10', '2026-06-11'], sunrise: ['2026-06-10T06:00', '2026-06-11T06:00'], sunset: ['2026-06-10T21:00', '2026-06-11T21:00'] } }); };
const a = (h, m = 0) => Date.UTC(2026, 5, 10, h - 2, m); // l'heure d'Annecy vers l'heure du téléphone
const genres = (p) => p.alertes.map((x) => x.genre);
test('météo de sortie : orage pendant, juste après, ou trop tard pour gêner', () => {
  const m = ciel({ code: { 17: 95 } }); // l'heure 17 h parle de 16 h à 17 h
  assert.match(previsionSortie(m, 180, a(14)).alertes[0].titre, /^Orage possible vers 16 h$/);
  assert.match(previsionSortie(m, 60, a(14)).alertes[0].titre, /vers 16 h, juste après ton retour/);
  assert.deepEqual(genres(previsionSortie(m, 30, a(10))), []); assert.deepEqual(genres(previsionSortie(m, 60, a(18))), []);
  assert.match(previsionSortie(m, 60, a(16, 30)).alertes[0].titre, /maintenant/);
});
test('météo de sortie : pluie et nuit', () => {
  const m = ciel({ pluie: { 16: 0.8, 17: 5 } });
  assert.match(previsionSortie(m, 60, a(14, 30)).alertes[0].titre, /^Pluie vers 15 h$/); assert.match(previsionSortie(m, 180, a(14)).alertes[0].titre, /^Grosse pluie vers 15 h$/);
  const p = previsionSortie(ciel(), 180, a(19, 15));
  assert.match(p.alertes[0].titre, /Il fera nuit avant ton retour : le soleil se couche à 21 h$/); assert.equal(p.retour, '22 h 15');
  assert.match(previsionSortie(ciel(), 90, a(19, 15)).alertes[0].titre, /juste après ton retour/);
  assert.match(previsionSortie(ciel(), 60, a(5)).alertes[0].titre, /Il fait nuit jusqu’à 6 h/); assert.match(previsionSortie(ciel(), 60, a(23)).alertes[0].titre, /jusqu’à 6 h/);
  assert.deepEqual(genres(previsionSortie(ciel(), 120, a(10)))  , []); assert.equal(previsionSortie(ciel(), 120, a(10)).resume, '16 °C');
});

const sortie = (id, debut, duree, prises, spot = 's1') => ({ id, sport: 'peche', debut, duree, peche: { spot, prises } }), truite = (heure, leurre, taille) => ({ espece: 'Truite', heure, leurre, taille });
test('pêche : ce qui marche se compte par heure passée, sorties vides comprises', () => {
  const l = [sortie('1', '2026-06-01T06:00', 180, [truite('06:30', 'Cuillère', 25), truite('07:10', 'cuillère ', 31), truite('08:00', 'Ver')]), sortie('2', '2026-06-02T13:00', 240, [truite('13:30', 'Ver'), truite('16:00', 'Ver', 20), truite('16:30', 'Cuillère')], 's2'), sortie('3', '2026-06-03T13:00', 240, [], 's2'), sortie('4', '2026-06-04T06:00', 60, [])];
  const spots = [{ id: 's1', nom: 'Pont' }, { id: 's2', nom: 'Étang' }], r = ceQuiMarche(l, { spots });
  assert.deepEqual([r.prises, r.sorties, r.manque], [6, 4, 0]);
  assert.deepEqual(r.leurres.map((x) => [x.nom, x.nombre]), [['Cuillère', 3], ['Ver', 3]]); assert.equal(r.leurres[0].belle, 31);
  assert.deepEqual(r.heures.map((x) => x.nom), ['Tôt le matin', 'L’après-midi']); assert.equal(r.heures[0].valeur, 3 / 4); assert.equal(r.heures[1].valeur, 3 / 8);
  assert.deepEqual(r.spots.map((x) => x.nom), ['Pont', 'Étang']);
  assert.equal(ceQuiMarche(l.slice(0, 1)).manque, 2); assert.equal(ceQuiMarche(l, { espece: 'Carpe' }).prises, 0); assert.deepEqual(ceQuiMarche([]).spots, []);
  assert.deepEqual([heuresPechees(sortie('x', '2026-06-01T21:00', 180, [])).nuit, heuresPechees(sortie('x', '2026-06-01T04:00', 120, [])).nuit], [2, 1]);
});

test('bug : le téléphone est reconnu, et rien de personnel ne passe', () => {
  assert.deepEqual(lireTelephone('Mozilla/5.0 (iPhone; CPU iPhone OS 26_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.4 Mobile/15E148 Safari/604.1'), { systeme: 'iPhone, iOS 26.4', navigateur: 'Safari 26.4' });
  assert.deepEqual(lireTelephone('Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP4A.250105.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36'), { systeme: 'Android 15, Pixel 8', navigateur: 'Chrome 131' });
  assert.equal(lireTelephone('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36').systeme, 'Android 10');
  const sale = nettoyer('Unexpected token in "Lina 45.8992 secret" at https://exemple.fr/a/b.js?jeton=abc 45.89921, 6.12943 a@b.fr');
  assert.doesNotMatch(sale, /Lina|45\.89|6\.129|jeton|exemple|a@b/);
  for (let i = 0; i < 9; i++) noterSouci(new Error(`essai ${i}`));
  assert.equal(derniersSoucis().length, 5);
  const m = messageBug({ texte: ' Ça plante ', ecran: 'Pêche', infos: [['Version', 'abc']], soucis: [] });
  assert.match(m, /^Bug dans Cairn\n\nÇa plante\n\nÉcran : Pêche\nVersion : abc\nErreurs : aucune notée$/);
});
