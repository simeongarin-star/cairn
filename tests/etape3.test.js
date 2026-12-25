import test from 'node:test';
import assert from 'node:assert/strict';
import { distance, montee, simplifier, longueur, depuisMercator, versMercator, profilAltitude } from '../app/js/logique/geo.js';
import { juger, resumer, versTrace, vitesseActuelle } from '../app/js/logique/gps.js';
import { lireGpx, ecrireGpx, activiteGpx } from '../app/js/logique/gpx.js';
import { preparer, situer, metresLisibles } from '../app/js/logique/navigation.js';
import { sansCulDeSac, codeVirage, lireBrouter, raccorder, tempsEstime, texteIndication, rayonCorrige } from '../app/js/logique/trajets.js';
import { creerProgramme, joursDeSauts, heureLibre, erreurProgramme, estFaite, numeroJour, seancesRatees, jourDeRattrapage, exercicesPrevus, consigneExercice } from '../app/js/logique/programme.js';
import { records, erreursPrise } from '../app/js/logique/peche.js';
import { creerSauvegarde, lireSauvegarde, fusionner } from '../app/js/logique/sauvegarde.js';
import { SEANCES, OBJECTIFS } from '../app/js/config/programme.js';
import { EXERCICES } from '../app/js/config/exercices.js';
import { jourVersNombre } from '../app/js/logique/dates.js';

const M = 1 / 111195; // un mètre en degrés de latitude
const pos = (m, s, plus = {}) => ({ lat: 45 + m * M, lon: 6, alt: 100, precision: 5, t: s * 1000, seg: 0, ...plus });

