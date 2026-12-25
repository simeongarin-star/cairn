// Demande quelque chose à l'enveloppe Android (outils/android/java/Pont.java). Renvoie false si on n'est pas dans l'APK,
// ou si cette APK est trop vieille pour savoir le faire : l'appli se met à jour seule, l'APK non. Rien ne doit donc jamais planter ici.
export const dansApk = Boolean(globalThis.CairnAndroid);
export function android(action, ...valeurs) {
  if (!dansApk) return false;
  try { globalThis.CairnAndroid[action](...valeurs); return true; } catch (e) { console.warn('APK :', action, e); return false; }
}
// Vrai si cette APK connaît déjà cette demande.
export const saitFaire = (action) => typeof globalThis.CairnAndroid?.[action] === 'function';
