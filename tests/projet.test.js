import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { calculer, versionSuivante } from '../outils/preparer.mjs';
import { DATE, VERSION } from '../app/js/config/version.js';

const APP = new URL('../app/', import.meta.url);
const fichiers = readdirSync(APP, { recursive: true }).map((f) => f.replaceAll('\\', '/'));
const lire = (f) => readFileSync(new URL(f, APP), 'utf8');

test('sw.js est à jour (sinon : npm run preparer)', () => {
  const { actuel, nouveau } = calculer();
  assert.equal(actuel.replaceAll('\r\n', '\n'), nouveau.replaceAll('\r\n', '\n'));
});
test('le mode hors ligne ne garde jamais les données des amis', () => {
  const ecoutes = {}, scope = 'https://exemple.test/cairn/';
  runInNewContext(lire('sw.js'), { self: { addEventListener: (n, f) => { ecoutes[n] = f; }, registration: { scope } }, location: { origin: 'https://exemple.test' }, URL, caches: { open: async () => ({ match: async () => 'copie' }) } });
  const pris = (url) => { let oui = false; ecoutes.fetch({ request: { method: 'GET', url: scope + url }, respondWith: () => { oui = true; } }); return oui; };
  assert.deepEqual(['js/app.js', 'api/fil', 'api/photos/x'].map(pris), [true, false, false]);
});
test('le look reste dans variables.css', () => {
  for (const f of fichiers.filter((x) => /\.(css|js)$/.test(x) && !x.endsWith('variables.css') && !x.startsWith('vendor/'))) {
    assert.doesNotMatch(lire(f), /#[0-9a-f]{6}\b|\brgba?\(|\bhsla?\(/i, f);
  }
  const definies = new Set((lire('style/variables.css') + lire('style/carte.css')).match(/--[\w-]+(?=:)/g));
  for (const [, v] of (lire('style/composants.css') + lire('style/carte.css')).matchAll(/var\((--[\w-]+)/g)) assert.ok(definies.has(v), v);
});
test('la logique ne dépend pas de l’écran', () => {
  for (const f of fichiers.filter((x) => /^js\/(logique|config)\/.*\.js$/.test(x))) {
    assert.doesNotMatch(lire(f), /\b(document|window|localStorage|indexedDB)\b|interface\/|ecrans\//, f);
  }
});
test('contraste des textes suffisant dans les deux thèmes', () => {
  const css = lire('style/variables.css');
  const [clair, sombre] = css.split('[data-theme="sombre"]').map((b) => Object.fromEntries([...b.matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]])));
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0);
  const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  for (const s of ['basket', 'muscu', 'course', 'velo', 'rando', 'marche', 'peche', 'natation', 'foot', 'tennis', 'autre']) {
    assert.ok(contraste('#ffffff', clair[`sport-${s}`]) >= 4.5, s);
    for (const t of [clair, sombre]) for (const fond of ['surface', 'sur-accent']) assert.ok(contraste(t[`ton-${s}`], t[fond]) >= 4.5, `${s} sur ${fond}`);
  }
  for (const t of [clair, { ...clair, ...sombre }]) {
    for (const [a, b, min] of [['encre', 'surface', 4.5], ['encre-2', 'surface', 4.5], ['encre-2', 'fond', 4.5], ['encre-2', 'surface-2', 4.5], ['accent', 'surface', 4.5],
      ['sur-accent', 'accent', 4.5], ['danger', 'surface', 4.5], ['scene-encre', 'scene-ciel', 4.5], ['scene-encre', 'scene-pres', 4.5], ['scene-lettre', 'scene-pierre', 4.5], ['message-action', 'message-fond', 4.5], ['graphique', 'surface', 3], ['bord-champ', 'surface', 3],
      ...[...'edcbas'].map((r) => [`sur-rang-${r}`, `rang-${r}`, 4.5])]) {
      assert.ok(contraste(t[a], t[b]) >= min, `${a} sur ${b} : ${contraste(t[a], t[b]).toFixed(2)}`);
    }
  }
});
test('l’appli continue de marcher avec une APK trop vieille', async () => {
  const recu = [];
  globalThis.CairnAndroid = { dire: (x) => recu.push(x), partager() { throw new Error('Method not found'); } };
  const { android, dansApk } = await import('../app/js/plateforme/android.js');
  const avertir = console.warn;
  console.warn = () => {};
  assert.deepEqual([dansApk, android('dire', 'ok'), android('partager', 'x'), android('inconnu')], [true, true, false, false]);
  console.warn = avertir;
  delete globalThis.CairnAndroid;
  assert.deepEqual(recu, ['ok']);
  // Une demande directe, sans protection, viderait l'écran le jour où l'APK et l'appli n'ont pas la même version.
  for (const f of fichiers.filter((x) => x.endsWith('.js') && !/plateforme\/(android|theme)\.js$/.test(x))) assert.doesNotMatch(lire(f), /CairnAndroid/, f);
});
test('l’APK demande le minimum et n’ouvre que Cairn en https', () => {
  const source = (f) => readFileSync(new URL(`../outils/android/${f}`, import.meta.url), 'utf8');
  const manifeste = source('AndroidManifest.xml'), java = source('java/Pont.java'), ecran = source('java/Ecran.java');
  assert.deepEqual([...manifeste.matchAll(/permission\.([A-Z_]+)"/g)].map((m) => m[1]).sort(), ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'CAMERA', 'INTERNET', 'REQUEST_INSTALL_PACKAGES', 'UPDATE_PACKAGES_WITHOUT_USER_ACTION', 'VIBRATE']);
  assert.match(manifeste, /allowBackup="false"/);
  assert.match(manifeste, /usesCleartextTraffic="false"/);
  assert.match(source('fabriquer.mjs'), /'https:\/\/simeongarin-star\.github\.io\/cairn\/'/);
  // Un seul morceau est ouvert aux autres applis : l'écran que lance l'icône. Et il n'accepte qu'une courte liste d'écrans.
  assert.equal([...manifeste.matchAll(/android:exported="true"/g)].length, 1);
  assert.match(manifeste, /name="\.Ecran" android:exported="true"/);
  const accepte = new RegExp(`^${ecran.match(/r\.matches\("([^"]+)"\)/)[1]}$`);
  for (const bon of ['#/accueil', '#/lancer/basket', '#/prevue/0f-A1']) assert.match(bon, accepte);
  for (const piege of ['https://exemple.fr', 'javascript:alert(1)', '#/lancer/../x', "#/profil');alert(1)//", '#/reglages', '#/prevue/a b', '#/accueil\n']) assert.doesNotMatch(piege, accepte);
  // L'image partagée est prêtée en lecture, par son nom exact, jamais un autre fichier de l'appli.
  const partage = source('java/Partage.java');
  assert.match(manifeste, /<provider android:name="\.Partage"[^>]*android:exported="false" android:grantUriPermissions="true" \/>/);
  assert.match(partage, /FLAG_GRANT_READ_URI_PERMISSION/); assert.doesNotMatch(partage, /GRANT_WRITE|MODE_READ_WRITE|PERSISTABLE/);
  const nomPermis = new RegExp(`^${partage.match(/NOM = "([^"]+)"/)[1].replaceAll('\\\\', '\\')}$`);
  assert.match('cairn-2026-12-23.jpg', nomPermis);
  for (const piege of ['../cairn.jpg', 'a/b.jpg', '.jpg', 'x.jpg.apk', 'x.html', '..']) assert.doesNotMatch(piege, nomPermis);
  // La photo prise pour l'appli : un seul fichier vide est prêté à l'appareil photo, repris après, effacé à l'ouverture suivante.
  assert.match(partage, /if \(!"r"\.equals\(mode\) && !estPhoto\(u\)\) throw new FileNotFoundException\(\);/);
  assert.match(partage, /estPhoto\(Uri u\) \{ return u\.getPathSegments\(\)\.size\(\) == 2 && "photo"\.equals/);
  assert.match(ecran, /revokeUriPermission\(photo, Intent\.FLAG_GRANT_WRITE_URI_PERMISSION/);
  assert.match(ecran, /Adresse\.choisir\(this\);\s+Partage\.oublierPhoto\(this\);/);
  // Les pages de connexion s'ouvrent dans la même fenêtre : chaque demande vérifie donc qu'elle vient de Cairn.
  for (const corps of java.split('@JavascriptInterface').slice(1)) assert.match(corps, /ecran\.(pourCairn|runOnUiThread\(\(\) -> ecran\.bagage)/);
  assert.match(ecran, /void pourCairn\(Runnable action\) \{ runOnUiThread\(\(\) -> \{ if \(etape == Demenagement\.NON && surCairn\(\)\) action\.run\(\); \}\); \}/);
  assert.match(ecran, /setAllowFileAccess\(false\)/);
  assert.match(ecran, /setWebContentsDebuggingEnabled\(Reglages\.ESSAI\)/);
  assert.match(ecran, /h\.cancel\(\)/);
  assert.doesNotMatch(ecran, /\.proceed\(/);
  assert.match(manifeste, /taskAffinity=""/);
  const promises = [...java.matchAll(/@JavascriptInterface public void (\w+)/g)].map((m) => m[1]);
  const voulues = fichiers.filter((x) => /^js\/.*\.js$/.test(x)).flatMap((f) => [...lire(f).matchAll(/\b(?:android|parAndroid)\('(\w+)'/g)].map((m) => m[1]));
  for (const nom of voulues) assert.ok(promises.includes(nom), nom);
});
test('l’APK ne se met à jour qu’avec le fichier de Cairn, vérifié', () => {
  const source = (f) => readFileSync(new URL(`../outils/android/${f}`, import.meta.url), 'utf8');
  const m = source('java/MiseAJour.java'), pont = source('java/Pont.java');
  assert.match(m, /new URL\(Reglages\.ADRESSE \+ "apk\/Cairn\.apk"\)/); assert.equal([...m.matchAll(/new URL\(/g)].length, 1); // l'adresse ne vient jamais de la page
  assert.match(m, /setInstanceFollowRedirects\(false\)/); assert.match(m, /"\[0-9a-f\]\{64\}"/);
  assert.match(m, /if \(!empreinte\.equals\(empreinteDe\(fichier\(c\)\)\)\) throw/);
  assert.match(m, /!c\.getPackageName\(\)\.equals\(p\.packageName\) \|\| numero\(p\) != voulue/);
  assert.match(pont, /miseAJour\(int numero, String empreinte\)/); assert.match(pont, /installerApk\(\)/);
  assert.match(source('AndroidManifest.xml'), /name="\.MiseAJour\$Suite" android:exported="false"/);
  // L'APK publique ne contient aucune adresse de serveur, et celle qui est publiée est bien celle annoncée.
  assert.match(source('fabriquer.mjs'), /!publier && existsSync\(fichier\)/);
  const annonce = JSON.parse(readFileSync(new URL('../app/apk/version.json', import.meta.url), 'utf8'));
  assert.equal(createHash('sha256').update(readFileSync(new URL('../app/apk/Cairn.apk', import.meta.url))).digest('hex'), annonce.empreinte);
  assert.match(source('fabriquer.mjs'), new RegExp(`numero: ${annonce.numero} \\}`));
});
test('une mise à jour ne coupe jamais ce qu’on est en train de faire', async () => {
  const { peutRecharger } = await import('../app/js/plateforme/mise-a-jour.js');
  const calme = { hash: '#/accueil', brouillons: false, saisie: false };
  assert.ok(peutRecharger(calme)); assert.ok(peutRecharger({ ...calme, hash: '' }));
  for (const x of [{ brouillons: true }, { saisie: true }, { hash: '#/gps' }, { hash: '#/proposer' }, { hash: '#/match' }, { hash: '#/filmer' }, { hash: '#/sos' }, { hash: '#/modifier/1' }]) assert.equal(peutRecharger({ ...calme, ...x }), false, JSON.stringify(x));
});
test('une mesure aux détails abîmés ne bloque pas l’écran', async () => {
  const { METHODES, resumeMesure } = await import('../app/js/logique/mesures.js');
  for (const methode of [...Object.keys(METHODES), '__proto__', 'constructor', undefined]) for (const details of [{}, { secondes: {}, touche: '<img>', marge: 'x' }, null, undefined]) assert.doesNotThrow(() => resumeMesure({ methode, details }));
  assert.equal(resumeMesure({ methode: 'filme', details: { secondes: 0.5 } }), 'filmé');
});

// La navigation : un lien vers un écran qui n'existe pas renverrait à l'accueil sans rien dire.
test('chaque onglet et chaque lien interne mène à un écran', () => {
  const app = readFileSync(new URL('../app/js/app.js', import.meta.url), 'utf8'), dossier = new URL('../app/js/ecrans/', import.meta.url);
  const routes = [...app.matchAll(/^ {2}\[(\/\^.*?\$\/),/gm)].map((m) => new RegExp(m[1].slice(1, -1)));
  assert.ok(routes.length > 30);
  const onglets = [...app.match(/const ONGLETS = (.*);/)[1].matchAll(/\['(\w+)'/g)].map((m) => m[1]);
  assert.equal(onglets.length, 5);
  const liens = new Set(onglets.map((id) => `#/${id}`));
  for (const f of readdirSync(dossier)) for (const m of readFileSync(new URL(f, dossier), 'utf8').matchAll(/'(#\/[\w/-]+)'/g)) liens.add(m[1]);
  const perdus = [...liens].filter((l) => !routes.some((r) => r.test(l) || r.test(`${l}/x`) || r.test(`${l}x`)));
  assert.deepEqual(perdus, []);
});
test('chaque nom importé existe dans le fichier d’où il vient (sinon l’appli reste blanche)', () => {
  let n = 0;
  for (const f of fichiers.filter((x) => /^js\/.*\.js$/.test(x))) for (const [, noms, ou] of lire(f).matchAll(/^import \{([^}]+)\} from '(\.[^']+)';/gm)) {
    const code = readFileSync(new URL(ou, new URL(f, APP)), 'utf8');
    for (const nom of noms.split(',').map((x) => x.trim().split(' as ')[0]).filter(Boolean)) { n += 1; assert.match(code, new RegExp(`export (async )?(function\\*?|const|let|class) ${nom}\\b|export \\{[^}]*\\b${nom}\\b|export const [^;]*[,\\s]${nom} =`), `${f} : ${nom}`); }
  }
  assert.ok(n > 500);
});

test('le numéro de version est lisible, et augmente tout seul quand l’appli a changé depuis la dernière publication', () => {
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
  assert.match(DATE, /^20\d\d-\d\d-\d\d$/);
  const v = (ici, enLigne, empreinteIci, empreinteEnLigne) => versionSuivante({ ici, enLigne, empreinteIci, empreinteEnLigne });
  assert.equal(v('1.6.9', '1.6.9', 'a', 'b'), '1.6.10');
  assert.equal(v('1.6.0', '1.6.0', 'a', 'a'), '1.6.0', 'rien de changé');
  assert.equal(v('1.7.0', '1.6.4', 'a', 'b'), '1.7.0', 'déjà changé à la main, ou déjà augmenté');
  assert.equal(v('1.6.0', undefined, 'a', undefined), '1.6.0', 'sans git ou jamais publié');
});
test('chaque fichier de l’appli se lit sans faute de syntaxe', async () => {
  const { stripTypeScriptTypes } = await import('node:module'); // lit tout le fichier, et s'arrête à la première faute
  for (const f of fichiers.filter((x) => /^(js\/.*|sw)\.js$/.test(x))) assert.doesNotThrow(() => stripTypeScriptTypes(lire(f)), f);
  assert.throws(() => stripTypeScriptTypes('const a = `x\';'));
});
