// Un rang, un coach et des objectifs qui suivent les sports de chacun. Des données inventées.
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculerProfil, changerCoef } from '../app/js/logique/profil.js';
import { STATS } from '../app/js/config/seuils.js';
import { fichePublique } from '../app/js/logique/partage.js';
import { fiche as verifierFiche } from '../serveur/validation.mjs';
import { douteSortie, monteePossible, sortiePossible } from '../app/js/logique/humain.js';
import { tousLesRecords as records } from '../app/js/logique/records.js';
import { conseil } from '../app/js/logique/coach.js';
import { creerProgramme, joursDeRattrapage } from '../app/js/logique/programme.js';
import { aQuiMontrer, debute, joursDeSautsMax, seanceDuSport } from '../app/js/logique/profil-coach.js';
import { erreurKm, kmConseilles, kmDuMois, lireKm } from '../app/js/logique/objectif-km.js';
import { creerSauvegarde, lireSauvegarde } from '../app/js/logique/sauvegarde.js';
import { erreursActivite } from '../app/js/logique/journal.js';
import { SPORTS } from '../app/js/config/sports.js';
import { ajouterJours } from '../app/js/logique/dates.js';

const J = '2027-03-20', le = (n, x) => ({ id: `a${n}${x.sport}`, sport: 'velo', debut: `${ajouterJours(J, -n)}T10:00`, duree: 90, ...x });
const sorties = [...[2, 5, 9, 12, 16, 19, 23].map((n) => le(n, { distance: 26, denivele: 210 })), ...[3, 10, 17].map((n) => le(n, { sport: 'marche', duree: 75, distance: 6, denivele: 40 }))];
const calcul = (sports, activites = sorties, mesures = []) => calculerProfil({ profil: { sports }, mesures, activites }, J), de = (c, id) => [...c.stats, ...c.plus].find((s) => s.stat.id === id);

