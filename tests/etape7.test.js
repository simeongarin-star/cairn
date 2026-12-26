// SOS, records, zones de douleur, test des 6 semaines, pêche de l'an prochain.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lirePosition, ageDe, texteSos } from '../app/js/logique/sos.js';
import { tousLesRecords } from '../app/js/logique/records.js';
import { annonceIci } from '../app/js/logique/peche.js';
import { sansZones, suiviZones, toucheMal, zonesDe } from '../app/js/logique/coach.js';
import { lirePoint, signe } from '../app/js/logique/point.js';
import { ZONES_CORPS } from '../app/js/config/coach.js';
import { preparerCle, fermerAvec, lireCoffre, ouvrir, ouvrirAvec } from '../app/js/logique/coffre.js';
import { creerSauvegarde, lireSauvegarde, sansPhotos, rendrePhotos, empreinteDonnees } from '../app/js/logique/sauvegarde.js';

test('SOS : la position se lit à voix haute, et le message contient de quoi venir', () => {
  assert.deepEqual(lirePosition({ lat: 45.89921, lon: 6.12943 }), ['45,89921 Nord', '6,12943 Est']);
  assert.deepEqual(lirePosition({ lat: -45.5, lon: -3.25 }), ['45,50000 Sud', '3,25000 Ouest']);
  const t = texteSos({ lat: 45.89921, lon: 6.12943, precision: 7.6, t: new Date(2026, 11, 25, 15, 4).getTime() });
  assert.match(t, /45\.89921, 6\.12943/); assert.match(t, /8 m près, à 15 h 04/); assert.match(t, /query=45\.89921%2C6\.12943$/);
  assert.equal(ageDe(0, 5000), 'à l’instant'); assert.equal(ageDe(0, 180000), 'il y a 3 minutes');
});
test('records : le meilleur de chaque chose, avec sa date', () => {
  const g = tousLesRecords({ profil: {}, mesures: [{ stat: 'detente', valeur: 48, date: '2026-10-01' }, { stat: 'detente', valeur: 52, date: '2026-11-01' }, { stat: 'detente', valeur: 52, date: '2026-12-01' }, { stat: 'vitesse', valeur: 4.9, date: '2026-10-01' }, { stat: 'vitesse', valeur: 4.6, date: '2026-11-01' }],
    activites: [{ id: 'a', sport: 'basket', debut: '2026-11-02T18:00', duree: 60, match: { points: 12 } }, { id: 'b', sport: 'basket', debut: '2026-11-09T18:00', duree: 60, match: { points: 21 } }] });
  const l = g.flatMap((x) => x.lignes), de = (cle) => l.find((x) => x.cle === cle);
  assert.deepEqual([de('stat-detente').valeur, de('stat-detente').jour], [52, '2026-11-01']); // la première fois
  assert.equal(de('stat-vitesse').valeur, 4.6); // au sprint, le plus petit gagne
  assert.deepEqual([de('points').valeur, de('points').jour], [21, '2026-11-09']);
  assert.deepEqual(tousLesRecords({ profil: {}, mesures: [], activites: [] }).flatMap((x) => x.lignes), []);
});
test('pêche : les nouveautés de l’an prochain ne sortent qu’au bon moment et au bon endroit', () => {
  const l = { annee: 2026, annonce: { annee: 2027, site: 'x', points: [['fades', 'A'], ['mabrut', 'B']] } };
  assert.equal(annonceIci(l, 'fades', '2026-11-30'), null);
  assert.deepEqual(annonceIci(l, 'fades', '2026-12-25').points, ['A']);
  assert.equal(annonceIci(l, 'lac d annecy', '2026-12-25'), null);
  assert.equal(annonceIci({ ...l, annee: 2027 }, 'fades', '2027-03-01'), null); // les vraies règles sont là : l'annonce s'efface
});
test('douleur : seuls les exercices de la zone partent, et rien de ce qui reste ne tire dessus', () => {
  const s = { exercices: ['squat', 'developpe-couche', 'rowing', 'mollets'], etapes: ['Échauffement : 10 min', 'Squat : 3 × 5', 'Développé couché : 3 × 8', 'Rowing : 3 × 8', 'Mollets : 3 × 12'] };
  for (const lieu of ['salle', 'maison']) for (const z of ZONES_CORPS) {
    const r = sansZones(s, [z], lieu);
    if (r) assert.ok(r.exercices.every((e) => !z.evite.includes(e)), `${lieu} ${z.id}`);
  }
  const genou = sansZones(s, zonesDe({ douleur: 1, zones: ['genou'] }), 'salle');
  assert.ok(genou.exercices.includes('developpe-couche') && !genou.exercices.includes('squat'));
  assert.equal(toucheMal({ douleur: 1, zones: ['genou'] }, 'squat'), 'oui');
  assert.equal(toucheMal({ douleur: 1, zones: ['genou'] }, 'developpe-couche'), null);
  assert.equal(toucheMal({ douleur: 1 }, 'developpe-couche'), 'peut-etre'); // zone pas dite : prudence
  assert.deepEqual(zonesDe({ douleur: 0, zones: ['genou'] }), []);
  const suivi = suiviZones([{ jour: '2026-12-24', douleur: 1, zones: ['genou'] }, { jour: '2026-12-25', douleur: 2, zones: ['genou', 'dos'] }], '2026-12-25');
  assert.deepEqual(suivi.map((x) => [x.zone.id, x.fois]), [['genou', 2], ['dos', 1]]);
  assert.deepEqual(suivi[0].notes.slice(-2), [1, 2]);
});
test('test des 6 semaines : le meilleur de chaque semaine de test, comparé au test d’avant', () => {
  const m = (stat, valeur, date) => ({ stat, valeur, date }), points = ['2026-11-01', '2026-12-14'];
  const mesures = [m('detente', 48, '2026-11-01'), m('detente', 49, '2026-11-03'), m('detente', 60, '2026-11-20'), m('detente', 52, '2026-12-15'), m('vitesse', 4.9, '2026-11-02'), m('vitesse', 4.78, '2026-12-14'), m('force', 0.8, '2026-12-15')];
  const p = lirePoint({ points, mesures }, '2026-12-16'), de = (id) => p.lignes.find((l) => l.stat.id === id);
  assert.deepEqual([de('detente').avant, de('detente').apres, de('detente').ecart, de('detente').progres], [49, 52, 3, 1]); // celui du 20 novembre est hors test
  assert.deepEqual([de('vitesse').ecart, de('vitesse').progres], [-0.12, 1]); // moins de secondes : un progrès
  assert.deepEqual([de('force').avant, de('force').ecart, de('shoot').apres], [null, null, null]);
  assert.deepEqual([p.faits, p.enCours, p.reste, p.du, p.prochain], [3, true, 5, false, '2027-01-25']);
  assert.equal(lirePoint({ points, mesures }, '2027-01-24').du, false); assert.equal(lirePoint({ points, mesures }, '2027-01-25').du, true);
  assert.equal(lirePoint({}, '2026-12-16').du, true);
  assert.deepEqual([signe(3), signe(-1), signe(0)], ['+', '−', '']);
});
test('sauvegarde : zones et points gardés, valeurs impossibles refusées', () => {
  const profil = { id: 'moi', prenom: 'Alex', poids: 70, taille: 180, points: ['2026-12-14'], forme: [{ jour: '2026-12-25', douleur: 1, fatigue: 0, sommeil: 0, zones: ['genou'] }] };
  const tour = (p) => lireSauvegarde(JSON.stringify(creerSauvegarde({ profil: p, mesures: [], activites: [] })));
  const r = tour(profil);
  assert.equal(r.erreur, undefined); assert.deepEqual(r.donnees.profil, profil);
  assert.ok(tour({ ...profil, points: ['hier'] }).erreur);
  assert.ok(tour({ ...profil, forme: [{ ...profil.forme[0], zones: [{}] }] }).erreur);
});
test('sauvegarde automatique : compressée puis fermée, avec un iv neuf à chaque fois', async () => {
  const cles = await preparerCle('phrase de test assez longue', undefined, 1000), texte = JSON.stringify({ x: 'Rando au lac '.repeat(5000) });
  const a = await fermerAvec(texte, cles), b = await fermerAvec(texte, cles);
  assert.equal(a.coffre, 2); assert.notEqual(a.iv, b.iv); assert.ok(a.contenu.length < texte.length / 20);
  const lu = lireCoffre(JSON.stringify(a));
  assert.equal((await ouvrirAvec(lu, cles.cle)).texte, texte);
  assert.equal((await ouvrir(lu, 'phrase de test assez longue')).texte, texte); // sur un autre téléphone, avec le mot de passe
  assert.ok((await ouvrir(lu, 'phrase de test assez longuE')).erreur);
  for (const x of [{ coffre: 1 }, { tours: 1001 }, { iv: b.iv }, { contenu: `${a.contenu[0] === 'A' ? 'B' : 'A'}${a.contenu.slice(1)}` }]) assert.ok((await ouvrirAvec({ ...lu, ...x }, cles.cle)).erreur, JSON.stringify(x).slice(0, 40));
  await assert.rejects(globalThis.crypto.subtle.exportKey('raw', cles.cle)); // la clé ne sort pas du navigateur
});
test('sauvegarde automatique : sans photo, et les photos du téléphone ne sont pas perdues au retour', () => {
  const photo = 'data:image/jpeg;base64,AAAA', d = { profil: { id: 'moi', photo, modifieLe: 5 }, mesures: [], trajets: [], spots: [], seances: [], terrains: [],
    activites: [{ id: 'a', sport: 'rando', photos: [photo], modifieLe: 3 }, { id: 'b', sport: 'peche', modifieLe: 4, peche: { prises: [{ espece: 'Perche', photo }, { espece: 'Brochet' }] } }] };
  const parti = sansPhotos(d);
  assert.ok(!JSON.stringify(parti).includes('base64')); assert.ok(JSON.stringify(d).includes('base64')); // l'original n'est pas touché
  assert.deepEqual(rendrePhotos(parti, d), d);
  assert.deepEqual(rendrePhotos(parti, { profil: null, activites: [] }), parti);
  const e = empreinteDonnees(d);
  assert.equal(empreinteDonnees({ ...d }), e);
  assert.notEqual(empreinteDonnees({ ...d, activites: d.activites.slice(1) }), e); assert.notEqual(empreinteDonnees({ ...d, profil: { ...d.profil, modifieLe: 6 } }), e);
});
