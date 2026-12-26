// LE COACH, MIS À L'ÉPREUVE : des milliers de semaines inventées, au hasard mais toujours les mêmes (graine fixe).
// Les règles sont recalculées ici à part, sans se servir des fonctions du coach : sinon une erreur se cacherait elle-même.
import test from 'node:test';
import assert from 'node:assert/strict';
import { conseil } from '../app/js/logique/coach.js';
import { bilanCharge, joursHabituels, plafondCourse } from '../app/js/logique/charge.js';
import { creerProgramme } from '../app/js/logique/programme.js';
import { ZONES_CORPS } from '../app/js/config/coach.js';
import { OBJECTIFS } from '../app/js/config/programme.js';
import { PAR_GENRE, PAR_SPORT, POINTS } from '../app/js/config/charge.js';
import { ajouterJours, jourVersNombre } from '../app/js/logique/dates.js';

const hasard = (graine) => () => { graine = (graine + 0x6D2B79F5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const LUNDI = '2027-01-04', SAUTS = ['force', 'dunk'], JAMBES = ['force', 'dunk', 'complet', 'rythme', 'longue'], COURSE = ['facile', 'rythme', 'longue'];
const numero = (jour) => (jourVersNombre(jour) + 3) % 7;
const minutesCourues = (s) => { const t = s.etapes.join('\n'); return s.genre === 'rythme' ? 15 + 2 * Number(t.match(/(\d+) fois/)[1]) : Number(t.match(/^(\d+) min/m)[1]); };
const POUR_JAMBES = ['squat', 'squat-bulgare', 'fentes', 'presse', 'hip-thrust', 'trap-bar'], grossesJambes = (s) => JAMBES.includes(s.genre) || (s.exercices ?? []).filter((e) => POUR_JAMBES.includes(e)).length >= 2;
const points = (s) => s.duree * PAR_GENRE[s.genre] * (s.allegee ? 0.7 : 1);

// Une saison d'un sportif inventé. docile : il écoute le coach. Sinon, il fait souvent ce qu'il veut.
// connu : il a rempli « Ce que le coach sait de toi », au hasard.
const TOUS = ['basket', 'muscu', 'course', 'velo', 'rando', 'marche', 'peche', 'natation', 'foot', 'tennis', 'autre'];
function saison(graine, { docile, sain = false, semaines = 10, connu = false }) {
  const q = hasard(graine + 1e6), sports = connu ? TOUS.filter(() => q() < 0.25) : [], coach = connu ? { ...(q() < 0.7 && { niveau: ['debut', 'regulier', 'habitue'][Math.floor(q() * 3)] }), blessures: ZONES_CORPS.filter(() => q() < 0.15).map((z) => ({ zone: z.id, etat: q() < 0.5 ? 'fragile' : 'guerie' })) } : null;
  const r = hasard(graine), parmi = (l) => l[Math.floor(r() * l.length)], tirer = (p) => r() < p;
  const jours = [0, 1, 2, 3, 4, 5, 6].filter(() => tirer(0.55)).slice(0, 6), club = sain && tirer(0.4) ? [] : [0, 1, 2, 3, 4].filter(() => tirer(0.35)).slice(0, 3);
  if (!jours.length) jours.push(2);
  const emploi = club.map((jour) => ({ jour, type: 'club', debut: '18:00', fin: '19:30' })), objectif = parmi(OBJECTIFS).id, lieu = parmi(['salle', 'maison']);
  const seances = creerProgramme({ objectif, jours, semaines, lieu, douleur: false, debut: LUNDI, sports }, emploi).seances.map((s, i) => ({ ...s, id: `s${i}` }));
  const activites = [], formes = [], journal = [], samediMatch = !sain && tirer(0.4);
  const charges = Array(40).fill(0); // points par jour, pour refaire le compte de la semaine
  let bobo = null;
  for (let i = 0; i < semaines * 7; i++) {
    const jour = ajouterJours(LUNDI, i), clubCeJour = club.includes(numero(jour)), hier = journal[i - 1];
    if (!sain && !bobo && tirer(0.03)) bobo = { zone: parmi(ZONES_CORPS), reste: 1 + Math.floor(r() * 6) };
    const forme = sain ? { douleur: 0, fatigue: 1, sommeil: tirer(0.1) ? 1 : 0 } : { douleur: bobo ? parmi([1, 1, 2]) : 0, fatigue: parmi([0, 1, 1, 1, 2]), sommeil: parmi([0, 0, 1, 1, 2]), ...(tirer(0.9) && { malade: tirer(0.02) ? 2 : tirer(0.04) ? 1 : 0 }), ...(bobo && tirer(0.8) && { zones: [bobo.zone.id] }) };
    if (bobo && (bobo.reste -= 1) <= 0) bobo = null;
    const seance = seances.find((s) => s.date === jour) ?? null, monde = { forme, formes, seance, activites, seances, emploi, ...(connu && { sports, coach }) };
    const c = conseil(monde, jour), sans = connu ? conseil({ ...monde, sports: undefined, coach: undefined }, jour) : null, fait = c.nouvelle ?? (c.repos ? null : seance);
    journal.push({ sports, coach, connu, sans: sans && { repos: sans.repos, fait: sans.nouvelle ?? (sans.repos ? null : seance) }, jour, forme, seance, c, fait, clubCeJour, activites: [...activites], charges: [...charges], sauts: false, jambes: false });
    const ici = journal[i];
    formes.push({ jour, ...forme });
    // Ce qui se passe vraiment ce jour-là.
    let total = clubCeJour ? 540 : 0;
    if (clubCeJour) { ici.sauts = true; ici.jambes = true; }
    if (samediMatch && numero(jour) === 5 && tirer(0.7)) { activites.push({ id: `m${i}`, sport: 'basket', debut: `${jour}T15:00`, duree: 70, match: { points: 4, rebonds: 2, passes: 1 } }); total += 560; ici.sauts = ici.jambes = true; }
    const execute = docile ? (c.repos ? null : fait) : tirer(0.6) ? seance : fait;
    if (execute && tirer(0.92)) {
      const id = execute.id ?? `l${i}`;
      if (execute !== seance) { if (seance) Object.assign(seance, execute, { id: seance.id }); else seances.push({ date: jour, ...execute, id }); }
      const a = { id: `a${i}`, sport: execute.sport, debut: `${jour}T17:00`, duree: COURSE.includes(execute.genre) ? minutesCourues(execute) : execute.duree, prevue: seance?.id ?? id };
      if (tirer(0.5)) a.effort = parmi([1, 2, 2, 3]);
      activites.push(a);
      total += a.duree * (a.effort ? POINTS[a.effort] : PAR_GENRE[execute.genre] ?? PAR_SPORT[execute.sport]);
      ici.sauts ||= SAUTS.includes(execute.genre); ici.jambes ||= grossesJambes(execute);
      ici.court = COURSE.includes(execute.genre) ? a.duree : 0;
    }
    if (!docile && tirer(0.05)) { activites.push({ id: `r${i}`, sport: 'rando', debut: `${jour}T10:00`, duree: 240, distance: 16 }); total += 960; ici.jambes = true; }
    ici.total = total; charges.push(total); ici.hier = hier;
  }
  return { journal, club };
}
// Tout ce que le coach ne doit jamais faire. Renvoie la faute, ou null.
function faute(j, i, journal) {
  const { c, fait, forme, seance } = j, hier = journal[i - 1], avant = (n) => journal.slice(Math.max(0, i - n), i);
  if (!c.raisons.length || c.raisons.some((x) => typeof x !== 'string' || /undefined|NaN|null/.test(x)) || /undefined|NaN/.test(c.titre)) return `raison illisible : ${c.raisons}`;
  if (forme.douleur === 2 && !c.medecin) return 'mal, et pas de médecin';
  if (forme.malade === 2 && (!c.repos || fait)) return 'fièvre, et pas de repos';
  let suite = 0; while (suite < i && journal[i - 1 - suite].total >= 90) suite += 1;
  if (suite >= 6 && (!c.repos || fait)) return `${suite} jours de suite sans repos`;
  if (!fait) return null;
  if (j.connu) { // ce que le coach sait ne peut qu'alléger
    const { sans, coach, sports } = j, fragiles = coach.blessures.filter((b) => b.etat === 'fragile').map((b) => ZONES_CORPS.find((z) => z.id === b.zone));
    if (!sans.fait) return `son profil lui donne ${fait.genre} (${points(fait).toFixed(0)} points) au lieu du repos : ${c.raisons[0].replace(/\d+/g, 'N')}`;
    if (points(fait) > Math.max(points(sans.fait), 200)) return `son profil lui en demande plus : ${fait.genre} au lieu de ${sans.fait.genre}`;
    if (SAUTS.includes(fait.genre) && fragiles.some((z) => z.bas)) return 'sauts sur une ancienne blessure sensible';
    if (SAUTS.includes(fait.genre) && coach.blessures.some((b) => ZONES_CORPS.find((z) => z.id === b.zone).bas) && avant(6).filter((x) => x.sauts).length >= 3) return 'plus de 3 jours de sauts, avec une ancienne blessure';
    if (points(fait) > 200 && !fait.allegee && fragiles.some((z) => z.seances.includes(fait.genre) || fait.exercices?.some((e) => z.evite.includes(e)))) return 'une zone sensible, et séance normale';
    if (c.nouvelle && sports.some((s) => s !== 'peche') && !sports.includes('basket') && c.nouvelle.sport === 'basket' && c.nouvelle.genre !== seance?.genre) return 'du basket à quelqu’un qui n’en fait pas';
  }
  const saute = SAUTS.includes(fait.genre), jambes = grossesJambes(fait);
  if (saute) {
    if (hier?.sauts) return 'sauts deux jours de suite';
    if (j.clubCeJour) return 'sauts un jour de club';
    if (avant(6).filter((x) => x.sauts).length >= 4) return 'plus de 4 jours de sauts sur 7';
    if (forme.douleur && (!forme.zones || ZONES_CORPS.find((z) => z.id === forme.zones[0]).bas)) return 'sauts avec une douleur';
    if (avant(8).some((x) => x.forme.malade === 2) || forme.malade) return 'sauts après une fièvre';
    if (avant(2).some((x) => x.forme.douleur === 2) && !forme.douleur) return 'sauts juste après avoir eu mal';
  }
  if (jambes && hier?.jambes) return 'jambes deux jours de suite';
  if (jambes && j.clubCeJour) return 'grosses jambes un jour de club';
  if (avant(8).some((x) => x.forme.malade === 2) && points(fait) > 200) return 'grosse séance après une fièvre';
  if (forme.zones) { const z = ZONES_CORPS.find((x) => x.id === forme.zones[0]); if (z.seances.includes(fait.genre) || fait.exercices?.some((e) => z.evite.includes(e))) return `tire sur ${z.nom}`; }
  if (forme.fatigue === 2 && !fait.allegee && fait.genre !== 'shoot' && points(fait) > 200) return 'jambes lourdes, séance normale';
  if (forme.sommeil === 2 && !fait.allegee && points(fait) > 200) return 'mauvaise nuit, séance normale';
  if (seance && points(fait) > Math.max(points(seance), 200)) return 'plus dur que prévu';
  if (COURSE.includes(fait.genre)) { const longue = Math.max(0, ...avant(30).map((x) => x.court ?? 0)); if (minutesCourues(fait) > Math.max(20, longue * 1.1 + 0.01)) return `course de ${minutesCourues(fait)} min, la plus longue faisait ${longue}`; }
  // La semaine, une fois la séance faite, contre la moyenne des 4 d'avant.
  const somme = (l) => l.reduce((a, b) => a + b, 0), t = j.charges, semaine = somme(t.slice(-6)) + (j.clubCeJour ? 540 : 0) + points(fait);
  const premier = j.activites.map((a) => a.debut.slice(0, 10)).sort()[0], connues = premier ? Math.min(4, Math.floor((i - 6 - jourVersNombre(premier) + jourVersNombre(LUNDI)) / 7)) : 0;
  const club = 540 * new Set(journal.filter((x) => x.clubCeJour).map((x) => numero(x.jour))).size, base = Math.max(900, club && club + 400, connues >= 2 ? somme(t.slice(-6 - 7 * connues, -6)) / connues : 0);
  if (semaine > 1.5 * base * 1.02 + 1) return `semaine à ${(semaine / base).toFixed(2)} fois l’habitude`;
  return null;
}
const DEPART = Number(process.env.DEPART ?? 0), SAISONS = Number(process.env.SAISONS ?? 300); // pour en essayer d'autres : DEPART=1000 SAISONS=2000 node --test tests/coach.test.js
for (const [nom, docile, graines, connu] of [['il écoute le coach', true, SAISONS], ['il n’en fait qu’à sa tête', false, SAISONS], ['le coach le connaît', true, SAISONS, true]]) test(`${graines * 10} semaines au hasard, ${nom} : aucune faute`, () => {
  const fautes = new Map();
  for (let g = DEPART; g < DEPART + graines; g++) { const { journal } = saison(g * 7 + (docile ? 1 : 2), { docile, connu }); journal.forEach((j, i) => { const f = faute(j, i, journal); if (f) { const cle = f.replace(/[\d.]+/g, 'N'); if (!fautes.has(cle)) fautes.set(cle, { n: 0, exemple: `${f} (graine ${g}, jour ${i})` }); fautes.get(cle).n += 1; } }); }
  assert.deepEqual([...fautes].map(([k, v]) => `${v.n} × ${k} — ${v.exemple}`), []);
});
test('en bonne santé, le programme passe presque tel quel : prudent, pas paralysant', () => {
  let prevues = 0, changees = 0, legeres = 0; const pourquoi = {};
  for (let g = 0; g < 150; g++) for (const j of saison(g + 5000, { docile: true, sain: true }).journal) if (j.seance) { prevues += 1; if (j.c.repos || (j.fait !== j.seance && j.fait.genre !== j.seance.genre)) { changees += 1; pourquoi[j.c.raisons.join(' + ').replace(/\d+/g, 'N')] = (pourquoi[j.c.raisons.join(' + ').replace(/\d+/g, 'N')] ?? 0) + 1; } else if (j.fait !== j.seance) legeres += 1; }
  assert.ok(changees / prevues < 0.1, `${changees} séances changées sur ${prevues}`);
});
test('programme : jamais trop, pour toutes les semaines et tous les clubs possibles', () => {
  const ens = (n) => [0, 1, 2, 3, 4, 5, 6].filter((j) => n & (1 << j)), ecart = (a, b) => Math.min(Math.abs(a - b), 7 - Math.abs(a - b));
  let voisins = 0, total = 0;
  for (let n = 1; n < 127; n++) for (const c of [0, 1, 2, 4, 8, 16, 10, 18, 9, 21, 42]) for (const { id: objectif } of OBJECTIFS) for (const douleur of [false, true]) {
    const jours = ens(n), club = ens(c), emploi = club.map((jour) => ({ jour, type: 'club', debut: '18:00', fin: '19:30' })), dit = `${objectif} ${jours} club ${club}`;
    const p = creerProgramme({ objectif, jours, semaines: 8, lieu: 'maison', douleur, debut: LUNDI, habitude: { jours: 2, course: 24 } }, emploi), sem = (k) => p.seances.filter((s) => s.semaine === k);
    const actifs = (k) => new Set([...sem(k).map((s) => numero(s.date)), ...club]).size;
    for (let k = 1; k <= 8; k++) {
      assert.ok(actifs(k) <= 6, `${dit} : ${actifs(k)} jours de sport`);
      const sauts = sem(k).filter((s) => SAUTS.includes(s.genre)).map((s) => numero(s.date));
      assert.ok(sauts.every((j) => !club.includes(j) && !club.includes((j + 6) % 7)), `${dit} : sauts collés au club`);
      assert.ok(sauts.length < 2 || ecart(...sauts) >= 2, dit); assert.ok(!sauts.length || sauts.length + club.length <= 4, dit);
      if (douleur) assert.ok(sem(k).every((s) => ['haut', 'velo'].includes(s.genre)), dit);
    }
    assert.ok(actifs(1) <= Math.max(4, club.length), `${dit} : ${actifs(1)} jours dès la première semaine`);
    let longue = 24;
    for (const s of p.seances.filter((x) => COURSE.includes(x.genre))) { assert.ok(minutesCourues(s) <= Math.max(20, longue * 1.1 + 0.01) || s.semaine > 1, dit); longue = Math.max(longue, minutesCourues(s)); }
    const type = [...p.plan]; for (const [j, g] of type) { total += 1; if (JAMBES.includes(g) && JAMBES.includes(p.plan.get((j + 1) % 7))) voisins += 1; }
  }
  assert.ok(voisins / total < 0.06, `${voisins} gros jours de jambes collés sur ${total}`);
});
test('la charge : ce qui compte, et ce qui ne compte pas', () => {
  const j = '2027-02-01', a = (n, x) => ({ id: `${n}`, sport: 'course', debut: `${ajouterJours(j, -n)}T10:00`, duree: 30, ...x }), b = (activites, plus) => bilanCharge({ activites, ...plus }, j);
  assert.equal(b([a(1)]).points, 180); assert.equal(b([a(1, { effort: 3 })]).points, 240); assert.equal(b([a(1, { douce: true })]).points, 0);
  assert.equal(b([a(1, { sport: 'peche', duree: 300 })]).points, 0); assert.equal(b([a(1, { sport: 'basket', duree: 20, match: {} })]).points, 320); // un match compte au moins 40 min
  const emploi = [{ jour: numero(ajouterJours(j, -2)), type: 'club', debut: '18:00', fin: '20:00' }];
  assert.equal(b([], { emploi }).points, 720); assert.equal(b([a(2, { sport: 'basket', duree: 100 })], { emploi }).points, 600, 'noté à la main : pas compté deux fois');
  assert.equal(b([], { emploi, pauses: [ajouterJours(j, -7)] }).points, 0, 'semaine de pause');
  assert.equal(b([a(1), a(2), a(3)]).daffilee, 3); assert.equal(b([a(2), a(3)]).daffilee, 0); assert.equal(b([a(20)]).arret, 20); assert.equal(b([]).arret, null);
  assert.deepEqual(plafondCourse([a(10, { duree: 40 }), a(40, { duree: 90 })], j), { longue: 40, minutes: 44 }); assert.equal(plafondCourse([], j).minutes, 20);
  assert.equal(joursHabituels([a(1), a(1), a(8), a(15), a(40)], j), 0.75);
});
test('malade, arrêt, nuits, déjà fait : le coach freine et le dit', () => {
  const j = '2027-02-02', ok = { douleur: 0, fatigue: 1, sommeil: 0, malade: 0 }, seance = { id: 's', date: j, genre: 'force', programme: true, titre: 'Sauts et force', sport: 'muscu', duree: 65, etapes: ['Squat : 3 × 6'], exercices: ['squat'], allegee: false };
  const c = (forme, plus = {}) => conseil({ forme: { ...ok, ...forme }, seance, seances: [seance], ...plus }, j), jourAvant = (n, x) => ({ jour: ajouterJours(j, -n), ...ok, ...x });
  assert.equal(c({}).nouvelle, null);
  assert.equal(c({ malade: 2 }).repos, true); assert.equal(c({ malade: 2 }).nouvelle, null); assert.equal(c({}, { formes: [jourAvant(8, { malade: 2 })] }).nouvelle.genre, 'shoot'); assert.equal(c({}, { formes: [jourAvant(9, { malade: 2 })] }).nouvelle, null);
  assert.equal(c({}, { formes: [jourAvant(1, { douleur: 2 })] }).nouvelle.genre, 'shoot');
  assert.equal(c({ sommeil: 2 }, { formes: [jourAvant(2, { sommeil: 2 }), jourAvant(4, { sommeil: 2 })] }).nouvelle.allegee, true);
  const vieux = { id: 'v', sport: 'velo', debut: `${ajouterJours(j, -30)}T10:00`, duree: 60 };
  assert.match(c({}, { activites: [vieux] }).raisons.join(), /30 jours sans sport/); assert.equal(c({}, { activites: [vieux] }).nouvelle.genre, 'shoot');
  assert.match(c({}, { activites: [{ ...vieux, debut: `${j}T08:00` }] }).titre, /bon pour aujourd/);
  const genou = Array.from({ length: 4 }, (_, i) => jourAvant(2 + 3 * i, { douleur: 1, zones: ['genou'] }));
  assert.equal(c({ douleur: 1, zones: ['genou'] }, { formes: genou }).medecin, true, '5 jours sur 14'); assert.equal(c({ douleur: 1, zones: ['genou'] }, { formes: genou.slice(0, 1) }).medecin, false);
});
