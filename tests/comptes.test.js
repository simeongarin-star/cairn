// Le serveur des comptes, testé pour de vrai avec trois faux comptes : Alba, Bilal et Chloe (qui n'est amie avec personne).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { connect } from 'node:net';
import { rmSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerApplication } from '../serveur/application.mjs';
import { nettoyerJpeg } from '../serveur/jpeg.mjs';

const dossier = mkdtempSync(join(tmpdir(), 'cairn-')), port = 20000 + Math.floor(Math.random() * 20000), origine = `http://localhost:${port}`;
let heure = Date.UTC(2026, 11, 24, 12);
const journal = [];
const { serveur, base, limites } = creerApplication({ donnees: join(dossier, 'test.db'), origine, invitation: 'ESSAI-CAIRN', enteteIp: 'x-test-ip', maintenant: () => heure, journal: (x) => journal.push(x) });
await new Promise((ok) => serveur.listen(port, '127.0.0.1', ok));
after(() => { serveur.closeAllConnections(); serveur.close(); base.fermer(); rmSync(dossier, { recursive: true, force: true }); });

let ipSuivante = 1;
const nouvelleIp = () => `10.0.${ipSuivante >> 8}.${ipSuivante++ & 255}`;
function appeler(methode, chemin, { corps, cookie, entetes = {}, ip = '10.9.9.9', brut } = {}) {
  return new Promise((ok, echec) => {
    const contenu = brut ?? (methode === 'GET' ? undefined : JSON.stringify(corps ?? {}));
    const r = request({ host: '127.0.0.1', port, method: methode, path: chemin, headers: { Host: `localhost:${port}`, 'X-Test-Ip': ip, ...(methode !== 'GET' && { Origin: origine, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(contenu) }), ...(cookie && { Cookie: cookie }), ...entetes } }, (res) => {
      const m = [];
      res.on('data', (x) => m.push(x));
      res.on('end', () => { const b = Buffer.concat(m); let json = null; try { json = JSON.parse(b); } catch { /* pas du JSON */ } ok({ code: res.statusCode, json, brut: b, entetes: res.headers, cookie: res.headers['set-cookie']?.[0].split(';')[0] }); });
    });
    r.on('error', echec);
    r.end(contenu);
  });
}
const MDP = 'lac montagne velo soleil';
async function creer(pseudo) {
  const r = await appeler('POST', '/api/inscription', { corps: { invitation: 'essai cairn', pseudo, motDePasse: MDP }, ip: nouvelleIp() });
  assert.equal(r.code, 200, r.brut.toString());
  return { cookie: r.cookie, id: r.json.moi.id, code: r.json.moi.codeAmi, secours: r.json.secours, pseudo, entetes: r.entetes };
}
const seg = (type, ...o) => Buffer.from([0xff, type, (o.length + 2) >> 8, (o.length + 2) & 255, ...o]);
const jpeg = ({ l = 40, h = 30, plus = [] } = {}) => Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe1, ...Buffer.from('Exif\0\0GPS 45.8992,6.1294')), seg(0xfe, ...Buffer.from('commentaire secret')), ...plus,
  seg(0xdb, 0, ...Array(64).fill(1)), seg(0xc0, 8, h >> 8, h & 255, l >> 8, l & 255, 1, 1, 0x11, 0), seg(0xc4, 0, ...Array(16).fill(0)), seg(0xda, 1, 1, 0, 0, 63, 0), Buffer.from([1, 2, 0xff, 0, 3]), Buffer.from([0xff, 0xd9]), Buffer.from('fichier cache apres la photo')]);
const sortie = (plus = {}) => ({ cle: `act-${Math.random()}`, sport: 'rando', titre: 'Tour du lac', texte: '', jour: '2026-12-24', stats: { duree: 120, distance: 8, denivele: 300 }, photos: [], ...plus });
const publier = (qui, plus) => appeler('POST', '/api/publications', { cookie: qui.cookie, corps: sortie(plus) });

const alba = await creer('Alba'), bilal = await creer('Bilal'), chloe = await creer('Chloe');
await appeler('POST', '/api/amis', { cookie: alba.cookie, corps: { code: bilal.code } });
await appeler('POST', `/api/amis/${alba.id}/accepter`, { cookie: bilal.cookie });
const photo = jpeg().toString('base64');
const premiere = await publier(alba, { photos: [photo], trace: [[[45.9, 6.13], [45.91, 6.14]]] });
assert.equal(premiere.code, 200, premiere.brut.toString());
const publiee = premiere.json.publication;

