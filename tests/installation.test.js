// Installer Cairn : le bon tuto sur chaque téléphone, et l'APK qui ouvre la bonne adresse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { adresseApk, lireNavigateur } from '../app/js/logique/installation.js';
import { creerApplication } from '../serveur/application.mjs';

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const WEBVIEW = 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36 Instagram 300';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

test('chaque téléphone est reconnu, et le navigateur caché dans une autre appli aussi', () => {
  assert.deepEqual(lireNavigateur(ANDROID), { iphone: false, android: true, cache: false });
  assert.deepEqual(lireNavigateur(WEBVIEW), { iphone: false, android: true, cache: true });
  assert.deepEqual(lireNavigateur(IPHONE, 5), { iphone: true, android: false, cache: false });
  assert.deepEqual(lireNavigateur(IPHONE.replace(/ Version.*/, ' Mobile/15E148 Instagram 300'), 5), { iphone: true, android: false, cache: true });
  assert.equal(lireNavigateur(MAC, 5).iphone, true); // un iPad
  assert.deepEqual(lireNavigateur(MAC, 0), { iphone: false, android: false, cache: false });
});
test('l’APK publique, qui ouvre le site public, n’est jamais proposée par un serveur avec des comptes', () => {
  assert.equal(adresseApk({}), 'apk/Cairn.apk');
  assert.equal(adresseApk({ comptes: 'partage' }), null);
  assert.equal(adresseApk({ comptes: 'partage', apk: 'oui' }), 'apk/Cairn-installer.apk');
});
test('le serveur donne l’APK posée à côté de la base, et rien d’autre', async () => {
  const essayer = async (contenu) => {
    const dossier = mkdtempSync(join(tmpdir(), 'cairn-apk-'));
    if (contenu) writeFileSync(join(dossier, 'Cairn.apk'), contenu);
    const { serveur, base } = creerApplication({ donnees: join(dossier, 'test.db'), origine: 'http://localhost:18931', journal: () => {} });
    await new Promise((ok) => { serveur.listen(18931, '127.0.0.1', ok); });
    try {
      const page = await (await fetch('http://localhost:18931/')).text(), r = await fetch('http://localhost:18931/apk/Cairn-installer.apk');
      return { proposee: /<html [^>]*data-apk="oui"/.test(page), code: r.status, type: r.headers.get('content-type'), corps: Buffer.from(await r.arrayBuffer()) };
    } finally { await new Promise((ok) => { serveur.close(ok); serveur.closeAllConnections(); }); base.fermer(); rmSync(dossier, { recursive: true, force: true }); }
  };
  const vraie = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), Buffer.alloc(500, 7)]), avec = await essayer(vraie);
  assert.deepEqual([avec.proposee, avec.code, avec.type], [true, 200, 'application/vnd.android.package-archive']);
  assert.ok(avec.corps.equals(vraie));
  for (const mauvais of [null, '<html>', Buffer.concat([vraie, Buffer.alloc(5e6)])]) {
    const sans = await essayer(mauvais);
    assert.deepEqual([sans.proposee, sans.code], [false, 404]);
  }
});
test('l’accueil propose l’installation sur iPhone comme sur Android, et le téléchargement ne passe pas par la copie hors ligne', () => {
  const lire = (f) => readFileSync(new URL(`../app/${f}`, import.meta.url), 'utf8');
  assert.match(lire('js/plateforme/installation.js'), /aInstaller = \(\) => \(surIphone \|\| surAndroid\) && !installee\(\)/);
  assert.match(lire('js/ecrans/accueil.js'), /installerAvant = aInstaller\(\)/);
  assert.match(lire('js/ecrans/aujourdhui.js'), /aInstaller\(\) && !installationRefusee\(\)/);
  assert.match(lire('sw.js'), /new URL\('apk\/', self\.registration\.scope\)/);
});
