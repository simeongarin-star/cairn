import { dansApk } from './android.js';
// Sait si Cairn est installée, et comment l'installer sur ce téléphone.
const ua = navigator.userAgent;
export const installee = () => dansApk || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const surIphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // un iPad se présente comme un Mac
// La page ouverte dans TikTok, Instagram… : on ne peut rien installer depuis là.
export const navigateurCache = surIphone && !installee() && !/Safari\//.test(ua);

// Chrome propose l'installation quand il est prêt : on garde sa proposition pour notre bouton.
let proposition = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); proposition = e; });
addEventListener('appinstalled', () => { proposition = null; });
export const peutInstaller = () => Boolean(proposition);
export async function installer() {
  const p = proposition;
  proposition = null; // elle ne sert qu'une fois
  await p.prompt();
  return (await p.userChoice).outcome === 'accepted';
}
