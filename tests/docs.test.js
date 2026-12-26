// La documentation doit rester vraie : chaque fichier, écran, commande et seuil qu'elle cite existe encore.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { STATS, STATS_SORTIES } from '../app/js/config/seuils.js';
import { FORMAT } from '../app/js/logique/sauvegarde.js';

const RACINE = new URL('../', import.meta.url), DOCS = new URL('docs/', RACINE);
const lire = (f) => readFileSync(new URL(f, RACINE), 'utf8');
const pages = readdirSync(DOCS).filter((f) => f.endsWith('.md')).map((f) => [f, lire(`docs/${f}`)]);
const JAMAIS_LA = new Set(['Node.js', 'exemple.js', 'fichier.js', 'ecrans/exemple.js']); // des exemples, ou un fichier fait pour manquer

test('les liens et les fichiers cités existent', () => {
  const connus = ['app', 'serveur', 'outils', 'tests', 'docs'].flatMap((d) => readdirSync(new URL(`${d}/`, RACINE), { recursive: true }).map((f) => `/${d}/${f.replaceAll('\\', '/')}`)).concat(readdirSync(RACINE).map((f) => `/${f}`)); // et la racine
  for (const [page, texte] of pages) {
    for (const [, lien] of texte.matchAll(/\]\((?!https?:)([^)#]+)[^)]*\)/g)) assert.ok(existsSync(new URL(lien, DOCS)), `${page} : ${lien}`);
    const prose = texte.replace(/```js[\s\S]*?```/g, '');
    for (const [, f] of prose.matchAll(/(?<![\w./-])((?:[\w-]+\/)*[\w-]+\.(?:js|mjs|py|java|css|json|test\.js))(?![\w-])/g)) {
      if (!JAMAIS_LA.has(f)) assert.ok(connus.some((c) => c.endsWith(`/${f}`)), `${page} : ${f}`);
    }
  }
});
test('les écrans et les commandes cités existent', () => {
  const routes = [...lire('app/js/app.js').matchAll(/^ {2}\[(\/\^#.*?\$\/), '([\w-]+)\./gm)].map(([, m]) => new RegExp(m.slice(1, -1)));
  const scripts = JSON.parse(lire('package.json')).scripts;
  for (const [page, texte] of pages) {
    for (const [, a] of texte.replace(/```js[\s\S]*?```/g, '').matchAll(/`(#\/[a-z/-]+)`/g)) assert.ok(routes.some((r) => r.test(a)), `${page} : ${a}`);
    for (const [, s] of texte.matchAll(/npm run ([\w-]+)/g)) assert.ok(scripts[s], `${page} : npm run ${s}`);
  }
});
test('les seuils et le format écrits sont les vrais', () => {
  const texte = lire('docs/1-appli.md');
  for (const s of [...STATS, ...STATS_SORTIES]) assert.ok(texte.includes(`| ${['D', 'C', 'B', 'A', 'S'].map((r) => String(s.seuils[r]).replace('.', ',')).join(' | ')} |`), s.nom);
  assert.ok(lire('docs/5-donnees.md').includes(`format: ${FORMAT}`));
});
test('aucune donnée personnelle dans la documentation', () => {
  for (const [page, texte] of pages) assert.doesNotMatch(texte, /[\w.]+@[\w-]+\.\w+|C:\\Users|-?\d{1,2}\.\d{4,}/, page);
});
