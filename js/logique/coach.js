// Le coach du jour : il regarde ta forme et tes derniers jours, puis garde, allège ou remplace la séance.
import { LIMITES, JAMBES, HAUT, ZONES_CORPS, A_LA_PLACE, ECHAUFFEMENT_DOUX } from '../config/coach.js';
import { EXERCICES } from '../config/exercices.js';
import { SEANCES } from '../config/programme.js';
import { estCoordination } from './coordination.js';
import { ajouterJours } from './dates.js';
import { enReprise, zoneAMenager } from './reprise.js';
import { activiteDe, numeroJour, genreDe } from './programme.js';
import { BORNES } from '../config/charge.js';
import { debute, joursDeSautsMax, seanceCalme, seanceDuSport, seancesDouces, avecTests, zonesFragiles } from './profil-coach.js';
import { bilanCharge, minutesCourse, plafondCourse, pointsSeance } from './charge.js';

const LEGER = { series: 2, contrebas: false, allegee: true, variante: 0 };
const NORMAL = { series: 2, contrebas: false, allegee: false, variante: 0 };
export const aDesSauts = (s) => Boolean(SEANCES[genreDe(s)]?.sauts) || s.sauts === true; // sauts : une séance de reprise
export const fabriquer = (genre, lieu = 'maison', c = NORMAL) => {
  const m = SEANCES[genre], contenu = (m.toujours ?? m[lieu])(c);
  return { genre, titre: m.titre, sport: m.sport, duree: contenu.duree ?? m.duree, etapes: contenu.etapes, exercices: contenu.exercices, allegee: c.allegee };
};
// Le jour où cette séance a vraiment été faite, même notée à la main sans passer par le planning. null : pas faite.
const jourFaite = (s, activites) => activiteDe(s, activites)?.debut.slice(0, 10) ?? (s.fait ? s.date : null);
// Les jours des 6 derniers jours où tes jambes ont sauté : match, jeu, séance de sauts ou club.
export function joursSautes(activites, seances, emploi, jour) {
  const dates = new Set(), debut = ajouterJours(jour, -6);
  for (const a of activites) {
    const d = a.debut.slice(0, 10), prevue = a.prevue && seances.find((s) => s.id === a.prevue);
    if (d < debut || d >= jour) continue;
    if (prevue ? aDesSauts(prevue) : a.match || (a.sport === 'basket' && !a.tirs)) dates.add(d);
  }
  for (const s of seances) { const d = aDesSauts(s) && jourFaite(s, activites); if (d && d >= debut && d < jour) dates.add(d); }
  for (let d = debut; d < jour; d = ajouterJours(d, 1)) if (emploi.some((c) => c.type === 'club' && c.jour === numeroJour(d))) dates.add(d);
  return dates;
}
const duGroupe = (groupe) => new Set(EXERCICES.filter((e) => e.groupe === groupe).map((e) => e.id));
const DES_JAMBES = duGroupe('Jambes'), DU_HAUT = duGroupe('Haut du corps');
const seriesDe = (a, groupe) => (a.muscu?.exercices ?? []).filter((e) => groupe.has(e.exo)).reduce((t, e) => t + e.series.length, 0);
const exosJambes = (s) => (s.exercices ?? []).filter((e) => DES_JAMBES.has(e) && e !== 'mollets').length;
const lourde = (s) => JAMBES.genres.includes(genreDe(s)) || exosJambes(s) >= 2;
// Cette activité a-t-elle beaucoup fait travailler les jambes ? Renvoie ce que c'était, ou null.
export function grosseSeance(a, seances = []) {
  if (seriesDe(a, DES_JAMBES) >= JAMBES.seriesMuscu) return 'de la muscu pour les jambes';
  const limite = JAMBES.sorties[a.sport];
  if (limite && Object.entries(limite).some(([cle, v]) => a[cle] >= v)) return { course: 'une grosse course', velo: 'une grosse sortie à vélo', rando: 'une grosse randonnée', marche: 'une longue marche', foot: 'un long foot', tennis: 'beaucoup de tennis' }[a.sport];
  if (a.match) return 'un match';
  if (a.sport === 'basket' && !a.tirs && !a.prevue && a.duree >= JAMBES.basket) return 'une longue séance de basket';
  const prevue = !a.muscu && a.prevue && seances.find((s) => s.id === a.prevue);
  return prevue && lourde(prevue) ? 'une grosse séance de jambes' : null;
}
// Pareil pour le haut du corps.
const duHaut = (s) => HAUT.genres.includes(genreDe(s)), NOM_HAUT = 'de la muscu pour le haut du corps';
export function grosseSeanceHaut(a, seances = []) {
  if (seriesDe(a, DU_HAUT) >= HAUT.seriesMuscu) return NOM_HAUT;
  const prevue = !a.muscu && a.prevue && seances.find((s) => s.id === a.prevue);
  return prevue && duHaut(prevue) ? NOM_HAUT : null;
}
// Hier ou déjà aujourd'hui : « tu as fait une grosse course hier », ou null si ces muscles ont récupéré.
function fatigue(activites, seances, jour, lire, estLourde, nom) {
  for (const [d, quand] of [[jour, 'aujourd’hui'], [ajouterJours(jour, -1), 'hier']]) {
    const quoi = activites.filter((a) => a.debut.slice(0, 10) === d).map((a) => lire(a, seances)).find(Boolean) ?? (seances.some((s) => estLourde(s) && jourFaite(s, activites) === d) && nom);
    if (quoi) return `tu as fait ${quoi} ${quand}`;
  }
  return null;
}
const jambesFatiguees = (activites, seances, jour) => fatigue(activites, seances, jour, grosseSeance, lourde, 'une grosse séance de jambes');
const hautFatigue = (activites, seances, jour) => fatigue(activites, seances, jour, grosseSeanceHaut, duHaut, NOM_HAUT);
const lieuDe = (seances) => (seances.some((s) => s.exercices?.some((e) => e === 'squat' || e === 'developpe-couche')) ? 'salle' : 'maison');

