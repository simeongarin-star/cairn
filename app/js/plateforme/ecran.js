import { android } from './android.js';
// Garde l'écran allumé (minuteur de repos, et plus tard le GPS).
// Dans l'APK, c'est Android qui le fait.
let verrou = null, voulu = false;
async function demander() {
  if (!voulu || verrou || document.visibilityState !== 'visible') return;
  try {
    verrou = await navigator.wakeLock?.request('screen') ?? null;
    verrou?.addEventListener('release', () => { verrou = null; });
    if (!voulu) { verrou?.release(); verrou = null; }
  } catch { verrou = null; } // batterie faible ou téléphone trop ancien : on continue sans
}
document.addEventListener('visibilitychange', demander); // le téléphone relâche tout seul quand on quitte l'appli
export function garderAllume(oui) {
  voulu = oui;
  if (android('garderAllume', Boolean(oui))) return;
  if (oui) demander(); else { verrou?.release(); verrou = null; }
}
