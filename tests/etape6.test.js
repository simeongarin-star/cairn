// Haut du corps, sauvegarde fermée, coupe GPS, retour, cartes gardées, corps, matchs, séances guidées, limites de pêche, buts, courbe de tir, même parcours, bilan de l'année.
import test from 'node:test';
import assert from 'node:assert/strict';
import { conseil, grosseSeanceHaut } from '../app/js/logique/coach.js';
import { GESTES } from '../app/js/config/coach.js';
import { EXERCICES } from '../app/js/config/exercices.js';
import { SEANCES } from '../app/js/config/programme.js';
import { fermer, lireCoffre, ouvrir } from '../app/js/logique/coffre.js';
import { coupable, tempsTrace, couper, coupeProposee } from '../app/js/logique/couper.js';
import { preparer, pointDeReprise, demiTour } from '../app/js/logique/navigation.js';
import { tuilesTrajet, tuilesEnTrop, TUILES_MAX } from '../app/js/logique/tuiles.js';
import { noterCorps, serieCorps, allongeVieille, enCm } from '../app/js/logique/corps.js';
import { lireMatch, erreursMatch, resultatMatch, moyennesMatchs, progresTirs } from '../app/js/logique/basket.js';
import { moments, aGuider, phraseMoment, dureeGuidee, regles } from '../app/js/logique/guidee.js';
import { limitesDuJour, avisLimite } from '../app/js/logique/peche.js';
import { REGLES_LOCALES } from '../app/js/config/peche-locale.js';
import { erreursBut, tropRapide, lireBut, butsEnCours } from '../app/js/logique/buts.js';
import { STATS } from '../app/js/config/seuils.js';
import { memeParcours, surCeParcours } from '../app/js/logique/parcours.js';
import { directionBoucle, coteDe, ranger, assembler, sansDetour } from '../app/js/logique/trajets.js';
import { periode } from '../app/js/logique/dates.js';
import { parMois } from '../app/js/logique/journal.js';
import { creerSauvegarde, lireSauvegarde } from '../app/js/logique/sauvegarde.js';
import { statsPubliques } from '../app/js/logique/partage.js';

const stat = (id) => STATS.find((s) => s.id === id);
// Un tracé inventé au bord du lac d'Annecy : une ligne droite vers le nord. 0,00009° de latitude : environ 10 m.
const ligne = (n, { pas = 1, mParPas = 10, lat = 45.89, lon = 6.13, depart = 0 } = {}) => Array.from({ length: n }, (_, i) => [lat + (i * mParPas) / 111195, lon, 450, depart + i * pas]);

