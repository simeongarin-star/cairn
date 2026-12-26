import { TOUTES_STATS } from '../config/seuils.js';
import { SPORTS } from '../config/sports.js';
import { EAUX, ACCES, CATEGORIES } from '../config/peche.js';
import { AGES, BLESSURES, NIVEAUX, ZONES_CORPS } from '../config/coach.js';
import { KM_MAX } from './objectif-km.js';
import { RATES } from '../config/shoot.js';
import { jourValide, dateHeureValide } from './dates.js';

export const APPLICATION = 'cairn';
const NOMS_ACCEPTES = [APPLICATION, 'rang-s']; // les sauvegardes faites avant le nom Cairn restent lisibles
export const FORMAT = 10; // 2 : trajets, spots de pêche et planning. 3 : exercices en secondes. 4 : terrains de basket. 5 : détente avec élan. 6 : matchs complets, buts, favorites, taille et poids dans le temps. 7 : zones douloureuses, tests des 6 semaines. 8 : reprise après une blessure. 9 : effort ressenti, maladie, temps de jeu. 10 : ce que le coach sait de toi, objectifs en km, natation, foot et tennis. À augmenter si la structure des données change
const TAILLE_PHOTO_MAX = 2_000_000;

export const creerSauvegarde = ({ profil, mesures, activites, trajets = [], spots = [], seances = [], terrains = [] }, maintenant = new Date()) => ({
  application: APPLICATION, format: FORMAT, exporteLe: maintenant.toISOString(),
  donnees: { profil, mesures, activites, trajets, spots, seances, terrains },
});

const objet = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const positif = (x) => Number.isFinite(x) && x >= 0 && x < 1e12;
const facultatif = (x, test) => x === null || x === undefined || test(x);
const texte = (x) => typeof x === 'string' && x.length < 200_000;
const identifiant = (x) => texte(x) && x.length > 0 && x.length < 100;
export const photoValide = (x) =>
  texte(x) && x.length < TAILLE_PHOTO_MAX && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x);

const liste = (x, test) => Array.isArray(x) && x.every(test);
const exoPerso = (e) => objet(e) && identifiant(e.id) && texte(e.nom) && ['charge', 'corps', 'temps'].includes(e.type);
const athletePerso = (a) => objet(a) && identifiant(a.id) && texte(a.nom) && objet(a.chiffres) && Object.values(a.chiffres).every(positif);
const tirValide = (t) => objet(t) && typeof t.ok === 'boolean' && facultatif(t.r, (r) => Object.hasOwn(RATES, r)) && (t.lf === true || (positif(t.x) && positif(t.y) && t.x <= 15 && t.y <= 14));
const entier = (x) => Number.isInteger(x) && x >= 0 && x < 1000;
const panier = (x) => Array.isArray(x) && x.length === 2 && x.every(entier) && x[0] <= x[1]; // [marqués, tentés]
const matchValide = (m) => objet(m) && positif(m.points) && positif(m.rebonds) && positif(m.passes) && facultatif(m.adversaire, texte) &&
  ['nous', 'eux', 'interceptions', 'contres', 'minutes'].every((c) => facultatif(m[c], entier)) && ['deux', 'trois', 'lf'].every((c) => facultatif(m[c], panier));
const planValide = (p) => objet(p) && identifiant(p.id) && panier([p.marques, p.tentes]) && p.tentes > 0; // une séance de shoot guidée faite en entier
const muscuValide = (m) => objet(m) && facultatif(m.poidsCorps, positif) &&
  liste(m.exercices, (e) => objet(e) && identifiant(e.exo) && liste(e.series, (s) => objet(s) && positif(s.poids) && (positif(s.reps) || positif(s.secondes))));