// Les zones notées ce jour-là. Vide : on a mal sans dire où (ou c'est une réponse d'avant), alors on reste prudent partout.
export const zonesDe = (forme) => (forme?.douleur > 0 ? ZONES_CORPS.filter((z) => forme.zones?.includes(z.id)) : []);
export const nomsZones = (zones) => { const l = zones.map((z) => z.de); return l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0]; };
const PERSO = (exo) => !EXERCICES.some((e) => e.id === exo); // un exercice ajouté à la main : on ne sait pas ce qu'il touche
// Cet exercice touche-t-il ce qui fait mal ? 'oui', 'peut-etre' (zone ou exercice inconnu) ou null.
export function toucheMal(forme, exo) {
  if (!(forme?.douleur > 0)) return null;
  const zones = zonesDe(forme);
  if (!zones.length || PERSO(exo)) return 'peut-etre';
  return zones.some((z) => z.evite.includes(exo)) ? 'oui' : null;
}
const etapeDe = (exo, t) => { const nom = EXERCICES.find((e) => e.id === exo)?.nom ?? '', debut = t.split(' : ')[0]; return debut.startsWith(nom) || nom.startsWith(debut) || (exo === 'mollets' && /^Montées sur pointes/.test(debut)) || (exo === 'tirage' && /tirage/i.test(debut)); };
const SECOUE = /saut|bond|patineur|pas chass|contrebas|dunk/i;
// La même séance de muscu, sans ce qui touche les zones douloureuses. null : il ne reste pas de quoi faire une séance.
export function sansZones(seance, zones, lieu = 'maison') {
  const mal = (exo) => zones.some((z) => z.evite.includes(exo)), bas = zones.some((z) => z.bas), avant = seance.exercices ?? [];
  if (!avant.length) return null;
  const otes = avant.filter(mal), restent = avant.filter((e) => !mal(e));
  const saute = (t) => bas && (SECOUE.test(t.split(' : ')[0]) || estCoordination(t)), chauffe = (t) => /^Échauffement/.test(t);
  // « Montées sur pointes » n'est pas dans la liste des exercices à noter, mais elle fait quand même travailler le mollet.
  const enTrop = (t) => !chauffe(t) && (saute(t) || otes.some((e) => etapeDe(e, t)) || (mal('mollets') && etapeDe('mollets', t)));
  const etapes = (seance.etapes ?? []).filter((t) => !enTrop(t)), retirees = (seance.etapes ?? []).filter(enTrop).map((t) => (estCoordination(t) ? 'Coordination' : t.split(' : ')[0]));
  if (!retirees.length && !otes.length) return { ...seance, retirees: [], ajoutees: [] };
  const plus = A_LA_PLACE[lieu].filter(([e]) => !mal(e) && !restent.includes(e)).slice(0, Math.max(0, Math.min(avant.length, 4) - restent.length));
  if (restent.length + plus.length < 2) return null;
  const corps = etapes.filter((t) => !chauffe(t));
  return { ...seance, etapes: [ECHAUFFEMENT_DOUX, ...corps, ...plus.map(([, t]) => t)], exercices: [...restent, ...plus.map(([e]) => e)], allegee: true, retirees, ajoutees: plus.map(([, t]) => t.split(' : ')[0]) };
}
// Combien de jours une zone a fait mal, sur les 14 derniers. Pour suivre si ça passe ou si ça dure.
export function suiviZones(formes, jour, nombre = 14) {
  const debut = ajouterJours(jour, 1 - nombre), jours = Array.from({ length: nombre }, (_, i) => ajouterJours(debut, i));
  return ZONES_CORPS.map((zone) => {
    const notes = jours.map((j) => { const f = formes.find((x) => x.jour === j); return f ? (f.zones?.includes(zone.id) ? f.douleur : 0) : null; });
    return { zone, jours, notes, fois: notes.filter((n) => n > 0).length };
  }).filter((x) => x.fois > 0).sort((a, b) => b.fois - a.fois);
}

