import test from 'node:test';
import assert from 'node:assert/strict';
import { saisonTruite, fermetureBrochet, ouverture, lireEau, lireCategorie, carnet, trierPrises, bilanSpot, heuresPrises } from '../app/js/logique/peche.js';
import { conseil, fabriquer, aDesSauts, joursSautes, nombreDeSauts } from '../app/js/logique/coach.js';
import { GESTES } from '../app/js/config/coach.js';
import { SEANCES } from '../app/js/config/programme.js';
import { sautFilme, cadence, hauteurTouchee, longueurPas, pasPourSprint, allongeEstimee, tempsSprint, creerDetecteur, partChangee, margeToucher, margeSprint } from '../app/js/logique/tests-filmes.js';
import { mesurer, avecErreur } from '../app/js/logique/mesures.js';
import { STATS } from '../app/js/config/seuils.js';
import { eauEstimee, noterHeure, heuresPeche, meilleursCreneaux } from '../app/js/logique/meteo-peche.js';
import { lireNoms, coequipiers, habitudes, resumeHabitudes, regrouperTerrains } from '../app/js/logique/terrains.js';

test('dates nationales de pêche', () => {
  assert.deepEqual(saisonTruite(2026), { debut: '2026-03-14', fin: '2026-09-20' });
  assert.deepEqual(saisonTruite(2027), { debut: '2027-03-13', fin: '2027-09-19' });
  assert.deepEqual(fermetureBrochet(2026), { debut: '2026-01-26', fin: '2026-04-24' });
  assert.deepEqual(ouverture('2', '2026-12-24').fermetureBrochet, { debut: '2027-02-01', fin: '2027-04-23' }); // jamais une date déjà passée
  assert.equal(ouverture('2', '2026-04-24').fermetureBrochet.debut, '2026-01-26'); assert.equal(ouverture('2', '2026-01-05').fermetureBrochet.debut, '2026-01-26');
  assert.equal(ouverture('1', '2026-12-24').ouvert, false); assert.equal(ouverture('1', '2026-12-24').prochaine.debut, '2027-03-13');
  assert.equal(ouverture('1', '2026-03-14').ouvert, true); assert.equal(ouverture('1', '2026-09-21').ouvert, false);
  assert.equal(ouverture('2', '2026-02-10').ouvert, true); assert.equal(ouverture('2', '2026-02-10').brochet, false); assert.equal(ouverture('2', '2026-04-25').brochet, true);
});
test('eau et catégorie lues dans les réponses officielles', () => {
  assert.equal(lireEau([], [], []), null);
  assert.deepEqual(lireEau([{ nature: 'Lac', cpx_toponyme_de_plan_d_eau: "lac d'Annecy" }], [], []), { nom: "Lac d'Annecy", eau: 'lac', temporaire: false });
  assert.deepEqual(lireEau([], [{ nature: 'Ecoulement naturel', persistance: 'Intermittent' }], ['le Fier']), { nom: 'Le Fier', eau: 'riviere', temporaire: true });
  assert.equal(lireCategorie("CATEGORIE = '1'\n Categorie = '1'"), '1');
  assert.equal(lireCategorie("CATEGORIE = '1'\n CATEGORIE = '2'"), null); // deux cours d'eau différents : on ne devine pas
  assert.equal(lireCategorie("CATEGORIE = ''"), null);
});
test('carnet de prises', () => {
  const a = [{ id: 'x', debut: '2026-10-01T08:00', peche: { spot: 's', prises: [{ espece: 'Perche', taille: 20, heure: '08:30' }, { espece: 'perche', taille: 31, heure: '09:10' }] } }, { id: 'y', debut: '2026-11-01T08:00', peche: { spot: 's', prises: [{ espece: 'Carpe', poids: 5 }] } }, { id: 'z', debut: '2026-11-02T08:00' }];
  const c = carnet(a);
  assert.deepEqual(c.map((p) => `${p.sortie}${p.place}`), ['y0', 'x1', 'x0']);
  assert.deepEqual(trierPrises(c, 'Perche', 'taille').map((p) => p.taille), [31, 20]);
  assert.equal(bilanSpot(a, 's').belles[0].taille, 31); assert.equal(heuresPrises(a), null);
  assert.equal(heuresPrises([{ peche: { prises: Array.from({ length: 5 }, () => ({ heure: '07:20' })) } }]).part, 100);
});
test('météo de pêche', () => {
  const jours = Array.from({ length: 30 }, (_, i) => ({ jour: `2026-06-${String(i + 1).padStart(2, '0')}`, moyenne: 18, lever: `2026-06-${String(i + 1).padStart(2, '0')}T06:00`, coucher: `2026-06-${String(i + 1).padStart(2, '0')}T21:30` }));
  assert.equal(eauEstimee(jours, '2026-06-30', 'riviere'), 18); assert.equal(eauEstimee(jours, '2026-06-30', 'lac'), null); assert.equal(eauEstimee(jours.slice(0, 5), '2026-06-30', 'etang'), null);
  const x = (h, plus) => ({ quand: `2026-06-30T${String(h).padStart(2, '0')}:00`, air: 18, pluie: 0, code: 1, vent: 10, rafales: 15, nuages: 20, ...plus }), j = jours[29];
  assert.ok(noterHeure(x(6), j, 18, 'carnassier').note > noterHeure(x(14), j, 18, 'carnassier').note);
  assert.equal(noterHeure(x(6, { code: 95 }), j, 18, 'carnassier').danger, true);
  assert.ok(noterHeure(x(6), j, 23, 'truite').note < noterHeure(x(6), j, 14, 'truite').note);
  const h = heuresPeche({ jours, heures: Array.from({ length: 24 }, (_, i) => x(i, i === 21 ? { code: 96 } : {})) }, '2026-06-30', 18, 'carnassier');
  assert.equal(h[0].quand.slice(11, 13), '05'); assert.equal(h.at(-1).quand.slice(11, 13), '21'); // de 5 h 30 à 22 h
  const c = meilleursCreneaux(h);
  assert.ok(c.length && c.every((k) => !(k.de <= 21 && k.a > 21))); // jamais un créneau pendant l'orage
  assert.deepEqual(meilleursCreneaux([]), []);
});
test('terrains, jours, heures et avec qui', () => {
  assert.deepEqual(lireNoms(' Léo, léo ,Inès,, '), ['Léo', 'Inès']);
  const a = [['2026-12-19T18:00', ['Léo']], ['2026-12-12T18:30', ['léo', 'Inès']], ['2026-12-16T10:00', undefined]].map(([debut, avec]) => ({ sport: 'basket', debut, avec }));
  assert.deepEqual(coequipiers(a), [{ nom: 'Léo', nombre: 2 }, { nom: 'Inès', nombre: 1 }]);
  assert.equal(habitudes(a).jours[5], 2);
  assert.equal(resumeHabitudes(habitudes(a), ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']), 'Surtout le samedi, de 17 h à 20 h');
  const f = { inst_nom: 'STADE DU LAC', equip_coordonnees: { lat: 45.9, lon: 6.1 }, equip_acc_libre: 'true', new_name: 'Annecy' };
  const t = regrouperTerrains([f, { ...f, equip_eclair: 'true' }, { inst_nom: 'x' }]);
  assert.equal(t.length, 1); assert.equal(t[0].nombre, 2); assert.equal(t[0].nom, 'Stade Du Lac'); assert.equal(t[0].eclaire, true);
});
test('tests filmés : saut, allonge, pas, sprint', () => {
  const s = sautFilme(1, 1.6, 240);
  assert.equal(Math.round(s.valeur), 44); assert.ok(s.marge <= 1); assert.ok(sautFilme(1, 1.6, 30).marge >= 4);
  assert.ok(sautFilme(1, 1.6, 60, 1, 0.05).marge > sautFilme(1, 1.6, 60).marge); // image ratée : on annonce plus d'erreur
  assert.equal(Math.round(sautFilme(1, 5.8, 30, 8).valeur), 44); // la même chose, filmée au ralenti
  assert.ok(sautFilme(1, 5.8, 30).erreur); assert.ok(sautFilme(2, 1, 30).erreur); assert.ok(sautFilme(1, 1.1, 30).erreur);
  assert.equal(cadence([0, 0.0333, 0.0667, 0.1, 0.1667, 0.2]), 30); assert.equal(cadence([0]), null);
  assert.equal(hauteurTouchee({ sol: 0.9, cercle: 0.3, doigts: 0.35 }), 280); assert.equal(hauteurTouchee({ sol: 0.2, cercle: 0.3, doigts: 0.35 }), null);
  assert.equal(avecErreur('37 cm', 3), '37 cm ± 3'); assert.equal(avecErreur('37 cm'), '37 cm');
  assert.ok(margeToucher({ video: true, estimee: true }) > margeToucher({ video: false, estimee: false })); assert.ok(margeSprint({ pas: true, estime: true }) > margeSprint({}));
  assert.equal(pasPourSprint(longueurPas(15, 20)), 37); assert.equal(longueurPas(15, 2), null); assert.equal(allongeEstimee(null), null);
  assert.equal(tempsSprint(1000, 5500, { bip: true }), 4.42); assert.equal(tempsSprint(1000, 5500, { bip: false }), 4.5);
  assert.equal(mesurer(STATS.find((x) => x.id === 'detente'), 'toucher', { allonge: 230, touche: 285 }).valeur, 55);
  assert.equal(Math.round(mesurer(STATS.find((x) => x.id === 'detente'), 'filme', { secondes: 0.6, marge: 1 }, {}).valeur), 44);
  assert.equal(mesurer(STATS.find((x) => x.id === 'vitesse'), 'sprintFilme', { secondes: 4.41, pas: 0, estime: 0 }, {}).valeur, 4.41);
});
test('le chrono ne part pas pour un petit mouvement, mais voit passer quelqu’un', () => {
  const d = creerDetecteur(), a = new Uint8Array(100).fill(100), b = a.slice(); b.fill(200, 0, 40);
  for (let i = 0; i < 60; i++) d.apprendre(0.02 + (i % 3) * 0.01);
  assert.equal(d.passe(0.06), false); assert.equal(partChangee(a, b), 0.4); assert.equal(d.passe(0.4), true); assert.equal(partChangee(null, a), 0);
});
test('le coach protège : douleur, fatigue, sauts la veille, club', () => {
  const j = '2026-12-24', ok = { douleur: 0, fatigue: 1, sommeil: 0 }; // un jeudi
  const force = { id: 's', date: j, programme: true, ...fabriquer('force', 'salle', { series: 3, allegee: false }) };
  const c = (forme, plus = {}) => conseil({ forme: { ...ok, ...forme }, seance: force, seances: [force], ...plus }, j);
  assert.equal(c({}).nouvelle, null); assert.equal(c({}).repos, false);
  for (const douleur of [1, 2]) { const x = c({ douleur }); assert.equal(x.nouvelle.genre, 'haut'); assert.equal(aDesSauts(x.nouvelle), false); }
  assert.equal(c({ douleur: 2 }).medecin, true); assert.equal(c({ douleur: 1 }).medecin, false);
  assert.equal(c({ douleur: 1 }, { formes: [{ jour: '2026-12-20', douleur: 1 }, { jour: '2026-12-22', douleur: 1 }] }).medecin, true);
  assert.equal(c({ fatigue: 2, sommeil: 2 }).repos, true); assert.equal(c({ fatigue: 2 }).nouvelle.allegee, true);
  const match = { sport: 'basket', debut: '2026-12-23T18:00', match: { points: 2 } };
  assert.equal(c({}, { activites: [match] }).nouvelle.genre, 'shoot'); // match hier : pas de sauts
  assert.equal(c({}, { emploi: [{ type: 'club', jour: 3 }] }).nouvelle.genre, 'shoot'); // club ce soir
  assert.equal(c({}, { emploi: [{ type: 'club', jour: 4 }] }).nouvelle.allegee, true); // club demain
  assert.equal(joursSautes([match, { ...match, debut: `${j}T10:00` }], [], [], j).size, 1);
  assert.ok(nombreDeSauts(force) <= 15 && nombreDeSauts({ genre: 'dunk' }) <= 25);
  for (const douleur of [0, 1, 2]) for (const fatigue of [0, 1, 2]) for (const sommeil of [0, 1, 2]) for (const seance of [null, force]) { // jamais de sauts avec une douleur
    const x = conseil({ forme: { douleur, fatigue, sommeil }, seance, seances: [force], activites: [] }, j); assert.ok(x.raisons.length);
    if (douleur) assert.ok(x.repos || (x.nouvelle && !aDesSauts(x.nouvelle)));
  }
});
test('chaque exercice du programme a son conseil de geste', () => {
  for (const s of Object.values(SEANCES)) for (const lieu of ['salle', 'maison']) for (const e of (s.toujours ?? s[lieu])({ series: 3 }).exercices ?? []) assert.ok(GESTES[e], e);
});

// Le matériel permis et les règles d'un département
{
  const { materiel, reglesIci, cleCours, lireSites, lireCategorie } = await import('../app/js/logique/peche.js');
  const { REGLES_LOCALES } = await import('../app/js/config/peche-locale.js');
  const cuillere = (c, j) => materiel(c, j).liste.find(([n]) => n.startsWith('Cuillère'))[1];
  test('la cuillère suit la catégorie et l’ouverture du brochet', () => {
    assert.equal(cuillere('2', '2026-12-25'), 'oui');
    assert.equal(cuillere('2', '2026-03-01'), 'non');
    assert.equal(cuillere('2', '2026-04-24'), 'non');
    assert.equal(cuillere('2', '2026-04-25'), 'oui');
    assert.deepEqual([materiel('1', '2026-12-25').ferme, materiel('1', '2026-12-25').reprise], [true, '2027-03-13']);
    assert.equal(materiel('1', '2026-05-01').ferme, false);
    assert.equal(materiel('1', '2026-05-01').liste.find(([n]) => n === 'Asticots')[1], 'non');
    assert.deepEqual([materiel('1', '2026-05-01').lignes, materiel('2', '2026-05-01').lignes], [1, 4]);
  });
  test('la Dore a ses règles, une autre rivière n’en hérite pas', () => {
    const r = (nom, eau = 'riviere', categorie = '1') => reglesIci(REGLES_LOCALES[63], { nom, eau, categorie });
    assert.equal(cleCours('Rivière la Dore'), cleCours('La Dore'));
    assert.deepEqual(['Rivière la Dore', 'Rivière de Gérardmer', "rivière l'Ance"].map((n) => lireEau([], [{ nature: 'Ecoulement naturel' }], [n]).nom), ['La Dore', 'Rivière de Gérardmer', "L'Ance"]);
    assert.deepEqual([r('la Dore').sansTuer.length, r('la Dore').reserves.length], [3, 4]);
    assert.match(r('Rivière la Durolle').tailles[0], /Gouttenoire/);
    assert.deepEqual([r('la Credogne').sansTuer, r('la Credogne').tailles[0]], [[], 'Truite : 20 cm']);
    assert.equal(r(null).reserves.length, 0);
    assert.equal(r('Étang de Cartier', 'etang', null).etang.includes('leurres'), true);
    assert.equal(reglesIci(undefined, { nom: 'la Dore', eau: 'riviere' }), null);
  });
  test('chaque règle locale est complète', () => {
    for (const d of Object.values(REGLES_LOCALES)) for (const [cle, genre, ou, quoi] of d.cours) {
      assert.equal(cleCours(cle), cle);
      assert.ok(['sans-tuer', 'reserve', 'bon'].includes(genre) && ou, ou);
      assert.equal(Boolean(quoi), genre !== 'reserve', ou);
    }
  });
  test('les sites de pêche ont un vrai nom', () => {
    const f = (equip_nom, inst_nom, lat) => ({ equip_nom, inst_nom, new_name: 'Annecy', equip_coordonnees: { lat, lon: 6.1 }, equip_acc_libre: 'true', aps_name: ['Pêche sportive à la mouche et au lancer'] });
    const l = lireSites([f('Site de pêche', 'ÉTANG DES PINS', 45.1), f('Site de pêche', 'SITE DE PÊCHE', 45.2), { equip_nom: 'x' }]);
    assert.deepEqual(l.map((x) => x.nom), ['Étang des Pins', 'Site de pêche (Annecy)']);
    assert.equal(l[0].lancer && l[0].libre, true);
  });
  test('la catégorie se lit aussi dans le fichier de l’Orne', () => assert.equal(lireCategorie("cat_pisci = '2'"), '2'));
}