const nombreOuNul = (x) => x === null || x === undefined || Number.isFinite(x);
const degres = (x, max) => Number.isFinite(x) && Math.abs(x) <= max;
const lieu = (o) => degres(o.lat, 90) && degres(o.lon, 180);
const pointValide = (p) => Array.isArray(p) && p.length >= 2 && degres(p[0], 90) && degres(p[1], 180) && nombreOuNul(p[2]) && nombreOuNul(p[3]);
const traceValide = (t) => liste(t, (seg) => liste(seg, pointValide));
const priseValide = (p) => objet(p) && texte(p.espece) && facultatif(p.taille, positif) && facultatif(p.poids, positif) && facultatif(p.leurre, texte) && facultatif(p.photo, photoValide) && facultatif(p.heure, heure) && facultatif(p.gardee, (x) => typeof x === 'boolean');
const pecheValide = (p) => objet(p) && facultatif(p.spot, identifiant) && facultatif(p.lieu, texte) && facultatif(p.meteo, texte) && liste(p.prises, priseValide);
const trajetValide = (t) => objet(t) && identifiant(t.id) && texte(t.nom) && SPORTS.some((s) => s.id === t.sport) && positif(t.distance) && facultatif(t.denivele, positif) &&
  liste(t.points, pointValide) && t.points.length > 1 && facultatif(t.indications, (l) => liste(l, (x) => objet(x) && Number.isInteger(x.i) && x.i >= 0 && x.i < t.points.length && Number.isFinite(x.code)));
const parmi = (liste) => (x) => liste.some(([id]) => id === x);
const spotValide = (s) => objet(s) && identifiant(s.id) && texte(s.nom) && lieu(s) && facultatif(s.notes, texte) && facultatif(s.eau, parmi(EAUX)) && facultatif(s.acces, parmi(ACCES)) && facultatif(s.categorie, parmi(CATEGORIES)) && facultatif(s.departement, identifiant) && facultatif(s.cours, texte);
const terrainValide = (t) => objet(t) && identifiant(t.id) && texte(t.nom) && lieu(t) && facultatif(t.notes, texte) && facultatif(t.source, identifiant);
const heure = (x) => /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
const seanceValide = (s) => objet(s) && identifiant(s.id) && jourValide(s.date) && facultatif(s.heure, heure) && texte(s.titre) && SPORTS.some((x) => x.id === s.sport) &&
  positif(s.duree) && facultatif(s.etapes, (l) => liste(l, texte)) && facultatif(s.exercices, (l) => liste(l, identifiant)) && facultatif(s.genre, texte) && facultatif(s.sauts, (x) => typeof x === 'boolean') && facultatif(s.grande, (x) => typeof x === 'boolean');
const creneauValide = (c) => objet(c) && identifiant(c.id) && Number.isInteger(c.jour) && c.jour >= 0 && c.jour <= 6 && texte(c.nom) && heure(c.debut) && heure(c.fin) && facultatif(c.type, texte);

const favoriteValide = (f) => objet(f) && identifiant(f.id) && texte(f.nom) && liste(f.exercices, identifiant) && f.exercices.length > 0;
const corpsValide = (c) => objet(c) && jourValide(c.date) && facultatif(c.taille, positif) && facultatif(c.poids, positif);
const butValide = (b) => objet(b) && identifiant(b.id) && TOUTES_STATS.some((s) => s.id === b.stat) && positif(b.valeur) && jourValide(b.date) && jourValide(b.cree) && facultatif(b.depart, positif);

