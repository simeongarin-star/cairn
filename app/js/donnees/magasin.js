// L'état de l'appli en mémoire. Chaque action écrit d'abord dans la base, puis prévient l'écran.
import { toutLire, ecrire, reprendreAncienne, MAGASINS } from './base.js';
import { ancienneBaseReprise, noterReprise } from '../plateforme/preferences.js';
import { fusionner } from '../logique/sauvegarde.js';

export const etat = { profil: null, mesures: [], activites: [], trajets: [], spots: [], seances: [], terrains: [], brouillons: {} };
const LISTES = MAGASINS.filter((m) => m !== 'profil');
const abonnes = new Set();
export const abonner = (f) => abonnes.add(f);
const prevenir = () => abonnes.forEach((f) => f());

// crypto.randomUUID n'existe qu'en HTTPS : solution de secours pour les tests en réseau local.
export const nouvelId = () => globalThis.crypto?.randomUUID?.() ??
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export async function charger() {
  if (!ancienneBaseReprise()) { await reprendreAncienne(); noterReprise(); }
  const [profils, brouillons, ...listes] = await Promise.all(['profil', 'brouillons', ...LISTES].map(toutLire));
  Object.assign(etat, { profil: profils[0] ?? null, ...Object.fromEntries(LISTES.map((m, i) => [m, listes[i]])), brouillons: Object.fromEntries(brouillons.map((b) => [b.id, b])) });
}

export async function enregistrerProfil(champs) {
  const profil = { ...etat.profil, ...champs, id: 'moi', modifieLe: Date.now() };
  await ecrire(['profil'], (m) => m('profil').put(profil));
  etat.profil = profil;
  prevenir();
}

async function poser(magasin, element, silencieux = false) {
  await ecrire([magasin], (m) => m(magasin).put(element));
  etat[magasin] = [...etat[magasin].filter((x) => x.id !== element.id), element];
  if (!silencieux) prevenir();
}
// Renvoie une fonction qui annule la suppression.
async function retirer(magasin, id) {
  const element = etat[magasin].find((x) => x.id === id);
  if (!element) return async () => {};
  await ecrire([magasin], (m) => m(magasin).delete(id));
  etat[magasin] = etat[magasin].filter((x) => x.id !== id);
  prevenir();
  return () => poser(magasin, element);
}

export const enregistrerActivite = (a) => poser('activites', { ...a, id: a.id ?? nouvelId(), modifieLe: Date.now() });
export const supprimerActivite = (id) => retirer('activites', id);
export const ajouterMesure = (m) => poser('mesures', { ...m, id: m.id ?? nouvelId(), modifieLe: Date.now() });
export const supprimerMesure = (id) => retirer('mesures', id);

export const enregistrerTrajet = (t) => poser('trajets', { ...t, id: t.id ?? nouvelId(), modifieLe: Date.now() });
export const supprimerTrajet = (id) => retirer('trajets', id);
export const enregistrerSpot = (s) => poser('spots', { ...s, id: s.id ?? nouvelId(), modifieLe: Date.now() });
export const supprimerSpot = (id) => retirer('spots', id);
// silencieux : ne redessine pas l'écran, pour ne pas effacer un formulaire en cours.
export const enregistrerTerrain = (t, { silencieux = false } = {}) => poser('terrains', { ...t, id: t.id ?? nouvelId(), modifieLe: Date.now() }, silencieux);
export const supprimerTerrain = (id) => retirer('terrains', id);
export const enregistrerSeance = (s) => poser('seances', { ...s, id: s.id ?? nouvelId(), modifieLe: Date.now() });
export const supprimerSeance = (id) => retirer('seances', id);
// Remplace plusieurs séances du planning en une fois. Renvoie l'annulation.
export async function changerSeances(aRetirer, aAjouter) {
  const avant = etat.seances, ids = new Set(aRetirer.map((s) => s.id));
  const nouvelles = aAjouter.map((s) => ({ ...s, id: s.id ?? nouvelId(), modifieLe: Date.now() }));
  await ecrire(['seances'], (m) => { ids.forEach((id) => m('seances').delete(id)); nouvelles.forEach((s) => m('seances').put(s)); });
  etat.seances = [...avant.filter((s) => !ids.has(s.id)), ...nouvelles];
  prevenir();
  return () => changerSeances(nouvelles, avant.filter((s) => ids.has(s.id)));
}

// Séance en cours. L'écran change tout de suite et la base suit : des appuis très rapides
// ne se perdent pas, et tout est retrouvé si l'appli se ferme.
export async function modifierBrouillon(id, changements, { silencieux = false } = {}) {
  const b = { ...etat.brouillons[id], ...changements, id };
  etat.brouillons = { ...etat.brouillons, [id]: b };
  if (!silencieux) prevenir();
  await ecrire(['brouillons'], (m) => m('brouillons').put(b));
}
export async function abandonnerBrouillon(id) {
  const b = etat.brouillons[id];
  await ecrire(['brouillons'], (m) => m('brouillons').delete(id));
  const { [id]: _, ...reste } = etat.brouillons;
  etat.brouillons = reste;
  prevenir();
  return () => modifierBrouillon(id, b);
}
// Le brouillon devient une activité du journal, en une seule écriture.
export async function terminerBrouillon(id, activite) {
  const a = { ...activite, id: activite.id ?? nouvelId(), modifieLe: Date.now() };
  await ecrire(['activites', 'brouillons'], (m) => { m('activites').put(a); m('brouillons').delete(id); });
  const { [id]: _, ...reste } = etat.brouillons;
  Object.assign(etat, { brouillons: reste, activites: [...etat.activites.filter((x) => x.id !== a.id), a] });
  prevenir();
  return a;
}

async function remplacer(donnees) {
  await ecrire(MAGASINS, (m) => {
    for (const nom of MAGASINS) m(nom).clear();
    if (donnees.profil) m('profil').put({ ...donnees.profil, id: 'moi' });
    for (const nom of LISTES) (donnees[nom] ?? []).forEach((x) => m(nom).put(x));
  });
  await charger();
  prevenir();
}
// Importer renvoie aussi une fonction d'annulation.
export async function importer(donnees, mode) {
  const avant = { ...etat };
  await remplacer(mode === 'fusion' ? fusionner(avant, donnees) : donnees);
  return () => remplacer(avant);
}