test('vélo et marche : un rang, sans détente ni shoot', () => {
  const c = calcul(['velo', 'rando', 'marche']);
  assert.ok(c.global, 'un rang'); assert.deepEqual(c.stats.map((s) => s.stat.id), ['regularite', 'sortieVelo', 'sortieMarche', 'montee', 'temps']);
  assert.equal(de(c, 'sortieVelo').rang, 'C'); assert.equal(de(c, 'sortieMarche').rang, 'D'); assert.equal(de(c, 'temps').valeur, 255, 'trois semaines à 255 min, la moins bonne oubliée');
});
test('basket, muscu ou rien de choisi : le rang ne bouge pas, les sorties sont à part', () => {
  for (const sports of [undefined, [], ['peche'], ['basket', 'velo'], ['muscu']]) {
    const c = calcul(sports); assert.deepEqual(c.stats.map((s) => s.stat.id), STATS.map((s) => s.id));
    assert.equal(c.global, null); assert.ok(c.plus.some((s) => s.stat.id === 'sortieVelo'));
  }
});
test('« pas pour moi » : il reste toujours au moins 3 stats', () => {
  const ids = ['sortieVelo', 'sortieMarche', 'montee', 'temps'], un = changerCoef({}, 'montee', 0, ids);
  assert.ok(!un.erreur); assert.ok(changerCoef(un.coefs, 'temps', 0, ids).erreur); assert.ok(changerCoef({}, 'montee', 0, ids.slice(0, 3)).erreur);
});
test('une faute de frappe ne fait ni record, ni rang', () => {
  const fou = { id: 'x', sport: 'course', debut: `${J}T09:00`, duree: 18, distance: 8.1 }, bon = { ...fou, id: 'y', duree: 48 };
  assert.equal(sortiePossible(fou), false); assert.equal(sortiePossible(bon), true); assert.equal(douteSortie(fou), 'impossible'); assert.equal(douteSortie(bon), null); assert.equal(douteSortie({ ...fou, duree: 24 }), 'rapide');
  assert.equal(monteePossible({ sport: 'velo', duree: 30, distance: 10, denivele: 4000 }), false); assert.equal(douteSortie({ sport: 'natation', duree: 10, distance: 3 }), 'impossible');
  for (const s of SPORTS) assert.equal(douteSortie({ sport: s.id, duree: 60 }), null, s.id);
  assert.equal(de(calcul(['course'], [fou]), 'sortieCourse').valeur, null); assert.equal(de(calcul(['course'], [fou, bon]), 'sortieCourse').valeur, 8.1);
  assert.ok(!JSON.stringify(records({ activites: [fou], mesures: [], profil: {} })).includes('"x"'), 'pas un record');
});
test('la fiche partagée passe le serveur, dans le même ordre, sans rien de privé', () => {
  for (const sports of [['velo', 'marche'], ['basket'], ['natation', 'foot'], []]) {
    const profil = { sports, coach: { age: 'mineur', niveau: 'debut', blessures: [{ zone: 'cheville', etat: 'fragile' }] }, kmMois: { velo: 100 } }, activites = [...sorties, le(4, { sport: 'natation', distance: 1, duree: 40 })];
    const f = fichePublique(calculerProfil({ profil, mesures: [], activites }, J), activites, J), recue = verifierFiche(f);
    assert.equal(JSON.stringify(recue.scores), JSON.stringify(f.scores)); assert.equal(recue.rang, f.rang); assert.doesNotMatch(JSON.stringify(f), /cheville|debut|mineur|kmMois/);
  }
});
test('le coach suit les sports : pas de tirs au panier pour un cycliste', () => {
  const forme = { douleur: 0, fatigue: 0, sommeil: 0, malade: 0 }, c = (x) => conseil({ forme, activites: sorties, ...x }, J);
  assert.equal(c({ sports: ['velo', 'marche'] }).nouvelle.genre, 'balade', 'le moins récent'); assert.equal(c({ sports: ['velo'] }).nouvelle.genre, 'velo'); assert.equal(c({}).nouvelle.genre, 'complet');
  assert.equal(seanceDuSport(['natation', 'velo'], sorties), 'nage'); assert.equal(seanceDuSport(['autre'], []), null);
  const p = creerProgramme({ objectif: 'forme', jours: [0, 1, 2, 3, 4, 5], semaines: 8, lieu: 'maison', debut: '2027-03-22', sports: ['velo'] });
  assert.ok(p.seances.every((s) => s.sport !== 'basket')); assert.ok(p.seances.some((s) => s.genre === 'balade'));
});
test('anciennes blessures et débuts : seulement moins, et on dit pourquoi', () => {
  const forme = { douleur: 0, fatigue: 0, sommeil: 0, malade: 0 }, force = { id: 's', date: J, genre: 'force', titre: 'Sauts et force', sport: 'muscu', duree: 65, etapes: ['Squat : 3 × 6'], exercices: ['squat'], allegee: false }, c = (coach) => conseil({ forme, seance: force, seances: [force], activites: [le(4, {})], coach }, J);
  assert.equal(c(null).nouvelle, null);
  const x = c({ blessures: [{ zone: 'cheville', etat: 'fragile' }] }); assert.equal(x.nouvelle.genre, 'shoot'); assert.match(x.raisons.join(), /encore sensible : cheville/);
  assert.equal(c({ blessures: [{ zone: 'cheville', etat: 'guerie' }] }).nouvelle, null); assert.equal(joursDeSautsMax({ blessures: [{ zone: 'cheville', etat: 'guerie' }] }), 3); assert.equal(joursDeSautsMax({ blessures: [{ zone: 'bras', etat: 'fragile' }] }), 4);
  const d = c({ niveau: 'debut' }); assert.equal(d.nouvelle.genre, 'force'); assert.equal(d.nouvelle.allegee, true); assert.match(d.raisons.join(), /tu débutes/);
  assert.equal(debute({ niveau: 'debut' }, Array.from({ length: 16 }, (_, i) => le(i * 3, {})), J), false, 'deux mois réguliers');
  assert.doesNotMatch(aQuiMontrer({ age: 'majeur' }), /parent/); assert.match(aQuiMontrer({ age: 'mineur' }), /parent/); assert.match(aQuiMontrer(undefined), /si tu es mineur/);
});
test('séances ratées : chacune son jour', () => {
  const ratees = [1, 2, 3].map((n) => ({ id: `r${n}`, date: ajouterJours(J, -n), genre: 'facile', titre: 'Endurance facile', sport: 'course', duree: 35 }));
  const jours = joursDeRattrapage(ratees, { seances: ratees, activites: [] }, J, '08:00').map(([, x]) => x?.date).filter(Boolean);
  assert.ok(jours.length >= 2); assert.equal(new Set(jours).size, jours.length);
});
test('objectif en km : le mois, le rythme et un départ prudent', () => {
  assert.equal(Math.round(kmDuMois(sorties, 'velo', J)), 26 * 6); const l = lireKm(200, sorties, 'velo', J);
  assert.equal(l.etat, 'avance'); assert.equal(l.reste, 12); assert.equal(Math.round(l.manque), 44); assert.equal(lireKm(100, sorties, 'velo', J).etat, 'atteint'); assert.equal(lireKm(400, sorties, 'velo', J).etat, 'retard');
  assert.equal(kmConseilles([], 'velo', J), 100); assert.equal(kmConseilles([le(30, { distance: 120, duree: 400 })], 'velo', J), 180); assert.ok(erreurKm('velo', 0)); assert.ok(erreurKm('natation', 500)); assert.equal(erreurKm('velo', 100), null);
  assert.equal(lireKm(10, [], 'marche', '2026-12-31').reste, 1);
});
test('sauvegarde : le profil du coach et les objectifs reviennent, les valeurs folles non', () => {
  const relire = (profil) => lireSauvegarde(JSON.stringify(creerSauvegarde({ profil, mesures: [], activites: [le(1, { sport: 'natation', distance: 1 }), le(2, { sport: 'autre', titre: 'Escalade' })] })));
  const bon = { sports: ['natation', 'foot', 'tennis'], coach: { niveau: 'debut', age: 'majeur', blessures: [{ zone: 'genou', etat: 'guerie' }] }, kmMois: { natation: 6 } };
  assert.deepEqual(relire(bon).donnees.profil, bon);
  for (const faux of [{ coach: { niveau: 'x' } }, { coach: { blessures: [{ zone: 'nez', etat: 'guerie' }] } }, { coach: [] }, { kmMois: { basket: 3 } }, { kmMois: { velo: -1 } }, { kmMois: { velo: 1e9 } }]) assert.ok(relire(faux).erreur, JSON.stringify(faux));
  assert.deepEqual(erreursActivite(le(1, { sport: 'tennis' }), `${J}T23:00`), {});
});
