// Eau potable, quoi emporter, quel jour sortir, grande sortie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sorteEau, serrer, desserrer, leLongDe, plusProches, plusLongSansEau } from '../app/js/logique/eau-potable.js';
import { sac, phraseSac } from '../app/js/logique/sac.js';
import { comparerJours, meilleurJour } from '../app/js/logique/quand.js';
import { paliers, preparerGrande, semainesPour, distancePossible } from '../app/js/logique/grande-sortie.js';
import { GRANDE, RYTHME } from '../app/js/config/grande-sortie.js';
import { ajouterJours, debutSemaine, jourVersNombre } from '../app/js/logique/dates.js';
import { creerProgramme, genreDe, numeroJour } from '../app/js/logique/programme.js';

test('eau : seulement ce qui est noté potable', () => {
  assert.equal(sorteEau({ amenity: 'drinking_water', drinking_water: 'no' }), null);
  assert.equal(sorteEau({ natural: 'spring' }), null);
  assert.notEqual(sorteEau({ amenity: 'drinking_water' }), null);
});
test('eau : le fichier de la France se lit, avec sa licence', () => {
  const j = JSON.parse(readFileSync(new URL('../app/donnees/eau.json', import.meta.url), 'utf8')), l = desserrer(j.points);
  assert.match(j.licence, /OpenStreetMap/);
  assert.ok(l.length > 20000);
  assert.ok(l.every((x) => x.lat > 41 && x.lat < 51.6 && x.lon > -5.6 && x.lon < 9.8 && [0, 1, 2].includes(x.sorte)));
  assert.equal(new Set(l.map((x) => x.cle)).size, l.length);
  const pres = plusProches(l, [45.8992, 6.1294], 3); // Annecy
  assert.equal(pres.length, 3);
  assert.ok(pres[0].metres <= pres[1].metres && pres[0].metres < 2000);
});
test('eau : le long d’un trajet, et le plus long morceau sans rien', () => {
  const trace = Array.from({ length: 101 }, (_, i) => [45.9 + i * 0.001, 6.1, null]), eaux = [{ cle: 'a', lat: 45.95, lon: 6.101, sorte: 0 }, { cle: 'b', lat: 45.95, lon: 6.2, sorte: 0 }], l = leLongDe(eaux, trace, 250);
  assert.deepEqual(l.map((x) => x.cle), ['a']);
  assert.ok(Math.abs(l[0].km - 5.56) < 0.1);
  const t = plusLongSansEau(l, 11.1);
  assert.ok(t.a - t.de > 5.4 && t.a - t.de < 5.7);
});

test('à emporter : de plus en plus de choses quand la sortie s’allonge', () => {
  const noms = (s, m, p) => sac(s, m, p).map((x) => x.nom).join('|');
  assert.doesNotMatch(noms('velo', 30), /casse-croûte|en-cas|réparer/);
  assert.match(noms('velo', 50), /Eau.*Casque.*réparer/s); // 15 km à vélo
  assert.match(noms('velo', 100), /casse-croûte/);
  assert.match(noms('rando', 240), /De quoi vraiment manger.*couche chaude.*trousse/s);
  assert.doesNotMatch(noms('course', 60), /Lampe/);
  assert.match(noms('course', 60, { eau: 0.5, alertes: [{ genre: 'nuit' }] }), /Lampe/);
  assert.match(phraseSac('velo', 100), /d’eau et un casse-croûte/);
  for (const s of ['velo', 'course', 'rando', 'marche']) for (const m of [10, 60, 90, 180, 600]) { const l = sac(s, m); assert.equal(new Set(l.map((x) => x.id)).size, l.length); assert.ok(l.every((x) => x.nom && x.detail)); }
});

const JOUR = 86400000, H = 3600000, LUNDI = '2027-05-03';
const semaineMeteo = (change = () => ({})) => { const d0 = jourVersNombre(LUNDI) * JOUR;
  return { decalage: 2 * H, jours: Array.from({ length: 7 }, (_, i) => ({ lever: d0 + i * JOUR + 6.2 * H, coucher: d0 + i * JOUR + 21 * H })),
    heures: Array.from({ length: 168 }, (_, i) => ({ t: d0 + i * H, pluie: 0, risque: 0, code: 1, air: 17, ressenti: 17, rafales: 15, vent: 8, uv: 3, ...change(Math.floor(i / 24), i % 24) })) }; };
