// Poissons en photo, dessins de muscu, voix, passage de rang, vérification du téléphone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { POISSONS, SOURCES, TRAITS } from '../app/js/config/poissons.js';
import { PHOTOS_POISSONS } from '../app/js/config/photos-poissons.js';
import { VERSION_IA } from '../app/js/config/poissons-ia.js';
import { ESPECES } from '../app/js/config/peche.js';
import { EXERCICES } from '../app/js/config/exercices.js';
import { avisPhoto } from '../app/js/logique/poissons.js';
import { calculer, preparerModele } from '../app/js/logique/reseau-neurones.js';
import { choisirVoix, voixFrancaises } from '../app/js/logique/voix.js';
import { monteeDeRang } from '../app/js/logique/rangs.js';
import { resumeVerif } from '../app/js/logique/telephone.js';

const app = (f) => new URL(`../app/${f}`, import.meta.url), octets = (f) => { const b = readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };

test('chaque poisson a sa fiche, sa photo et son auteur', () => {
  const ids = POISSONS.map((p) => p.id), traits = TRAITS.map(([t]) => t);
  for (const e of ESPECES.map((x) => x.nom ?? x).filter((n) => n !== 'Autre')) assert.ok(POISSONS.some((p) => p.nom === e), e);
  for (const p of POISSONS) {
    const [auteur, licence, observation] = PHOTOS_POISSONS[p.id];
    assert.ok(auteur.length > 1 && ['CC0', 'CC BY'].includes(licence) && Number.isInteger(observation), p.id);
    const taille = statSync(app(`photos/${p.id}.webp`)).size;
    assert.ok(taille > 3000 && taille < 60000, `${p.id} ${taille}`);
    assert.ok(!readFileSync(app(`photos/${p.id}.webp`)).includes('Exif'), 'pas de position cachée dans la photo');
    assert.ok(p.reperes.length >= 2 && p.traits.every((t) => traits.includes(t)) && p.pieges.every(([a]) => ids.includes(a) && a !== p.id), p.id);
  }
  assert.ok(SOURCES.every(([, u]) => u.startsWith('https://')));
});
test('l’IA des poissons : la même réponse que l’originale, et hors de la copie automatique', () => {
  const plan = JSON.parse(readFileSync(app('ia/poissons.json'), 'utf8')), poids = octets(app('ia/poissons.bin'));
  assert.equal(poids.byteLength, plan.octets);
  assert.ok(poids.byteLength < 1e7);
  assert.deepEqual([...plan.classes].sort(), ['autre', ...POISSONS.map((p) => p.id)].sort());
  const essai = JSON.parse(readFileSync(new URL('./poisson-essai.json', import.meta.url), 'utf8')), rgb = Buffer.from(essai.rgb, 'base64'), n = plan.taille ** 2, petit = essai.taille, k = plan.taille / petit, x = new Float32Array(3 * n);
  for (let i = 0; i < n; i += 1) { const j = Math.floor(i / plan.taille / k) * petit + Math.floor((i % plan.taille) / k); for (let c = 0; c < 3; c += 1) x[c * n + i] = rgb[j * 3 + c] / 255; }
  const p = calculer(preparerModele(plan, poids), x);
  assert.ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-4);
  essai.attendu.forEach((v, i) => assert.ok(Math.abs(v - p[i]) < 0.005, `${plan.classes[i]} ${v} ${p[i]}`));
  assert.ok(!readFileSync(app('sw.js'), 'utf8').includes('ia/poissons.bin'));
  assert.match(VERSION_IA, /^[0-9a-f]{10}$/);
  assert.ok(existsSync(app('js/plateforme/ia-ouvrier.js')));
});
test('photo : elle avoue quand elle ne sait pas', () => {
  assert.equal(avisPhoto([['brochet', 0.93], ['sandre', 0.03]]).titre, 'C’est sûrement');
  assert.deepEqual(avisPhoto([['gardon', 0.5], ['rotengle', 0.35], ['autre', 0.13]]).choix.map((c) => c.id), ['gardon', 'rotengle']);
  assert.deepEqual(avisPhoto([['autre', 0.9], ['carpe', 0.05]]), { titre: 'Je ne suis pas sûr', conseil: 'Rapproche-toi, de côté, en pleine lumière.', choix: [] });
  assert.equal(avisPhoto([['tanche', 0.3], ['carpe', 0.2]]).titre, 'Je ne suis pas sûr');
});
test('chaque exercice de muscu a son dessin et ses mots', () => {
  const s = readFileSync(app('js/interface/dessins-muscu.js'), 'utf8');
  for (const e of EXERCICES) assert.ok(s.includes(`'${e.id}'`) || new RegExp(`\\b${e.id}: `).test(s), e.id);
});
test('voix : toujours une française du téléphone, la plus naturelle', () => {
  const v = (name, lang, plus = {}) => ({ name, lang, voiceURI: name, localService: true, ...plus });
  const l = [v('Samantha', 'en-US', { default: true }), v('Eddy (Français (France))', 'fr-FR'), v('Thomas', 'fr-FR'), v('Audrey (Premium)', 'fr-FR'), v('Amélie', 'fr-CA'), v('Google français', 'fr-FR', { localService: false })];
  assert.equal(choisirVoix(l).name, 'Audrey (Premium)');
  assert.equal(choisirVoix(l, 'Thomas').name, 'Thomas');
  assert.equal(choisirVoix(l.slice(0, 1)), null);
  assert.equal(voixFrancaises(l).at(-1).name, 'Eddy (Français (France))');
  assert.ok(!voixFrancaises(l).some((x) => x.name.startsWith('Google')), 'rien ne sort du téléphone');
});
test('passage de rang : seulement quand on monte', () => {
  assert.deepEqual(monteeDeRang('C', 'B'), { rang: 'B', premier: false, pierres: 4, nouvelles: [3] });
  assert.deepEqual(monteeDeRang(null, 'D'), { rang: 'D', premier: true, pierres: 2, nouvelles: [0, 1] });
  for (const [a, b] of [['B', 'B'], ['B', 'C'], ['B', null], [undefined, undefined]]) assert.equal(monteeDeRang(a, b), null);
});
test('vérification du téléphone : rien de personnel dans le résumé', () => {
  const r = resumeVerif({ gps: { nom: 'GPS', etat: 'ok', texte: 'Précis à 8 m' }, voix: { nom: 'Voix', etat: 'non', texte: 'x' } });
  assert.ok(/GPS/.test(r) && !/\d/.test(r), r);
});
