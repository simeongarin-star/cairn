// Étape 9 : mises à jour légères, écrans chargés au besoin, premiers secours, chaleur et vent, grosses montées, temps de jeu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, normalize } from 'node:path';
import { runInNewContext } from 'node:vm';
import { FICHES } from '../app/js/config/secours.js';
import { eauAPrendre, froidRessenti, lireMeteoSortie, previsionSortie } from '../app/js/logique/meteo-sortie.js';
import { dansUneMontee, grossesMontees, monteeAAnnoncer, texteMontee } from '../app/js/logique/cotes.js';
import { erreursMatch, lireMatch, moyennesMatchs, pourDix } from '../app/js/logique/basket.js';
import { creerSauvegarde, lireSauvegarde } from '../app/js/logique/sauvegarde.js';
import { statsPubliques } from '../app/js/logique/partage.js';
import { pointsActivite } from '../app/js/logique/charge.js';

const APP = join(import.meta.dirname, '..', 'app'), lire = (f) => readFileSync(join(APP, f), 'utf8'), app = lire('js/app.js');
const ecrans = [...app.matchAll(/^ {2}\[\/\^.*?\$\/, '([\w-]+)\.(\w+)'/gm)].map((m) => [m[1], m[2]]);

test('chaque adresse mène à un écran qui existe', () => {
  assert.ok(ecrans.length > 40, String(ecrans.length));
  for (const [fichier, nom] of ecrans) { assert.ok(existsSync(join(APP, 'js/ecrans', `${fichier}.js`)), fichier); assert.match(lire(`js/ecrans/${fichier}.js`), new RegExp(`export (async )?(function|const) ${nom}\\b`), `${fichier}.${nom}`); }
});
test('à l’ouverture, ni la carte ni les écrans rares', () => {
  const vus = new Set(), suivre = (f) => { if (vus.has(f)) return; vus.add(f); for (const [, , x] of lire(f).matchAll(/^(import|export)\b[^;]*?from '(\.[^']+)'/gm)) suivre(normalize(join(dirname(f), x)).replaceAll('\\', '/')); for (const [, x] of lire(f).matchAll(/^import '(\.[^']+)'/gm)) suivre(normalize(join(dirname(f), x)).replaceAll('\\', '/')); };
  suivre('js/app.js'); suivre('js/ecrans/aujourdhui.js');
  assert.ok(![...vus].some((f) => /leaflet/i.test(f)), 'Leaflet ne sert pas à l’accueil'); assert.ok(!vus.has('js/ecrans/gps.js') && !vus.has('js/ecrans/secours.js'));
  assert.ok(vus.size < 115, `${vus.size} fichiers à l’ouverture`);
});
// Un faux navigateur pour faire tourner le vrai sw.js : une mise à jour ne reprend que ce qui a changé.
async function installer(serveur, avant = null, { cassee = null } = {}) {
  const caches = new Map(), demandes = [], hache = (t) => createHash('sha256').update(t).digest('hex').slice(0, 10);
  const reponse = (t, ok = true) => ({ ok, status: ok ? 200 : 500, clone: () => reponse(t, ok), text: async () => t, json: async () => JSON.parse(t), arrayBuffer: async () => new TextEncoder().encode(t).buffer });
  const cle = (x) => (typeof x === 'string' ? x : x.url).replace(/\?v=.*$/, '');
  const ouvrir = (nom) => { if (!caches.has(nom)) caches.set(nom, new Map()); const m = caches.get(nom); return { match: async (x) => m.get(cle(x)), put: async (x, r) => { m.set(cle(x), r); }, keys: async () => [...m.keys()].map((url) => ({ url })) }; };
  const liste = Object.fromEntries(Object.entries(serveur).map(([f, t]) => [f, ['./', 'index.html'].includes(f) ? '' : hache(t)]));
  if (avant) for (const [f, t] of Object.entries(avant)) await ouvrir('cairn-ancien').put(f, reponse(t));
  const source = lire('sw.js').replace(/^const VERSION = .*$/m, 'const VERSION = "essai";').replace(/^const FICHIERS = .*$/m, `const FICHIERS = ${JSON.stringify(liste)};`), ecoutes = {};
  const monde = { self: { addEventListener: (n, f) => { ecoutes[n] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} }, registration: { scope: 'https://exemple.fr/' }, location: { origin: 'https://exemple.fr' } },
    caches: { open: async (n) => ouvrir(n), keys: async () => [...caches.keys()], delete: async (n) => caches.delete(n), match: async () => undefined }, crypto, URL, Response: class { constructor(t) { return reponse(t); } }, Request: class { constructor(u) { this.url = u; } },
    fetch: async (x) => { const f = cle(x); demandes.push(f); return f === cassee ? reponse('panne', false) : reponse(serveur[f] ?? 'absent', f in serveur); }, setTimeout, console, TextEncoder, TextDecoder, Uint8Array };
  runInNewContext(source, monde);
  let fini; ecoutes.install({ waitUntil: (p) => { fini = p; } });
  let erreur = null; try { await fini; } catch (e) { erreur = e; }
  const garde = caches.get([...caches.keys()].find((n) => n !== 'cairn-ancien')) ?? new Map();
  return { demandes, erreur, garde, texte: async (f) => (await garde.get(f)?.text()) };
}
test('mise à jour : seuls les fichiers modifiés sont repris', async () => {
  const v1 = { './': 'page', 'index.html': 'page', 'a.js': 'un', 'b.js': 'deux' }, un = await installer(v1);
  assert.equal(un.erreur, null); assert.equal(un.demandes.length, 4);
  const gardee = Object.fromEntries(await Promise.all([...un.garde].map(async ([f, r]) => [f, await r.text()])));
  const deux = await installer({ ...v1, 'b.js': 'DEUX' }, gardee);
  assert.equal(deux.erreur, null); assert.deepEqual(deux.demandes.sort(), ['./', 'b.js', 'index.html']);
  assert.deepEqual([await deux.texte('a.js'), await deux.texte('b.js')], ['un', 'DEUX']);
  const abimee = await installer(v1, { ...gardee, 'a.js': 'abîmé' });
  assert.equal(await abimee.texte('a.js'), 'un', 'une copie abîmée est reprise');
  assert.ok((await installer({ ...v1, 'b.js': 'DEUX' }, gardee, { cassee: 'b.js' })).erreur, 'un fichier manque : l’ancienne version reste');
});
test('premiers secours : l’urgence d’abord, une source, et rien de dangereux', () => {
  assert.deepEqual(FICHES.map((f) => f.id), ['saignement', 'tete', 'chaleur', 'cheville', 'hamecon']);
  for (const f of FICHES) { assert.ok(f.urgence.quand.length > 40 && f.etapes.length >= 5 && f.non.length >= 2 && f.apres, f.id); assert.match(f.source[1], /^https:\/\//); assert.ok(f.etapes.every((t) => t.length < 190), f.id); }
  const t = (id) => JSON.stringify(FICHES.find((f) => f.id === id));
  assert.match(t('tete'), /le même jour/); assert.match(t('hamecon'), /œil/); assert.match(t('chaleur'), /rien à boire/); assert.ok(!/garrot/i.test(t('saignement')));
  for (const [f] of [['js/config/secours.js'], ['js/ecrans/secours.js']]) assert.ok(lire('sw.js').includes(f), 'lisible sans réseau');
});
const ciel = (x = {}) => { const time = Array.from({ length: 48 }, (_, i) => `2026-06-${i < 24 ? '10' : '11'}T${String(i % 24).padStart(2, '0')}:00`), l = (v) => time.map(() => v);
  return lireMeteoSortie({ utc_offset_seconds: 0, hourly: { time, weather_code: l(0), precipitation: l(0), precipitation_probability: l(0), temperature_2m: l(x.air ?? 18), ...(x.ressenti !== undefined && { apparent_temperature: l(x.ressenti) }), ...(x.vent !== undefined && { wind_speed_10m: l(x.vent), wind_gusts_10m: l(x.rafales ?? x.vent) }) }, daily: { time: ['2026-06-10', '2026-06-11'], sunrise: ['2026-06-10T06:00', '2026-06-11T06:00'], sunset: ['2026-06-10T21:00', '2026-06-11T21:00'] } }); };
test('avant de partir : chaleur, froid, vent et eau', () => {
  const p = (x, minutes = 60, sport = 'velo') => previsionSortie(ciel(x), minutes, Date.UTC(2026, 5, 10, 10), sport), genres = (r) => r.alertes.map((a) => `${a.genre}${a.fort ? '!' : ''}`);
  assert.deepEqual(genres(p({ ressenti: 18, vent: 10 })), []); assert.deepEqual(genres(p({})), [], 'sans vent dans la réponse : pas d’alerte inventée');
  assert.deepEqual(genres(p({ air: 27, ressenti: 30 })), ['soleil']); assert.deepEqual(genres(p({ air: 34, ressenti: 36 })), ['soleil!']);
  assert.deepEqual(genres(p({ air: 1, ressenti: -3, vent: 25 })), ['froid']); assert.deepEqual(genres(p({ air: -6, ressenti: -12, vent: 30 })), ['froid!']);
  assert.deepEqual(genres(p({ vent: 25, rafales: 50 })), ['vent']); assert.deepEqual(genres(p({ vent: 25, rafales: 50 }, 60, 'rando')), []); assert.deepEqual(genres(p({ vent: 50, rafales: 85 }, 60, 'rando')), ['vent!']);
  assert.equal(Math.round(froidRessenti(0, 30)), -6); assert.equal(froidRessenti(15, 50), 15); assert.equal(froidRessenti(5, 0), 5);
  assert.deepEqual([eauAPrendre(30, 35), eauAPrendre(60, 15), eauAPrendre(90, 15), eauAPrendre(120, 25), eauAPrendre(180, 32)], [0, 0.5, 1, 1.5, 3]);
});
// Un trajet inventé : 1 km de plat, 1 km à 8 %, un replat, encore 500 m à 8 %, puis 2 km de descente.
const pente = (bouts) => { let d = 0, a = 400; const l = [[45.9, 6.13, a]]; for (const [m, p] of bouts) for (let x = 0; x < m; x += 25) { d += 25; a += 25 * p; l.push([45.9 + d / 111195, 6.13, a]); } return { points: l }; };
test('grosses montées : trouvées, annoncées une seule fois', () => {
  const t = pente([[1000, 0], [1000, 0.08], [150, 0], [500, 0.08], [2000, -0.05]]), l = grossesMontees(t, 'velo');
  assert.equal(l.length, 1); assert.ok(Math.abs(l[0].debut - 1000) < 120 && Math.abs(l[0].fin - 2650) < 150 && Math.abs(l[0].gain - 120) <= 8, JSON.stringify(l));
  assert.deepEqual(grossesMontees(pente([[3000, 0.01]]), 'velo'), []); assert.deepEqual(grossesMontees(pente([[200, 0.1], [2000, 0]]), 'velo'), [], 'une petite bosse ne compte pas');
  assert.deepEqual(grossesMontees({ points: t.points.map(([a, b]) => [a, b, null]) }, 'velo'), [], 'pas d’altitude, pas d’annonce');
  assert.equal(grossesMontees(pente([[500, 0], [800, 0.08], [1500, -0.06], [800, 0.08], [500, 0]]), 'velo').length, 2);
  const dites = new Set(), voir = (fait) => { const m = monteeAAnnoncer(l, fait, dites); if (m) dites.add(m.n); return m && texteMontee(m.montee, m.dans); };
  assert.equal(voir(400), null); assert.match(voir(l[0].debut - 290), /^Grosse montée dans 300 mètres, 1[12]0 mètres à grimper sur 1,[67] kilomètre\.$/); assert.equal(voir(l[0].debut - 200), null);
  assert.equal(monteeAAnnoncer(l, l[0].debut + 400, new Set()), null, 'déjà dedans : trop tard'); assert.equal(dansUneMontee(l, 500), null);
  const au = dansUneMontee(l, (l[0].debut + l[0].fin) / 2); assert.ok(Math.abs(au.reste - 60) <= 10);
});
test('temps de jeu : points pour 10 minutes, jamais envoyé aux amis', () => {
  const m = lireMatch({ points: '12', rebonds: '4', passes: '2', minutes: '24' });
  assert.equal(m.minutes, 24); assert.equal(pourDix(m), 5); assert.equal(pourDix({ points: 4, minutes: 2 }), null); assert.equal(pourDix({ points: 4 }), null);
  assert.deepEqual(erreursMatch(m, 40), {}); assert.ok(erreursMatch(m, 20).minutes); assert.ok(erreursMatch({ ...m, minutes: 90 }).minutes);
  const a = { id: 'm', sport: 'basket', debut: '2026-12-01T18:00', duree: 60, match: m, effort: 3 }, moy = moyennesMatchs([a, { ...a, match: { points: 30, rebonds: 1, passes: 1 } }, { ...a, match: { points: 0, rebonds: 1, passes: 1, minutes: 6 } }]);
  assert.equal(moy.minutes, 15); assert.equal(moy.dix, 4, 'un match sans minutes ne fausse pas le compte'); assert.equal(moyennesMatchs([{ ...a, match: { points: 3, rebonds: 0, passes: 0 } }]).dix, null);
  assert.ok(pointsActivite({ ...a, effort: undefined }) < pointsActivite({ ...a, effort: undefined, match: { points: 1 } }), 'peu joué : moins fatigué');
  const etat = { profil: { id: 'moi', pseudo: 'Test', forme: [{ jour: '2026-12-01', douleur: 0, fatigue: 1, sommeil: 0, malade: 1 }] }, mesures: [], activites: [a] }, relu = lireSauvegarde(JSON.stringify(creerSauvegarde(etat)));
  assert.equal(relu.erreur, undefined); assert.deepEqual(relu.donnees.activites, [a]);
  for (const x of [{ effort: 7 }, { effort: 'dur' }, { match: { ...m, minutes: 'x' } }]) assert.ok(lireSauvegarde(JSON.stringify(creerSauvegarde({ ...etat, activites: [{ ...a, ...x }] }))).erreur);
  assert.ok(!/effort|minutes|malade|"3"/.test(JSON.stringify(statsPubliques(a))));
});