test('le haut du corps compte aussi pour le coach', () => {
  const j = '2026-12-24', forme = { douleur: 0, fatigue: 0, sommeil: 0 }, series = Array.from({ length: 4 }, () => ({ poids: 50, reps: 8 }));
  const haut = { id: 'h', sport: 'muscu', debut: '2026-12-23T18:00', duree: 60, muscu: { exercices: [{ exo: 'developpe-couche', series }, { exo: 'rowing', series }] } };
  assert.ok(grosseSeanceHaut(haut));
  assert.equal(grosseSeanceHaut({ ...haut, muscu: { exercices: [{ exo: 'developpe-couche', series: series.slice(0, 3) }] } }), null);
  assert.notEqual(conseil({ forme, activites: [haut] }, j).nouvelle?.genre, 'haut');
});
test('chaque exercice a son conseil de geste', () => {
  for (const e of EXERCICES) assert.match(GESTES[e.id] ?? '', / : ./, e.id);
});
test('sauvegarde avec mot de passe : illisible sans lui, et toute retouche se voit', async () => {
  const contenu = JSON.stringify({ application: 'cairn', secret: 'mon coin' }), ferme = await fermer(contenu, 'motdepasse-essai', 1000), texte = typeof ferme === 'string' ? ferme : JSON.stringify(ferme);
  assert.ok(!texte.includes('mon coin'));
  const c = lireCoffre(texte);
  assert.equal((await ouvrir(c, 'motdepasse-essai')).texte, contenu);
  assert.ok((await ouvrir(c, 'mauvais-mot')).erreur);
  assert.ok((await ouvrir({ ...c, tours: 1001 }, 'motdepasse-essai')).erreur);
  assert.equal(lireCoffre('{"application":"cairn","format":6}'), null);
});
test('couper une sortie : temps, distance et heure de départ suivent', () => {
  const a = { sport: 'course', debut: '2026-06-01T10:00', duree: 10, secondes: 600, distance: 2, denivele: 0, trace: [ligne(601, { mParPas: 10 / 3 })] };
  assert.ok(coupable(a)); assert.equal(tempsTrace(a.trace), 600);
  const b = couper(a, 120, 180);
  assert.equal(b.secondes, 300); assert.equal(b.debut, '2026-06-01T10:02'); assert.ok(Math.abs(b.distance - 1) < 0.02); assert.equal(b.trace[0][0][3], 0);
  assert.equal(couper(a, 300, 290), null);
  // 10 min de course, puis 5 min de voiture à 60 km/h
  const pied = ligne(601, { mParPas: 3 }), fin = pied.at(-1)[0], voiture = ligne(300, { mParPas: 16.7, lat: fin + 0.00015, depart: 601 });
  const p = coupeProposee({ ...a, trace: [[...pied, ...voiture]] });
  assert.equal(p.debut, 0); assert.ok(p.fin >= 240 && p.fin <= 360, String(p.fin));
  assert.deepEqual(coupeProposee(a), { debut: 0, fin: 0 });
});
test('perdu : on rejoint la suite du trajet, et le retour suit le chemin de l’aller', () => {
  const points = ligne(200).map((p) => p.slice(0, 3)), prep = preparer({ points, sport: 'rando' });
  const r = pointDeReprise(prep, [points[100][0], points[100][1] + 0.002], 60);
  assert.ok(r); assert.ok((typeof r === 'number' ? r : r.i) >= 60);
  const d = demiTour([ligne(100)], 'rando'), l = d.points ?? d;
  assert.ok(Math.abs(l[0][0] - ligne(100).at(-1)[0]) < 1e-3); assert.ok(Math.abs(l.at(-1)[0] - 45.89) < 1e-3);
});
test('carte gardée : des carrés le long du trajet, jamais trop', () => {
  const court = tuilesTrajet(ligne(300)), long = tuilesTrajet(ligne(2000, { mParPas: 100 }));
  assert.equal(court.zoom, 16); assert.ok(court.tuiles.length < 100); assert.equal(new Set(court.tuiles).size, court.tuiles.length);
  assert.ok(long.tuiles.length <= TUILES_MAX); assert.ok(long.zoom < 16);
  assert.deepEqual(tuilesEnTrop(ligne(300), [ligne(300)]), []);
  assert.equal(tuilesEnTrop(ligne(300), []).length, court.tuiles.length);
});
test('taille et poids : un relevé par jour, l’ancien gardé, l’allonge à refaire', () => {
  const p = { taille: 178, poids: 65, allonge: 230, modifieLe: new Date(2026, 5, 1, 12).getTime() };
  const n = { ...p, ...noterCorps(p, { taille: 181, poids: 66 }, '2026-12-24') };
  assert.deepEqual(n.corps, [{ date: '2026-06-01', taille: 178, poids: 65 }, { date: '2026-12-24', taille: 181, poids: 66 }]);
  assert.equal(n.allongeTaille, 178); assert.equal(allongeVieille(n), 3);
  assert.equal(noterCorps(n, { taille: 181, poids: 67 }, '2026-12-24').corps.length, 2);
  assert.equal(noterCorps(n, { taille: 181, poids: 66 }, '2026-12-25').corps, undefined);
  assert.deepEqual(serieCorps(n.corps, 'poids').map((x) => x.valeur), [65, 66]);
  assert.equal(allongeVieille({ ...n, allongeTaille: 180 }), 0); assert.equal(enCm(1.8), 180);
});
test('feuille de match : points calculés, incohérences signalées, adversaire jamais envoyé', () => {
  const m = lireMatch({ points: '', rebonds: '5', passes: '3', nous: '60', eux: '55', 'deux-ok': '4', 'deux-total': '9', 'trois-ok': '2', 'trois-total': '6', 'lf-ok': '1', 'lf-total': '2', interceptions: '2', contres: '', adversaire: ' Annecy ' });
  assert.equal(m.points, 15); assert.deepEqual(erreursMatch(m), {}); assert.equal(resultatMatch(m), 'Gagné'); assert.equal(m.adversaire, 'Annecy'); assert.equal(m.contres, undefined);
  assert.ok(erreursMatch({ ...m, points: 12 }).points); assert.ok(erreursMatch({ ...m, deux: [10, 9] })['deux-ok']); assert.ok(erreursMatch({ ...m, eux: undefined }).eux); assert.ok(erreursMatch({ ...m, nous: 10 }).nous);
  assert.deepEqual(erreursMatch({ points: 0, rebonds: 0, passes: 0 }), {});
  const a = { id: 'm', sport: 'basket', debut: '2026-12-01T18:00', duree: 40, match: m }, moy = moyennesMatchs([a, { ...a, match: { points: 5, rebonds: 1, passes: 1 } }]);
  assert.deepEqual(moy.resultats, [1, 0, 0]); assert.equal(moy.interceptions, 2); assert.equal(moy.contres, null); assert.equal(moy.points, 10);
  assert.ok(!JSON.stringify(statsPubliques(a)).includes('Annecy'));
});
test('toutes les séances du programme se guident sans trou', () => {
  for (const [id, s] of Object.entries(SEANCES)) for (const lieu of ['salle', 'maison', 'toujours']) for (const c of [{ series: 3 }, { series: 2, allegee: true, contrebas: true, variante: 1 }]) {
    if (!s[lieu]) continue;
    const l = moments(s[lieu](c).etapes);
    assert.ok(l.length, id); assert.notEqual(l.at(-1).genre, 'repos');
    for (const m of l) { assert.ok(m.titre && phraseMoment(m), id); if (m.genre !== 'faire') assert.ok(m.secondes > 0, `${id} ${m.titre}`); }
  }
  const dunk = SEANCES.dunk.toujours({ series: 3 }).etapes, l = moments(dunk);
  assert.equal(l.slice(0, 5).reduce((t, m) => t + m.secondes, 0), 600); assert.equal(l.filter((m) => m.detail?.startsWith('Essai')).length, 8);
  assert.ok(l.some((m) => m.genre === 'repos' && m.secondes === 120)); assert.deepEqual(regles(dunk), ['Arrête dès que tu sautes moins haut']); assert.ok(dureeGuidee(l) > 25);
  assert.deepEqual(aGuider(SEANCES.shoot.toujours().etapes).map((t) => t.split(' : ')[0]), ['Échauffement 5 min', 'Coordination 5 min']);
  assert.equal(aGuider(SEANCES.force.salle({ series: 3 }).etapes).length, 3);
});
test('pêche : seuls les poissons gardés comptent, et les nombres collent au règlement recopié', () => {
  const { limites, quotas } = REGLES_LOCALES[63], g = (espece, gardee = true) => ({ espece, gardee });
  limites.forEach((l, i) => assert.deepEqual([...quotas[i].matchAll(/\d+/g)].map((x) => Number(x[0])), [l.max, l.dont.max]));
  const jour = [g('Brochet'), g('Brochet'), g('Sandre', false), g('Truite fario'), { espece: 'Perche' }];
  const [truites, carnassiers] = limitesDuJour(limites, jour);
  assert.equal(truites.gardes, 1); assert.equal(carnassiers.gardes, 2); assert.equal(carnassiers.dont.gardes, 2);
  assert.match(avisLimite(limites, jour, 'Brochet'), /brochets : 2/); assert.equal(avisLimite(limites, jour, 'Sandre'), null); assert.equal(avisLimite(limites, jour, 'Perche'), null); assert.equal(avisLimite(limites, jour, null), null);
  assert.match(avisLimite(limites, [...jour, g('Sandre')], 'Black-bass'), /3/);
});
test('un but avec une date : avance, retard, trop rapide', () => {
  const d = stat('detente'), but = { id: 'b', stat: 'detente', valeur: 60, date: '2027-06-01', cree: '2026-12-01', depart: 50 };
  assert.equal(lireBut(but, d, 50, '2026-12-05').etat, 'bon'); assert.equal(lireBut(but, d, 57, '2027-01-15').etat, 'avance'); assert.equal(lireBut(but, d, 51, '2027-04-01').etat, 'retard');
  assert.equal(lireBut(but, d, 61, '2027-04-01').etat, 'atteint'); assert.equal(lireBut(but, d, 58, '2027-07-01').etat, 'fini'); assert.equal(lireBut(but, d, null, '2027-01-01').etat, 'attente');
  assert.equal(lireBut({ ...but, stat: 'vitesse', valeur: 4.2, depart: 4.6 }, stat('vitesse'), 4.4, '2027-03-02').part.toFixed(1), '0.5');
  assert.deepEqual(erreursBut(d, { valeur: 60, date: '2027-06-01' }, 50, '2026-12-24'), {});
  assert.ok(erreursBut(d, { valeur: 45, date: '2027-06-01' }, 50, '2026-12-24')['but-valeur']); assert.ok(erreursBut(d, { valeur: 60, date: '2026-12-24' }, 50, '2026-12-24')['but-date']); assert.ok(erreursBut(d, { valeur: NaN, date: '' }, null, '2026-12-24')['but-valeur']);
  assert.ok(tropRapide(d, { valeur: 70, date: '2027-01-24' }, 50, '2026-12-24')); assert.ok(!tropRapide(d, { valeur: 55, date: '2027-03-24' }, 50, '2026-12-24'));
  assert.equal(butsEnCours({ profil: { buts: [but] }, mesures: [], activites: [] }, '2026-12-24')[0].etat, 'attente');
});
test('courbe de tir : jamais un point sur moins de 10 tirs', () => {
  const seance = (debut, n, ok, lf = false) => ({ debut, tirs: Array.from({ length: n }, (_, i) => ({ ...(lf ? { lf: true } : { x: 0, y: 1 }), ok: i < ok })) });
  const l = [seance('2026-12-01T10:00', 6, 3), seance('2026-12-02T10:00', 6, 3), seance('2026-12-03T10:00', 10, 8), seance('2026-12-04T10:00', 3, 3), seance('2026-12-05T10:00', 10, 9, true)];
  assert.deepEqual(progresTirs(l), [{ date: '2026-12-02', valeur: 50, tentes: 12 }, { date: '2026-12-03', valeur: 80, tentes: 10 }]);
  assert.equal(progresTirs(l, 'lf').length, 1);
});
test('même parcours : le GPS tremble, mais le sens et le chemin comptent', () => {
  const s = (id, trace, secondes, debut = '2026-12-01T10:00') => ({ id, sport: 'course', debut, duree: 10, secondes, trace: [trace] });
  const base = ligne(300), tremble = base.map((p, i) => [p[0] + (i % 3) * 0.00005, p[1] + (i % 2) * 0.0001, p[2], p[3]]);
  const a = s('a', base, 600), b = s('b', tremble, 580, '2026-12-08T10:00'), envers = s('c', [...base].reverse(), 590), ailleurs = s('d', ligne(300, { lon: 6.1318 }), 500), court = s('e', base.slice(0, 200), 300);
  assert.ok(memeParcours(a, b)); for (const x of [envers, ailleurs, court, { ...b, sport: 'velo' }]) assert.ok(!memeParcours(a, x), x.id);
  const r = surCeParcours(b, [a, b, envers, ailleurs, court]);
  assert.equal(r.rang, 1); assert.equal(r.total, 2); assert.equal(r.avant.id, 'a'); assert.equal(surCeParcours(a, [a]), null);
  // aller-retour : le même chemin des deux côtés ne doit pas tromper
  const allerRetour = [...base, ...[...base].reverse()];
  assert.ok(memeParcours(s('f', allerRetour, 1200), s('g', allerRetour, 1100)));
});
test('bilan de l’année', () => {
  assert.deepEqual(periode('annee', '2026-12-24'), { debut: '2026-01-01', fin: '2026-12-31' }); assert.equal(periode('annee', '2026-12-24', -1).debut, '2025-01-01');
  const m = parMois([{ debut: '2026-03-02T10:00', duree: 30 }, { debut: '2026-03-20T10:00', duree: 45 }, { debut: '2025-03-20T10:00', duree: 45 }], '2026');
  assert.equal(m.length, 12); assert.equal(m[2].duree, 75);
});
test('la sauvegarde garde tout ce qui est nouveau', () => {
  const profil = { pseudo: 'Alex', corps: [{ date: '2026-12-01', taille: 180 }], buts: [{ id: 'b', stat: 'detente', valeur: 60, date: '2027-06-01', cree: '2026-12-01' }], favorites: [{ id: 'f', nom: 'Jambes', exercices: ['squat'] }], allongeTaille: 178, taille: 180, allonge: 230 };
  const activites = [{ id: 'm', sport: 'basket', debut: '2026-12-01T18:00', duree: 40, match: { points: 15, rebonds: 5, passes: 3, nous: 60, eux: 55, deux: [4, 9], adversaire: 'Annecy' } }, { id: 'p', sport: 'peche', debut: '2026-12-02T08:00', duree: 60, peche: { prises: [{ espece: 'Perche', gardee: false }] } }];
  const lue = lireSauvegarde(JSON.stringify(creerSauvegarde({ profil, mesures: [], activites })));
  assert.equal(lue.erreur, undefined); assert.deepEqual(lue.donnees.activites, activites); assert.deepEqual(lue.donnees.profil.buts, profil.buts);
  assert.ok(lireSauvegarde(JSON.stringify(creerSauvegarde({ profil: { ...profil, buts: [{ id: 'b', stat: 'rien', valeur: 1, date: 'x', cree: 'y' }] }, mesures: [], activites }))).erreur);
});