// Quand on sait où ça fait mal : on touche seulement à ce qui concerne cette zone.
function avecZones({ forme, seance, lieu, haut, zones, rend, dit }) {
  const fort = forme.douleur === 2, bas = zones.some((z) => z.bas), bras = zones.some((z) => !z.bas);
  const permise = (genre, c) => {
    if (zones.some((z) => z.seances.includes(genre))) return null;
    const s = fabriquer(genre, lieu, c), x = s.exercices ? sansZones(s, zones, lieu) : s;
    if (!x) return null;
    const { retirees, ajoutees, ...propre } = x;
    return { ...propre, etapes: propre.etapes?.map((t) => (/^Échauffement/.test(t) ? ECHAUFFEMENT_DOUX : t)) }; // le footing et les squats de l'échauffement tirent aussi
  };
  const autre = () => (bas && haut ? null : permise(bas ? 'haut' : 'facile', fort ? LEGER : NORMAL));
  const repos = (raisons) => rend('Repos aujourd’hui', raisons, { repos: true });
  if (bas && bras) return repos([dit, 'il ne reste presque rien à faire sans tirer dessus']);
  if (fort) { const x = autre(); return x ? rend('On laisse cette zone tranquille', [dit], { nouvelle: x, repos: true }) : repos([dit, bas && haut]); }
  if (!seance) { const x = autre(); return x ? rend(bas ? 'Pas de sauts ni de jambes' : 'Laisse tes bras tranquilles', [`${dit}, on ne force pas dessus`], { nouvelle: x }) : repos([dit, haut]); }
  const genre = genreDe(seance);
  if (seance.exercices?.length && seance.sport === 'muscu') {
    const x = sansZones(seance, zones, lieu);
    if (x && !x.retirees.length) return null; // rien à changer : le reste des règles décide
    if (x && !(bas && haut && x.ajoutees.length)) {
      const { retirees, ajoutees, ...propre } = x;
      // Une séance qui n'a plus de sauts ni de jambes ne doit plus compter comme telle.
      return rend('Séance adaptée', [dit, `j’enlève : ${retirees.join(', ').toLowerCase()}`, ajoutees.length > 0 && `à la place : ${ajoutees.join(', ').toLowerCase()}`], { nouvelle: { ...propre, ...(bas && { genre: 'haut', titre: seance.titre.includes('adapté') ? seance.titre : `${genre === 'force' || genre === 'dunk' ? 'Haut du corps' : seance.titre}, adapté` }) } });
    }
  } else if (!(genre ? zones.some((z) => z.seances.includes(genre)) : bas ? ['course', 'velo', 'rando', 'marche', 'basket'].includes(seance.sport) : seance.sport === 'basket')) return null;
  const x = autre();
  return x ? rend('On change de séance', [dit, `« ${seance.titre} » tire dessus`], { nouvelle: x }) : repos([dit, haut]);
}

