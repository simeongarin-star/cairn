// Tout ce qui arrive est vérifié ici. Un champ inconnu, trop long ou impossible est refusé.
import { SPORTS } from '../app/js/config/sports.js';
import { RANGS, STATS, TOUTES_STATS } from '../app/js/config/seuils.js';
import { rangGlobal } from '../app/js/logique/rangs.js';
import { jourValide, jourVersNombre, dateHeureValide } from '../app/js/logique/dates.js';
import { STATS_MIN_POUR_RANG_GLOBAL } from '../app/js/config/seuils.js';
import { REPONSES, LIEU_MAX, PROPOSITION_JOURS } from '../app/js/config/social.js';
import { nettoyerJpeg } from './jpeg.mjs';

export class Refus extends Error {
  constructor(code, message, plus = {}) { super(message); this.code = code; Object.assign(this, plus); }
}
const refuser = (message, code = 400) => { throw new Refus(code, message); };
export const PHOTOS_MAX = 4, PHOTO_OCTETS = 700000;

// Vitesse moyenne maximale en course à pied, selon la distance : un peu au-dessus des records du monde.
const ALLURES = [[2, 28], [6, 24.5], [12, 23.5], [25, 23], [45, 21.7], [Infinity, 18]];
const allureMax = (sport, km, moyenne) => (sport === 'course' ? ALLURES.find(([d]) => km <= d)[1] : moyenne);
// Limites humaines larges, par sport : distance (km), vitesse moyenne et vitesse max (km/h).
const HUMAIN = { course: [120, 28, 45], velo: [500, 60, 130], rando: [100, 12, 30], marche: [100, 12, 25] };

export function champs(corps, permis) {
  if (!corps || typeof corps !== 'object' || Array.isArray(corps)) refuser('Demande incorrecte.');
  for (const cle of Object.keys(corps)) if (!permis.includes(cle)) refuser('Demande incorrecte.');
  return corps;
}
export function texte(v, max, { min = 0, lignes = false, nom = 'Ce texte' } = {}) {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string' || v.length > max * 4) refuser(`${nom} est trop long.`);
  // On enlève les caractères invisibles qui servent à piéger l'affichage.
  let t = v.normalize('NFC').replace(/[^\P{Cf}\u200d]|[\u2028\u2029]/gu, '').replaceAll('\r\n', '\n').replace(lignes ? /[^\P{Cc}\n]/gu : /\p{Cc}/gu, ' ').trim();
  if (lignes) t = t.replace(/\n{3,}/g, '\n\n');
  if (!t.isWellFormed()) refuser('Demande incorrecte.');
  if (/^[\s\u200d\p{M}\u115f\u1160\u3164\uffa0\u2800]*$/u.test(t)) t = ''; // que des caractères invisibles
  t = t.replace(/(\p{M}{4})\p{M}+/gu, '$1'); // pas de pile d'accents qui déborde
  const n = [...t].length;
  if (n < min) refuser(`${nom} est vide.`);
  if (n > max) refuser(`${nom} est trop long (${max} caractères au maximum).`);
  return t;
}
const entre = (v, min, max, nom) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : refuser(`${nom} : ce chiffre n’est pas possible.`));
const entier = (v, min, max, nom) => (Number.isInteger(v) ? entre(v, min, max, nom) : refuser(`${nom} : ce chiffre n’est pas possible.`));
const facultatif = (v, f) => (v === undefined || v === null ? undefined : f(v));
const liste = (v, max, f) => (Array.isArray(v) && v.length <= max ? v.map(f) : refuser('Demande incorrecte.'));
const propre = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const dixieme = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