test('boucles : le côté choisi, le tri et la boucle par un point', () => {
  const autour = Array.from({ length: 8 }, (_, i) => directionBoucle('', i));
  assert.equal(new Set(autour).size, 8);
  for (let i = 0; i < 20; i++) { const d = directionBoucle('0', i), ecart = Math.min(d, 360 - d); assert.ok(ecart <= 60, `${d}° n’est pas au nord`); }
  assert.equal(coteDe([[45.9, 6.13], [45.95, 6.13], [45.9, 6.13]]), 'vers le nord');
  assert.equal(coteDe([[45.9, 6.13], [45.9, 6.05], [45.9, 6.13]]), 'vers l’ouest');
  const o = [{ distance: 10, denivele: 200 }, { distance: 20, denivele: 100 }, { distance: 5, denivele: 300 }];
  assert.deepEqual([ranger(o, ''), ranger(o, 'plat'), ranger(o, 'monte')], [[0, 1, 2], [1, 0, 2], [2, 0, 1]]);
  const a = { points: [[45, 6], [45, 6.01], [45, 6.02]], distance: 2, denivele: 10, indications: [{ i: 1, code: 2 }] };
  const b = { points: [[45, 6.02], [45.01, 6.01], [45, 6]], distance: 3, denivele: 5, indications: [{ i: 0, code: 1 }, { i: 1, code: 5 }] };
  const t = assembler(a, b);
  assert.deepEqual([t.points.length, t.distance, t.denivele, t.indications.map((x) => x.i)], [5, 5, 15, [1, 3]]);
  assert.deepEqual(t.points[3], b.points[1]); // le virage reste sur le bon point
  // Un carré avec une impasse : courte, elle saute ; longue, elle reste, car le point voulu est au bout.
  const carre = [...Array(11)].map((_, i) => [45 + i / 1000, 6]).concat([...Array(10)].map((_, i) => [45.01, 6.001 + i / 1000]));
  const avecImpasse = (n) => { const bout = [...Array(n)].map((_, i) => [45.01 + (i + 1) / 1000, 6.01]); return { points: [...carre, ...bout, ...bout.slice(0, -1).reverse(), carre.at(-1), ...[...carre].reverse().slice(1).map(([x, y]) => [x, y - 0.0005])], distance: 4 + n / 5, denivele: 0, indications: [] }; };
  const court = avecImpasse(2), long = avecImpasse(6);
  assert.ok(sansDetour(court, [[45.012, 6.01]]).points.length < court.points.length);
  assert.equal(sansDetour(long, [[45.016, 6.01]]).points.length, long.points.length);
});