test('compte : cookie protégé, mot de passe et codes jamais en clair dans la base', () => {
  assert.match(alba.entetes['set-cookie'][0], /^__Host-cairn=[\w-]{43}; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Strict$/);
  const fichiers = ['test.db', 'test.db-wal'].map((f) => { try { return readFileSync(join(dossier, f)).toString('latin1'); } catch { return ''; } }).join('');
  for (const secret of [MDP, alba.secours, alba.cookie.split('=')[1]]) assert.ok(!fichiers.includes(secret));
  assert.match(base.compteParPseudo('alba').mot_de_passe, /^argon2id\$32768\$3\$1\$/);
});
test('sans connexion, rien n’est accessible', async () => {
  for (const [m, c] of [['GET', '/api/amis'], ['GET', '/api/fil'], ['POST', '/api/publications'], ['GET', `/api/publications/${publiee.id}`], ['GET', `/api/photos/${publiee.photos[0].id}`], ['PUT', '/api/moi/fiche'], ['POST', '/api/moi/supprimer'], ['PUT', `/api/publications/${publiee.id}/jaime`], ['DELETE', `/api/publications/${publiee.id}`]]) {
    for (const cookie of [undefined, '__Host-cairn=', `__Host-cairn=${'A'.repeat(43)}`, `${alba.cookie}; ${bilal.cookie}`]) assert.equal((await appeler(m, c, { cookie })).code, 401, `${m} ${c}`);
  }
});
test('les amis voient, les autres non', async () => {
  const f = (await appeler('GET', '/api/fil', { cookie: bilal.cookie })).json.publications;
  assert.equal(f[0].id, publiee.id);
  assert.equal(f[0].cle, undefined);
  assert.equal((await appeler('GET', `/api/photos/${publiee.photos[0].id}`, { cookie: bilal.cookie })).code, 200);
  assert.deepEqual((await appeler('GET', '/api/fil', { cookie: chloe.cookie })).json.publications, []);
  for (const [m, c] of [['GET', `/api/photos/${publiee.photos[0].id}`], ['GET', `/api/publications/${publiee.id}`], ['PUT', `/api/publications/${publiee.id}/jaime`], ['DELETE', `/api/publications/${publiee.id}/jaime`], ['DELETE', `/api/publications/${publiee.id}`], ['GET', `/api/fil?auteur=${alba.id}`], ['DELETE', `/api/amis/${alba.id}`], ['POST', `/api/amis/${alba.id}/accepter`], ['POST', `/api/amis/${alba.id}/bloquer`]]) {
    assert.equal((await appeler(m, c, { cookie: chloe.cookie })).code, 404, `${m} ${c}`);
  }
  assert.equal((await appeler('DELETE', `/api/publications/${publiee.id}`, { cookie: bilal.cookie })).code, 404); // un ami ne supprime pas à ma place
});
test('une demande en attente ne donne accès à rien et ne s’accepte pas toute seule', async () => {
  assert.equal((await appeler('POST', '/api/amis', { cookie: chloe.cookie, corps: { code: alba.code } })).json.resultat, 'envoyee');
  assert.equal((await appeler('POST', `/api/amis/${alba.id}/accepter`, { cookie: chloe.cookie })).code, 404);
  assert.deepEqual((await appeler('GET', '/api/fil', { cookie: chloe.cookie })).json.publications, []);
  assert.equal((await appeler('GET', `/api/photos/${publiee.photos[0].id}`, { cookie: chloe.cookie })).code, 404);
  const { recues, amis } = (await appeler('GET', '/api/amis', { cookie: alba.cookie })).json;
  assert.deepEqual([recues.map((x) => x.pseudo), amis.map((x) => x.pseudo)], [['Chloe'], ['Bilal']]);
  await appeler('DELETE', `/api/amis/${chloe.id}`, { cookie: alba.cookie });
});
test('bloquer coupe tout et reste discret', async () => {
  const d = await creer('Dorian');
  await appeler('POST', '/api/amis', { cookie: d.cookie, corps: { code: alba.code } });
  assert.equal((await appeler('POST', `/api/amis/${d.id}/bloquer`, { cookie: alba.cookie })).code, 200);
  const refus = await appeler('POST', '/api/amis', { cookie: d.cookie, corps: { code: alba.code } });
  const inconnu = await appeler('POST', '/api/amis', { cookie: d.cookie, corps: { code: 'ZZZZZZZZZZ' } });
  assert.deepEqual([refus.code, refus.json], [inconnu.code, inconnu.json]);
});
test('un seul j’aime par personne, même avec 20 demandes en même temps', async () => {
  const r = await Promise.all(Array.from({ length: 20 }, () => appeler('PUT', `/api/publications/${publiee.id}/jaime`, { cookie: bilal.cookie })));
  assert.ok(r.every((x) => x.code === 200));
  assert.deepEqual((await appeler('GET', `/api/publications/${publiee.id}`, { cookie: alba.cookie })).json.publication.jaimes, { nombre: 1, moi: false, noms: ['Bilal'] });
});
test('publier deux fois la même séance ne crée qu’une publication', async () => {
  const r = await Promise.all(Array.from({ length: 6 }, () => publier(chloe, { cle: 'meme' })));
  assert.equal(new Set(r.map((x) => x.json.publication.id)).size, 1);
});
test('photo : les infos cachées disparaissent, le reste est refusé', async () => {
  const p = await appeler('GET', `/api/photos/${publiee.photos[0].id}`, { cookie: alba.cookie });
  assert.doesNotMatch(p.brut.toString('latin1'), /GPS|secret|cache/);
  assert.equal(p.entetes['content-type'], 'image/jpeg');
  assert.match(p.entetes['content-security-policy'], /sandbox/);
  assert.match(p.entetes['cache-control'], /^private/);
  const refuse = async (b) => assert.equal((await publier(chloe, { photos: [b] })).code, 400);
  await refuse(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'.repeat(4)).toString('base64'));
  await refuse(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.from('<script>alert(1)</script>'.repeat(9))]).toString('base64'));
  await refuse(jpeg({ l: 60000, h: 60000 }).toString('base64'));
  await refuse(jpeg().subarray(0, 120).toString('base64'));
  await refuse('data:image/jpeg;base64,AAAA');
  await refuse({ image: photo });
  assert.equal((await publier(chloe, { photos: Array(5).fill(photo) })).code, 400);
  for (let i = 0; i < 3000; i++) { const b = jpeg(); for (let k = 0; k < 4; k++) b[Math.floor(Math.random() * b.length)] = Math.floor(Math.random() * 256); nettoyerJpeg(b); }
});
test('les chiffres impossibles et les champs en trop sont refusés', async () => {
  const refuse = async (plus) => assert.equal((await publier(chloe, plus)).code, 400, JSON.stringify(plus).slice(0, 90));
  await refuse({ sport: 'course', stats: { duree: 1440, distance: 300 } });
  await refuse({ sport: 'course', stats: { duree: 10, distance: 10 } });
  await refuse({ stats: { duree: 120, distance: -5 } });
  await refuse({ stats: { duree: 120, distance: '8' } });
  await refuse({ stats: { duree: 1e9 } });
  await refuse({ stats: { duree: 120, poidsCorps: 70 } });
  await refuse({ sport: 'peche', stats: { duree: 60, prises: [{ espece: 'Brochet', taille: 9000 }] } });
  await refuse({ sport: 'peche', stats: { duree: 60, prises: [{ espece: 'Brochet', spot: 'secret' }] } });
  await refuse({ sport: 'peche', stats: { duree: 60 }, trace: [[[45.9, 6.13], [45.91, 6.14]]] });
  await refuse({ sport: 'basket', stats: { duree: 60, tirs: { marques: 30, tentes: 20 } } });
  await refuse({ trace: [[[45.9, 6.13, 450, 12], [45.91, 6.14, 460, 30]]] });
  await refuse({ trace: [[[NaN, 6.13], [45.91, 6.14]]] });
  await refuse({ trace: [Array(2001).fill([45, 6])] });
  await refuse({ jour: '2027-06-01' });
  await refuse({ lieu: 'mon spot' });
  await refuse({ compte: alba.id });
  await refuse({ titre: 'x'.repeat(61) });
  await refuse({ titre: ['a'] });
});
test('inscription et fiche : impossible de s’ajouter des droits ou un rang', async () => {
  for (const plus of [{ role: 'admin' }, { id: alba.id }, { code_ami: 'AAAAAAAAAA' }]) assert.equal((await appeler('POST', '/api/inscription', { ip: nouvelleIp(), corps: { invitation: 'ESSAI-CAIRN', pseudo: 'Triche', motDePasse: MDP, ...plus } })).code, 400);
  const scores = { detente: 1, shoot: 1, force: 1, vitesse: null, endurance: null, regularite: null };
  assert.equal((await appeler('PUT', '/api/moi/fiche', { cookie: bilal.cookie, corps: { scores, niveau: 3, semaine: 2, rang: 'S' } })).code, 400);
  assert.equal((await appeler('PUT', '/api/moi/fiche', { cookie: bilal.cookie, corps: { scores: { ...scores, detente: 60 }, niveau: 3, semaine: 2 } })).code, 400);
  assert.equal((await appeler('PUT', '/api/moi/fiche', { cookie: bilal.cookie, corps: { scores, niveau: 3, semaine: 2 } })).json.fiche.rang, 'D');
  const piege = await appeler('PUT', '/api/moi/fiche', { cookie: bilal.cookie, brut: '{"__proto__":{"admin":true},"scores":{},"niveau":1,"semaine":0}' });
  assert.equal(piege.code, 400);
  assert.equal({}.admin, undefined);
});
test('pseudo : pas de doublon déguisé, pas de nom réservé, pas de code dans le nom', async () => {
  for (const pseudo of ['ALBA', 'Àlba', 'аlba', 'Admin', 'ab', '<b>x</b>', 'a'.repeat(21), 'al\u202eba', '-Alba']) {
    const r = await appeler('POST', '/api/inscription', { ip: nouvelleIp(), corps: { invitation: 'ESSAI-CAIRN', pseudo, motDePasse: MDP } });
    assert.ok([400, 409].includes(r.code), pseudo);
  }
});
test('mots de passe faibles et mauvais code d’invitation refusés', async () => {
  for (const motDePasse of ['court', '1234567890', 'azertyuiop', 'aaaaaaaaaaaa', 'x'.repeat(200), 'Eliott12345']) assert.equal((await appeler('POST', '/api/inscription', { ip: nouvelleIp(), corps: { invitation: 'ESSAI-CAIRN', pseudo: 'Eliott', motDePasse } })).code, 400, motDePasse);
  assert.equal((await appeler('POST', '/api/inscription', { ip: nouvelleIp(), corps: { invitation: 'DEVINE-RIEN', pseudo: 'Eliott', motDePasse: MDP } })).code, 403);
});
test('connexion : même réponse et même durée, que le pseudo existe ou non', async () => {
  const mesurer = async (pseudo) => { const t = performance.now(); const r = await appeler('POST', '/api/connexion', { ip: nouvelleIp(), corps: { pseudo, motDePasse: 'mauvais mot de passe' } }); return { r, t: performance.now() - t }; };
  const temps = { Alba: [], Personne: [] };
  for (let i = 0; i < 9; i++) for (const p of ['Alba', 'Personne']) { const { r, t } = await mesurer(p); assert.deepEqual([r.code, r.json], [401, { erreur: 'Pseudo ou mot de passe incorrect.' }]); temps[p].push(t); }
  const milieu = (l) => l.sort((a, b) => a - b)[4];
  assert.ok(Math.abs(milieu(temps.Alba) - milieu(temps.Personne)) < Math.max(15, milieu(temps.Alba) * 0.4), JSON.stringify(temps));
});
test('trop d’essais de mot de passe : on est freiné, même en changeant d’adresse', async () => {
  const e = await creer('Eva');
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await appeler('POST', '/api/connexion', { ip: '10.7.7.7', corps: { pseudo: 'Eva', motDePasse: 'faux mot de passe' } })).code);
  assert.deepEqual([codes[9], codes[10]], [401, 429]);
  assert.equal((await appeler('POST', '/api/connexion', { ip: '10.7.7.8', corps: { pseudo: 'Eva', motDePasse: MDP } })).code, 200); // la vraie personne, chez elle, passe encore
  let dernier;
  for (let i = 0; i < 60; i++) dernier = (await appeler('POST', '/api/connexion', { ip: nouvelleIp(), corps: { pseudo: 'eva', motDePasse: 'faux mot de passe' } })).code;
  assert.equal(dernier, 429);
  assert.equal((await appeler('GET', '/api/fil', { cookie: e.cookie })).code, 200);
});
test('changer de mot de passe ferme les autres connexions, le code de secours ne sert qu’une fois', async () => {
  const f = await creer('Farid'), autre = (await appeler('POST', '/api/connexion', { ip: nouvelleIp(), corps: { pseudo: 'farid', motDePasse: MDP } })).cookie;
  const nouveau = 'riviere truite matin calme';
  assert.equal((await appeler('POST', '/api/moi/mot-de-passe', { cookie: f.cookie, corps: { ancien: 'pas le bon du tout', motDePasse: nouveau } })).code, 403);
  const r = await appeler('POST', '/api/moi/mot-de-passe', { cookie: f.cookie, corps: { ancien: MDP, motDePasse: nouveau } });
  assert.deepEqual([(await appeler('GET', '/api/fil', { cookie: autre })).code, (await appeler('GET', '/api/fil', { cookie: f.cookie })).code, (await appeler('GET', '/api/fil', { cookie: r.cookie })).code], [401, 401, 200]);
  const s = (code) => appeler('POST', '/api/secours', { ip: nouvelleIp(), corps: { pseudo: 'Farid', code, motDePasse: MDP } });
  assert.equal((await s('AAAA AAAA AAAA AAAA')).code, 401);
  assert.equal((await s(f.secours.toLowerCase())).code, 200);
  assert.equal((await s(f.secours)).code, 401);
  assert.equal((await appeler('GET', '/api/fil', { cookie: r.cookie })).code, 401);
});
test('se déconnecter et laisser passer le temps ferme vraiment la connexion', async () => {
  const g = await creer('Gaia');
  await appeler('POST', '/api/deconnexion', { cookie: g.cookie });
  assert.equal((await appeler('GET', '/api/fil', { cookie: g.cookie })).code, 401);
  const c = (await appeler('POST', '/api/connexion', { ip: nouvelleIp(), corps: { pseudo: 'Gaia', motDePasse: MDP } })).cookie, avant = heure;
  heure += 31 * 86400000;
  assert.equal((await appeler('GET', '/api/fil', { cookie: c })).code, 401);
  heure = avant;
});
test('un autre site ne peut pas agir à ma place', async () => {
  const essai = (entetes, methode = 'PUT') => appeler(methode, `/api/publications/${publiee.id}/jaime`, { cookie: alba.cookie, entetes });
  assert.equal((await essai({ Origin: 'https://pirate.exemple' })).code, 403);
  assert.equal((await essai({ Origin: 'null' })).code, 403);
  assert.equal((await essai({ Origin: `${origine}.pirate.exemple` })).code, 403);
  assert.equal((await essai({ 'Sec-Fetch-Site': 'cross-site' })).code, 403);
  assert.equal((await essai({ 'Content-Type': 'text/plain' })).code, 415);
  assert.equal((await appeler('GET', '/api/fil', { cookie: alba.cookie, entetes: { 'Sec-Fetch-Site': 'cross-site' } })).code, 403);
  assert.equal((await appeler('GET', '/api/fil', { cookie: alba.cookie, entetes: { Host: 'pirate.exemple' } })).code, 421);
  const double = await new Promise((ok) => { const s = connect(port, '127.0.0.1', () => s.write(`GET / HTTP/1.1\r\nHost: localhost:${port}\r\nHost: pirate.exemple\r\n\r\n`)); s.once('data', (x) => { s.destroy(); ok(x.toString().slice(9, 12)); }); });
  assert.equal(double, '421');
  assert.equal((await appeler('GET', '/api/etat')).entetes['access-control-allow-origin'], undefined);
});
test('adresses piégées : aucun fichier hors de l’appli', async () => {
  for (const c of ['/../serveur/serveur.mjs', '/..%2f..%2fserveur/base.mjs', '/%2e%2e/package.json', '/js/..%5c..%5cpackage.json', '/.env', '/.git/config', '/package.json', '/donnees/cairn.db', '/index.html%00', '//pirate.exemple', '/API/fil', '/api/fil/', '/api//fil', '/api/publications/1%27%20OR%201=1']) {
    const r = await appeler('GET', c, { cookie: alba.cookie });
    assert.ok([400, 404].includes(r.code), `${c} ${r.code}`);
    assert.doesNotMatch(r.brut.toString(), /at |node:|sqlite/i);
  }
  assert.equal((await appeler('GET', '/')).code, 200);
});
test('l’appli est servie avec ses protections', async () => {
  const r = await appeler('GET', '/');
  assert.match(r.brut.toString(), /<html lang="fr" data-comptes="oui">/);
  assert.match(r.entetes['content-security-policy'], /default-src 'none'; script-src 'self';.*frame-ancestors 'none'/);
  assert.equal(r.entetes['x-content-type-options'], 'nosniff');
  assert.equal(r.entetes['x-powered-by'], undefined);
  assert.equal((await appeler('GET', '/', { entetes: { 'If-None-Match': r.entetes.etag } })).code, 304);
});
test('demandes trop lourdes ou abîmées', async () => {
  assert.equal((await appeler('POST', '/api/connexion', { brut: `{"pseudo":"${'x'.repeat(30000)}"}` })).code, 413);
  for (const brut of ['', '[]', 'null', '{"pseudo":', '"a"', '{"pseudo":{"$gt":""},"motDePasse":"x"}', '{"pseudo":"Alba","motDePasse":["x"]}']) assert.equal((await appeler('POST', '/api/connexion', { ip: nouvelleIp(), brut })).code, 400, brut);
  assert.equal((await appeler('POST', '/api/connexion', { entetes: { 'Content-Encoding': 'br' } })).code, 415);
  assert.equal((await appeler('PATCH', '/api/fil', { cookie: alba.cookie })).code, 405);
  assert.equal((await appeler('GET', '/api/fil?avant=1;DROP', { cookie: alba.cookie })).code, 400);
});
test('ne plus être ami retire l’accès tout de suite, et supprimer son compte efface tout', async () => {
  const h1 = await creer('Hugo2');
  await appeler('POST', '/api/amis', { cookie: h1.cookie, corps: { code: bilal.code } });
  await appeler('POST', `/api/amis/${h1.id}/accepter`, { cookie: bilal.cookie });
  const p = (await publier(h1, { photos: [photo] })).json.publication;
  assert.equal((await appeler('GET', `/api/photos/${p.photos[0].id}`, { cookie: bilal.cookie })).code, 200);
  await appeler('DELETE', `/api/amis/${h1.id}`, { cookie: bilal.cookie });
  assert.equal((await appeler('GET', `/api/photos/${p.photos[0].id}`, { cookie: bilal.cookie })).code, 404);
  assert.equal((await appeler('POST', '/api/moi/supprimer', { cookie: h1.cookie, corps: { motDePasse: 'pas le bon du tout' } })).code, 403);
  assert.equal((await appeler('POST', '/api/moi/supprimer', { cookie: h1.cookie, corps: { motDePasse: MDP } })).code, 200);
  assert.equal((await appeler('GET', '/api/fil', { cookie: h1.cookie })).code, 401);
  assert.equal(base.compteParPseudo('hugo2'), null);
  assert.equal(base.photoVisible(h1.id, p.photos[0].id), null);
});
// Failles trouvées pendant l'audit du 24 décembre 2026 : un test pour chacune.
const dormir = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
test('mentir sur son adresse ne donne pas plus d’essais', async () => {
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await appeler('POST', '/api/connexion', { ip: `5.5.5.${i}, 10.66.0.1`, corps: { pseudo: 'Fantome', motDePasse: 'faux mot de passe' } })).code);
  assert.deepEqual([codes[9], codes[10]], [401, 429]);
  const bidon = [];
  for (let i = 0; i < 12; i++) bidon.push((await appeler('POST', '/api/connexion', { ip: `bidon-${i}`, corps: { pseudo: 'Fantome2', motDePasse: 'faux mot de passe' } })).code);
  assert.equal(bidon[10], 429);
});
test('une connexion lancée pendant un changement de mot de passe ne survit pas', async () => {
  const x = await creer('Ines'), M2 = 'nuage tempete orage pluie';
  let survit = 0, reussis = 0;
  for (let i = 0; i < 6; i++) {
    const [avant, apres] = i % 2 ? [M2, MDP] : [MDP, M2];
    const change = appeler('POST', '/api/moi/mot-de-passe', { cookie: x.cookie, corps: { ancien: avant, motDePasse: apres } });
    const vols = await Promise.all([0, 20, 40, 60].map(async (ms) => { await dormir(ms + i * 5); return appeler('POST', '/api/connexion', { ip: nouvelleIp(), corps: { pseudo: 'Ines', motDePasse: avant } }); }));
    const r = await change;
    if (r.code === 200) { reussis += 1; x.cookie = r.cookie; }
    for (const v of vols) if (v.code === 200 && (await appeler('GET', '/api/fil', { cookie: v.cookie })).code === 200) survit += 1;
  }
  assert.deepEqual([reussis, survit], [6, 0]);
});
test('récupérer son compte l’emporte toujours sur un voleur connecté', async () => {
  const x = await creer('Jade');
  let { cookie, secours } = x, mdp = MDP;
  for (let i = 0; i < 8; i++) {
    const neuf = i % 2 ? MDP : 'nuage tempete orage pluie';
    const vol = appeler('POST', '/api/moi/mot-de-passe', { cookie, corps: { ancien: mdp, motDePasse: 'pirate vole le compte ici' } });
    await dormir(i * 10);
    const s = await appeler('POST', '/api/secours', { ip: nouvelleIp(), corps: { pseudo: 'Jade', code: secours, motDePasse: neuf } });
    const v = await vol;
    assert.equal(s.code, 200);
    if (v.cookie) assert.equal((await appeler('GET', '/api/fil', { cookie: v.cookie })).code, 401);
    const l = await appeler('POST', '/api/connexion', { ip: nouvelleIp(), corps: { pseudo: 'Jade', motDePasse: neuf } });
    assert.equal(l.code, 200);
    ({ cookie } = l); secours = s.json.secours; mdp = neuf;
  }
});
test('une connexion fermée pendant un envoi lent ne peut plus rien faire', async () => {
  const x = await creer('Karim'), corps = JSON.stringify(sortie({ cle: 'lente' }));
  const code = await new Promise((ok, echec) => {
    const r = request({ host: '127.0.0.1', port, method: 'POST', path: '/api/publications', headers: { Host: `localhost:${port}`, 'X-Test-Ip': nouvelleIp(), Origin: origine, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(corps), Cookie: x.cookie } }, (res) => { res.resume(); ok(res.statusCode); });
    r.on('error', echec);
    r.write(corps.slice(0, 10));
    dormir(80).then(() => appeler('POST', '/api/deconnexion', { cookie: x.cookie })).then(() => r.end(corps.slice(10)));
  });
  assert.equal(code, 401);
});
test('un compte ne peut pas prendre toutes les places d’envoi', async () => {
  const lents = Array.from({ length: 6 }, () => { const r = request({ host: '127.0.0.1', port, method: 'POST', path: '/api/publications', headers: { Host: `localhost:${port}`, 'X-Test-Ip': '10.55.0.1', Origin: origine, 'Content-Type': 'application/json', 'Content-Length': 90000, Cookie: chloe.cookie } }, (res) => res.resume()); r.on('error', () => {}); r.write('{'); return r; });
  await dormir(150);
  assert.equal((await publier(bilal, {})).code, 200);
  lents.forEach((r) => r.destroy());
  await dormir(100);
  assert.equal((await publier(chloe, {})).code, 200);
});
test('la fiche ne garde que des rangs, jamais une position exacte', async () => {
  const scores = { detente: 2.71, shoot: 1.02, force: 3.82, vitesse: 6, endurance: null, regularite: 0 };
  const f = (await appeler('PUT', '/api/moi/fiche', { cookie: alba.cookie, corps: { scores, sources: { vitesse: 'mesure' }, rang: 'C', niveau: 3, semaine: 2 } })).json.fiche;
  assert.deepEqual(f.scores, { detente: 2.5, shoot: 1.5, force: 3.5, vitesse: 5.5, endurance: null, regularite: 0.5, elan: null, sortieVelo: null, sortieMarche: null, sortieCourse: null, montee: null, nage: null, temps: null });
});
test('pseudos imités et textes invisibles', async () => {
  for (const pseudo of ['\u0251lba', '\u0269lba', 'al\u0253a', 'a\u200blba']) assert.equal((await appeler('POST', '/api/inscription', { ip: nouvelleIp(), corps: { invitation: 'ESSAI-CAIRN', pseudo, motDePasse: MDP } })).code, 400, pseudo);
  for (const titre of ['\u200b\u200b', '\u3164', '\u2800\u200d']) assert.equal((await publier(chloe, { titre })).code, 400);
  assert.equal((await publier(chloe, { titre: `Zal${'\u0301\u0302'.repeat(20)}go 👨‍👩‍👧` })).json.publication.titre.length < 20, true);
});
test('modifier : seulement les siennes, et un trajet ne peut qu’être retiré', async () => {
  const p = (await publier(alba, { trace: [[[45.9, 6.13], [45.91, 6.14]]] })).json.publication, c = `/api/publications/${p.id}`;
  for (const qui of [bilal, chloe]) assert.equal((await appeler('PUT', c, { cookie: qui.cookie, corps: { titre: 'Pirate', texte: '' } })).code, 404);
  for (const plus of [{ trace: [[[1, 1], [2, 2]]] }, { stats: { duree: 1 } }, { sansTrajet: 'oui' }, { titre: ' ' }]) assert.equal((await appeler('PUT', c, { cookie: alba.cookie, corps: { titre: 'Nouveau', texte: '', ...plus } })).code, 400);
  const m = (await appeler('PUT', c, { cookie: alba.cookie, corps: { titre: 'Nouveau', texte: 'Texte' } })).json.publication;
  assert.deepEqual([m.titre, m.texte, m.trace], ['Nouveau', 'Texte', p.trace]);
  assert.equal((await appeler('PUT', c, { cookie: alba.cookie, corps: { titre: 'Nouveau', texte: '', sansTrajet: true } })).json.publication.trace, null);
  assert.equal((await appeler('GET', c, { cookie: bilal.cookie })).json.publication.trace, null);
});
test('voir ses appareils et déconnecter les autres', async () => {
  const x = await creer('Lou'), ouvrir = (agent) => appeler('POST', '/api/connexion', { ip: nouvelleIp(), corps: { pseudo: 'Lou', motDePasse: MDP }, entetes: { 'User-Agent': agent } });
  await ouvrir('<script>alert(1)</script>');
  const autre = (await ouvrir('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19.0 Safari/604.1')).cookie;
  const { appareils } = (await appeler('GET', '/api/moi/appareils', { cookie: autre })).json;
  assert.deepEqual(appareils.map((a) => [a.appareil, a.actuel]), [['iPhone · Safari', true], ['Appareil inconnu', false], ['Appareil inconnu', false]]);
  assert.deepEqual(Object.keys(appareils[0]).sort(), ['actuel', 'appareil', 'vu']); // aucun jeton
  assert.equal((await appeler('POST', '/api/moi/appareils/fermer', { cookie: autre })).json.fermes, 2);
  assert.deepEqual([(await appeler('GET', '/api/fil', { cookie: x.cookie })).code, (await appeler('GET', '/api/fil', { cookie: autre })).code, (await appeler('GET', '/api/fil', { cookie: alba.cookie })).code], [401, 200, 200]);
});
test('photo déjà vue : l’accès est revérifié à chaque fois', async () => {
  const c = `/api/photos/${publiee.photos[0].id}`, entetes = { 'If-None-Match': `"${publiee.photos[0].id}"` };
  assert.equal((await appeler('GET', c, { cookie: bilal.cookie })).entetes['cache-control'], 'private, no-cache');
  assert.equal((await appeler('GET', c, { cookie: bilal.cookie, entetes })).code, 304);
  assert.equal((await appeler('GET', c, { cookie: chloe.cookie, entetes })).code, 404);
  assert.equal((await appeler('GET', c, { entetes })).code, 401);
});
test('serveur plein : on ne publie plus, mais on peut toujours lire et supprimer', () => {
  const p = { cle: 'pleine', sport: 'rando', titre: 't', texte: '', jour: '2026-12-24', stats: { duree: 5 }, trace: null };
  assert.deepEqual(base.publier(chloe.id, p, [], 1000), { serveurPlein: true });
  assert.ok(base.publier(chloe.id, p, [], 5e9).id);
});
test('mots de passe : 15 caractères, ni répétés ni évidents', async () => {
  const { defautMotDePasse } = await import('../serveur/secrets.mjs');
  for (const x of ['kfzpqwxmtr', 'kX9vTq2Lm7Rb4Z', 'motdepasse12345', 'azertyuiop12345', '123456789012345', 'aaaaaaaaaaaaaaaaa', 'riviereriviereriviere', 'AlbaAlba20262026!', 'bonjour soleil 2012']) assert.ok(await defautMotDePasse(x, 'Alba'), x);
  for (const x of ['riviere caillou sapin', 'kX9vTq2Lm7Rb4Zp', '83719-40562-77193', '7a93b18840c2651', 'tasse '.repeat(3) + 'nuage']) assert.equal(await defautMotDePasse(x, 'Alba'), null, x);
});
test('des milliers de fausses adresses n’effacent pas les essais ratés d’un compte', async () => {
  await creer('Mona');
  const essai = async () => (await appeler('POST', '/api/connexion', { ip: nouvelleIp(), corps: { pseudo: 'Mona', motDePasse: 'faux mot de passe' } })).code;
  const codes = []; for (let i = 0; i < 6; i++) codes.push(...await Promise.all(Array.from({ length: 10 }, essai)));
  assert.ok(codes.every((x) => x === 401));
  assert.equal(await essai(), 429);
  for (let i = 0; i < 25000; i++) limites.permettre(`tout:adresse-${i}`, 1500, 300);
  assert.equal(await essai(), 429);
});
test('une même adresse écrite autrement garde ses limites', async () => {
  const ecritures = ['5.6.7.8', '::ffff:5.6.7.8', '::FFFF:506:708', '0:0:0:0:0:ffff:5.6.7.8'], codes = [];
  for (let i = 0; i < 12; i++) codes.push((await appeler('POST', '/api/connexion', { ip: ecritures[i % 4], corps: { pseudo: 'Fantome3', motDePasse: 'faux mot de passe' } })).code);
  assert.deepEqual([codes[9], codes[10]], [401, 429]);
});
test('demande avec un paramètre inconnu ou en double : refusée', async () => {
  for (const q of ['?admin=1', '?avant=1&avant=2', `?auteur=${bilal.id}&auteur=${alba.id}`]) assert.equal((await appeler('GET', `/api/fil${q}`, { cookie: bilal.cookie })).code, 400, q);
});
test('une limite atteinte est notée une fois, sans le pseudo tapé', async () => {
  const debut = journal.length;
  for (let i = 0; i < 15; i++) await appeler('POST', '/api/connexion', { ip: '10.99.0.1', corps: { pseudo: 'MonSecretTapeIci', motDePasse: 'faux mot de passe' } });
  const lignes = journal.slice(debut).filter((x) => x.evenement === 'limite atteinte');
  assert.deepEqual(lignes.map((x) => [x.limite, x.ip]), [['connexion', '10.99.0.1']]);
  assert.doesNotMatch(JSON.stringify(journal.slice(debut)), /secrettape/i);
});
test('le code d’invitation ne se devine pas en changeant d’adresse', async () => {
  const codes = await Promise.all(Array.from({ length: 105 }, () => appeler('POST', '/api/inscription', { ip: nouvelleIp(), corps: { invitation: 'MAUVAIS-CODE', pseudo: 'Nora', motDePasse: MDP } }).then((r) => r.code)));
  assert.deepEqual([codes.filter((x) => x === 429).length >= 5, codes.includes(200)], [true, false]);
  assert.equal((await appeler('POST', '/api/inscription', { ip: nouvelleIp(), corps: { invitation: 'ESSAI-CAIRN', pseudo: 'Nora', motDePasse: MDP } })).code, 200); // le bon code marche toujours
});
test('le journal du serveur ne contient ni mot de passe, ni pseudo, ni code', () => {
  assert.ok(journal.some((x) => x.evenement === 'connexion refusée'));
  assert.doesNotMatch(JSON.stringify(journal), /mot de passe incorrect|lac montagne|Alba|faux mot/);
  assert.deepEqual(journal.filter((x) => x.evenement === 'erreur'), []);
});
