// Réponses, séances proposées et sauvegarde fermée : Alba et Bilal sont amis, Chloe est l'amie d'Alba seulement, Dina ne connaît personne.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { rmSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerApplication } from '../serveur/application.mjs';
import { fermer, lireCoffre, ouvrir } from '../app/js/logique/coffre.js';

const dossier = mkdtempSync(join(tmpdir(), 'cairn-')), port = 20000 + Math.floor(Math.random() * 20000), origine = `http://localhost:${port}`;
let heure = Date.UTC(2026, 11, 24, 12), ip = 1;
const { serveur, base, limitesComptes } = creerApplication({ donnees: join(dossier, 'test.db'), origine, invitation: 'ESSAI-CAIRN', enteteIp: 'x-test-ip', maintenant: () => heure, journal: () => {} });
await new Promise((ok) => serveur.listen(port, '127.0.0.1', ok));
after(() => { serveur.closeAllConnections(); serveur.close(); base.fermer(); rmSync(dossier, { recursive: true, force: true }); });
const appeler = (methode, chemin, qui, corps) => new Promise((ok, echec) => {
  const contenu = methode === 'GET' ? undefined : JSON.stringify(corps ?? {});
  const r = request({ host: '127.0.0.1', port, method: methode, path: `/api/${chemin}`, headers: { Host: `localhost:${port}`, 'X-Test-Ip': `10.0.0.${ip}`, ...(qui && { Cookie: qui.cookie }), ...(contenu && { Origin: origine, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(contenu) }) } }, (res) => {
    const m = [];
    res.on('data', (x) => m.push(x));
    res.on('end', () => { const t = Buffer.concat(m).toString(); ok({ code: res.statusCode, texte: t, ...JSON.parse(t || '{}'), cookie: res.headers['set-cookie']?.[0].split(';')[0] }); });
  });
  r.on('error', echec); r.end(contenu);
});
const creer = async (pseudo) => { ip += 1; const r = await appeler('POST', 'inscription', null, { invitation: 'ESSAI-CAIRN', pseudo, motDePasse: 'lac montagne velo soleil' }); assert.equal(r.code, 200, r.texte); return { cookie: r.cookie, id: r.moi.id, code: r.moi.codeAmi }; };
const lier = async (a, b) => { await appeler('POST', 'amis', a, { code: b.code }); await appeler('POST', `amis/${a.id}/accepter`, b); };
const publier = async (qui) => (await appeler('POST', 'publications', qui, { cle: `a-${Math.random()}`, sport: 'rando', titre: 'Tour du lac', texte: '', jour: '2026-12-24', stats: { duree: 120, distance: 8 }, photos: [] })).publication;
const [alba, bilal, chloe, dina] = [await creer('Alba'), await creer('Bilal'), await creer('Chloe'), await creer('Dina')];
await lier(alba, bilal); await lier(alba, chloe);
const cles = await fermer('{"poids":70}', 'phrase de test assez longue', 600000), coffre = JSON.parse(cles);

