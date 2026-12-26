import { dansApk } from './android.js';
import { adresseApk, lireNavigateur } from '../logique/installation.js';
// Sait si Cairn est installée, et comment l'installer sur ce téléphone.
const navigateur = lireNavigateur(navigator.userAgent, navigator.maxTouchPoints);
export const installee = () => dansApk || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const surIphone = navigateur.iphone, surAndroid = navigateur.android;
export const aInstaller = () => (surIphone || surAndroid) && !installee();
export const navigateurCache = navigateur.cache && !installee();
export const lienApk = surAndroid ? adresseApk(document.documentElement.dataset) : null;

// Chrome propose l'installation quand il est prêt : on garde sa proposition pour notre bouton.
let proposition = null, prevenir = () => {};
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); proposition = e; prevenir(); });
addEventListener('appinstalled', () => { proposition = null; });
export const peutInstaller = () => Boolean(proposition);
export const quandInstallable = (f) => { prevenir = f; };
export async function installer() {
  const p = proposition;
  proposition = null; // elle ne sert qu'une fois
  await p.prompt();
  return (await p.userChoice).outcome === 'accepted';
}
