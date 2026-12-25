// Une sauvegarde fermée par un mot de passe (coffre 1), et la même en plus petit pour l'envoi automatique (coffre 2, compressé avant d'être fermé). Rien d'inventé ici : le chiffrement est celui du navigateur (AES-GCM),
// et le mot de passe passe 600 000 fois dans PBKDF2 pour ralentir quelqu'un qui en essaierait des milliers.
import { APPLICATION } from './sauvegarde.js';

export const LONGUEUR_MIN = 8, LONGUEUR_AUTO = 12; // plus long pour celle qui part sur un serveur
const TOURS = 600_000, TOURS_MAX = 5_000_000; // au-delà, un fichier piégé bloquerait le téléphone
const crypto = () => globalThis.crypto?.subtle;
export const coffrePossible = () => Boolean(crypto()); // absent hors https

const enTexte = (octets) => { let t = ''; for (let i = 0; i < octets.length; i += 0x8000) t += String.fromCharCode(...octets.subarray(i, i + 0x8000)); return btoa(t); };
const enOctets = (texte) => Uint8Array.from(atob(texte), (c) => c.charCodeAt(0));
const entete = ({ coffre, tours, sel, iv }) => new TextEncoder().encode(`${APPLICATION}|${coffre}|${tours}|${sel}|${iv}`); // vérifié avec le reste : on ne peut rien y changer

async function cleDe(motDePasse, sel, tours) {
  const base = await crypto().importKey('raw', new TextEncoder().encode(motDePasse.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: tours }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
// La clé tirée d'un mot de passe. Sans sel donné, un nouveau est tiré au hasard. La clé rendue ne peut pas être lue, seulement utilisée.
export async function preparerCle(motDePasse, sel = enTexte(globalThis.crypto.getRandomValues(new Uint8Array(16))), tours = TOURS) {
  return { cle: await cleDe(motDePasse, enOctets(sel), tours), sel, tours };
}
async function sceller(octets, { cle, sel, tours }, coffre) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12)), c = { application: APPLICATION, coffre, tours, sel, iv: enTexte(iv) }; // un nouvel iv à chaque fois
  return { ...c, contenu: enTexte(new Uint8Array(await crypto().encrypt({ name: 'AES-GCM', iv, additionalData: entete(c) }, cle, octets))) };
}
export const fermer = async (contenu, motDePasse, tours = TOURS) => JSON.stringify(await sceller(new TextEncoder().encode(contenu), await preparerCle(motDePasse, undefined, tours), 1));
const passer = async (octets, flux, max = Infinity) => {
  const morceaux = [], sortie = new Blob([octets]).stream().pipeThrough(flux).getReader();
  for (let n = 0; ;) {
    const { done, value } = await sortie.read();
    if (done) return new Uint8Array(await new Blob(morceaux).arrayBuffer());
    n += value.length;
    if (n > max) { await sortie.cancel(); throw new Error('Trop gros'); }
    morceaux.push(value);
  }
};
export async function fermerAvec(contenu, cles) {
  const octets = new TextEncoder().encode(contenu);
  return globalThis.CompressionStream ? sceller(await passer(octets, new CompressionStream('gzip')), cles, 2) : sceller(octets, cles, 1);
}
// Le coffre lu dans le fichier, ou null si ce n'en est pas un.
export function lireCoffre(texte) {
  if (!/"coffre":\s*[12]\b/.test(texte.slice(0, 200))) return null; // une sauvegarde normale peut être lourde : on ne la lit pas deux fois
  try {
    const c = JSON.parse(texte);
    return c.application === APPLICATION && [1, 2].includes(c.coffre) && Number.isInteger(c.tours) && c.tours > 0 && c.tours <= TOURS_MAX && ['sel', 'iv', 'contenu'].every((x) => typeof c[x] === 'string') ? c : null;
  } catch { return null; }
}
// Renvoie { texte }, ou { erreur } : un mauvais mot de passe et un fichier abîmé donnent le même résultat, on ne peut pas les distinguer.
export async function ouvrir(coffre, motDePasse) {
  if (!coffrePossible()) return { erreur: 'Ouvre l’appli en https pour lire ce fichier.' };
  try {
    return ouvrirAvec(coffre, await cleDe(motDePasse, enOctets(coffre.sel), coffre.tours));
  } catch { return { erreur: FAUX }; }
}
const FAUX = 'Mot de passe faux, ou fichier abîmé.', OUVERT_MAX = 200e6;
export async function ouvrirAvec(coffre, cle) {
  try {
    const octets = new Uint8Array(await crypto().decrypt({ name: 'AES-GCM', iv: enOctets(coffre.iv), additionalData: entete(coffre) }, cle, enOctets(coffre.contenu)));
    return { texte: new TextDecoder().decode(coffre.coffre === 2 ? await passer(octets, new DecompressionStream('gzip'), OUVERT_MAX) : octets) };
  } catch { return { erreur: FAUX }; }
}
