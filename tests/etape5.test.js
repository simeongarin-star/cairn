// Coach et jambes, tailles de poissons, allure, calendrier, séries de muscu, morceaux, kilomètres, photos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { conseil, fabriquer, grosseSeance } from '../app/js/logique/coach.js';
import { reglesIci, tailleLegale, avisTaille } from '../app/js/logique/peche.js';
import { REGLES_LOCALES } from '../app/js/config/peche-locale.js';
import { allure, vitesse } from '../app/js/logique/nombres.js';
import { creerCalendrier, ecartCalendrier, retenirEnvoi } from '../app/js/logique/calendrier.js';
import { prochaineSerie } from '../app/js/logique/muscu.js';
import { morceaux, situerMorceau, titreMorceau, TOUT_FAIT } from '../app/js/logique/morceaux.js';
import { SEANCES } from '../app/js/config/programme.js';
import { tempsParKm, meilleurTemps, recordsCourse, chronoCourt } from '../app/js/logique/kilometres.js';
import { versTrace, resumer } from '../app/js/logique/gps.js';
import { creerSauvegarde, lireSauvegarde } from '../app/js/logique/sauvegarde.js';

test('le coach compte aussi la muscu des jambes et les longues sorties', () => {
  const j = '2026-12-24', forme = { douleur: 0, fatigue: 0, sommeil: 0 }, hier = '2026-12-23T18:00';
  const series = (n) => Array.from({ length: n }, () => ({ poids: 60, reps: 6 }));
  const squat = { sport: 'muscu', debut: hier, duree: 60, muscu: { exercices: [{ exo: 'squat', series: series(5) }] } };
  const course = { sport: 'course', debut: hier, duree: 110, distance: 20 };
  for (const a of [squat, course]) {
    const c = conseil({ forme, activites: [a] }, j);
    assert.equal(c.nouvelle.genre, 'haut'); assert.ok(!c.raisons.includes('jambes reposées')); assert.match(c.raisons[0], /hier/);
  }
  const force = { id: 's', date: j, programme: true, ...fabriquer('force', 'salle', { series: 3, allegee: false }) };
  assert.equal(conseil({ forme, seance: force, activites: [squat] }, j).nouvelle.genre, 'shoot'); // des sauts étaient prévus
  const longue = { id: 'l', date: j, programme: true, ...fabriquer('longue', 'salle', { series: 3, allegee: false }) };
  assert.equal(conseil({ forme, seance: longue, activites: [squat] }, j).nouvelle.allegee, true);
  assert.deepEqual(conseil({ forme, activites: [{ ...squat, debut: '2026-12-21T18:00' }] }, j).raisons, ['jambes reposées']);
  assert.equal(grosseSeance({ ...course, distance: 5, duree: 30 }), null);
  assert.equal(grosseSeance({ ...squat, muscu: { exercices: [{ exo: 'developpe-couche', series: series(9) }] } }), null);
  assert.equal(grosseSeance({ sport: 'peche', duree: 300 }), null);
});
test('les règles de pêche d’une année passée préviennent dès le 1er janvier', () => {
  const r = (jour) => reglesIci(REGLES_LOCALES[63], { nom: 'la Dore', eau: 'riviere', categorie: '1' }, null, jour).perimees;
  assert.deepEqual([r('2026-12-31'), r('2027-01-01')], [false, true]);
});
test('un poisson trop petit est signalé, avec les doutes', () => {
  const l = REGLES_LOCALES[63], j = '2026-06-01', a = (espece, taille, ou = {}, jour = j) => avisTaille(l, { espece, taille }, { eau: 'riviere', ...ou }, jour);
  assert.match(a('Brochet', 55), /Trop petit.*60 cm/); assert.equal(a('Brochet', 60), null); assert.equal(a('Brochet', null), null);
  assert.match(a('Sandre', 45, { categorie: '2' }), /50 cm/); assert.equal(a('Sandre', 45, { categorie: '1' }), null);
  assert.match(a('Sandre', 45), /en 2e catégorie/); // catégorie inconnue : on le dit
  assert.match(a('Truite fario', 25, { cours: 'Rivière l’Allier', categorie: '1' }), /30 cm/);
  assert.match(a('Truite fario', 25, { cours: 'la Dore', categorie: '1' }), /Attention.*23 à 30/);
  assert.match(a('Truite fario', 19, { cours: 'la Credogne', categorie: '1' }), /20 cm/); assert.equal(a('Truite fario', 21, { cours: 'la Credogne', categorie: '1' }), null);
  assert.match(a('Truite arc-en-ciel', 15), /Trop petit/); assert.match(a('Ombre', 30), /35 cm/);
  assert.equal(a('Gardon', 5), null); assert.equal(a('', 5), null); assert.equal(a('Brochet', 20, { eau: 'mer' }), null); assert.equal(avisTaille(undefined, { espece: 'Brochet', taille: 5 }), null);
  assert.match(a('Brochet', 55, {}, '2027-01-02'), /date de 2026/); assert.match(a('Brochet', 55, { eau: 'etang' }), /panneau/);
  for (const d of Object.values(REGLES_LOCALES)) for (const t of ['Brochet', 'Sandre', 'Black-bass', 'Ombre', 'Truite fario']) assert.ok(tailleLegale(d, t).min >= 15, t);
});
test('la course se lit en minutes par kilomètre', () => {
  assert.equal(allure(10.8), '5:33\u00a0/km'); assert.equal(allure(12), '5:00\u00a0/km'); assert.equal(allure(0), '–'); assert.equal(allure(1.2), '–');
  assert.equal(vitesse(10.8, 'velo'), '10,8\u00a0km/h'); assert.equal(vitesse(12, 'course'), '5:00\u00a0/km');
});
test('Cairn sait quand le calendrier envoyé ne correspond plus', () => {
  const s = (id, date, x = {}) => ({ id, date, heure: '18:00', duree: 60, titre: 'Footing', ...x }), faites = new Set();
  const plan = [s('a', '2026-12-26'), s('b', '2026-12-28'), s('c', '2026-12-30')], envoi = JSON.parse(JSON.stringify(retenirEnvoi(plan, '2026-12-25')));
  const e = (l, jour = '2026-12-26') => ecartCalendrier(envoi, l, (x) => faites.has(x.id), jour);
  assert.equal(e(plan), null); assert.equal(e(plan, '2027-01-05'), null); assert.equal(ecartCalendrier(null, plan, () => false, '2026-12-26'), null);
  assert.deepEqual(e([s('a', '2026-12-26', { heure: '19:00' }), s('b', '2026-12-29'), s('d', '2026-12-31')]), { ajoutees: 1, modifiees: 2, enlevees: 1 });
  assert.deepEqual(e([s('a', '2026-12-29'), plan[1], plan[2]], '2026-12-27'), { ajoutees: 0, modifiees: 1, enlevees: 0 }); // ratée puis déplacée
  assert.equal(e(plan.slice(1), '2026-12-27'), null); // le passé n'intéresse plus personne
  assert.deepEqual(e([{ ...plan[0], laissee: true }, plan[1], plan[2]]), { ajoutees: 0, modifiees: 0, enlevees: 1 });
  faites.add('a'); assert.equal(e([s('a', '2026-12-26', { duree: 30 }), plan[1], plan[2]]), null);
});
test('le calendrier est un fichier correct, avec rappel', () => {
  const maintenant = new Date('2026-12-24T10:00:00Z');
  const s = { id: 'abc', date: '2026-12-31', heure: '23:30', titre: 'Sauts, force ; jambes', duree: 60, etapes: ['Échauffement : 8 min à vélo, corde ou course légère, puis montées de genoux et sauts faciles'] };
  const t = creerCalendrier([s, { id: 'x', date: '2026-12-31', titre: 'Course', duree: 30 }], { rappel: '30', maintenant });
  assert.ok(t.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n') && t.endsWith('END:VCALENDAR\r\n'));
  assert.ok(t.includes('DTSTART:20261231T233000\r\nDTEND:20270101T003000')); assert.ok(t.includes('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101'));
  assert.ok(t.includes('SUMMARY:Sauts\\, force \\; jambes')); assert.ok(t.includes('TRIGGER:-PT30M')); assert.ok(t.includes('TRIGGER:PT9H')); assert.ok(t.includes('DTSTAMP:20261224T100000Z'));
  for (const l of t.split('\r\n')) assert.ok(new TextEncoder().encode(l).length <= 75, l);
  assert.ok(t.replaceAll('\r\n ', '').includes('montées de genoux et sauts faciles'));
  assert.equal(creerCalendrier([s], { rappel: '', maintenant }).includes('VALARM'), false);
  const piege = creerCalendrier([{ ...s, titre: 'x\r\nEND:VEVENT' }], { maintenant }); assert.equal(piege.split('\r\n').filter((l) => l === 'END:VEVENT').length, 1); // un titre ne casse pas le fichier
});
test('la prochaine série monte doucement, et jamais un jour de fatigue', () => {
  const dc = { type: 'charge' }, jour = '2026-12-24', d = (series, date = '2026-12-20') => ({ date, series }), s = (poids, ...reps) => reps.map((r) => ({ poids, reps: r }));
  const p = (derniere, plus = {}, exo = dc) => prochaineSerie(exo, derniere, { jour, ...plus })?.serie;
  assert.equal(p(null), undefined);
  assert.deepEqual(p(d(s(60, 6, 6, 6)), { consigne: '3 × 6, garde 2 répétitions' }), { poids: 62.5, reps: 6 });
  assert.deepEqual(p(d(s(60, 6, 6, 4)), { consigne: '3 × 6' }), { poids: 60, reps: 6 });
  assert.deepEqual(p(d(s(60, 6, 6, 6)), { consigne: '3 × 6', doux: true }), { poids: 60, reps: 6 });
  assert.deepEqual(p(d(s(60, 4, 4, 4)), { consigne: '3 × 4, léger et rapide' }), { poids: 60, reps: 4 });
  assert.deepEqual(p(d(s(60, 6, 6), '2026-11-01'), { consigne: '3 × 6' }), { poids: 52.5, reps: 6 });
  assert.ok(p(d(s(80, 5, 5)), { consigne: '3 × 10' }).poids < 80);
  assert.deepEqual(p(d([...s(40, 10), ...s(60, 8, 8)])), { poids: 60, reps: 9 }); // l'échauffement ne compte pas
  assert.deepEqual(p(d(s(10, 10, 10))), { poids: 11, reps: 8 }); assert.deepEqual(p(d(s(60, 10))), { poids: 60, reps: 11 });
  assert.deepEqual(p(d(s(0, 8, 7)), {}, { type: 'corps' }), { poids: 0, reps: 8 });
  assert.deepEqual(p(d([{ poids: 0, secondes: 30 }]), {}, { type: 'temps' }), { poids: 0, secondes: 35 });
  assert.deepEqual(p(d([{ poids: 0, secondes: 60 }]), {}, { type: 'temps' }), { poids: 0, secondes: 60 });
  for (let poids = 2; poids <= 200; poids += 7) for (let reps = 1; reps <= 15; reps++) for (const consigne of ['', '3 × 5', '3 × 12']) for (const doux of [true, false]) {
    const x = p(d(s(poids, reps, reps)), { consigne, doux }); assert.ok(x.poids > 0 && x.poids <= poids + 2.5 && x.reps >= 1 && Number.isInteger(x.reps)); if (doux) assert.ok(x.poids <= poids);
  }
});
test('la course par morceaux devient un chrono', () => {
  const l = morceaux(SEANCES.rythme.toujours({}).etapes);
  assert.deepEqual(l, morceaux(TOUT_FAIT)); assert.equal(l.length, 18); assert.equal(l.reduce((t, m) => t + m.secondes, 0), 31 * 60);
  assert.equal(morceaux(SEANCES.facile.toujours({}).etapes), null); assert.equal(morceaux(undefined), null);
  assert.deepEqual([situerMorceau(l, 0).i, situerMorceau(l, 599999).reste, situerMorceau(l, 600000).i], [0, 1, 1]);
  assert.equal(titreMorceau(situerMorceau(l, 600000).morceau), 'Vite · 1 sur 8'); assert.equal(titreMorceau(situerMorceau(l, 660000).morceau), 'En trottinant · 1 sur 8');
  assert.deepEqual(situerMorceau(l, 31 * 60000), { fini: true });
});
// Une sortie plein nord : vitesses en m/s, une position par seconde.
const courir = (morceauxDe, { bruit = 0, seg = 0, t0 = 0, m0 = 0 } = {}) => {
  const points = []; let m = m0, t = t0, n = 7;
  const alea = () => { n = (n * 16807) % 2147483647; return (n / 2147483647 - 0.5) * bruit; };
  for (const [secondes, v] of morceauxDe) for (let i = 0; i < secondes; i++) { points.push({ lat: 45.9 + m / 111195, lon: 6.1 + alea() / 77000, alt: 450, t: t * 1000, seg }); m += v; t++; }
  return points;
};
test('le temps de chaque kilomètre et les records', () => {
  const a = { sport: 'course', trace: [courir([[1301, 4]]).filter((_, i) => i % 10 === 0).map((p) => [p.lat, p.lon, 450, p.t / 1000])] };
  const l = tempsParKm(a); assert.equal(l.length, 6); assert.deepEqual(l.slice(0, 5).map((x) => Math.round(x.secondes)), [250, 250, 250, 250, 250]); assert.ok(Math.abs(l[5].metres - 200) < 2);
  assert.equal(Math.round(meilleurTemps(a, 1)), 250); assert.equal(Math.round(meilleurTemps(a, 5)), 1250); assert.equal(meilleurTemps(a, 6), null);
  // Lent, vite, lent : le record est au milieu, même à cheval sur deux kilomètres.
  const b = { sport: 'course', trace: [courir([[250, 3], [250, 5], [250, 3]]).map((p) => [p.lat, p.lon, 450, p.t / 1000])] };
  assert.ok(Math.abs(meilleurTemps(b, 1) - 200) < 1); assert.ok(tempsParKm(b)[0].secondes > 210);
  assert.deepEqual(recordsCourse([a, b, { sport: 'velo', trace: b.trace }]).map((r) => [r.km, Math.round(r.secondes)]), [[1, 200], [5, 1250]]);
  assert.deepEqual(recordsCourse([{ ...b, trace: [courir([[250, 9]]).map((p) => [p.lat, p.lon, 450, p.t / 1000])] }]), []); // à vélo, rangé en course
  assert.deepEqual([tempsParKm({ trace: null }), tempsParKm({ trace: [[[45, 6, 0, null], [45.1, 6, 0, null]]] })], [[], []]); assert.equal(chronoCourt(3725), '1:02:05'); assert.equal(chronoCourt(250.4), '4:10');
});
test('une pause ne compte ni dans les kilomètres ni dans un record', () => {
  const points = [...courir([[200, 4]]), ...courir([[200, 4]], { seg: 1, t0: 1000, m0: 800 })], a = { sport: 'course', trace: versTrace(points), distance: 1.6 };
  assert.ok(Math.abs(tempsParKm(a)[0].secondes - 250) < 3); assert.equal(meilleurTemps(a, 1), null);
});
test('le tracé allégé garde des temps justes', () => {
  const points = courir([[300, 3.2], [60, 4.8], [60, 2.5], [60, 4.8], [60, 2.5], [400, 3.4]], { bruit: 8 }), brut = { trace: [points.map((p) => [p.lat, p.lon, 450, p.t / 1000])] };
  const a = { trace: versTrace(points), distance: resumer(points).distance / 1000 };
  tempsParKm(a).forEach((x, i) => assert.ok(Math.abs(x.secondes - tempsParKm(brut)[i].secondes) <= 8, `${i} : ${x.secondes} au lieu de ${tempsParKm(brut)[i].secondes}`));
  assert.ok(Math.abs(meilleurTemps(a, 1) - meilleurTemps(brut, 1)) <= 8);
});
test('les photos et le spot complété passent dans la sauvegarde', () => {
  const photo = 'data:image/jpeg;base64,AAAA', a = { id: 'a', sport: 'course', debut: '2026-12-24T10:00', duree: 30, photos: [photo] }, spot = { id: 's', nom: 'Lac', lat: 45.9, lon: 6.1, departement: '74', cours: 'le Fier' };
  const lire = (activite) => lireSauvegarde(JSON.stringify(creerSauvegarde({ profil: null, mesures: [], activites: [activite], spots: [spot] })));
  assert.deepEqual(lire(a).donnees.activites[0].photos, [photo]); assert.equal(lire(a).donnees.spots[0].departement, '74');
  assert.ok(lire({ ...a, photos: ['https://exemple.fr/x.jpg'] }).erreur); assert.ok(lire({ ...a, photos: 'x' }).erreur);
});