// Les règles d'un jour : ce qui fait mal, puis les muscles qui ont travaillé hier.
// forme : { douleur, fatigue, sommeil, zones }. Renvoie { titre, raisons, medecin, repos, nouvelle } ; nouvelle = la séance à faire à la place, ou null.
// reprise : le retour après une blessure en cours. Sa zone est ménagée comme si elle gênait, un peu moins à chaque étape.
// sports, coach : ce que le coach sait de toi (logique/profil-coach.js).
function regles({ forme, formes = [], seance = null, activites = [], seances = [], emploi = [], reprise = null, sports = [], coach = null }, jour) {
  const calme = seanceCalme(sports), tranquille = () => fabriquer(calme, 'maison', calme === 'shoot' ? NORMAL : LEGER), tests = avecTests(sports);
  const sautes = joursSautes(activites, seances, emploi, jour), hier = sautes.has(ajouterJours(jour, -1)), lieu = lieuDe(seances);
  const club = (d) => emploi.some((c) => c.type === 'club' && c.jour === numeroJour(d)), demain = ajouterJours(jour, 1);
  const genes = new Set(formes.filter((f) => f.jour > ajouterJours(jour, -7) && f.jour < jour && f.douleur > 0).map((f) => f.jour)).size + (forme.douleur > 0 ? 1 : 0);
  const medecin = forme.douleur === 2 || genes >= LIMITES.gene;
  const rend = (titre, raisons, plus = {}) => ({ titre, raisons: raisons.filter(Boolean), medecin, repos: false, nouvelle: null, ...plus });
  const haut = hautFatigue(activites, seances, jour); // sinon, « haut du corps » reviendrait deux jours de suite
  const jambes = seance && !['haut', 'shoot'].includes(genreDe(seance)) && seance.sport !== 'velo' && seance.sport !== 'peche';

  const notees = zonesDe(forme), menagee = reprise && enReprise(reprise) && !notees.some((z) => z.id === reprise.zone) ? zoneAMenager(reprise) : null;
  if (menagee && forme.douleur > 0 && !notees.length && !menagee.bas) return rend('Repos aujourd’hui', ['tu as mal', `et tu reprends après une blessure ${menagee.de}`], { repos: true }); // on ne sait pas où : le haut du corps n'est pas sûr non plus
  const ouvertes = menagee && (notees.length || !forme.douleur), zones = ouvertes ? [...notees, menagee] : notees;
  const dit = [notees.length && `${forme.douleur === 2 ? 'tu as mal' : 'une gêne'} ${nomsZones(notees)}`, ouvertes && `tu reprends après une blessure ${menagee.de}`].filter(Boolean).join(' et ');
  if (zones.length) {
    if (forme.fatigue === 2 && forme.sommeil === 2) return rend('Repos aujourd’hui', ['jambes lourdes et mauvaise nuit', dit], { repos: true });
    const c = avecZones({ forme, seance, lieu, haut, zones, rend, dit });
    if (c) return c;
    // La séance prévue ne touche pas ce qui fait mal : les autres règles s'appliquent, mais ce qu'elles proposent doit aussi respecter la zone.
    const suite = regles({ forme: { ...forme, douleur: 0 }, seance, activites, seances, emploi, sports, coach }, jour), n = suite.nouvelle, plus = `${dit}, mais ta séance n’y touche pas`;
    if (!n) return { ...suite, medecin, raisons: [plus, ...suite.raisons.filter((r) => r !== 'rien ne t’en empêche')] };
    const sure = zones.some((z) => z.seances.includes(n.genre)) ? null : n.exercices ? sansZones(n, zones, lieu) : n;
    if (!sure) return rend('Repos aujourd’hui', [...suite.raisons, dit], { repos: true });
    const { retirees, ajoutees, ...propre } = sure;
    return { ...suite, medecin, nouvelle: propre };
  }
  if (forme.douleur > 0 && haut && (forme.douleur === 2 || jambes || !seance || duHaut(seance))) return rend('Repos aujourd’hui', [forme.douleur === 2 ? 'tu as mal' : 'une gêne aujourd’hui', haut], { repos: true });
  if (forme.douleur === 2) return rend('Pas de sport sur les jambes', ['tu as mal'], seance && !jambes ? {} : { nouvelle: fabriquer('haut', lieu, LEGER), repos: true });
  if (forme.fatigue === 2 && forme.sommeil === 2) return rend('Repos aujourd’hui', ['jambes lourdes et mauvaise nuit', 'c’est au repos que tu progresses'], { repos: true });
  if (forme.douleur === 1 && (jambes || !seance)) return rend('Pas de sauts ni de jambes', ['une gêne aujourd’hui, on ne force pas dessus'], { nouvelle: fabriquer('haut', lieu, NORMAL) });

  const fatiguees = jambesFatiguees(activites, seances, jour) ?? (club(ajouterJours(jour, -1)) ? 'tu as eu club hier' : null);
  const tropDeSauts = [hier && 'tu as déjà sauté hier', sautes.size >= joursDeSautsMax(coach) && `${sautes.size} jours de sauts ou de matchs cette semaine`, club(jour) && 'tu as club aujourd’hui'].filter(Boolean);
  if (!seance) {
    if (tropDeSauts.length) return rend('Tranquille aujourd’hui', tropDeSauts, { nouvelle: tranquille() });
    const sautsDemain = club(demain) || seances.some((s) => s.date === demain && aDesSauts(s));
    if (haut && (fatiguees || sautsDemain)) return rend('Tranquille aujourd’hui', [haut, fatiguees || 'tu sautes demain, garde tes jambes'], { nouvelle: tranquille() });
    // Sans basket ni muscu : une sortie douce repose mieux qu'une séance de pompes que tu n'as jamais faite.
    if (!tests && fatiguees) return rend('Tranquille aujourd’hui', [fatiguees, 'laisse tes jambes récupérer'], { nouvelle: tranquille() });
    if (fatiguees) return rend('Haut du corps', [fatiguees, 'laisse tes jambes récupérer'], { nouvelle: fabriquer('haut', lieu) });
    if (sautsDemain) return rend('Haut du corps', ['tu sautes demain, garde tes jambes'], { nouvelle: fabriquer('haut', lieu) });
    return rend('Tu peux t’entraîner', ['jambes reposées', haut && `${haut}, laisse tes bras récupérer`], { nouvelle: fabriquer(seances.some(aDesSauts) && tests ? 'force' : seanceDuSport(sports, activites, haut ? ['complet', 'nage'] : []) ?? (haut ? 'facile' : 'complet'), lieu, forme.fatigue || forme.sommeil ? LEGER : NORMAL) });
  }
  if (aDesSauts(seance) && (tropDeSauts.length || fatiguees)) return rend('Pas de sauts aujourd’hui', tropDeSauts.length ? tropDeSauts : [fatiguees], { nouvelle: tranquille() });
  if (haut && duHaut(seance)) return rend('Pas le haut du corps deux fois de suite', [haut, 'le muscle se construit au repos'], { nouvelle: fabriquer(fatiguees || forme.fatigue === 2 || tropDeSauts.length ? calme : seanceDuSport(sports, activites, ['complet', 'nage']) ?? 'facile', lieu, forme.sommeil === 2 ? LEGER : NORMAL) });
  if (lourde(seance) && club(jour)) return rend('Garde tes jambes pour le club', ['tu as club aujourd’hui'], { nouvelle: haut || !tests ? tranquille() : fabriquer('haut', lieu, LEGER) });
  if (lourde(seance) && fatiguees) return rend('Tes jambes récupèrent', [fatiguees], { nouvelle: haut || !tests ? tranquille() : fabriquer('haut', lieu, LEGER) });
  const doucement = [genreDe(seance) === 'complet' && haut, forme.fatigue === 2 && 'jambes lourdes', forme.sommeil === 2 && 'mauvaise nuit', aDesSauts(seance) && club(demain) && 'tu as club demain'].filter(Boolean);
  if (doucement.length && !seance.allegee && genreDe(seance)) return rend('Séance allégée', doucement, { nouvelle: fabriquer(genreDe(seance), lieu, LEGER) });
  if (doucement.length) return rend('Vas-y doucement', doucement);
  return rend('C’est bon, fais ta séance', ['rien ne t’en empêche']);
}

