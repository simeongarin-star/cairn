// Les morceaux de carte gardés sur le téléphone. Seulement le plan de l'IGN : ses images sont sans limite d'usage
// et sous Licence Ouverte. OpenStreetMap et OpenTopoMap interdisent de les garder à l'avance.
import { FONDS } from '../config/cartes.js';
import { tuilesTrajet, tuilesEnTrop } from '../logique/tuiles.js';
import { cartesGardees, noterCartesGardees } from './preferences.js';

const BOITE = 'carte-gardee', FOND = FONDS.find((f) => f.id === 'ign');
export const gardePossible = () => typeof caches !== 'undefined';
export const adresseTuile = (cle) => { const [z, x, y] = cle.split('/'); return FOND.url.replace('{z}', z).replace('{y}', y).replace('{x}', x); };
export const estGardee = (id) => Boolean(id && cartesGardees()[id]);

export async function lireTuile(url) {
  if (!gardePossible()) return null;
  try { return await (await (await caches.open(BOITE)).match(url))?.blob() ?? null; } catch { return null; }
}
let enCours = null;
export const gardeEnCours = () => enCours?.id ?? null;
export const arreterGarde = () => { if (enCours) enCours.stop = true; };
// Télécharge 4 carrés à la fois. avancer(part) suit la progression. Renvoie false si tu as arrêté.
export async function garderCarte(trajet, avancer) {
  if (enCours) throw new Error('Une carte se télécharge déjà.');
  if (navigator.onLine === false) throw new Error('Pas de réseau. Garde la carte avant de partir, en wifi si tu peux.');
  const moi = enCours = { id: trajet.id, stop: false }, { tuiles, zoom } = tuilesTrajet(trajet.points);
  let faites = 0, ratees = 0, i = 0;
  try {
    const boite = await caches.open(BOITE);
    const suivre = async () => {
      while (i < tuiles.length && !moi.stop) {
        const url = adresseTuile(tuiles[i++]);
        if (!(await boite.match(url))) {
          try {
            const r = await fetch(url, { signal: AbortSignal.timeout(20000), credentials: 'omit' });
            if (!r.ok || !r.headers.get('content-type')?.startsWith('image/')) throw new Error(String(r.status));
            await boite.put(url, r);
          } catch (e) { if (e?.name === 'QuotaExceededError') { moi.stop = true; throw new Error('Il n’y a plus assez de place sur le téléphone.'); } ratees += 1; }
        }
        avancer((faites += 1) / tuiles.length);
      }
    };
    await Promise.all([1, 2, 3, 4].map(suivre));
    if (moi.stop) return false;
    if (ratees > tuiles.length * 0.05) throw new Error('Le téléchargement est incomplet : la zone est peut-être hors de France, ou le réseau trop faible. Réessaie.');
    noterCartesGardees({ ...cartesGardees(), [trajet.id]: { zoom, tuiles: tuiles.length, quand: Date.now() } });
    return true;
  } finally { enCours = null; }
}
// autres : les points des autres trajets, dont on garde les carrés s'ils sont encore utiles.
export async function oublierCarte(trajet, trajets) {
  const { [trajet.id]: _, ...reste } = cartesGardees();
  noterCartesGardees(reste);
  if (!gardePossible()) return;
  const boite = await caches.open(BOITE);
  await Promise.all(tuilesEnTrop(trajet.points, trajets.filter((t) => reste[t.id]).map((t) => t.points)).map((t) => boite.delete(adresseTuile(t))));
}