test('quel jour : la pluie fait passer au jour d’après, le cours prend sa place', () => {
  const meteo = semaineMeteo((j) => (j === 0 ? { pluie: 3, risque: 95, code: 63 } : {})), emploi = [0, 1, 2, 3, 4].map((jour) => ({ id: `${jour}`, nom: 'Cours', jour, type: 'cours', debut: '08:00', fin: '17:00' }));
  const l = comparerJours({ meteo, duree: 60, sport: 'velo', emploi }, LUNDI, '07:00');
  assert.equal(l.length, 7);
  assert.ok(l[0].note < l[1].note);
  assert.ok(l.slice(1, 5).every((j) => j.heure >= '17:30'), 'après les cours, avec le temps de rentrer');
  assert.equal(l[5].heure, '08:00');
  assert.equal(meilleurJour(l).date, ajouterJours(LUNDI, 1));
  assert.ok(l[6].loin && !l[1].loin);
  const long = comparerJours({ meteo, duree: 300, sport: 'velo', emploi }, LUNDI, '07:00');
  assert.equal(long[1].heure, null);
  assert.equal(meilleurJour(long).date, ajouterJours(LUNDI, 5));
});
test('quel jour : jamais la nuit, jamais dans le passé, et le club compte', () => {
  const l = comparerJours({ meteo: semaineMeteo(), duree: 120, sport: 'course', emploi: [{ id: 'c', nom: 'Club', jour: 1, type: 'club', debut: '18:00', fin: '20:00' }] }, LUNDI, '14:05');
  assert.ok(l[0].heure >= '14:30' && l[0].heure <= '19:00');
  assert.match(l[1].raisons.join(), /club/);
  assert.match(l[2].raisons.join(), /veille/);
  assert.equal(comparerJours({ meteo: semaineMeteo(), duree: 120, sport: 'course' }, LUNDI, '20:00')[0].heure, null);
  assert.equal(meilleurJour([]), null);
});
test('quel jour : l’orage passe toujours après un jour calme', () => {
  const l = comparerJours({ meteo: semaineMeteo((j) => (j === 2 ? { code: 95, pluie: 4, risque: 90 } : {})), duree: 90, sport: 'rando' }, LUNDI, '07:00');
  assert.equal(l[2].niveau.id, 'evite');
  assert.ok(l.every((j, i) => i === 2 || j.note > l[2].note));
});

