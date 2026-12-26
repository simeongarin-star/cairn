// Quel téléphone, quel navigateur, et quelle APK proposer. Sans rien lire de l'écran, pour pouvoir le tester.
export function lireNavigateur(ua, doigts = 0) {
  const iphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && doigts > 1); // un iPad se présente comme un Mac
  const android = !iphone && /Android/.test(ua);
  // La page ouverte dans TikTok, Instagram… : on ne peut rien installer depuis là.
  return { iphone, android, cache: iphone ? !/Safari\//.test(ua) : android && /; wv\)/.test(ua) };
}
// L'APK du site public ouvre le site public. Un serveur avec des comptes doit donner la sienne, qui connaît son adresse.
export const adresseApk = ({ comptes, apk } = {}) => (apk === 'oui' ? 'apk/Cairn-installer.apk' : comptes ? null : 'apk/Cairn.apk');
