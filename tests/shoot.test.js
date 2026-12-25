// L'entraînement au shoot : séances guidées, ratés, courbes par zone, sauvegarde et partage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASES, NIVEAUX_SHOOT, RATES, SEANCES_SHOOT, SPOTS, TAILLES } from '../app/js/config/shoot.js';
import { avancement, avantApres, compterRates, endroit, etapesDe, fois, minutesTirs, passer, pisteRates, planFini, ratesParPlace, seanceShoot, totalTirs, tropDeTirs } from '../app/js/logique/shoot.js';
import { TERRAIN, zoneTir } from '../app/js/logique/basket.js';
import { creerSauvegarde, lireSauvegarde } from '../app/js/logique/sauvegarde.js';
import { DESSINS_SHOOT, BOUGE } from '../app/js/interface/dessins-shoot.js';

const suite = (texte) => [...texte].map((c) => ({ x: 7.5, y: 4.3, ok: c === 'o' }));
test('séances : complètes, sur le terrain, et jamais énormes', () => {
  assert.equal(new Set(SEANCES_SHOOT.map((s) => s.id)).size, SEANCES_SHOOT.length);
  assert.ok(SEANCES_SHOOT.length >= 12);
  for (const s of SEANCES_SHOOT) {
    assert.ok(NIVEAUX_SHOOT[s.niveau] && s.nom && s.pour && s.consigne, s.id);
    for (const [t] of TAILLES) { const e = etapesDe(s, t), n = totalTirs(e); assert.ok(n >= 10 && n <= 80, `${s.id} : ${n} tirs`); assert.ok(e.every((x) => SPOTS[x.spot] && Number.isInteger(x.n) && x.n > 0)); assert.ok(minutesTirs(e) >= 5); }
    assert.ok(totalTirs(etapesDe(s)) <= 50, `${s.id} : 50 tirs au plus en longueur normale`);
  }
  for (const [id, s] of Object.entries(SPOTS)) assert.ok(s.lf || (s.x > 0 && s.x < TERRAIN.largeur && s.y > 0 && s.y < 9.8), id);
  for (const id of ['cornerG', 'cornerD']) assert.equal(zoneTir(SPOTS[id]), 'corner');
  for (const id of ['aileG', 'aileD', 'axe']) assert.equal(zoneTir(SPOTS[id]), 'trois', id);
  for (const id of ['fondG', 'fondD', 'coudeG', 'coudeD', 'tete']) assert.equal(zoneTir(SPOTS[id]), 'mi', id);
  assert.deepEqual(endroit({ spot: 'lf' }), { lf: true });
});
test('bases : un dessin par étape, et chaque dessin sert', () => {
  assert.deepEqual(BASES.map((b) => b[0]), DESSINS_SHOOT);
  assert.ok(BOUGE.every((d) => DESSINS_SHOOT.includes(d)));
  assert.ok(BASES.every((b) => b.length === 4 && b[2].length < 190));
});
test('guide : il change d’endroit tout seul, et annuler revient en arrière', () => {
  const plan = { id: 'x', depart: 2, etapes: [{ spot: 'pas', n: 3 }, { spot: 'lf', n: 2 }] };
  assert.deepEqual([avancement(plan, suite('oo')).i, avancement(plan, suite('ooox')).faits, avancement(plan, suite('oooxo')).i], [0, 2, 1]);
  assert.equal(avancement(plan, suite('ooox')).i, 0); // un tir annulé
  assert.equal(avancement(plan, suite('oo')).suivante.spot, 'lf');
  const fin = avancement(plan, suite('oooxoxxoooo')); // les tirs d'après ne comptent pas dans la séance
  assert.deepEqual([fin.fini, fin.marques, fin.tentes], [true, 2, 5]);
});
test('guide : on avance au nombre de paniers, ou aux paniers d’affilée', () => {
  const but = { depart: 0, etapes: [{ spot: 'pas', n: 12, but: 2 }, { spot: 'tete', n: 12, but: 2 }] }, serie = { depart: 0, etapes: [{ spot: 'pas', n: 5, suite: 3 }, { spot: 'tete', n: 5, suite: 3 }] };
  assert.equal(avancement(but, suite('oxo')).i, 1);
  assert.equal(avancement(serie, suite('ooxo')).suite, 1);
  assert.equal(avancement(serie, suite('ooxoo')).i, 1, 'au bout de 5 tirs on change quand même');
  assert.equal(avancement(serie, suite('ooo')).i, 1);
});
test('guide : passer un endroit garde les tirs déjà notés', () => {
  const plan = { id: 'x', depart: 0, etapes: [{ spot: 'pas', n: 10 }, { spot: 'tete', n: 10 }] }, p = passer(plan, suite('ox'));
  assert.deepEqual([avancement(p, suite('ox')).i, avancement(p, suite('oxo')).faits], [1, 1]);
  assert.equal(avancement(passer(p, suite('ox')), suite('ox')).fini, true);
});
test('résultat : gardé seulement si la séance est faite en entier', () => {
  const etapes = etapesDe(seanceShoot('cinquante')), plan = { id: 'cinquante', depart: 0, etapes }, tirs = suite('ox'.repeat(25));
  assert.deepEqual(planFini(plan, tirs), { id: 'cinquante', marques: 25, tentes: 50 });
  assert.equal(planFini(plan, tirs.slice(0, 49)), undefined);
  let vide = plan; for (let i = 0; i < 5; i += 1) vide = passer(vide, suite('o'));
  assert.equal(planFini(vide, suite('o')), undefined, 'tout passer ne fait pas un résultat');
  assert.deepEqual(fois([{ debut: '2026-12-02T10:00', plan: planFini(plan, tirs) }, { debut: '2026-12-01T10:00' }], 'cinquante'), [{ date: '2026-12-02', id: 'cinquante', marques: 25, tentes: 50, pct: 50 }]);
});
test('trop de tirs : prévenir quand ça monte d’un coup', () => {
  const a = (n, jour) => ({ debut: `${jour}T10:00`, tirs: suite('o'.repeat(n)) });
  assert.equal(tropDeTirs(50, [], '2026-12-25'), null);
  assert.deepEqual(tropDeTirs(75, [], '2026-12-25'), { plus: 0 });
  assert.equal(tropDeTirs(75, [a(60, '2026-12-20')], '2026-12-25'), null);
  assert.deepEqual(tropDeTirs(75, [a(60, '2026-10-01'), a(40, '2026-12-20')], '2026-12-25'), { plus: 40 });
});
test('ratés : une piste seulement avec assez de tirs, et la bonne', () => {
  const r = (o) => compterRates(Object.entries(o).flatMap(([s, n]) => Array.from({ length: n }, () => ({ x: 7.5, y: 6, ok: false, r: s }))));
  assert.equal(pisteRates(r({ court: 7 })), null);
  assert.match(pisteRates(r({ court: 8 })).titre, /court/);
  assert.match(pisteRates(r({ court: 4, long: 4, gauche: 1 })).titre, /Tantôt/);
  assert.match(pisteRates(r({ gauche: 7, court: 3 })).titre, /gauche/);
  assert.match(pisteRates(r({ gauche: 3, droite: 3, court: 3 })).titre, /partout/);
  assert.equal(compterRates([{ ok: false }, { ok: true, r: 'court' }]).total, 0);
  assert.equal(BASES[pisteRates(r({ court: 9 })).base][0], 'jambes');
  assert.equal(BASES[pisteRates(r({ long: 9 })).base][0], 'arc');
  assert.equal(BASES[pisteRates(r({ droite: 9 })).base][0], 'coude');
});
test('ratés par endroit : une direction seulement si elle domine', () => {
  const l = ratesParPlace([...['court', 'court', 'long'].map((r) => ({ x: 2, y: 6, ok: false, r })), ...['court', 'long'].map((r) => ({ lf: true, ok: false, r }))]);
  assert.deepEqual(l.map((p) => [p.sens, p.total]), [['court', 3], [null, 2]]);
});
test('avant et après : pas de comparaison sans assez de tirs', () => {
  const a = (t, jour) => ({ debut: `${jour}T10:00`, tirs: suite(t) });
  assert.equal(avantApres([a('o'.repeat(19), '2026-10-01'), a('o'.repeat(30), '2026-12-20')], '2026-12-25'), null);
  const m = avantApres([a('ox'.repeat(10), '2026-10-01'), a('ooox'.repeat(5), '2026-12-20')], '2026-12-25');
  assert.deepEqual([m.avant.pct, m.apres.pct], [50, 75]);
});
test('sauvegarde : le raté et le résultat de séance reviennent, un faux est refusé', () => {
  const faire = (tir, plan) => lireSauvegarde(JSON.stringify(creerSauvegarde({ profil: null, mesures: [], activites: [{ id: 'a', sport: 'basket', debut: '2026-12-20T10:00', duree: 30, tirs: [tir], ...(plan && { plan }) }] })));
  const bon = faire({ x: 2, y: 3, ok: false, r: 'court' }, { id: 'cinquante', marques: 20, tentes: 50 });
  assert.equal(bon.donnees.activites[0].tirs[0].r, 'court');
  assert.equal(bon.donnees.activites[0].plan.marques, 20);
  for (const s of Object.keys(RATES)) assert.ok(faire({ lf: true, ok: false, r: s }).donnees);
  for (const r of ['nulle-part', 'constructor', 4]) assert.ok(faire({ x: 2, y: 3, ok: false, r }).erreur);
  assert.ok(faire({ x: 2, y: 3, ok: true }, { id: 'cinquante', marques: 60, tentes: 50 }).erreur);
});
test('partage : les amis ne voient ni où tu rates, ni la séance', async () => {
  const code = readFileSync(new URL('../app/js/logique/partage.js', import.meta.url), 'utf8');
  assert.doesNotMatch(code, /\bplan\b|RATES|compterRates/);
  assert.match(code, /\(\{ marques, tentes \}\)\)\(compter\(a\.tirs\)\)/);
});
