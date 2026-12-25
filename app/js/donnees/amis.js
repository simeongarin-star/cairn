// Le compte, les amis et leurs publications. Rien n'est gardé sur le téléphone : tout est relu sur le serveur.
import { demander, comptesPossibles, comptePartage } from '../plateforme/serveur.js';
import { etat } from './magasin.js';
import { calculerProfil } from '../logique/profil.js';
import { fichePublique } from '../logique/partage.js';
import { jourLocal } from '../logique/dates.js';
import { partageDepuisIci, noterPartageIci } from '../plateforme/preferences.js';

const vide = () => ({ amis: [], recues: [], envoyees: [], bloques: [], propositions: [], fils: new Map(), appareils: null, lu: 0 });
export const reseau = { pret: false, moi: null, inscriptions: false, erreur: null, contact: '', adresseCompte: null, ...vide() };
const abonnes = new Set();
export const abonnerAmis = (f) => abonnes.add(f);
const prevenir = () => abonnes.forEach((f) => f());

export const amisPossibles = comptesPossibles;
// Ce qui attend une réponse : les demandes d'ami et les séances proposées.
export const aRepondre = () => reseau.recues.length + reseau.propositions.filter((p) => !p.aMoi && p.moi === null).length;
export const amiParId = (id) => reseau.amis.find((a) => a.id === id);
const oublier = () => Object.assign(reseau, vide(), { moi: null });

// Toutes les demandes passent ici. Si la connexion a expiré, on revient à l'écran de connexion.
export async function appel(methode, chemin, corps) {
  const qui = reseau.moi?.id;
  try {
    const r = await demander(methode, chemin, corps);
    if (reseau.moi?.id !== qui) throw new Error('Le compte a changé.'); // réponse en retard d'un compte quitté : on la jette
    return r;
  } catch (e) {
    if (e.code === 401 && reseau.moi) { oublier(); prevenir(); }
    throw e;
  }
}
export async function chercherServeur() {
  if (!amisPossibles()) return;
  try {
    const r = await demander('GET', 'etat');
    Object.assign(reseau, { pret: true, erreur: null, moi: r.moi, inscriptions: r.inscriptions, contact: r.contact, adresseCompte: r.adresseCompte });
    if (!r.moi) Object.assign(reseau, vide());
    if (r.message) annonce = r.message;
    if (r.moi) await actualiser();
  } catch (e) { reseau.erreur = e.message; }
  prevenir();
}
let annonce = null; // le résultat de la connexion, dit une seule fois
export const prendreAnnonce = () => { const a = annonce; annonce = null; return a; };
let enCours = null;
export function actualiser() {
  enCours ??= (async () => {
    try {
      const [l, { propositions }] = await Promise.all([appel('GET', 'amis'), appel('GET', 'propositions')]);
      Object.assign(reseau, { ...l, propositions, lu: Date.now(), erreur: null });
      await envoyerFiche();
    } finally { enCours = null; }
  })();
  return enCours;
}
// Relit les amis et une liste de publications quand elles sont trop vieilles. Ne fait rien sinon.
export async function rafraichirFil(auteur = '', { forcer = false } = {}) {
  const f = reseau.fils.get(auteur);
  if (!reseau.moi || f?.charge || (!forcer && f && Date.now() - f.lu < 60000)) return;
  reseau.fils.set(auteur, { publications: [], suite: null, lu: 0, ...f, charge: true });
  try {
    const [r] = await Promise.all([appel('GET', `fil${auteur ? `?auteur=${encodeURIComponent(auteur)}` : ''}`), (forcer || Date.now() - reseau.lu > 60000) && actualiser()]);
    if (reseau.moi) reseau.fils.set(auteur, { ...r, lu: Date.now(), charge: false });
    reseau.erreur = null;
  } catch (e) {
    if (reseau.moi) reseau.fils.set(auteur, { publications: [], suite: null, ...f, lu: Date.now(), charge: false });
    reseau.erreur = e.message;
  }
  prevenir();
}
export async function suiteDuFil(auteur = '') {
  const f = reseau.fils.get(auteur), r = await appel('GET', `fil?avant=${f.suite}${auteur ? `&auteur=${encodeURIComponent(auteur)}` : ''}`);
  reseau.fils.set(auteur, { ...f, publications: [...f.publications, ...r.publications], suite: r.suite });
  prevenir();
}
export const publicationParId = (id) => [...reseau.fils.values()].flatMap((f) => f.publications).find((p) => p.id === id);
export async function lirePublication(id) {
  const { publication } = await appel('GET', `publications/${encodeURIComponent(id)}`);
  reseau.fils.set(`#${id}`, { publications: [publication], suite: null, lu: Date.now() });
  prevenir();
}
const changerPartout = (id, f) => { for (const x of reseau.fils.values()) x.publications = x.publications.flatMap((p) => (p.id === id ? f(p) ?? [] : [p])); };

