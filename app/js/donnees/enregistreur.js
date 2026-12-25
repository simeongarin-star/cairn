// L'enregistrement GPS. Il vit en dehors des écrans : on peut changer d'écran sans l'arrêter.
import { etat, modifierBrouillon, nouvelId } from './magasin.js';
import { ajouterPoint, toutLire, viderPoints } from './base.js';
import { juger, versTrace, resumer } from '../logique/gps.js';
import { suivrePosition } from '../plateforme/position.js';
import { garderAllume } from '../plateforme/ecran.js';
import { dateHeureLocale } from '../logique/dates.js';

export const direct = { points: [], derniere: null, erreur: null, reprise: false };
const ecouteurs = new Set();
export const ecouter = (f) => { ecouteurs.add(f); return () => ecouteurs.delete(f); };
const prevenir = () => ecouteurs.forEach((f) => f());
let arreterSuivi = null;
const sortie = () => etat.brouillons.gps;
const garder = (x, silencieux = false) => modifierBrouillon('gps', x, { silencieux });

export const tempsActif = (b = sortie(), maintenant = Date.now()) => (b ? b.actif + (b.repriseLe ? maintenant - b.repriseLe : 0) : 0); // ms

function surveiller() {
  arreterSuivi?.();
  garderAllume(true);
  arreterSuivi = suivrePosition((p) => {
    direct.derniere = p; direct.erreur = null;
    const b = sortie();
    if (b?.repriseLe) {
      const point = { lat: p.lat, lon: p.lon, alt: p.alt, precision: p.precision, t: p.t, seg: b.seg };
      if (juger(direct.points.at(-1), point, b.sport) === 'ok') {
        direct.points.push(point);
        ajouterPoint(point).catch((e) => { console.error(e); direct.erreur = 'Mémoire pleine : les positions ne sont plus enregistrées.'; });
      }
    }
    prevenir();
  }, (texte) => { direct.erreur = texte; prevenir(); });
}
export function arreterGps() { arreterSuivi?.(); arreterSuivi = null; garderAllume(false); }

export async function demarrer(sport, trajet = null, prevue = null, etapes = null) { // prevue : la séance du planning ; etapes : celles du chrono par morceaux
  await viderPoints();
  Object.assign(direct, { points: [], erreur: null, reprise: false });
  await garder({ cle: nouvelId(), sport, trajet, debut: dateHeureLocale(), actif: 0, repriseLe: Date.now(), seg: 0, fini: false, ...(prevue && { prevue }), ...(etapes && { etapes, avance: 0 }) });
  surveiller();
}
export const mettreEnPause = () => garder({ actif: tempsActif(), repriseLe: null });
export async function reprendre() {
  await garder({ repriseLe: Date.now(), seg: sortie().seg + 1, fini: false });
  surveiller();
}
export async function terminer() {
  arreterGps();
  await garder({ actif: tempsActif(), repriseLe: null, fini: true });
}
export const changerTrajet = (trajet) => garder({ trajet }, true);

// À l'ouverture de l'appli : retrouve la sortie en cours et la continue.
export async function retrouver() {
  const b = sortie();
  if (!b) return false;
  direct.points = await toutLire('points');
  if (!b.repriseLe) return true;
  // Le temps où l'appli était fermée ne compte pas.
  const fin = Math.max(b.repriseLe, direct.points.at(-1)?.t ?? 0);
  await garder({ actif: b.actif + fin - b.repriseLe, repriseLe: Date.now(), seg: b.seg + 1 });
  direct.reprise = true;
  surveiller();
  return true;
}
// L'activité à mettre dans le journal.
export function versActivite() {
  const b = sortie(), r = resumer(direct.points);
  return { sport: b.sport, distance: Math.round(r.distance / 10) / 100, denivele: r.denivele, vitesseMax: Math.round(r.vitesseMax * 10) / 10,
    secondes: Math.round(b.actif / 1000), trace: versTrace(direct.points).filter((s) => s.length > 1) };
}
