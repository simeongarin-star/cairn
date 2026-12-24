import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { readdirSync, readFileSync } from 'node:fs';
import { calculer } from '../outils/preparer.mjs';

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
  for (const t of [clair, sombre]) {
    for (const [a, b, min] of [['encre', 'surface', 4.5], ['encre-2', 'surface', 4.5], ['encre-2', 'fond', 4.5], ['encre-2', 'surface-2', 4.5], ['accent', 'surface', 4.5],
      ['sur-accent', 'accent', 4.5], ['danger', 'surface', 4.5], ['scene-encre', 'scene-ciel', 4.5], ['scene-encre', 'scene-pres', 4.5], ['scene-lettre', 'scene-pierre', 4.5], ['message-action', 'message-fond', 4.5], ['graphique', 'surface', 3], ['bord-champ', 'surface', 3],
      ...[...'edcbas'].map((r) => [`sur-rang-${r}`, `rang-${r}`, 4.5])]) {
      assert.ok(contraste(t[a], t[b]) >= min, `${a} sur ${b} : ${contraste(t[a], t[b]).toFixed(2)}`);
    }
  }
});