// ---- LES GARDE-FOUS. Ils passent toujours en dernier, et ne savent faire que trois choses : alléger, adoucir, ou mettre au repos. Jamais en ajouter.
// Combien de jours, sur les 7 derniers avec aujourd'hui, cette réponse a été donnée.
const fois = (formes, forme, jour, test) => new Set(formes.filter((f) => f.jour > ajouterJours(jour, -7) && f.jour < jour && test(f)).map((f) => f.jour)).size + (test(forme) ? 1 : 0);
// force : 1 on allège, 2 seulement une séance douce, 3 repos. sansSauts : et rien qui saute.
export function gardeFous({ forme, formes = [], activites = [], seances = [], emploi = [], pauses = [], coach = null }, jour) {
  const charge = bilanCharge({ activites, seances, emploi, pauses }, jour), l = [], dire = (force, raison, plus) => l.push({ force, raison, ...plus });
  const recentes = (n, test) => formes.filter((f) => f.jour < jour && f.jour >= ajouterJours(jour, -n) && test(f)).sort((a, b) => b.jour.localeCompare(a.jour));
  const fievre = recentes(BORNES.fievre, (f) => f.malade === 2)[0], nuits = fois(formes, forme, jour, (f) => f.sommeil === 2), lourdes = fois(formes, forme, jour, (f) => f.fatigue === 2);
  if (forme.malade === 2) dire(3, 'tu as de la fièvre, ton cœur a besoin de repos', { malade: true });
  else if (fievre) dire(2, `tu as eu de la fièvre il y a moins de ${BORNES.fievre + 1} jours, on attend avant de forcer`, { malade: true, sansSauts: true });
  else if (forme.malade === 1) dire(1, 'tu es un peu malade', { sansSauts: true });
  if (charge.faits >= BORNES.dejaFait) dire(3, 'tu as déjà fait ta séance aujourd’hui', { fini: true });
  if (charge.daffilee >= BORNES.daffilee) dire(3, `${charge.daffilee} jours de sport de suite`);
  if (charge.gros >= 2) dire(2, `${charge.gros} grosses journées de suite`, { sansSauts: true });
  if (charge.minutes >= BORNES.heures * 60) dire(3, `déjà ${Math.round(charge.minutes / 60)} h de sport en 7 jours`);
  if (charge.arret >= BORNES.arretLong) dire(1, `${charge.arret} jours sans sport, on repart en douceur`, { sansSauts: true });
  else if (charge.arret >= BORNES.arret) dire(1, `${charge.arret} jours sans sport, on repart en douceur`);
  if (lourdes >= BORNES.nuits) dire(2, `jambes lourdes ${lourdes} jours sur 7`, { sansSauts: true });
  if (nuits >= BORNES.nuits) dire(1, `${nuits} mauvaises nuits en 7 jours`);
  if (!(forme.douleur > 0) && recentes(2, (f) => f.douleur === 2).length) dire(1, 'tu avais mal il y a moins de 3 jours', { sansSauts: true });
  // Ce qui interdit de sauter, ou de charger les jambes, quelle que soit la séance proposée : même une séance déjà adaptée à une douleur.
  const club = (d) => emploi.some((c) => c.type === 'club' && c.jour === numeroJour(d)), hier = ajouterJours(jour, -1), sautes = joursSautes(activites, seances, emploi, jour);
  const jambes = (club(jour) && 'tu as club aujourd’hui') || jambesFatiguees(activites, seances, jour) || (club(hier) && 'tu as eu club hier') || null;
  const sauts = (sautes.has(hier) && 'tu as déjà sauté hier') || (sautes.size >= joursDeSautsMax(coach) && `${sautes.size} jours de sauts ou de matchs cette semaine`) || jambes;
  return { charge, jambes, sauts, regles: l, force: Math.max(0, ...l.map((x) => x.force)), sansSauts: l.some((x) => x.sansSauts) };
}
const legere = (s, lieu) => (s.allegee ? s : genreDe(s) ? { ...fabriquer(genreDe(s), lieu, LEGER) } : null);
// Une séance douce, sans danger pour les zones qui font mal ni pour les bras s'ils ont travaillé hier. null : il n'y en a pas.
function douce({ zones, floue, haut, lieu, sports }) {
  for (const genre of seancesDouces(sports)) {
    if ((genre === 'haut' && haut) || (floue && genre !== 'haut') || zones.some((z) => z.seances.includes(genre))) continue;
    const s = fabriquer(genre, lieu, LEGER), x = zones.length && s.exercices ? sansZones(s, zones, lieu) : s;
    if (!x) continue;
    const { retirees, ajoutees, ...propre } = x;
    return propre;
  }
  return null;
}
// formes : tes réponses des jours d'avant. pauses : les lundis des semaines de pause. reprise : le retour après une blessure.
// Renvoie { titre, raisons, medecin, repos, nouvelle, charge, malade } ; nouvelle = la séance à faire à la place, ou null.
// Là où tout le monde se reposerait, le profil ne change rien : il ne remet jamais une séance à la place d'un repos.
export function conseil(tout, jour) {
  const connu = tout.coach || tout.sports?.length, sans = connu && selon({ ...tout, coach: null, sports: [] }, jour);
  return sans && sans.repos && !sans.nouvelle ? sans : selon(tout, jour);
}
function selon(tout, jour) {
  const { forme, formes = [], seance = null, activites = [], seances = [], reprise = null, sports = [], coach = null } = tout, lieu = lieuDe(seances);
  const c = regles(tout, jour), g = gardeFous(tout, jour), { charge } = g, malade = g.regles.some((r) => r.malade);
  const dure = suiviZones([...formes.filter((f) => f.jour !== jour), { ...forme, jour }], jour).some((z) => z.fois >= LIMITES.zoneQuiDure);
  const rendre = (x) => ({ ...x, medecin: c.medecin || (dure && forme.douleur > 0), charge, malade });
  const depart = c.nouvelle ?? (c.repos ? null : seance);
  if (g.force === 3) return rendre({ titre: g.regles.some((r) => r.fini) && !malade ? 'C’est bon pour aujourd’hui' : 'Repos aujourd’hui', raisons: [...g.regles.filter((r) => r.force === 3).map((r) => r.raison), forme.douleur > 0 && c.raisons[0]].filter(Boolean), repos: true, nouvelle: null });
  // Un jour vide dans un programme, c'est du repos voulu : on ne le remplit pas.
  const suivi = !seance && seances.some((s) => s.programme && s.date > ajouterJours(jour, -7) && s.date < ajouterJours(jour, 7));
  if (suivi && !c.repos && !forme.douleur) return rendre({ titre: 'Jour de repos', raisons: ['ton programme ne prévoit rien aujourd’hui, c’est voulu', 'tes muscles se construisent au repos'], repos: true, nouvelle: null });
  if (!depart) return rendre(c);
  const menagee = reprise && enReprise(reprise) ? zoneAMenager(reprise) : null, zones = [...zonesDe(forme), ...(menagee ? [menagee] : [])];
  const monde = { zones, floue: forme.douleur > 0 && !zonesDe(forme).length, haut: hautFatigue(activites, seances, jour), lieu, sports };
  const raisons = g.regles.map((r) => r.raison), apres = (s) => (charge.points + pointsSeance(s)) / charge.base;
  const beaucoup = `beaucoup de sport ces 7 derniers jours par rapport à d’habitude`;
  let s = depart, change = false;
  const adoucir = (raison) => { const x = douce(monde); if (raison) raisons.push(raison); s = x; change = true; };
  // 1. ce que disent tes derniers jours
  if (g.force === 2 && pointsSeance(s) > BORNES.douce) adoucir();
  else if (g.sansSauts && aDesSauts(s)) adoucir();
  else if (g.force >= 1 && !s.allegee && genreDe(s)) { s = legere(s, lieu); change = true; }
  if (aDesSauts(s) ? g.sauts : lourde(s) && g.jambes) adoucir(aDesSauts(s) ? g.sauts : g.jambes);
  // ce que le coach sait de toi : une ancienne blessure encore sensible, ou des débuts
  const fragiles = s ? zonesFragiles(coach).filter((z) => (genreDe(s) ? z.seances.includes(genreDe(s)) : false) || (s.exercices ?? []).some((e) => z.evite.includes(e))) : [];
  const sensible = fragiles.length > 0 && `encore sensible : ${fragiles.map((z) => z.nom.toLowerCase()).join(', ')}`;
  if (s && aDesSauts(s) && fragiles.some((z) => z.bas)) adoucir(sensible);
  else if (s && !s.allegee && sensible && pointsSeance(s) > BORNES.douce) { raisons.push(sensible); if (genreDe(s)) { s = legere(s, lieu); change = true; } }
  if (s && !s.allegee && genreDe(s) && (lourde(s) || aDesSauts(s)) && debute(coach, activites, jour)) { raisons.push('tu débutes, on monte petit à petit'); s = legere(s, lieu); change = true; }
  // 2. la charge de la semaine, une fois cette séance faite
  if (s && apres(s) > BORNES.attention) {
    const l = legere(s, lieu), x = douce(monde);
    if (s.allegee && apres(s) <= BORNES.trop) { if (!c.nouvelle && !change) raisons.push(beaucoup); }
    else if (l && !s.allegee && apres(l) <= BORNES.trop) { s = l; change = true; raisons.push(beaucoup); }
    else if (x && apres(x) <= BORNES.trop) { s = x; change = true; raisons.push(beaucoup); }
    else { s = null; raisons.push(beaucoup); }
  }
  if (!s) return rendre({ titre: 'Repos aujourd’hui', raisons: [...new Set([...raisons, ...(forme.douleur > 0 ? c.raisons : [])])], repos: true, nouvelle: null });
  // 3. la course : jamais beaucoup plus long que ce que tu as déjà couru
  const plafond = plafondCourse(activites, jour), prevu = minutesCourse(s) ?? (s.sport === 'course' && !genreDe(s) ? s.duree : null);
  if (prevu > plafond.minutes) {
    s = genreDe(s) ? (genreDe(s) === 'rythme' && plafond.minutes < 21 ? fabriquer('facile', lieu, { ...LEGER, course: plafond.minutes }) : fabriquer(genreDe(s), lieu, { ...(s.allegee ? LEGER : NORMAL), course: plafond.minutes })) : { ...s, duree: plafond.minutes };
    change = true; raisons.push(plafond.longue ? `ta plus longue course du mois fait ${Math.round(plafond.longue)} min, on ne dépasse pas ${plafond.minutes} min` : 'tu n’as pas couru depuis un mois, on commence court');
  }
  if (!raisons.length) return rendre(c);
  const dites = c.nouvelle || forme.douleur > 0 ? c.raisons : c.raisons.filter((r) => !['rien ne t’en empêche', 'jambes reposées'].includes(r)), autre = change && genreDe(s) !== genreDe(depart);
  return rendre({ ...c, titre: c.repos ? c.titre : autre ? 'On change de séance' : change ? 'Séance allégée' : 'Vas-y doucement', raisons: [...new Set([...raisons, ...dites])], nouvelle: change ? s : c.nouvelle });
}
export const nombreDeSauts = (s) => SEANCES[genreDe(s)]?.nombre?.({ series: s.allegee ? 2 : 3, allegee: Boolean(s.allegee) }) ?? 0;