const de0a2 = (x) => [0, 1, 2].includes(x);
const repriseValide = (r) => objet(r) && ZONES_CORPS.some((z) => z.id === r.zone) && jourValide(r.debut) && facultatif(r.vu, (x) => typeof x === 'boolean') && facultatif(r.arretee, (x) => typeof x === 'boolean') && liste(r.notes, (n) => objet(n) && jourValide(n.jour) && de0a2(n.mal) && (n.apres === undefined || de0a2(n.apres))) && r.notes.length <= 60;
const coachValide = (c) => objet(c) && facultatif(c.niveau, parmi(NIVEAUX)) && facultatif(c.age, parmi(AGES)) && facultatif(c.blessures, (l) => liste(l, (b) => objet(b) && ZONES_CORPS.some((z) => z.id === b.zone) && parmi(BLESSURES)(b.etat)) && l.length <= ZONES_CORPS.length);
const kmValide = (k) => objet(k) && Object.entries(k).every(([s, v]) => Object.hasOwn(KM_MAX, s) && positif(v) && v >= 1 && v <= KM_MAX[s]);
const profilValide = (p) => objet(p) && facultatif(p.coach, coachValide) && facultatif(p.kmMois, kmValide) && facultatif(p.reprise, repriseValide) && facultatif(p.pseudo, texte) && facultatif(p.poste, texte) &&
  facultatif(p.taille, positif) && facultatif(p.allonge, positif) && facultatif(p.allongeTaille, positif) && facultatif(p.pas, positif) && facultatif(p.poids, positif) && facultatif(p.photo, photoValide) &&
  facultatif(p.favorites, (l) => liste(l, favoriteValide)) && facultatif(p.corps, (l) => liste(l, corpsValide)) && facultatif(p.buts, (l) => liste(l, butValide)) &&
  facultatif(p.modeles, (l) => liste(l, identifiant)) && facultatif(p.athletes, (l) => liste(l, athletePerso)) &&
  facultatif(p.exercices, (l) => liste(l, exoPerso)) && facultatif(p.emploi, (l) => liste(l, creneauValide)) && facultatif(p.vacances, (l) => liste(l, jourValide)) && facultatif(p.coefs, (c) => objet(c) && Object.values(c).every((x) => positif(x) && x <= 10)) && facultatif(p.pauses, (l) => liste(l, jourValide)) &&
  facultatif(p.sports, (l) => liste(l, (x) => SPORTS.some((s) => s.id === x))) && facultatif(p.forme, (l) => liste(l, (f) => objet(f) && jourValide(f.jour) && ['douleur', 'fatigue', 'sommeil'].every((c) => [0, 1, 2].includes(f[c])) && facultatif(f.malade, de0a2) && facultatif(f.zones, (z) => liste(z, identifiant) && z.length <= 12))) && facultatif(p.points, (l) => liste(l, jourValide) && l.length <= 200);
const mesureValide = (m) => objet(m) && identifiant(m.id) && TOUTES_STATS.some((s) => s.id === m.stat) &&
  jourValide(m.date) && Number.isFinite(m.valeur) && facultatif(m.details, objet);
const activiteValide = (a) => objet(a) && identifiant(a.id) && SPORTS.some((s) => s.id === a.sport) &&
  dateHeureValide(a.debut) && positif(a.duree) && facultatif(a.distance, positif) &&
  facultatif(a.denivele, positif) && facultatif(a.notes, texte) &&
  facultatif(a.tirs, (l) => liste(l, tirValide)) && facultatif(a.plan, planValide) && facultatif(a.match, matchValide) && facultatif(a.muscu, muscuValide) &&
  facultatif(a.trace, traceValide) && facultatif(a.peche, pecheValide) && facultatif(a.secondes, positif) && facultatif(a.vitesseMax, positif) && facultatif(a.titre, texte) && facultatif(a.prevue, identifiant) &&
  facultatif(a.terrain, identifiant) && facultatif(a.effort, (x) => [1, 2, 3].includes(x)) && facultatif(a.douce, (x) => typeof x === 'boolean') && facultatif(a.avec, (l) => liste(l, texte) && l.length <= 50) && facultatif(a.photos, (l) => liste(l, photoValide) && l.length <= 10);