test('sans connexion, rien ne répond', async () => {
  for (const [m, c] of [['GET', 'propositions'], ['POST', 'propositions'], ['GET', 'sauvegarde'], ['PUT', 'sauvegarde'], ['DELETE', 'sauvegarde'], ['PUT', `publications/${alba.id}/reponse`], ['PUT', `propositions/${alba.id}/venir`]]) assert.equal((await appeler(m, c, null)).code, 401, `${m} ${c}`);
});
test('réponses : une par ami, prises dans la liste, et le nom d’un ami d’ami reste caché', async () => {
  const p = await publier(alba), r = (qui, mot) => appeler('PUT', `publications/${p.id}/reponse`, qui, { mot });
  assert.deepEqual((await r(bilal, 'bravo')).reponses, [{ mot: 'bravo', nombre: 1, moi: true, noms: [] }]);
  assert.deepEqual((await r(bilal, 'costaud')).reponses.map((x) => [x.mot, x.nombre]), [['costaud', 1]]);
  await r(chloe, 'costaud');
  const vue = async (qui) => (await appeler('GET', `publications/${p.id}`, qui)).publication.reponses[0];
  assert.deepEqual((await vue(alba)).noms, ['Bilal', 'Chloe']); // l'auteur connaît tout le monde
  assert.deepEqual([(await vue(chloe)).nombre, (await vue(chloe)).noms], [2, []]);
  for (const mot of ['nul', '', null, 5, { a: 1 }, '__proto__', 'constructor']) assert.equal((await r(bilal, mot)).code, 400, String(mot));
  assert.equal((await appeler('PUT', `publications/${p.id}/reponse`, bilal, { mot: 'bravo', texte: 'libre' })).code, 400);
  assert.equal((await r(alba, 'bravo')).code, 400);
  assert.equal((await r(dina, 'bravo')).code, 404);
  assert.equal((await appeler('DELETE', `publications/${p.id}/reponse`, dina)).code, 404);
  await Promise.all(Array.from({ length: 20 }, () => r(bilal, 'bravo')));
  assert.equal((await vue(alba)).nombre, 1); assert.equal((await appeler('DELETE', `publications/${p.id}/reponse`, bilal)).reponses.length, 1);
});
const proposer = (qui, plus) => appeler('POST', 'propositions', qui, { sport: 'basket', quand: '2026-12-26T15:00', lieu: '', ...plus });
test('proposer une séance : seuls les amis la voient et y répondent', async () => {
  const [p] = (await proposer(alba, { lieu: 'Parc\u202E Charles Bosson' })).propositions;
  assert.equal(p.lieu, 'Parc Charles Bosson'); // le caractère qui retourne le texte est enlevé
  const liste = async (qui) => (await appeler('GET', 'propositions', qui)).propositions, venir = (qui, vient) => appeler('PUT', `propositions/${p.id}/venir`, qui, { vient });
  assert.deepEqual(await liste(dina), []);
  assert.equal((await venir(dina, true)).code, 404); assert.equal((await venir(alba, true)).code, 404); // pas à la sienne
  for (const v of ['oui', 1, null]) assert.equal((await venir(bilal, v)).code, 400);
  await venir(bilal, true); await venir(chloe, true);
  assert.deepEqual((await liste(alba))[0].noms, ['Bilal', 'Chloe']);
  const [vue] = await liste(bilal);
  assert.deepEqual([vue.oui, vue.noms, vue.moi, vue.non], [2, [], true, undefined]); // Bilal ne connaît pas Chloe : elle est seulement comptée
  await venir(bilal, false);
  assert.deepEqual([(await liste(alba))[0].oui, (await liste(alba))[0].non], [1, ['Bilal']]);
  for (const qui of [bilal, dina]) assert.equal((await appeler('DELETE', `propositions/${p.id}`, qui)).code, 404);
  assert.deepEqual((await appeler('DELETE', `propositions/${p.id}`, alba)).propositions, []);
});
test('proposer : dates impossibles, champs en trop, et cinq au plus', async () => {
  for (const x of [{ quand: '2026-12-20T15:00' }, { quand: '2027-03-01T15:00' }, { quand: '2026-02-31T15:00' }, { quand: 'demain' }, { quand: null }, { sport: 'curling' }, { lieu: 'a'.repeat(61) }, { lieu: { a: 1 } }, { lat: 45 }]) assert.equal((await proposer(bilal, x)).code, 400, JSON.stringify(x));
  const r = await Promise.all(Array.from({ length: 12 }, () => proposer(bilal)));
  assert.equal(r.filter((x) => x.code === 200).length, 5);
  heure += 4 * 86400000;
  assert.deepEqual((await appeler('GET', 'propositions', alba)).propositions, []); // passées : plus visibles
  limitesComptes.oublier(`proposer:${bilal.id}`);
  assert.equal((await proposer(bilal, { quand: '2026-12-30T10:00' })).code, 200);
});
test('fin d’amitié : réponses et venues disparaissent des deux côtés', async () => {
  const p = await publier(chloe), [s] = (await proposer(chloe, { quand: '2026-12-30T10:00' })).propositions;
  await appeler('PUT', `publications/${p.id}/reponse`, alba, { mot: 'bravo' }); await appeler('PUT', `propositions/${s.id}/venir`, alba, { vient: true });
  assert.equal((await appeler('POST', `amis/${alba.id}/bloquer`, chloe)).code, 200);
  assert.deepEqual((await appeler('GET', `publications/${p.id}`, chloe)).publication.reponses, []);
  assert.equal((await appeler('GET', 'propositions', chloe)).propositions[0].oui, 0);
  assert.equal((await appeler('PUT', `propositions/${s.id}/venir`, alba, { vient: true })).code, 404);
  assert.ok((await appeler('GET', 'propositions', alba)).propositions.every((x) => x.auteur.id !== chloe.id));
});
const ranger = (qui, avant, c = coffre) => appeler('PUT', 'sauvegarde', qui, { coffre: c, avant });
test('sauvegarde : fermée, à moi seul, et jamais lisible sur le serveur', async () => {
  const un = await ranger(alba, null);
  assert.equal(un.code, 200, un.texte);
  for (const qui of [bilal, dina]) { assert.equal((await appeler('GET', `sauvegarde/${un.id}`, qui)).code, 404); assert.deepEqual((await appeler('GET', 'sauvegarde', qui)).sauvegardes, []); }
  const repris = await appeler('GET', `sauvegarde/${un.id}`, alba);
  assert.equal((await ouvrir(lireCoffre(JSON.stringify(repris.coffre)), 'phrase de test assez longue')).texte, '{"poids":70}');
  assert.ok((await ouvrir(repris.coffre, 'une autre phrase tout aussi longue')).erreur);
  const fichiers = ['test.db', 'test.db-wal'].map((f) => { try { return readFileSync(join(dossier, f)).toString('latin1'); } catch { return ''; } }).join('');
  assert.ok(!fichiers.includes('phrase de test') && !fichiers.includes('"poids"'));
});
test('sauvegarde : un texte lisible ou un coffre trafiqué est refusé', async () => {
  for (const c of [null, {}, 'texte', { profil: { poids: 70 } }, { ...coffre, donnees: {} }, { ...coffre, tours: 1000 }, { ...coffre, tours: 1e9 }, { ...coffre, sel: 'AAAA' }, { ...coffre, contenu: '{"poids":70}' }, { ...coffre, contenu: `${coffre.contenu}<script>` }, { ...coffre, coffre: 3 }]) assert.equal((await ranger(dina, null, c)).code, 400, JSON.stringify(c)?.slice(0, 80));
  const lourd = await ranger(dina, null, { ...coffre, contenu: 'A'.repeat(6100000) }).catch(() => ({ code: 'coupée' })); // le serveur répond 413 ou coupe avant la fin de l’envoi
  assert.ok([413, 'coupée'].includes(lourd.code)); assert.deepEqual((await appeler('GET', 'sauvegarde', dina)).sauvegardes, []);
});
test('sauvegarde : deux téléphones ne s’écrasent pas, une par jour, trois gardées', async () => {
  const [d] = (await appeler('GET', 'sauvegarde', alba)).sauvegardes;
  assert.equal((await ranger(alba, null)).code, 409); assert.equal((await ranger(alba, dina.id)).code, 409);
  const r = await Promise.all(Array.from({ length: 2 }, () => ranger(alba, d.id))); // partis en même temps : un seul passe
  assert.deepEqual(r.map((x) => x.code).sort(), [200, 409]);
  let avant = r.find((x) => x.code === 200).id;
  assert.equal((await appeler('GET', 'sauvegarde', alba)).sauvegardes.length, 1); // le même jour : remplacée
  for (let i = 0; i < 4; i++) { heure += 86400000; avant = (await ranger(alba, avant)).id; }
  const l = (await appeler('GET', 'sauvegarde', alba)).sauvegardes;
  assert.equal(l.length, 3); assert.equal(l[0].id, avant);
  await appeler('DELETE', 'sauvegarde', bilal); assert.equal((await appeler('GET', 'sauvegarde', alba)).sauvegardes.length, 3);
  await appeler('DELETE', 'sauvegarde', alba); assert.deepEqual((await appeler('GET', 'sauvegarde', alba)).sauvegardes, []);
});
test('supprimer son compte efface sauvegardes, réponses et propositions', async () => {
  const p = await publier(alba);
  await appeler('PUT', `publications/${p.id}/reponse`, bilal, { mot: 'bravo' }); await ranger(bilal, null); await proposer(bilal, { quand: '2027-01-02T10:00' });
  assert.equal((await appeler('POST', 'moi/supprimer', bilal, { motDePasse: 'lac montagne velo soleil' })).code, 200);
  assert.deepEqual((await appeler('GET', `publications/${p.id}`, alba)).publication.reponses, []);
  assert.deepEqual((await appeler('GET', 'propositions', alba)).propositions, []);
  assert.deepEqual(base.sauvegardes(bilal.id), []);
});