const RESERVES = new Set(['admin', 'administrateur', 'administrator', 'root', 'cairn', 'support', 'aide', 'moderateur', 'moderation', 'api', 'www', 'systeme', 'system', 'officiel', 'null', 'undefined', 'moi']);
export function pseudo(v) {
  if (typeof v !== 'string' || v.length > 80) refuser('Choisis un pseudo de 3 à 20 caractères.');
  const p = v.normalize('NFKC').trim();
  // Lettres françaises seulement : un « а » russe ou un « ɑ » phonétique ne peut pas imiter un « a ».
  if (!/^[\p{L}0-9][\p{L}0-9_.-]{2,19}$/u.test(p) || !/^[a-z0-9œæ_.-]+$/.test(clePseudo(p))) refuser('Ton pseudo doit faire 3 à 20 caractères : des lettres, des chiffres, point, tiret ou _.');
  if (RESERVES.has(clePseudo(p))) refuser('Ce pseudo est réservé.');
  return p;
}
// « Zoé », « zoe » et « ZOE » sont le même pseudo.
export const clePseudo = (v) => String(v).slice(0, 80).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
export const motDePasse = (v) => (typeof v === 'string' && v.length > 0 && v.length <= 512 && v.isWellFormed() ? v : refuser('Demande incorrecte.'));
export const identifiant = (v) => (typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v) ? v : refuser('Introuvable.', 404));

