// Une sauvegarde fermée par un mot de passe. Rien d'inventé ici : le chiffrement est celui du navigateur (AES-GCM),
// et le mot de passe passe 600 000 fois dans PBKDF2 pour ralentir quelqu'un qui en essaierait des milliers.
import { APPLICATION } from './sauvegarde.js';

export const LONGUEUR_MIN = 8;
const TOURS = 600_000, TOURS_MAX = 5_000_000; // au-delà, un fichier piégé bloquerait le téléphone
const crypto = () => globalThis.crypto?.subtle;
export const coffrePossible = () => Boolean(crypto()); // absent hors https

const enTexte = (octets) => { let t = ''; for (let i = 0; i < octets.length; i += 0x8000) t += String.fromCharCode(...octets.subarray(i, i + 0x8000)); return btoa(t); };
const enOctets = (texte) => Uint8Array.from(atob(texte), (c) => c.charCodeAt(0));
const entete = ({ tours, sel, iv }) => new TextEncoder().encode(`${APPLICATION}|1|${tours}|${sel}|${iv}`); // vérifié avec le reste : on ne peut rien y changer

async function cleDe(motDePasse, sel, tours) {
  const base = await crypto().importKey('raw', new TextEncoder().encode(motDePasse.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: tours }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function fermer(contenu, motDePasse, tours = TOURS) {
  const sel = globalThis.crypto.getRandomValues(new Uint8Array(16)), iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const coffre = { application: APPLICATION, coffre: 1, tours, sel: enTexte(sel), iv: enTexte(iv) };
  const ferme = await crypto().encrypt({ name: 'AES-GCM', iv, additionalData: entete(coffre) }, await cleDe(motDePasse, sel, tours), new TextEncoder().encode(contenu));
  return JSON.stringify({ ...coffre, contenu: enTexte(new Uint8Array(ferme)) });
}
// Le coffre lu dans le fichier, ou null si ce n'en est pas un.
export function lireCoffre(texte) {
  if (!/"coffre":\s*1\b/.test(texte.slice(0, 200))) return null; // une sauvegarde normale peut être lourde : on ne la lit pas deux fois
  try {
    const c = JSON.parse(texte);
    return c.application === APPLICATION && c.coffre === 1 && Number.isInteger(c.tours) && c.tours > 0 && c.tours <= TOURS_MAX && ['sel', 'iv', 'contenu'].every((x) => typeof c[x] === 'string') ? c : null;
  } catch { return null; }
}
// Renvoie { texte }, ou { erreur } : un mauvais mot de passe et un fichier abîmé donnent le même résultat, on ne peut pas les distinguer.
export async function ouvrir(coffre, motDePasse) {
  if (!coffrePossible()) return { erreur: 'Ouvre l’appli en https pour lire ce fichier.' };
  try {
    const cle = await cleDe(motDePasse, enOctets(coffre.sel), coffre.tours);
    return { texte: new TextDecoder().decode(await crypto().decrypt({ name: 'AES-GCM', iv: enOctets(coffre.iv), additionalData: entete(coffre) }, cle, enOctets(coffre.contenu))) };
  } catch { return { erreur: 'Mot de passe faux, ou fichier abîmé.' }; }
}
