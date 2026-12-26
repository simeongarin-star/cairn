// Trouvé au sixième audit : lecteurs trop lents, compte bloqué encore visible, sauvegarde au mot de passe trop facile.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { connect } from 'node:net';
import { rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerApplication } from '../serveur/application.mjs';
import { empreinte, nouveauJeton } from '../serveur/secrets.mjs';
import { tropFacile } from '../app/js/logique/solidite.js';

const dossier = mkdtempSync(join(tmpdir(), 'cairn-')), port = 20000 + Math.floor(Math.random() * 20000), DUREE = 1500;
const { serveur, base } = creerApplication({ donnees: join(dossier, 'test.db'), origine: `http://localhost:${port}`, enteteIp: 'x-test-ip', dureeMax: DUREE, journal: () => {} });
await new Promise((ok) => serveur.listen(port, '127.0.0.1', ok));
after(() => { serveur.closeAllConnections(); serveur.close(); base.fermer(); rmSync(dossier, { recursive: true, force: true }); });
const attendre = (n) => new Promise((ok) => { setTimeout(ok, n); });
const compte = (nom) => { const id = base.creerCompte({ pseudo: nom, cle: nom.toLowerCase(), motDePasse: 'x', secours: 'x', codeAmi: nom.toUpperCase() }), jeton = nouveauJeton(); base.ouvrirSession(empreinte(jeton), id, 'x'); return { id, jeton }; };
const lire = (qui, chemin) => fetch(`http://localhost:${port}/api/${chemin}`, { headers: { Cookie: `__Host-cairn=${qui.jeton}` } });
const [alba, bilal] = [compte('Alba'), compte('Bilal')];

test('des lecteurs qui ne lisent rien ne remplissent pas la mémoire, et perdent leur place', async () => {
  // Réseau bouché : comme un Linux dont la file d'envoi est pleine. Windows, lui, avalerait tout et cacherait le problème.
  const ouvertes = new Set(), boucher = (s) => { ouvertes.add(s); s.on('close', () => ouvertes.delete(s)); s._write = () => {}; s._writev = () => {}; };
  serveur.on('connection', boucher);
  const gens = [alba, bilal, compte('Chloe'), compte('Dina')].map((q) => ({ ...q, sauvegarde: base.garderCoffre(q.id, JSON.stringify({ contenu: 'C'.repeat(5.9e6) }), null).id }));
  const visites = Array.from({ length: 60 }, (_, i) => { const q = gens[i % 4], c = connect(port, '127.0.0.1'); c.on('error', () => {}); c.write(`GET /api/sauvegarde/${q.sauvegarde} HTTP/1.1\r\nHost: localhost:${port}\r\nX-Test-Ip: 10.1.1.${i}\r\nCookie: __Host-cairn=${q.jeton}\r\n\r\n`); return c; });
  try {
    let max = 0;
    for (let i = 0; i < 12; i += 1) { await attendre(100); max = Math.max(max, [...ouvertes].reduce((t, s) => t + s.writableLength, 0)); }
    assert.ok(max > 30e6 && max < 110e6, `${Math.round(max / 1e6)} Mo gardés`);
    await attendre(DUREE + 9000); // un Raspberry Pi met plus de temps
    assert.equal(ouvertes.size, 0, 'les connexions bloquées sont coupées');
  } finally { serveur.off('connection', boucher); visites.forEach((c) => c.destroy()); ouvertes.forEach((s) => s.destroy()); }
  const r = await lire(alba, `sauvegarde/${gens[0].sauvegarde}`); // la place est rendue : une vraie visite passe
  assert.equal(r.status, 200); assert.equal((await r.json()).coffre.contenu.length, 5.9e6);
});

test('un compte bloqué par l’hébergeur ne montre plus rien, et tout revient si on le débloque', async () => {
  base.demanderAmi(alba.id, 'BILAL'); base.accepterAmi(bilal.id, alba.id);
  const { id } = base.publier(bilal.id, { cle: 'p', sport: 'rando', titre: 'Insulte un', texte: '', jour: '2026-12-25', stats: { duree: 60 }, trace: null }, [{ largeur: 1, hauteur: 1, image: Buffer.from('photo') }]);
  base.proposer(bilal.id, { sport: 'basket', quand: '2026-12-26T15:00', lieu: 'Insulte deux', expire: Date.now() + 9e7 });
  const photo = base.fil(alba.id)[0].photos[0].id, aMoi = base.publier(alba.id, { cle: 'q', sport: 'rando', titre: 'Lac', texte: '', jour: '2026-12-25', stats: { duree: 60 }, trace: null }, []).id;
  base.aimer(bilal.id, aMoi); base.repondre(bilal.id, aMoi, 'bravo');
  const tout = async () => (await Promise.all(['fil', 'propositions', 'amis', `publications/${aMoi}`].map(async (c) => (await lire(alba, c)).text()))).join();
  const codes = async () => Promise.all([`publications/${id}`, `photos/${photo}`, `fil?auteur=${bilal.id}`].map(async (c) => (await lire(alba, c)).status));
  assert.match(await tout(), /Insulte un[\s\S]*Insulte deux/); assert.deepEqual(await codes(), [200, 200, 200]);
  base.bloquerCompte(bilal.id, true);
  assert.doesNotMatch(await tout(), /Insulte|Bilal/); assert.deepEqual(await codes(), [404, 404, 404]);
  assert.equal((await lire(bilal, 'fil')).status, 401);
  base.bloquerCompte(bilal.id, false);
  assert.match(await tout(), /Insulte un[\s\S]*Insulte deux/);
});

test('sauvegarde : les mots de passe que tout le monde essaie sont refusés', () => {
  for (const m of ['123456789012', 'motdepasse12', 'azertyuiop12', 'abcdefabcdef', 'Alba2010Alba2010']) assert.equal(tropFacile(m, 'Alba'), true, m);
  for (const m of ['lac montagne velo soleil', 'k7#Vq9!mZ2xP', 'tortue nuage piano']) assert.equal(tropFacile(m, 'Alba'), false, m);
});