test('grande sortie : jamais une hausse plus forte que prévu, une semaine légère sur quatre', () => {
  for (const sport of Object.keys(GRANDE)) for (const base of [0, 4, 10, 30]) for (const cible of [GRANDE[sport].min, GRANDE[sport].cible, GRANDE[sport].max]) for (let n = 1; n <= 30; n += 1) {
    const p = paliers(base, cible, sport, n);
    assert.equal(p.km.length, n);
    let haut = base || GRANDE[sport].depart;
    for (const [i, km] of p.km.entries()) {
      assert.ok(km <= haut * GRANDE[sport].plus + 0.001, `${sport} ${base} ${cible} ${n} : ${haut} → ${km}`);
      if (n > 1 && i === n - 1) assert.ok(km <= haut * 0.6 + 0.5);
      else if ((i + 1) % 4 === 0) assert.ok(km <= haut * 0.75 + 0.5);
      haut = Math.max(haut, km);
      assert.ok(km > 0 && km <= Math.max(cible, base) + 0.5);
    }
    if (p.assez) assert.ok(p.plusLongue >= cible * GRANDE[sport].part - 1);
  }
});
test('grande sortie : si c’est trop tôt, la date et la distance proposées marchent vraiment', () => {
  for (const sport of Object.keys(GRANDE)) for (const km of [GRANDE[sport].cible, GRANDE[sport].max]) for (const base of [0, 8]) {
    const activites = base ? [{ sport, distance: base, duree: 40, debut: `${ajouterJours(LUNDI, -5)}T10:00` }] : [], jour = LUNDI, p = preparerGrande({ sport, km, date: ajouterJours(jour, 15) }, { activites }, jour);
    if (p.assez) continue;
    if (p.besoin !== null) assert.ok(preparerGrande({ sport, km, date: p.dateSure }, { activites }, jour).assez, `${sport} ${km} ${base}`);
    assert.ok(!p.kmSur || preparerGrande({ sport, km: p.kmSur, date: ajouterJours(jour, 15) }, { activites }, jour).assez);
    assert.ok(p.besoin !== null || km === GRANDE[sport].max, `${sport} ${km} : aucune date`);
  }
  assert.ok(semainesPour(0, 60, 'velo') <= 16 && distancePossible(0, 'velo', 0) >= 0);
});
test('grande sortie : elle respecte le club, les jours de repos et les grosses séances', () => {
  const emploi = [...[0, 1, 2, 3, 4].map((jour) => ({ id: `${jour}`, nom: 'Cours', jour, type: 'cours', debut: '08:00', fin: '17:00' })), { id: 'k1', nom: 'Club', jour: 1, type: 'club', debut: '18:00', fin: '20:00' }, { id: 'k2', nom: 'Club', jour: 4, type: 'club', debut: '18:00', fin: '20:00' }];
  for (const objectif of ['detente', 'forme']) for (const jours of [[0, 2, 5], [0, 2, 3, 5], [2, 5, 6]]) {
    let prog;
    try { prog = creerProgramme({ objectif, jours, semaines: 12, lieu: 'salle', douleur: false, debut: LUNDI, vacances: [], habitude: { jours: 4, course: 30 } }, emploi); } catch { continue; }
    const date = ajouterJours(LUNDI, 7 * 10 + 5), p = preparerGrande({ sport: 'velo', km: 50, date }, { seances: prog.seances, emploi, activites: [{ sport: 'velo', distance: 25, duree: 80, debut: `${ajouterJours(LUNDI, -3)}T10:00` }] }, LUNDI);
    assert.ok(p.assez);
    assert.ok(p.retirees.every((s) => s.date === date || ['longue', 'velo', 'facile', 'rythme'].includes(genreDe(s))));
    const apres = [...prog.seances.filter((s) => !p.retirees.includes(s)), ...p.sorties];
    for (const s of p.sorties.slice(0, -1)) {
      assert.ok(![1, 4].includes(numeroJour(s.date)), 'jamais un jour de club');
      assert.equal(apres.filter((x) => x.date === s.date).length, 1, 'une seule séance ce jour-là');
      const semaine = new Set([1, 4, ...apres.filter((x) => debutSemaine(x.date) === debutSemaine(s.date)).map((x) => numeroJour(x.date))]);
      assert.ok(semaine.size <= 6, 'un vrai jour de repos');
    }
    assert.equal(p.sorties.length + p.sansPlace.length, p.semaines + 1);
    assert.ok(new Set(p.sorties.map((s) => s.date)).size === p.sorties.length);
  }
  assert.ok(RYTHME.legereToutesLes === 4);
});
test('grande sortie : déjà assez entraîné, on peut y aller vite', () => {
  const p = preparerGrande({ sport: 'velo', km: 60, date: ajouterJours(LUNDI, 5) }, { activites: [{ sport: 'velo', distance: 55, duree: 180, debut: `${ajouterJours(LUNDI, -8)}T10:00` }] }, LUNDI);
  assert.ok(p.assez && p.sorties.length === 1);
});

test('nœuds : un dessin par étape, et chaque croisement dit clairement qui passe devant', async () => {
  const { NOEUDS, MONTAGES, BESOINS } = await import('../app/js/config/noeuds.js'), { DESSINS, scene, croisements } = await import('../app/js/logique/noeuds.js');
  assert.deepEqual(NOEUDS.map((n) => n.id).sort(), Object.keys(DESSINS).sort());
  for (const n of NOEUDS) {
    assert.equal(n.etapes.length, DESSINS[n.id].length, n.id);
    assert.ok(n.sources.length && n.sources.every(([, u]) => u.startsWith('https://')));
    for (const i of n.etapes.keys()) for (const part of [0, 0.4, 1]) {
      const s = scene(n.id, i, part);
      assert.ok(s.every((f) => f.courbe.length > 1 && f.courbe.every((p) => p.every(Number.isFinite) && p[0] > -5 && p[0] < 365 && p[1] > -5 && p[1] < 235)), `${n.id} ${i}`);
      const flous = croisements(s).filter((x) => Math.abs(x.dz) < 2 && !(Math.hypot(x.x - 80, x.y - 129) < 3)); // l'hameçon touche son anneau, c'est normal
      assert.ok(flous.length <= 1, `${n.id} ${i} : ${flous.length} croisements flous`);
    }
  }
  const ids = new Set(NOEUDS.map((n) => n.id));
  assert.ok(MONTAGES.every((m) => m.parties.every((p) => p.nom && p.detail && (!p.noeud || ids.has(p.noeud)))));
  assert.ok(BESOINS.every(([, href]) => ids.has(href.split('/')[2]) || MONTAGES.some((m) => href === `#/montage/${m.id}`)));
});