function statsPropres(s, sport) {
  champs(s, ['duree', 'secondes', 'distance', 'denivele', 'vitesseMax', 'gps', 'match', 'tirs', 'muscu', 'prises']);
  const sortie = { duree: entier(s.duree, 1, 1440, 'Durée'), secondes: facultatif(s.secondes, (v) => entier(v, 1, 86400, 'Durée')) };
  const h = HUMAIN[sport];
  const interdit = (cle, ok) => { if (!ok && s[cle] !== undefined && s[cle] !== null) refuser('Ces chiffres ne vont pas avec ce sport.'); };
  if (s.gps !== undefined && typeof s.gps !== 'boolean') refuser('Demande incorrecte.');
  for (const c of ['distance', 'denivele', 'vitesseMax', 'gps']) interdit(c, h);
  interdit('match', sport === 'basket'); interdit('tirs', sport === 'basket'); interdit('muscu', sport === 'muscu'); interdit('prises', sport === 'peche');
  if (h) {
    const [km, moyenne, max] = h, heures = (sortie.secondes ?? sortie.duree * 60) / 3600;
    sortie.distance = facultatif(s.distance, (v) => dixieme(entre(v, 0, km, 'Distance'), 2));
    if (sortie.distance > 0.2 && sortie.distance / heures > allureMax(sport, sortie.distance, moyenne)) refuser('Cette vitesse n’est pas possible pour ce sport. Vérifie la distance et la durée.');
    sortie.gps = s.gps;
    sortie.denivele = facultatif(s.denivele, (v) => Math.round(entre(v, 0, Math.max(300, heures * 3000), 'Dénivelé')));
    sortie.vitesseMax = facultatif(s.vitesseMax, (v) => dixieme(entre(v, 0, max, 'Vitesse max')));
  }
  sortie.match = facultatif(s.match, (m) => { champs(m, ['points', 'rebonds', 'passes']); return propre({ points: facultatif(m.points, (v) => entier(v, 0, 100, 'Points')), rebonds: facultatif(m.rebonds, (v) => entier(v, 0, 60, 'Rebonds')), passes: facultatif(m.passes, (v) => entier(v, 0, 50, 'Passes')) }); });
  sortie.tirs = facultatif(s.tirs, (t) => { champs(t, ['marques', 'tentes']); const tentes = entier(t.tentes, 1, 2000, 'Tirs'); return { marques: entier(t.marques, 0, tentes, 'Tirs'), tentes }; });
  sortie.muscu = facultatif(s.muscu, (m) => { champs(m, ['exercices']); return { exercices: liste(m.exercices, 20, (e) => {
    champs(e, ['nom', 'series', 'poids', 'reps', 'secondes']);
    return propre({ nom: texte(e.nom, 40, { min: 1, nom: 'Le nom de l’exercice' }), series: entier(e.series, 1, 50, 'Séries'), poids: facultatif(e.poids, (v) => dixieme(entre(v, 0, 500, 'Poids'), 2)), reps: facultatif(e.reps, (v) => entier(v, 1, 500, 'Répétitions')), secondes: facultatif(e.secondes, (v) => entier(v, 1, 7200, 'Temps')) });
  }) }; });
  sortie.prises = facultatif(s.prises, (p) => liste(p, 40, (x) => {
    champs(x, ['espece', 'taille', 'poids', 'leurre']);
    return propre({ espece: texte(x.espece, 40, { min: 1, nom: 'L’espèce' }), taille: facultatif(x.taille, (v) => dixieme(entre(v, 0.1, 300, 'Taille'))), poids: facultatif(x.poids, (v) => dixieme(entre(v, 0.001, 200, 'Poids'), 3)), leurre: texte(x.leurre, 60, { nom: 'Le leurre' }) || undefined });
  }));
  return propre(sortie);
}
// Le tracé : seulement des positions. Ni heure, ni altitude.
const tracePropre = (t) => {
  let total = 0;
  const segments = liste(t, 60, (seg) => liste(seg, 2000, (p) => {
    if (!Array.isArray(p) || p.length !== 2 || ++total > 2000) refuser('Demande incorrecte.');
    return [dixieme(entre(p[0], -90, 90, 'Trajet'), 5), dixieme(entre(p[1], -180, 180, 'Trajet'), 5)];
  })).filter((s) => s.length > 1);
  return segments.length ? segments : null;
};
export function publication(corps, aujourdhui) {
  champs(corps, ['cle', 'sport', 'titre', 'texte', 'jour', 'stats', 'trace', 'photos']);
  if (typeof corps.cle !== 'string' || !/^[\w.:-]{1,80}$/.test(corps.cle)) refuser('Demande incorrecte.');
  const sport = SPORTS.find((s) => s.id === corps.sport)?.id ?? refuser('Demande incorrecte.');
  if (!jourValide(corps.jour) || jourVersNombre(corps.jour) > jourVersNombre(aujourdhui) + 1 || corps.jour < '2000-01-01') refuser('Cette date n’est pas possible.');
  const trace = facultatif(corps.trace, tracePropre) ?? null;
  if (trace && !HUMAIN[sport]) refuser('Un trajet ne va pas avec ce sport.'); // jamais de position pour une sortie pêche
  const photos = liste(corps.photos ?? [], PHOTOS_MAX, (x) => {
    if (typeof x !== 'string' || x.length > PHOTO_OCTETS * 4 / 3 + 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(x)) refuser('Cette photo est trop lourde ou abîmée.');
    return nettoyerJpeg(Buffer.from(x, 'base64')) ?? refuser('Cette photo ne peut pas être lue. Essaie une autre image.');
  });
  return { p: { cle: corps.cle, sport, titre: texte(corps.titre, 60, { min: 1, nom: 'Le titre' }), texte: texte(corps.texte, 500, { lignes: true }), jour: corps.jour, stats: statsPropres(corps.stats, sport), trace }, photos };
}
export function modification(corps) {
  champs(corps, ['titre', 'texte', 'sansTrajet']);
  if (corps.sansTrajet !== undefined && typeof corps.sansTrajet !== 'boolean') refuser('Demande incorrecte.');
  return { titre: texte(corps.titre, 60, { min: 1, nom: 'Le titre' }), texte: texte(corps.texte, 500, { lignes: true }), sansTrajet: corps.sansTrajet === true };
}
// Les stats partagées avec les amis : le rang de chaque stat, jamais la position exacte, qui permettrait de recalculer une mesure ou un poids.
export function fiche(corps) {
  champs(corps, ['scores', 'sources', 'rang', 'niveau', 'semaine']);
  const ids = TOUTES_STATS.map((s) => s.id);
  champs(corps.scores, ids);
  champs(corps.sources ?? {}, ids);
  const recus = Object.fromEntries(ids.map((id) => [id, corps.scores[id] === undefined || corps.scores[id] === null ? null : Math.min(5, Math.floor(entre(corps.scores[id], 0, 6, 'Stats'))) + 0.5]));
  // D'où vient chaque stat. Sans réponse : « déclaré ».
  const sources = Object.fromEntries(ids.filter((id) => recus[id] !== null).map((id) => [id, ['mesure', 'declare', 'confirmer'].includes(corps.sources?.[id] ?? 'declare') ? corps.sources?.[id] ?? 'declare' : refuser('Demande incorrecte.')]));
  // Un rang S se prouve : sinon les amis voient A.
  const scores = Object.fromEntries(TOUTES_STATS.map(({ id, preuve }) => {
    const sansPreuve = recus[id] > 5 && (sources[id] === 'confirmer' || (preuve === 'film' && sources[id] === 'declare') || (preuve === 'gps' && sources[id] === 'declare'));
    if (sansPreuve) sources[id] = 'confirmer';
    return [id, sansPreuve ? 4.5 : recus[id]];
  }));
  const remplis = STATS.map((s) => scores[s.id]).filter((x) => x !== null); // la détente avec élan ne compte pas dans le rang
  // Le rang global annoncé doit coller aux stats, à un rang près (les stats reçues sont arrondies).
  const calcule = remplis.length >= STATS_MIN_POUR_RANG_GLOBAL ? rangGlobal(remplis)?.rang ?? null : null, annonce = corps.rang ?? calcule;
  if (annonce !== calcule && !(calcule && RANGS.includes(annonce) && Math.abs(RANGS.indexOf(annonce) - RANGS.indexOf(calcule)) <= 1)) refuser('Ce rang n’est pas possible.');
  return { scores, sources, rang: annonce, niveau: entier(corps.niveau, 1, 200, 'Niveau'), semaine: entier(corps.semaine, 0, 50, 'Séances') };
}
// Une réponse de la liste, jamais un texte libre.
export function reponse(corps) {
  champs(corps, ['mot']);
  return REPONSES.some(([id]) => id === corps.mot) ? corps.mot : refuser('Demande incorrecte.');
}
// Une séance proposée aux amis. L'heure est celle du téléphone : on garde une marge d'un demi-jour pour les autres fuseaux.
export function proposition(corps, maintenant) {
  champs(corps, ['sport', 'quand', 'lieu']);
  if (!SPORTS.some((s) => s.id === corps.sport)) refuser('Demande incorrecte.');
  if (typeof corps.quand !== 'string' || !dateHeureValide(corps.quand)) refuser('Choisis un jour et une heure.');
  const t = Date.parse(`${corps.quand}Z`), heure = 3600000;
  if (!(t >= maintenant - 14 * heure && t <= maintenant + (PROPOSITION_JOURS * 24 + 14) * heure)) refuser(`Choisis un moment dans les ${PROPOSITION_JOURS} prochains jours.`);
  return { sport: corps.sport, quand: corps.quand, lieu: texte(corps.lieu, LIEU_MAX, { nom: 'Le lieu' }), expire: t + 14 * heure };
}
export function venue(corps) { champs(corps, ['vient']); return typeof corps.vient === 'boolean' ? corps.vient : refuser('Demande incorrecte.'); }
// Le coffre d'une sauvegarde (app/js/logique/coffre.js). On vérifie sa forme : des données lisibles ne passent pas ici par erreur.
const base64 = (v, min, max) => typeof v === 'string' && v.length % 4 === 0 && v.length >= min && v.length <= max && /^[A-Za-z0-9+/]+={0,2}$/.test(v);
export function coffre(c) {
  champs(c, ['application', 'coffre', 'tours', 'sel', 'iv', 'contenu']);
  if (c.application !== 'cairn' || ![1, 2].includes(c.coffre) || !Number.isInteger(c.tours) || c.tours < 600000 || c.tours > 5000000 || !base64(c.sel, 24, 24) || !base64(c.iv, 16, 16) || !base64(c.contenu, 24, 6e6)) refuser('Cette sauvegarde n’est pas fermée correctement.');
  return { application: c.application, coffre: c.coffre, tours: c.tours, sel: c.sel, iv: c.iv, contenu: c.contenu };
}
