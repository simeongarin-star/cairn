import { android } from './android.js';
import { voixActive, voixPreferee } from './preferences.js';
import { choisirVoix, voixFrancaises } from '../logique/voix.js';
// Lit les indications à voix haute, avec la voix du téléphone. Dans l'APK, c'est Android qui parle.
const toutes = () => globalThis.speechSynthesis?.getVoices?.() ?? [];
toutes(); // la liste arrive un peu après la première demande
export const listeVoix = () => voixFrancaises(toutes());
export const sansVoixFrancaise = () => toutes().length > 0 && !listeVoix().length;
export function dire(texte) {
  if (!voixActive() || android('dire', texte) || !globalThis.speechSynthesis || sansVoixFrancaise()) return; // une voix anglaise qui lit du français, on n'y comprend rien
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texte), v = choisirVoix(toutes(), voixPreferee());
  if (v) u.voice = v;
  u.lang = v?.lang.replace('_', '-') ?? 'fr-FR';
  speechSynthesis.speak(u);
}
export const seTaire = () => { if (!android('seTaire')) globalThis.speechSynthesis?.cancel(); };
// Deux coups pour « vite », un seul sinon. L'iPhone ne laisse pas une page web vibrer : la voix suffit.
export const vibrer = (fort) => { if (navigator.userActivation?.hasBeenActive ?? true) navigator.vibrate?.(fort ? [250, 120, 250] : 250); };
