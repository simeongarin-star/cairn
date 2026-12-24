import { voixActive } from './preferences.js';
// Lit les indications à voix haute, avec la voix du téléphone.
export function dire(texte) {
  if (!voixActive() || !globalThis.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texte);
  u.lang = 'fr-FR';
  speechSynthesis.speak(u);
}
export const seTaire = () => globalThis.speechSynthesis?.cancel();