// On vérifie TOUT avant de toucher aux données : un fichier abîmé ne casse rien.
export function lireSauvegarde(contenu) {
  let s;
  try { s = JSON.parse(contenu); } catch { return { erreur: 'Ce fichier n’est pas une sauvegarde lisible.' }; }
  if (!objet(s) || !NOMS_ACCEPTES.includes(s.application) || !objet(s.donnees)) return { erreur: 'Ce fichier ne vient pas de Cairn.' };
  if (!Number.isInteger(s.format) || s.format < 1) return { erreur: 'Format de sauvegarde inconnu.' };
  if (s.format > FORMAT) return { erreur: 'Cette sauvegarde vient d’une version plus récente. Mets d’abord l’appli à jour.' };
  const { profil = null, mesures, activites, trajets = [], spots = [], seances = [], terrains = [] } = s.donnees; // absents du format 1
  if (profil !== null && !profilValide(profil)) return { erreur: 'Le profil de cette sauvegarde est abîmé.' };
  if (!Array.isArray(mesures) || !mesures.every(mesureValide)) return { erreur: 'Les mesures de cette sauvegarde sont abîmées.' };
  if (!Array.isArray(activites) || !activites.every(activiteValide)) return { erreur: 'Le journal de cette sauvegarde est abîmé.' };
  if (!liste(trajets, trajetValide)) return { erreur: 'Les trajets de cette sauvegarde sont abîmés.' };
  if (!liste(spots, spotValide)) return { erreur: 'Les spots de cette sauvegarde sont abîmés.' };
  if (!liste(seances, seanceValide)) return { erreur: 'Le planning de cette sauvegarde est abîmé.' };
  if (!liste(terrains, terrainValide)) return { erreur: 'Les terrains de cette sauvegarde sont abîmés.' };
  const complets = trajets.map((t) => ({ ...t, denivele: t.denivele ?? null, indications: t.indications ?? [] })); // les écrans comptent dessus
  return { donnees: { profil, mesures, activites, trajets: complets, spots, seances, terrains }, exporteLe: texte(s.exporteLe) ? s.exporteLe : null };
}

// La sauvegarde automatique part sans les photos : elles sont trop lourdes, et ce sont les plus personnelles.
const sans = (o, cle) => { const { [cle]: _, ...reste } = o; return reste; };
export const sansPhotos = (d) => ({ ...d, profil: d.profil && sans(d.profil, 'photo'), activites: d.activites.map((a) => ({ ...sans(a, 'photos'), ...(a.peche?.prises && { peche: { ...a.peche, prises: a.peche.prises.map((p) => sans(p, 'photo')) } }) })) });
// Au retour, chaque séance retrouve les photos qui sont encore sur ce téléphone.
export function rendrePhotos(recu, local) {
  const ici = new Map(local.activites.map((a) => [a.id, a])), profil = recu.profil && { ...(local.profil?.photo && { photo: local.profil.photo }), ...recu.profil };
  return { ...recu, profil, activites: recu.activites.map((a) => {
    const l = ici.get(a.id), prises = a.peche?.prises?.map((p, i) => { const q = l?.peche?.prises?.[i]; return q?.photo && !p.photo && q.espece === p.espece ? { ...p, photo: q.photo } : p; });
    return { ...(l?.photos && { photos: l.photos }), ...a, ...(prises && { peche: { ...a.peche, prises } }) };
  }) };
}
// De quoi savoir si quelque chose a changé depuis le dernier envoi, sans tout relire.
export const empreinteDonnees = (d) => JSON.stringify([d.profil?.modifieLe ?? 0, ...['mesures', 'activites', 'trajets', 'spots', 'seances', 'terrains'].map((m) => [d[m].length, d[m].reduce((x, e) => Math.max(x, e.modifieLe ?? 0), 0)])]);

// Fusion : on garde tout ; si un élément existe des deux côtés, la version modifiée en dernier gagne.
export function fusionner(actuel, importe) {
  const plusRecent = (a, b) => ((b.modifieLe ?? 0) > (a.modifieLe ?? 0) ? b : a);
  const listes = (x, y) => {
    const m = new Map(x.map((e) => [e.id, e]));
    for (const e of y) m.set(e.id, m.has(e.id) ? plusRecent(m.get(e.id), e) : e);
    return [...m.values()];
  };
  return {
    profil: actuel.profil && importe.profil ? plusRecent(actuel.profil, importe.profil) : actuel.profil ?? importe.profil,
    mesures: listes(actuel.mesures, importe.mesures),
    activites: listes(actuel.activites, importe.activites),
    ...Object.fromEntries(['trajets', 'spots', 'seances', 'terrains'].map((m) => [m, listes(actuel[m] ?? [], importe[m] ?? [])])),
  };
}
