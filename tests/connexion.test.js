// La connexion partagée, attaquée pour de vrai contre un faux service de comptes.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerApplication } from '../serveur/application.mjs';
import { ouvrirOidc } from '../serveur/oidc.mjs';
import { retourPropre } from '../serveur/sso.mjs';
import { fauxService } from '../outils/essai/faux-service.mjs';

const SIGNAL = 's'.repeat(64), SECRET = 'secret-du-client', dossiers = [];
const faux = await fauxService({ clientId: 'cairn', clientSecret: SECRET });
const NAVIGATION = { 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document', 'Sec-Fetch-Site': 'none' };
const compte = (lettre, plus = {}) => ({ sub: lettre.repeat(64), preferred_username: `Compte${lettre}`, email: `${lettre}@example.com`, email_verified: true, groups: ['Cairn'], ...plus });
let appli, port, origine, heure, journal;

async function demarrer(plus = {}, garder = null) {
  const dossier = garder ?? mkdtempSync(join(tmpdir(), 'cairn-sso-'));
  dossiers.push(dossier);
  port = garder ? port : 20000 + Math.floor(Math.random() * 20000);
  origine = `http://localhost:${port}`;
  const { groupeAcces, ...reste } = plus;
  const oidc = ouvrirOidc({ emetteur: faux.emetteur, clientId: 'cairn', clientSecret: SECRET, origine, groupeAcces });
  appli = { dossier, ...creerApplication({ oidc, signalSecret: SIGNAL, donnees: join(dossier, 'test.db'), origine, enteteIp: 'x-test-ip', maintenant: () => heure, journal: (x) => journal.push(x), ...reste }) };
  await new Promise((ok) => { appli.serveur.listen(port, '127.0.0.1', ok); });
}
const arreter = async () => { appli.serveur.closeAllConnections(); await new Promise((ok) => { appli.serveur.close(ok); }); appli.base.fermer(); };
beforeEach(async () => {
  if (appli) await arreter();
  heure = Date.now(); journal = [];
  Object.assign(faux.etat, { compte: null, idToken: {}, autreCle: false, panne: false, decouverte: {} });
  await demarrer();
});
after(async () => { await arreter(); faux.fermer(); for (const d of dossiers) rmSync(d, { recursive: true, force: true }); });

function requete(url, { methode = 'GET', entetes = {}, corps = '' } = {}) {
  return new Promise((ok, echec) => {
    const u = new URL(url, origine), r = request({ agent: false, host: u.hostname === 'localhost' && u.port === String(port) ? '127.0.0.1' : u.hostname, port: u.port, path: u.pathname + u.search, method: methode, headers: { Host: u.host, ...entetes } }, (res) => {
      const m = [];
      res.on('data', (x) => m.push(x));
      res.on('end', () => { const texte = Buffer.concat(m).toString(); ok({ code: res.statusCode, entetes: res.headers, lieu: res.headers.location, texte, json: () => JSON.parse(texte) }); });
    });
    r.on('error', echec);
    r.end(corps);
  });
}
// Un petit navigateur : garde ses cookies et suit les redirections.
class Navigateur {
  constructor(ip = '10.1.1.1') { this.pot = new Map(); this.ip = ip; }
  async appel(url, o = {}) {
    const u = new URL(url, origine), ici = u.origin === origine, cookie = [...this.pot].map(([k, v]) => `${k}=${v}`).join('; ');
    const r = await requete(u, { ...o, entetes: { ...(ici && { 'X-Test-Ip': this.ip, ...(cookie && { Cookie: cookie }) }), ...o.entetes } });
    for (const l of ici ? r.entetes['set-cookie'] ?? [] : []) { const [, nom, valeur] = /^([^=]+)=([^;]*)/.exec(l); if (/Max-Age=0;/.test(l)) this.pot.delete(nom); else this.pot.set(nom, valeur); }
    return r;
  }
  async page(url, entetes = {}) {
    const suite = [];
    let u = new URL(url, origine);
    for (let i = 0; i < 12; i += 1) {
      const r = await this.appel(u, { entetes: { ...NAVIGATION, ...entetes } });
      suite.push(u.href);
      if (!r.lieu) return { ...r, suite, chemin: u.href.slice(origine.length) };
      u = new URL(r.lieu, u);
    }
    throw new Error(`boucle : ${suite.join(' -> ')}`);
  }
  envoyer(methode, url, corps = {}, entetes = {}) { return this.appel(url, { methode, corps: JSON.stringify(corps), entetes: { Origin: origine, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(JSON.stringify(corps)), ...entetes } }); }
  async etat() { return (await this.appel('/api/etat')).json(); }
}
const connecter = async (c, n = new Navigateur()) => { faux.etat.compte = c; await n.page('/api/auth/login?retour=/'); return n; };
const ailleurs = (jeton) => requete('/api/auth/backchannel-logout', { methode: 'POST', entetes: { 'Content-Type': 'application/x-www-form-urlencoded' }, corps: new URLSearchParams(jeton ? { logout_token: jeton } : {}).toString() });
const signaler = (corps, secret) => requete('/api/auth/compte-modifie', { methode: 'POST', entetes: { 'Content-Type': 'application/json', ...(secret && { 'X-Thibaud-Signal': secret }) }, corps: JSON.stringify(corps) });

test('connexion par clic : bonne page, compte créé, cookies durcis, message montré une fois', async () => {
  const n = new Navigateur();
  faux.etat.compte = compte('a');
  assert.equal((await n.page(`/api/auth/login?retour=${encodeURIComponent('/?x=1#/amis')}`)).chemin, '/?x=1#/amis');
  const e = await n.etat();
  assert.deepEqual([e.moi.pseudo, e.message, e.adresseCompte], ['Comptea', 'ok', `${new URL(faux.emetteur).origin}/if/user/#/settings`]);
  assert.equal((await n.etat()).message, null);
  const depart = await new Navigateur().appel('/api/auth/login'), p = new URL(depart.lieu).searchParams;
  for (const l of depart.entetes['set-cookie']) assert.match(l, /^__Host-[a-z]+=[\w-]*; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax$/);
  assert.deepEqual([p.get('code_challenge_method'), p.get('scope'), p.get('prompt'), p.get('redirect_uri')], ['S256', 'openid email profile', null, `${origine}/api/auth/callback`]);
  assert.ok(p.get('state').length > 30 && p.get('nonce').length > 30);
});
test('les anciennes routes à mot de passe n’existent plus', async () => {
  const n = await connecter(compte('a'));
  for (const r of ['inscription', 'connexion', 'secours', 'deconnexion', 'moi/mot-de-passe']) assert.equal((await n.envoyer('POST', `/api/${r}`, { pseudo: 'Comptea', motDePasse: '' })).code, 404, r);
});
test('page de retour piégée : toujours ramené dans l’appli', async () => {
  for (const piege of ['//evil.com', 'https://evil.com', '/\\evil.com', '/.//evil.com', '/x/..//evil.com', '/\t/evil.com', '/\n/evil.com', 'javascript:alert(1)', '/api/auth/login', '/API/etat', '/x/../api/moi', '/%2e%2e//evil.com', `/${'a'.repeat(500)}`, null, '']) assert.equal(new URL(retourPropre(piege, origine), origine).href, `${origine}/`, String(piege));
  faux.etat.compte = compte('a');
  assert.equal((await new Navigateur().page(`/api/auth/login?retour=${encodeURIComponent('//evil.com')}`)).chemin, '/');
});
test('retour rejoué, volé ou avec un autre « state » : refusé', async () => {
  faux.etat.compte = compte('a');
  const n = new Navigateur(), retour = (await n.appel((await n.appel('/api/auth/login')).lieu)).lieu, avant = new Map(n.pot);
  const voleur = new Navigateur();
  await voleur.page(retour);
  assert.equal((await voleur.etat()).moi, null);
  const f = new Navigateur(), faussee = new URL((await f.appel((await f.appel('/api/auth/login')).lieu)).lieu);
  faussee.searchParams.set('state', 'autre');
  await f.appel(faussee);
  assert.deepEqual([(await f.etat()).moi], [null]);
  await n.appel(retour);
  assert.ok((await n.etat()).moi);
  const rejeu = new Navigateur();
  rejeu.pot = avant;
  await rejeu.appel(retour);
  assert.equal((await rejeu.etat()).moi, null);
  const lent = new Navigateur(), tard = (await lent.appel((await lent.appel('/api/auth/login')).lieu)).lieu;
  heure += 11 * 60000;
  await lent.appel(tard);
  assert.equal((await lent.etat()).moi, null, 'plus de 10 minutes');
});
test('faux jeton d’identité : refusé', async () => {
  const s = Math.floor(Date.now() / 1000);
  for (const faute of [{ iss: 'http://evil.example/' }, { aud: 'autre' }, { nonce: 'autre' }, { iat: s - 7200, exp: s - 3600 }, { sub: 'quelqu-un-d-autre' }]) {
    faux.etat.idToken = faute;
    assert.deepEqual([(await (await connecter(compte('a'))).etat()).moi, appli.base.nombreComptes()], [null, 0], JSON.stringify(faute));
  }
  Object.assign(faux.etat, { idToken: {}, autreCle: true });
  assert.equal((await (await connecter(compte('a'))).etat()).moi, null, 'mauvaise signature');
});
test('service de comptes trafiqué ou en panne : personne n’entre, l’appli s’ouvre quand même', async () => {
  for (const change of [{ issuer: 'http://evil.example/' }, { token_endpoint: 'http://evil.example/token' }, { jwks_uri: 'http://evil.example/jwks' }]) {
    faux.etat.decouverte = change;
    const n = await connecter(compte('a')), e = await n.etat();
    assert.deepEqual([e.moi, e.message], [null, 'indisponible'], JSON.stringify(change));
  }
  Object.assign(faux.etat, { decouverte: {}, panne: true });
  assert.equal((await new Navigateur().page('/api/auth/login')).code, 200);
  faux.etat.panne = false;
  assert.ok((await (await connecter(compte('a'))).etat()).moi, 'remarche tout seul');
});
test('e-mail non vérifié, groupe absent, compte bloqué, plus de place : refusé avec le bon message', async () => {
  const voir = async (c) => { const e = await (await connecter(c)).etat(); return [e.moi, e.message]; };
  for (const v of [false, undefined, 'true', 1]) assert.deepEqual(await voir(compte('a', { email_verified: v })), [null, 'email']);
  const n = await connecter(compte('b'));
  appli.base.bloquerCompte(appli.base.compteParSub('b'.repeat(64)).id, true);
  assert.equal((await n.etat()).moi, null, 'dehors tout de suite');
  assert.deepEqual(await voir(compte('b')), [null, 'refuse']);
  await arreter(); await demarrer({ groupeAcces: 'Cairn', comptesMax: 1 });
  assert.deepEqual(await voir(compte('a', { groups: [] })), [null, 'refuse']);
  assert.deepEqual(await voir(compte('a', { groups: 'Cairn' })), [null, 'refuse'], 'texte au lieu d’une liste');
  assert.equal((await voir(compte('a')))[1], 'ok');
  assert.deepEqual(await voir(compte('c')), [null, 'plein']);
});
test('même e-mail ou même nom, autre identifiant : deux comptes séparés', async () => {
  await connecter(compte('a', { preferred_username: 'Alba' }));
  const b = await connecter(compte('b', { preferred_username: 'álba', email: 'a@example.com' }));
  assert.equal(appli.base.nombreComptes(), 2);
  assert.equal((await b.etat()).moi.pseudo, 'álba-2');
});
test('pseudo : jamais l’adresse e-mail, ni un nom réservé, ni du code', async () => {
  const essais = { a: ['prenom.nom@exemple.fr', 'prenom.nom'], b: ['admin', 'sportif'], c: ['<img src=x onerror=1>', 'img-src-x-onerror-1-'], d: ['', 'sportif-2'], e: ['аdmin', 'sportif-3'], f: ['x'.repeat(80), 'x'.repeat(20)] };
  for (const [l, [nom, attendu]] of Object.entries(essais)) assert.equal((await (await connecter(compte(l, { preferred_username: nom, name: '' }), new Navigateur(`10.2.0.${l.charCodeAt(0)}`))).etat()).moi.pseudo, attendu, nom);
});
test('reconnexion sans clic : seulement après une première connexion, un seul essai, sans boucle ni message', async () => {
  faux.etat.compte = compte('a');
  const nouveau = await new Navigateur().page('/');
  assert.equal(nouveau.suite.length, 1, 'sans compte, on ne va nulle part');
  const n = await connecter(compte('a'));
  n.pot.delete('__Host-cairn'); n.pot.delete('__Host-auto');
  const p = await n.page('/?x=1');
  assert.ok(p.suite.some((u) => u.includes('prompt=none')));
  const e = await n.etat();
  assert.deepEqual([p.chemin, e.moi?.pseudo], ['/?x=1', 'Comptea']);
  n.pot.delete('__Host-cairn'); n.pot.delete('__Host-auto'); n.pot.delete('__Host-message');
  faux.etat.compte = null;
  assert.equal((await n.page('/')).code, 200);
  assert.deepEqual([(await n.etat()).message, (await n.page('/')).suite.length], [null, 1]);
  n.pot.delete('__Host-auto');
  for (const x of [{ 'Sec-Fetch-Dest': 'iframe' }, { 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' }, { 'Sec-Purpose': 'prefetch' }, { 'Sec-Fetch-Dest': 'empty', 'Sec-Fetch-Site': 'cross-site' }]) assert.equal((await n.page('/', x)).suite.length, 1, JSON.stringify(x));
  const copie = await n.appel('/', { entetes: { ...NAVIGATION, 'Sec-Fetch-Dest': 'empty', 'Sec-Fetch-Site': 'same-origin' } });
  assert.match(copie.lieu, /prompt=none/, 'aussi quand la page passe par le service worker');
  n.pot.delete('__Host-auto');
  faux.etat.compte = compte('z');
  assert.equal((await n.page('/')).code, 200);
  assert.deepEqual([(await n.etat()).moi, appli.base.nombreComptes()], [null, 1], 'aucun compte créé sans clic');
});
test('se déconnecter : tous les appareils, adresse nue, pas de reconnexion toute seule', async () => {
  const pc = await connecter(compte('a')), tel = await connecter(compte('a'));
  for (const x of [{ Origin: 'https://voisin.exemple.fr' }, { Origin: 'null' }, { 'Sec-Fetch-Site': 'same-site' }, { 'Content-Type': 'text/plain' }]) assert.ok((await pc.envoyer('POST', '/api/auth/logout', {}, x)).code >= 403, JSON.stringify(x));
  assert.equal((await pc.appel('/api/auth/logout')).code, 405);
  assert.ok((await pc.etat()).moi);
  const { redirection } = (await pc.envoyer('POST', '/api/auth/logout')).json();
  assert.deepEqual([new URL(redirection).pathname, new URL(redirection).search], ['/end-session', '']);
  assert.deepEqual([(await pc.etat()).moi, (await tel.etat()).moi], [null, null]);
  pc.pot.delete('__Host-auto');
  assert.equal((await pc.page('/')).suite.length, 1);
  await connecter(compte('a'), pc);
  assert.ok((await pc.etat()).moi);
});
test('déconnexion ailleurs : le vrai jeton marche une fois, les faux jamais', async () => {
  const n = await connecter(compte('a')), sub = 'a'.repeat(64), j = faux.jetonDeconnexion, vieux = Math.floor(Date.now() / 1000) - 600;
  const faussaires = [undefined, 'nimporte.quoi.ici', await j(sub, {}, { mauvaiseCle: true }), await j(sub, {}, { hs256: true }), await j(sub, {}, { entete: { typ: 'JWT' } }), await j(sub, { aud: 'autre' }), await j(sub, { iss: 'http://evil.example/' }), await j(sub, { iat: vieux }), await j(sub, { nonce: 'x' }), await j(sub, { events: {} }), await j(sub, { jti: undefined }), await j(undefined)];
  for (const [i, x] of faussaires.entries()) assert.equal((await ailleurs(x)).code, 400, `faux n° ${i}`);
  assert.ok((await n.etat()).moi);
  const bon = await j(sub);
  assert.equal((await ailleurs(bon)).code, 200);
  assert.equal((await n.etat()).moi, null);
  await arreter(); await demarrer({}, appli.dossier);
  assert.equal((await ailleurs(bon)).code, 400, 'rejoué après un redémarrage');
  assert.equal((await ailleurs(await j('b'.repeat(64)))).code, 200, 'compte inconnu : même réponse');
});
test('signal « compte modifié » : secret obligatoire, puis chaque appareil relit une fois', async () => {
  const pc = await connecter(compte('a')), tel = await connecter(compte('a')), corps = { type: 'compte-modifie', sub: 'a'.repeat(64) };
  assert.deepEqual([(await signaler(corps)).code, (await signaler(corps, 'x'.repeat(64))).code, (await signaler({ type: 'ignore' }, SIGNAL)).code, (await signaler({ ...corps, sub: 'inconnu' }, SIGNAL)).code], [403, 403, 400, 204]);
  assert.equal((await pc.page('/')).suite.length, 1);
  heure += 1000;
  assert.equal((await signaler(corps, SIGNAL)).code, 204);
  faux.etat.compte = compte('a', { preferred_username: 'NouveauNom' });
  for (const n of [pc, tel]) {
    heure += 1000;
    assert.ok((await n.page('/')).suite.length > 1);
    assert.equal((await n.etat()).moi.pseudo, 'NouveauNom');
    n.pot.delete('__Host-relu');
    assert.equal((await n.page('/')).suite.length, 1);
  }
  await arreter(); await demarrer({ signalSecret: '' });
  assert.equal((await signaler(corps, '')).code, 403, 'sans secret réglé, tout est refusé');
});
test('relecture : jamais de bascule vers une autre personne, droit retiré = dehors partout, panne = on reste', async () => {
  await arreter(); await demarrer({ groupeAcces: 'Cairn' });
  const n = await connecter(compte('a')), tel = await connecter(compte('a'));
  const relire = async () => { heure += 25 * 3600000; n.pot.delete('__Host-relu'); return n.page('/'); };
  faux.etat.compte = compte('b');
  assert.ok((await relire()).suite.length > 1);
  assert.equal((await n.etat()).moi.pseudo, 'Comptea');
  faux.etat.compte = null;
  await relire();
  assert.ok((await n.etat()).moi, 'plus de session là-bas : on reste');
  faux.etat.panne = true;
  assert.equal((await relire()).code, 200);
  assert.ok((await n.etat()).moi);
  Object.assign(faux.etat, { panne: false, compte: compte('a', { groups: [] }) });
  await relire();
  assert.deepEqual([(await n.etat()).moi, (await tel.etat()).moi], [null, null]);
});
test('la connexion dure 14 jours au plus, change à chaque fois et survit à un redémarrage', async () => {
  const n = await connecter(compte('a')), premier = n.pot.get('__Host-cairn');
  await connecter(compte('a'), n);
  assert.notEqual(n.pot.get('__Host-cairn'), premier);
  assert.equal((await new Navigateur().appel('/api/amis', { entetes: { Cookie: `__Host-cairn=${premier}` } })).code, 401, 'l’ancien cookie est mort');
  await arreter(); await demarrer({}, appli.dossier);
  for (let j = 0; j < 13; j += 1) { heure += 86400000; assert.ok((await n.etat()).moi, `jour ${j + 1}`); }
  heure += 86400000 + 1000;
  assert.equal((await n.etat()).moi, null);
});
test('supprimer son compte : tout est effacé, rien n’est recréé en silence', async () => {
  const n = await connecter(compte('a'));
  assert.equal((await n.envoyer('POST', '/api/moi/supprimer', {})).code, 400);
  assert.equal((await n.envoyer('POST', '/api/moi/supprimer', { confirmation: 'SUPPRIMER' }, { Origin: 'https://voisin.exemple.fr' })).code, 403);
  assert.equal((await n.envoyer('POST', '/api/moi/supprimer', { confirmation: 'SUPPRIMER' })).code, 200);
  n.pot.delete('__Host-auto');
  await n.page('/');
  assert.deepEqual([(await n.etat()).moi, appli.base.nombreComptes()], [null, 0]);
});
test('les amis marchent pareil : rien ne se voit sans accord', async () => {
  const a = await connecter(compte('a')), b = await connecter(compte('b')), moiA = (await a.etat()).moi, moiB = (await b.etat()).moi;
  const p = (await a.envoyer('POST', '/api/publications', { cle: 'x', sport: 'rando', titre: 'Tour', texte: '', jour: new Date(heure).toISOString().slice(0, 10), stats: { duree: 60, distance: 5, denivele: 100 }, photos: [] })).json().publication;
  const vu = await b.appel(`/api/publications/${p.id}`);
  assert.equal(vu.code, 404, vu.texte);
  assert.equal((await b.envoyer('DELETE', `/api/publications/${p.id}`)).code, 404);
  assert.equal((await b.envoyer('POST', '/api/amis', { code: moiA.codeAmi })).code, 200);
  assert.equal((await b.appel(`/api/publications/${p.id}`)).code, 404, 'demande pas encore acceptée');
  await a.envoyer('POST', `/api/amis/${moiB.id}/accepter`);
  assert.equal((await b.appel(`/api/publications/${p.id}`)).code, 200);
  assert.equal((await new Navigateur().appel('/api/fil')).code, 401);
});
test('réseau : mauvaise machine, mauvais nom de site, cookie en double', async () => {
  assert.equal((await requete('/', { entetes: { Host: 'evil.com' } })).code, 421);
  const n = await connecter(compte('a')), bon = n.pot.get('__Host-cairn');
  assert.equal((await requete('/api/amis', { entetes: { Cookie: `__Host-cairn=${bon}; __Host-cairn=${bon}` } })).code, 401);
  await arreter(); await demarrer({ proxys: ['100.64.0.1'] });
  assert.equal((await requete('/', { entetes: { 'X-Forwarded-For': '100.64.0.1', 'X-Test-Ip': '100.64.0.1' } })).code, 403);
  assert.deepEqual([(await requete('/sante')).code, (await requete('/sante')).texte], [200, 'ok']);
});
test('trop d’essais : freiné, avec un message', async () => {
  const n = new Navigateur('10.3.3.3');
  let r;
  for (let i = 0; i < 21; i += 1) r = await n.appel('/api/auth/login');
  assert.equal(r.lieu, '/');
  assert.equal((await n.etat()).message, 'trop');
  assert.match((await new Navigateur('10.3.3.4').appel('/api/auth/login')).lieu, /\/authorize\?/, 'les autres peuvent toujours se connecter');
});
test('ni e-mail, ni jeton, ni secret : pas dans la base, pas dans le journal', async () => {
  const n = await connecter(compte('a'));
  await ailleurs('faux');
  await signaler({}, 'mauvais-secret');
  const base = readdirSync(appli.dossier).map((f) => readFileSync(join(appli.dossier, f)).toString('latin1')).join(''), notes = JSON.stringify(journal);
  for (const x of ['a@example.com', n.pot.get('__Host-cairn'), SECRET, SIGNAL, 'eyJ']) { assert.ok(!base.includes(x), `base : ${x.slice(0, 6)}`); assert.ok(!notes.includes(x), `journal : ${x.slice(0, 6)}`); }
  assert.ok(!notes.includes('Comptea') && !notes.includes('mauvais-secret'));
});
test('réglages faux : le serveur refuse de démarrer', () => {
  const bon = { emetteur: 'https://comptes.exemple.fr/application/o/cairn/', clientId: 'x', clientSecret: 'y', origine: 'https://cairn.exemple.fr' };
  assert.ok(ouvrirOidc(bon));
  for (const faute of [{ emetteur: 'http://comptes.exemple.fr/' }, { emetteur: 'http://localhost:9/' }, { clientSecret: '' }, { clientId: undefined }]) assert.throws(() => ouvrirOidc({ ...bon, ...faute }), JSON.stringify(faute));
  assert.throws(() => creerApplication({ oidc: ouvrirOidc(bon), signalSecret: 'court', donnees: join(appli.dossier, 'x.db'), origine: bon.origine }));
});
