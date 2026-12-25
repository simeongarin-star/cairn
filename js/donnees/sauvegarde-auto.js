// La sauvegarde automatique : fermée sur ce téléphone avec ton mot de passe, puis rangée sur le serveur, qui ne peut pas la lire.
// Elle est facultative, sans les photos, et liée au compte connecté.
import { etat, abonner, importer } from './magasin.js';
import { reseau, appel, abonnerAmis, amisPossibles } from './amis.js';
import { creerSauvegarde, lireSauvegarde, sansPhotos, rendrePhotos, empreinteDonnees } from '../logique/sauvegarde.js';
import { ErreurServeur } from '../plateforme/serveur.js'; // ses messages sont montrés tels quels
import { preparerCle, fermerAvec, ouvrirAvec, lireCoffre, coffrePossible } from '../logique/coffre.js';
import { garderCle, lireCle, oublierCle } from '../plateforme/cle.js';
import { sauvegardeAuto, noterSauvegardeAuto } from '../plateforme/preferences.js';

const ATTENTE = 20000, ECART = 15 * 60000, ECART_CACHE = 5 * 60000; // 20 s après un changement, et pas plus d'un envoi par quart d'heure
export const auto = { liste: null, erreur: null, autre: false, envoi: false };
export const autoPossible = () => amisPossibles() && coffrePossible();
export const autoActive = () => Boolean(reseau.moi) && sauvegardeAuto()?.compte === reseau.moi.id;
const abonnes = new Set();
export const abonnerAuto = (f) => abonnes.add(f);
const prevenir = () => abonnes.forEach((f) => f());

export async function lireListe() { auto.liste = (await appel('GET', 'sauvegarde')).sauvegardes; prevenir(); return auto.liste; }
const lireVersion = async (id) => lireCoffre(JSON.stringify((await appel('GET', `sauvegarde/${encodeURIComponent(id)}`)).coffre));
export const oublierSauvegarde = async () => { noterSauvegardeAuto(null); Object.assign(auto, { liste: null, erreur: null, autre: false }); await oublierCle().catch(() => {}); };

let dernierEssai = 0;
export async function sauver({ forcer = false } = {}) {
  const r = sauvegardeAuto(), empreinte = empreinteDonnees(etat);
  if (!autoActive() || auto.envoi || auto.autre || !etat.profil || (!forcer && empreinte === r.empreinte)) return false;
  auto.envoi = true; dernierEssai = Date.now();
  try {
    const cle = await lireCle();
    if (!cle) throw new ErreurServeur('Ce téléphone a perdu la clé. Arrête la sauvegarde automatique, puis relance-la.');
    const coffre = await fermerAvec(JSON.stringify(creerSauvegarde(sansPhotos(etat))), { cle, sel: r.sel, tours: r.tours });
    noterSauvegardeAuto({ ...r, essai: coffre.iv }); // si la réponse se perd en route, on reconnaîtra notre propre envoi
    const reponse = await envoyer(coffre, r);
    if (!reponse || !autoActive()) return false;
    noterSauvegardeAuto({ ...r, avant: reponse.id, date: reponse.date, empreinte, essai: null });
    Object.assign(auto, { erreur: null, liste: null });
    return true;
  } catch (e) { auto.erreur = e.message; if (forcer) throw e; return false; } finally { auto.envoi = false; prevenir(); }
}
async function envoyer(coffre, r) {
  try { return await appel('PUT', 'sauvegarde', { coffre, avant: r.avant }); } catch (e) {
    if (e.code !== 409) throw e;
    const [derniere] = await lireListe();
    if (!derniere) return appel('PUT', 'sauvegarde', { coffre, avant: null }); // effacée depuis un autre téléphone
    if (r.essai && (await lireVersion(derniere.id))?.iv === r.essai) return appel('PUT', 'sauvegarde', { coffre, avant: derniere.id });
    auto.autre = true; // on n'écrase jamais ce qu'un autre téléphone a gardé
    return null;
  }
}
export async function activer(motDePasse) {
  const { cle, sel, tours } = await preparerCle(motDePasse);
  if ((await lireListe()).length) throw new ErreurServeur('Une sauvegarde existe déjà. Récupère-la, ou efface-la d’abord.');
  await garderCle(cle);
  Object.assign(auto, { autre: false, erreur: null });
  noterSauvegardeAuto({ compte: reseau.moi.id, sel, tours, avant: null });
  await sauver({ forcer: true });
}
// Reprend une version du serveur et la réunit avec ce téléphone. Sans mot de passe, on se sert de la clé déjà gardée ici.
export async function recuperer(id, motDePasse = null) {
  const coffre = await lireVersion(id);
  if (!coffre) throw new ErreurServeur('Cette sauvegarde est abîmée.');
  const cle = motDePasse === null ? await lireCle() : (await preparerCle(motDePasse, coffre.sel, coffre.tours)).cle, r = cle && await ouvrirAvec(coffre, cle);
  if (!r || r.erreur) return { faux: true };
  const lue = lireSauvegarde(r.texte);
  if (lue.erreur) throw new ErreurServeur(lue.erreur);
  const neuf = !etat.activites.length && !etat.mesures.length; // téléphone neuf : l'ancien profil gagne sur celui qu'on vient de créer
  const annuler = await importer(rendrePhotos(lue.donnees, etat), neuf ? 'remplacer' : 'fusion');
  await garderCle(cle);
  const [derniere] = await lireListe();
  noterSauvegardeAuto({ compte: reseau.moi.id, sel: coffre.sel, tours: coffre.tours, avant: derniere?.id ?? null, date: derniere?.date });
  Object.assign(auto, { autre: false, erreur: null });
  planifier();
  return { annuler };
}
export async function toutArreter() { await appel('DELETE', 'sauvegarde'); await oublierSauvegarde(); prevenir(); }

let minuteur = 0;
function planifier() {
  clearTimeout(minuteur);
  if (autoActive()) minuteur = setTimeout(() => sauver(), Math.max(ATTENTE, dernierEssai + ECART - Date.now()));
}
export function suivreSauvegarde() {
  if (!autoPossible()) return;
  abonner(planifier);
  let connu = null;
  abonnerAmis(() => { if (reseau.moi?.id !== connu) { connu = reseau.moi?.id; auto.liste = null; planifier(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && Date.now() - dernierEssai > ECART_CACHE) sauver(); });
}