// Compte
async function entrer(chemin, corps) {
  const r = await demander('POST', chemin, corps);
  Object.assign(reseau, vide(), { moi: r.moi, pret: true, erreur: null });
  actualiser().then(prevenir, () => {});
  return r;
}
export const creerCompte = (corps) => entrer('inscription', corps);
export const seConnecter = (corps) => entrer('connexion', corps);
export const recupererCompte = (corps) => entrer('secours', corps);
export async function seDeconnecter() {
  const { redirection } = await demander('POST', comptePartage() ? 'auth/logout' : 'deconnexion');
  oublier();
  if (redirection) location.href = redirection; // ferme aussi le compte partagé, puis revient ici
  else prevenir();
}
export async function supprimerCompte(motDePasse) { await appel('POST', 'moi/supprimer', comptePartage() ? { confirmation: 'SUPPRIMER' } : { motDePasse }); oublier(); prevenir(); }
export async function changerMotDePasse(ancien, motDePasse) { await appel('POST', 'moi/mot-de-passe', { ancien, motDePasse }); reseau.appareils = null; prevenir(); }
export async function lireAppareils() { reseau.appareils = (await appel('GET', 'moi/appareils')).appareils; prevenir(); }
export async function fermerAutresAppareils() { await appel('POST', 'moi/appareils/fermer'); await lireAppareils(); }
export async function changerCodeAmi() { const { codeAmi } = await appel('POST', 'moi/code'); reseau.moi = { ...reseau.moi, codeAmi }; prevenir(); }

// Mes stats : partagées seulement si je l'ai demandé, puis tenues à jour toutes seules.
const maFiche = () => fichePublique(calculerProfil(etat, jourLocal()), etat.activites, jourLocal());
export async function partagerFiche(oui) {
  const r = await appel(oui ? 'PUT' : 'DELETE', 'moi/fiche', oui ? maFiche() : undefined);
  noterPartageIci(oui ? reseau.moi.id : null);
  reseau.moi = { ...reseau.moi, fiche: r.fiche ?? null };
  prevenir();
}
// Seulement depuis l'appareil où je l'ai activé : me connecter sur le téléphone d'un ami n'envoie pas ses stats à ma place.
export const partageIci = () => Boolean(reseau.moi?.fiche) && partageDepuisIci() === reseau.moi.id;
async function envoyerFiche() {
  if (!partageIci() || !etat.profil) return;
  const f = maFiche(), texte = (x) => JSON.stringify([x.scores, x.sources, x.rang, x.niveau, x.semaine]);
  if (texte(f) === texte(reseau.moi.fiche)) return;
  reseau.moi = { ...reseau.moi, fiche: (await appel('PUT', 'moi/fiche', f)).fiche };
}

// Amis
const puisRelire = async (action) => { const r = await action; reseau.fils.clear(); await actualiser(); prevenir(); return r; };
export const demanderAmi = (code) => puisRelire(appel('POST', 'amis', { code }));
export const accepterAmi = (id) => puisRelire(appel('POST', `amis/${id}/accepter`));
export const retirerAmi = (id) => puisRelire(appel('DELETE', `amis/${id}`));
export const bloquerAmi = (id) => puisRelire(appel('POST', `amis/${id}/bloquer`));
export const debloquerAmi = (id) => puisRelire(appel('DELETE', `amis/${id}/bloquer`));

// Publications
export async function publier(corps) {
  const r = await appel('POST', 'publications', corps);
  reseau.fils.clear();
  return r;
}
export async function modifierPublication(id, corps) {
  const { publication } = await appel('PUT', `publications/${id}`, corps);
  changerPartout(id, () => [publication]);
  prevenir();
}
export async function supprimerPublication(id) { await appel('DELETE', `publications/${id}`); changerPartout(id, () => null); prevenir(); }
export async function aimer(id, oui) {
  const { jaimes } = await appel(oui ? 'PUT' : 'DELETE', `publications/${id}/jaime`);
  changerPartout(id, (p) => [{ ...p, jaimes }]);
  return jaimes;
}
// Une réponse toute prête. mot = null : on la retire.
export async function repondre(id, mot) {
  const { reponses } = await appel(mot ? 'PUT' : 'DELETE', `publications/${id}/reponse`, mot ? { mot } : undefined);
  changerPartout(id, (p) => [{ ...p, reponses }]);
  return reponses;
}
// Proposer une séance à ses amis, et répondre aux leurs.
const surPropositions = async (action) => { reseau.propositions = (await action).propositions; prevenir(); };
export const proposerSeance = (p) => surPropositions(appel('POST', 'propositions', p));
export const direSiJeViens = (id, vient) => surPropositions(appel('PUT', `propositions/${id}/venir`, { vient }));
export const retirerProposition = (id) => surPropositions(appel('DELETE', `propositions/${id}`));
// Déjà publiée ? On le sait seulement pour les publications déjà lues.
export const publicationDe = (cle) => [...reseau.fils.values()].flatMap((f) => f.publications).find((p) => p.aMoi && p.cle === cle);