test('distances et montées', () => {
  assert.ok(Math.abs(distance([45, 6], [45.01, 6]) - 1112) < 1);
  assert.equal(montee([100, 102, 99, 101, 100]), 0); // tremblement du GPS
  assert.equal(montee([100, 150, 120, 160]), 90);
  const [lat, lon] = depuisMercator(...versMercator([45.9, 6.12]));
  assert.ok(Math.abs(lat - 45.9) < 1e-9 && Math.abs(lon - 6.12) < 1e-9);
});
test('simplifier garde la forme', () => {
  const ligne = Array.from({ length: 500 }, (_, i) => [45 + i * 5 * M, 6]);
  assert.equal(simplifier(ligne).length, 2);
  const coude = [[45, 6], [45.001, 6], [45.001, 6.001]];
  assert.equal(simplifier(coude).length, 3);
  assert.deepEqual(profilAltitude([[[45, 6, 100], [45.01, 6, 200]]], 2).map((p) => Math.round(p.alt)), [100, 150, 200]);
  assert.ok(Math.abs(profilAltitude([[[45, 6, 1], [45.01, 6, 1]], [[46, 6, 1], [46.01, 6, 1]]]).at(-1).km - 2.224) < 0.01); // le trou de la pause ne compte pas
});
test('positions GPS douteuses écartées', () => {
  const a = pos(0, 0);
  assert.equal(juger(null, pos(0, 0, { precision: 80 }), 'course'), 'flou');
  assert.equal(juger(a, pos(2, 1), 'course'), 'immobile');
  assert.equal(juger(a, pos(500, 2), 'velo'), 'saut');
  assert.equal(juger(a, pos(10, 3), 'course'), 'ok');
  assert.equal(juger(a, pos(500, 2, { seg: 1 }), 'velo'), 'ok'); // après une pause
});
test('résumé d’une sortie avec pause', () => {
  const p = [...Array.from({ length: 21 }, (_, i) => pos(i * 10, i * 2)), ...Array.from({ length: 11 }, (_, i) => pos(1000 + i * 10, 600 + i * 2, { seg: 1 }))];
  const r = resumer(p);
  assert.ok(Math.abs(r.distance - 300) < 1, String(r.distance)); // le trajet pendant la pause ne compte pas
  assert.ok(Math.abs(r.vitesseMax - 18) < 0.2);
  assert.equal(versTrace(p).length, 2);
  assert.ok(Math.abs(vitesseActuelle(p, 620000) - 18) < 0.2);
  assert.equal(vitesseActuelle(p, 700000), 0);
});
test('GPX : aller-retour, fichiers abîmés', () => {
  const traces = [[[45, 6, 100, 0], [45.01, 6, 120, 600]], [[45.02, 6, null, 900], [45.03, 6, null, 1500]]];
  const g = lireGpx(ecrireGpx('Tour <du> "lac" & co', traces, Date.UTC(2026, 0, 1, 10)));
  assert.equal(g.nom, 'Tour <du> "lac" & co');
  assert.deepEqual(g.segments, traces);
  assert.equal(g.debut, Date.UTC(2026, 0, 1, 10));
  const a = activiteGpx(g, 'velo');
  assert.equal(a.secondes, 1200); assert.equal(a.duree, 20); assert.ok(Math.abs(a.distance - 2.22) < 0.02);
  assert.equal(lireGpx(ecrireGpx('x', [traces[0].map((p) => p.slice(0, 3))])).debut, null);
  assert.ok(lireGpx('bonjour').erreur);
  assert.ok(lireGpx('<gpx><trk><trkseg><trkpt lat="999" lon="6"/></trkseg></trk></gpx>').erreur);
});
// Un carré de 1 km de côté, parcouru en boucle.
const d = 1000 * M, e = d / Math.cos(Math.PI / 4);
const carre = { sport: 'velo', points: [[45, 6, 0], [45 + d, 6, 0], [45 + d, 6 + e, 0], [45, 6 + e, 0], [45, 6, 0]], indications: [{ i: 1, code: 5 }, { i: 2, code: 5 }, { i: 3, code: 5 }] };
test('navigation', () => {
  const prep = preparer(carre);
  let s = situer(prep, [45 + 100 * M, 6]);
  assert.equal(s.i, 0); assert.ok(Math.abs(s.fait - 100) < 2); assert.ok(Math.abs(s.prochaine.dans - 900) < 3); assert.equal(s.arrive, false);
  assert.equal(situer(prep, [45, 6]).arrive, false); // au départ d'une boucle, on n'est pas déjà arrivé
  s = situer(prep, [45 + d, 6 + e / 2], 0);
  assert.equal(s.i, 1); assert.equal(s.hors, false);
  assert.equal(situer(prep, [45 + d / 2, 6 + e / 2], 1).hors, true);
  assert.equal(situer(prep, [45, 6 + e * 0.01], 3).arrive, true);
  assert.equal(metresLisibles(1234), '1,2 km'); assert.equal(metresLisibles(87), '90 m');
});
test('rejoindre un trajet garde les bonnes indications', () => {
  const r = raccorder({ points: [[45, 6.001, 0], [45, 6.002, 0], carre.points[2]], indications: [{ i: 1, code: 2 }] }, carre, 2);
  assert.equal(r.points.length, 5);
  assert.deepEqual(r.indications.map((x) => x.i), [1, 3]);
  assert.deepEqual(r.points[3], carre.points[3]);
});
test('culs-de-sac retirés des boucles', () => {
  const tour = Array.from({ length: 12 }, (_, i) => [45 + Math.sin(i / 2) * 0.01, 6 + Math.cos(i / 2) * 0.01, 100]);
  const bout = [[45.012, 5.99, 100], [45.013, 5.99, 100]];
  const points = [...tour.slice(0, 6), bout[0], bout[1], bout[1], bout[0], tour[5], ...tour.slice(6)];
  const t = sansCulDeSac({ points, distance: longueur(points) / 1000, denivele: 0, indications: [{ i: 2, code: 2, sortie: 0 }, { i: 5, code: 5, sortie: 0 }, { i: 7, code: 15, sortie: 0 }, { i: 13, code: 3, sortie: 0 }] });
  assert.deepEqual(t.points, tour);
  assert.equal(t.indications[0].i, 2); assert.equal(t.indications.at(-1).i, 8);
  assert.ok(!t.indications.some((x) => x.code === 15));
  assert.equal(codeVirage([45, 6], [45.01, 6], [45.01, 6.01]), 5); assert.equal(codeVirage([45, 6], [45.01, 6], [45.01, 5.99]), 2);
  assert.equal(codeVirage([45, 6], [45.01, 6], [45.02, 6]), 1);
});
test('BRouter et temps estimé', () => {
  const t = lireBrouter({ features: [{ geometry: { coordinates: [[6, 45, 100.4], [6, 45.01, 120]] }, properties: { 'track-length': '1112', 'filtered ascend': '20', voicehints: [[1, 13, 2, 50, 90], [9, 2, 0, 0, 0]] } }] });
  assert.deepEqual(t.points[0], [45, 6, 100]); assert.equal(t.distance, 1.112); assert.equal(t.denivele, 20); assert.equal(t.indications.length, 1);
  assert.match(texteIndication(t.indications[0]), /rond-point.*2e sortie/);
  assert.throws(() => lireBrouter({}));
  assert.equal(tempsEstime({ sport: 'velo', distance: 18, denivele: 0 }, []).minutes, 60);
  const sorties = [1, 2, 3].map((i) => ({ sport: 'velo', debut: `2026-01-0${i}T10:00`, distance: 24, duree: 60 }));
  assert.deepEqual(tempsEstime({ sport: 'velo', distance: 24, denivele: 0 }, sorties), { minutes: 60, perso: true });
  assert.equal(rayonCorrige(1000, 10, 20), 500);
});
test('programme : repos, 48 h entre les sauts, semaine légère', () => {
  const base = { semaines: 8, lieu: 'salle', douleur: false, debut: '2026-12-28' };
  const toutes = Array.from({ length: 126 }, (_, i) => i + 1).map((n) => [0, 1, 2, 3, 4, 5, 6].filter((j) => n & (1 << j)));
  for (const jours of toutes) for (const { id: objectif } of OBJECTIFS) for (const lieu of ['salle', 'maison']) {
    const { seances } = creerProgramme({ ...base, objectif, jours, lieu });
    assert.equal(seances.length, jours.length * 8);
    const sauts = seances.filter((s) => ['Sauts et force', 'Sauts avec élan'].includes(s.titre)).map((s) => jourVersNombre(s.date)).sort((a, b) => a - b);
    for (let i = 1; i < sauts.length; i++) assert.ok(sauts[i] - sauts[i - 1] >= 2, `${objectif} ${jours}`);
    for (const s of seances) {
      assert.equal(s.allegee, s.semaine % 4 === 0);
      if (s.semaine < 7 || s.allegee) assert.ok(!s.etapes.some((x) => /contrebas/.test(x)));
      for (const x of s.exercices ?? []) assert.ok(EXERCICES.some((y) => y.id === x), x);
    }
  }
  const mal = creerProgramme({ ...base, objectif: 'detente', jours: [0, 2, 4], douleur: true }).seances;
  assert.ok(mal.every((s) => ['Haut du corps', 'Vélo tranquille'].includes(s.titre)));
  assert.ok(erreurProgramme({ jours: [0, 1, 2, 3, 4, 5, 6], debut: '2026-12-28' }, '2026-12-24'));
  assert.deepEqual(joursDeSauts([0, 1, 3, 4], [0]), [1, 4]);
  assert.equal(numeroJour('2026-12-28'), 0);
  assert.ok(Object.values(SEANCES).every((s) => s.toujours || (s.salle && s.maison)));
});
test('emploi du temps respecté', () => {
  const cours = [{ jour: 0, type: 'cours', debut: '08:00', fin: '17:00' }, { jour: 1, type: 'club', debut: '17:30', fin: '21:00' }];
  assert.equal(heureLibre(cours, 0, 60), '17:30');
  assert.equal(heureLibre(cours, 1, 60), null);
  assert.equal(heureLibre(cours, 0, 60, true), '10:00'); // en vacances, les cours ne comptent plus
  const p = creerProgramme({ objectif: 'forme', jours: [0], semaines: 8, lieu: 'salle', debut: '2026-12-28', vacances: ['2026-12-28'] }, cours).seances;
  assert.deepEqual([p[0].heure, p[1].heure], ['10:00', '17:30']); // vacances la 1re semaine seulement
  assert.equal(estFaite({ sport: 'muscu', date: '2026-01-01' }, [{ sport: 'muscu', debut: '2026-01-01T18:00' }]), true);
});
test('pêche', () => {
  const r = records([{ id: 'a', debut: '2026-01-01T10:00', peche: { prises: [{ espece: 'Perche', taille: 20 }, { espece: 'perche ', taille: 31, poids: 0.4 }] } }]);
  assert.equal(r.length, 1); assert.equal(r[0].taille.valeur, 31); assert.equal(r[0].nombre, 2);
  assert.deepEqual(Object.keys(erreursPrise({ espece: '', taille: -1, poids: null })), ['espece', 'taille']);
});
test('sauvegarde : ancien format, nouveautés, données piégées', () => {
  const ancien = { application: 'rang-s', format: 1, donnees: { profil: null, mesures: [], activites: [] } };
  assert.deepEqual(lireSauvegarde(JSON.stringify(ancien)).donnees.trajets, []);
  const etat = { profil: { id: 'moi', pseudo: 'Test', emploi: [{ id: 'c', jour: 0, nom: 'Cours', debut: '08:00', fin: '17:00', type: 'cours' }] }, mesures: [],
    activites: [{ id: 'a', sport: 'velo', debut: '2026-01-01T10:00', duree: 20, trace: [[[45, 6, 100, 0], [45.1, 6, null, 60]]], secondes: 1200 }, { id: 'p', sport: 'peche', debut: '2026-01-01T10:00', duree: 60, peche: { prises: [{ espece: 'Perche', taille: 20, heure: '07:15' }] } }, { id: 'b', sport: 'basket', debut: '2026-01-02T18:00', duree: 60, terrain: 'te', avec: ['Léo'] }],
    terrains: [{ id: 'te', nom: 'Parc', lat: 45, lon: 6, notes: '', source: '45.0000,6.0000' }],
    trajets: [{ id: 't', nom: 'Lac', sport: 'velo', distance: 2, denivele: null, points: [[45, 6, null], [45.1, 6, null]], indications: [{ i: 1, code: 2, sortie: 0 }] }],
    spots: [{ id: 's', nom: 'Pont', lat: 45, lon: 6, notes: '', eau: 'riviere', acces: 'public', categorie: '1' }], seances: creerProgramme({ objectif: 'detente', jours: [0, 3], semaines: 8, lieu: 'salle', debut: '2026-12-28' }).seances.map((s, i) => ({ ...s, id: `x${i}` })) };
  const lu = lireSauvegarde(JSON.stringify(creerSauvegarde(etat)));
  assert.equal(lu.erreur, undefined); assert.deepEqual(lu.donnees, etat);
  assert.equal(fusionner(etat, lu.donnees).spots.length, 1);
  const abime = structuredClone(etat); abime.trajets[0].indications[0].i = 99;
  assert.ok(lireSauvegarde(JSON.stringify(creerSauvegarde(abime))).erreur);
  for (const casser of [(e) => { e.spots[0].categorie = '3'; }, (e) => { e.spots[0].eau = 'x'; }, (e) => { e.terrains[0].lat = 'x'; }, (e) => { e.activites[2].avec = [4]; }, (e) => { e.activites[1].peche.prises[0].heure = '25:00'; }]) {
    const e = structuredClone(etat); casser(e); assert.ok(lireSauvegarde(JSON.stringify(creerSauvegarde(e))).erreur, String(casser));
  }
  assert.ok(longueur(etat.trajets[0].points) > 11000);
});
test('planning : seule la bonne activité coche la séance', () => {
  const { seances } = creerProgramme({ objectif: 'detente', jours: [0, 2, 3, 5], semaines: 8, lieu: 'salle', debut: '2026-12-28' });
  const de = (genre) => ({ ...seances.find((s) => s.genre === genre), id: genre });
  const a = (s, plus) => [{ id: 'a', sport: s.sport, debut: `${s.date}T18:00`, duree: 60, ...plus }];
  const [dunk, shoot, force] = ['dunk', 'shoot', 'force'].map(de), match = { points: 1, rebonds: 0, passes: 0 };
  assert.equal(estFaite(dunk, a(dunk, { match })), false); assert.equal(estFaite(dunk, a(dunk, { tirs: [] })), false); assert.equal(estFaite(dunk, a(dunk)), true);
  assert.equal(estFaite(shoot, a(shoot, { tirs: [] })), true); assert.equal(estFaite(shoot, a(shoot, { match })), false);
  const { genre: _, ...ancien } = dunk; assert.equal(estFaite(ancien, a(dunk, { match })), false); // programme créé avant cette version
  const muscu = (...l) => ({ muscu: { exercices: l.map((exo) => ({ exo, series: [] })) } });
  assert.equal(estFaite(force, a(force, muscu('squat'))), true); assert.equal(estFaite(force, a(force, muscu('developpe-couche', 'gainage'))), false);
  assert.equal(estFaite(dunk, [{ sport: 'basket', debut: '2027-02-01T10:00', prevue: 'dunk' }]), true); // lancée depuis le planning, faite plus tard
  assert.equal(estFaite(dunk, a(dunk, { prevue: 'autre' })), false);
  assert.equal(estFaite({ id: 'x', sport: 'basket', date: '2026-01-01', titre: 'Match' }, [{ sport: 'basket', debut: '2026-01-01T10:00', match }]), true); // séance ajoutée à la main
});
test('séance ratée : rattrapée sans danger, ou laissée', () => {
  const s = (id, date, genre) => ({ id, date, genre, titre: genre, sport: SEANCES[genre].sport, duree: 60, programme: true });
  const auj = '2026-12-30'; // mercredi
  const rate = s('r', '2026-12-28', 'force'), vieux = s('v', '2026-12-20', 'haut'), laisse = { ...s('l', '2026-12-29', 'haut'), laissee: true };
  assert.deepEqual(seancesRatees([rate, vieux, laisse, s('f', auj, 'haut')], [], auj).map((x) => x.id), ['r']);
  const jour = (seances, plus = {}, h = '08:00') => jourDeRattrapage(rate, { seances: [rate, ...seances], activites: [], ...plus }, auj, h);
  assert.deepEqual(jour([]), { date: auj, heure: '17:00' });
  assert.deepEqual(jour([], {}, '18:10'), { date: auj, heure: '18:15' }); assert.equal(jour([], {}, '21:00').date, '2026-12-31');
  assert.equal(jour([s('d', '2026-12-31', 'dunk')]).date, '2027-01-02'); // 48 h entre deux séances de sauts
  assert.equal(jour([], { emploi: [{ jour: 2, type: 'club', debut: '18:00', fin: '19:00' }] }).date, '2026-12-31'); // pas de gros sauts un jour de club
  const plein = ['2026-12-31', '2027-01-04', '2027-01-07'].map((d, i) => s(`p${i}`, d, 'dunk'));
  assert.equal(jour([...plein, s('h', '2027-01-02', 'haut'), s('i', '2027-01-03', 'haut')]), null);
  const semaine = [1, 3, 4, 5, 6, 7, 8].map((n) => s(`s${n}`, `2027-01-0${n}`, 'haut'));
  for (const x of [jour(semaine)]) assert.ok(!x || !semaine.some((y) => y.date === x.date)); // jamais deux séances le même jour
});
test('consignes : chaque exercice du programme a la sienne', () => {
  for (const objectif of ['detente', 'forme', 'endurance']) for (const lieu of ['salle', 'maison']) {
    for (const s of creerProgramme({ objectif, jours: [0, 1, 2, 3, 4, 5], semaines: 8, lieu, debut: '2026-12-28' }).seances) {
      for (const id of exercicesPrevus(s)) assert.match(consigneExercice(s.etapes, EXERCICES.find((e) => e.id === id).nom) ?? '', /\d × \d/, `${s.titre} ${id}`);
    }
  }
  assert.deepEqual(exercicesPrevus({ exercices: ['squat'], etapes: ['Gainage : 3 × 30 s'] }), ['squat', 'gainage']); // ancien programme
  assert.equal(consigneExercice(['Soulevé barre hexagonale léger et rapide : 3 × 4'], 'Soulevé barre hexagonale'), '3 × 4, léger et rapide');
  assert.equal(consigneExercice(undefined, 'Squat'), null);
});