test('recherche de pêche : accents, petits mots, et deux rivières du même nom', async () => {
  const { ressemble, rivieresTrouvees, spotsTrouves } = await import('../app/js/logique/recherche-peche.js'), { distance } = await import('../app/js/logique/geo.js');
  assert.equal(ressemble('Rivière la Sioule', 'sioule'), 3);
  assert.equal(ressemble('L’Étang des Prés', 'etang des pres'), 3);
  assert.equal(ressemble('Le Fier', 'fi'), 2);
  assert.equal(ressemble('La Loire', 'oire'), 0);
  assert.equal(ressemble('La Loire', 'la '), 0);
  const l = (cours, lat, lon, categorie) => ({ type: 'releve', cours, lat, lon, categorie, commune: 'X' });
  const r = rivieresTrouvees([l('Le Fier', 45.9, 6.1, '1'), l('Le Fier', 45.91, 6.0, '2'), l('Le Fier', 48.5, 1.0, '2'), l('La Filière', 45.95, 6.1, null)], 'fier', [45.9, 6.1], distance);
  assert.equal(r.length, 2);
  assert.equal(r[0].detail, '1re et 2e catégorie · X');
  assert.ok(r[0].metres < r[1].metres);
  const s = spotsTrouves([{ id: 'a', nom: 'Ponton nord', notes: 'perches', lat: 1, lon: 1 }, { id: 'b', nom: 'Perche au pont', lat: 1, lon: 1 }], 'perche');
  assert.deepEqual(s.map((x) => x.spot.id), ['b', 'a']); // le nom d’abord, puis les notes
  assert.deepEqual(spotsTrouves([{ id: 'a', nom: 'Ponton nord', notes: 'perches', lat: 1, lon: 1 }], 'perches').map((x) => x.spot.id), ['a']);
});

test('tutos des tests : chaque stat à mesurer a le sien, avec un dessin par étape', async () => {
  const { EFFETS, FACONS, TUTOS } = await import('../app/js/config/tutos-tests.js'), { TOUTES_STATS } = await import('../app/js/config/seuils.js'), { DESSINS_TESTS } = await import('../app/js/interface/dessins-tests.js');
  assert.deepEqual(TOUTES_STATS.filter((s) => s.methodes.length).map((s) => s.id).sort(), Object.keys(FACONS).sort());
  const servis = new Set();
  for (const [t] of Object.values(FACONS).flat()) {
    const x = TUTOS[t];
    assert.ok(x.etapes.length >= 4 && x.etapes.length <= 5 && x.fausse.length >= 4 && x.essais, t);
    for (const [dessin, texte] of [...x.etapes, ...Object.values(x.elan ?? {})]) { assert.ok(DESSINS_TESTS.includes(dessin), `${t} : ${dessin}`); assert.ok(texte.length < 190, texte); servis.add(dessin); }
    for (const [quoi, effet, pourquoi] of x.fausse) assert.ok(quoi && pourquoi && EFFETS[effet], `${t} : ${quoi}`);
  }
  assert.deepEqual(DESSINS_TESTS.filter((d) => !servis.has(d)), []);
});

test('« Faire le test » du shoot mène à une page qui s’ouvre même sans séance commencée', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of ['tutos-tests', 'point']) assert.doesNotMatch(readFileSync(new URL(`../app/js/ecrans/${f}.js`, import.meta.url), 'utf8'), /'#\/(shoot|seance|gps|peche\/sortie)'/, f);
});
