import { android } from './android.js';
import { voixActive } from './preferences.js';
// Lit les indications à voix haute, avec la voix du téléphone. Dans l'APK, c'est Android qui parle.
export function dire(texte) {
  if (!voixActive() || android('dire', texte) || !globalThis.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texte);
  u.lang = 'fr-FR';
  speechSynthesis.speak(u);
}
export const seTaire = () => { if (!android('seTaire')) globalThis.speechSynthesis?.cancel(); };