// ---- circuits de l'IGN et poissons recensés ----
import { relier, lireCircuits, fusionner as fusionnerCircuits, parLongueur, echantillon, poserAltitudes } from '../app/js/logique/circuits.js';
import { lirePoissons } from '../app/js/logique/peche.js';
import { ATHLETES } from '../app/js/config/athletes.js';
import { filtrerAthletes } from '../app/js/logique/modeles.js';

test('un circuit en morceaux est remis bout à bout, et les trous sont comptés', () => {
  const a = [[45, 6], [45, 6.01]], b = [[45.01, 6.01], [45, 6.01]], c = [[45.01, 6.01], [45.01, 6], [45, 6]];
  const r = relier([a, b, c]);
  assert.equal(r.trous, 0);
  assert.deepEqual(r.points[0], r.points.at(-1));
  assert.equal(relier([a, [[45.1, 6.1], [45.1, 6.12]]]).trous, 1);
  assert.deepEqual(relier([[[45, 6]]]), { points: [], trous: 0 });
});
test('lecture des circuits : nom propre, longueur, boucle, et rien d’inutile', () => {
  const f = (nom, coordinates) => ({ properties: { cleabs: nom, toponyme: nom }, geometry: { type: 'MultiLineString', coordinates } });
  const l = lireCircuits([f('tour du lac', [[[6, 45], [6.02, 45], [6.02, 45.02], [6, 45]]]), f('liaison', [[[6, 45], [6.001, 45]]]), f('', [[[6, 45], [7, 45]]]), { properties: {}, geometry: null }]);
  assert.deepEqual(l.map((x) => [x.nom, x.boucle]), [['Tour du lac', true]]);
  assert.ok(l[0].distance > 6 && l[0].distance < 7);
  assert.deepEqual(fusionnerCircuits(l, [{ nom: 'Le Tour du Lac' }, { nom: 'Mont Rond' }]).map((x) => x.nom), ['Tour du lac', 'Mont Rond']);
  assert.deepEqual([parLongueur(l, 'court').length, parLongueur(l, 'long').length, parLongueur(l, '').length], [1, 0, 1]);
});
test('les altitudes manquantes sont complétées entre deux points connus', () => {
  const points = Array.from({ length: 11 }, (_, i) => [45 + i * 0.001, 6]);
  assert.deepEqual([echantillon(points, 2)[0], echantillon(points, 2).at(-1)], [0, 10]);
  assert.deepEqual(poserAltitudes(points, [0, 10], [100, 200]).map((p) => Math.round(p[2])), [100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200]);
});
test('poissons recensés : du plus fréquent au plus rare', () => {
  const x = (nom_commun_taxon, date_operation) => ({ nom_commun_taxon, date_operation });
  assert.deepEqual(lirePoissons([x('Vairon', '2019-06-01'), x('Truite de riviere', '2019-06-01'), x('Truite de riviere', '2021-06-01'), x('Truite de riviere', '2021-06-01'), x('Ecrevisse signal', '2021-06-01')]), { especes: ['Truite de rivière', 'Vairon'], de: '2019', a: '2021' });
  assert.equal(lirePoissons([]), null);
});
test('idoles : identifiants uniques, recherche sans accent, tri par genre et par style', () => {
  assert.equal(new Set(ATHLETES.map((a) => a.id)).size, ATHLETES.length);
  assert.deepEqual(filtrerAthletes(ATHLETES, { texte: 'DONCIC' }).map((a) => a.nom), ['Luka Dončić']);
  for (const nom of ['Vince Carter', 'Michael Jordan']) assert.ok(filtrerAthletes(ATHLETES, { famille: 'dunk', genre: 'homme' }).some((a) => a.nom === nom), nom);
  assert.ok(filtrerAthletes(ATHLETES, { genre: 'femme' }).every((a) => a.infos.includes('femme')));
});

test('la voix annonce chaque kilomètre, tous les 5 à vélo', async () => {
  const { pasAnnonce, texteAnnonce } = await import('../app/js/logique/gps.js');
  assert.deepEqual(['course', 'marche', 'velo'].map(pasAnnonce), [1, 1, 5]);
  assert.equal(texteAnnonce(1, 340000, 'course'), '1 kilomètre en 5 minutes 40. Allure moyenne : 5 minutes 40 au kilomètre.');
  assert.equal(texteAnnonce(2, 24 * 60000, 'marche'), '2 kilomètres en 24 minutes. Moyenne : 5 kilomètres heure.');
  assert.equal(texteAnnonce(20, 3600000, 'velo'), '20 kilomètres en une heure. Moyenne : 20 kilomètres heure.');
});
