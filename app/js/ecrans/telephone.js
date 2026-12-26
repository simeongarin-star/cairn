// Vérifier mon téléphone : chaque chose dont Cairn a besoin est essayée pour de vrai. Rien n'est gardé ni envoyé.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { resumeVerif } from '../logique/telephone.js';
import { positionActuelle } from '../plateforme/position.js';
import { fermerCamera, ouvrirCamera } from '../plateforme/camera.js';
import { dire, sansVoixFrancaise, vibrer } from '../plateforme/voix.js';
import { voixActive } from '../plateforme/preferences.js';
import { stockageDurable } from '../plateforme/fichiers.js';
import { dansApk, saitFaire } from '../plateforme/android.js';
import { surIphone } from '../plateforme/installation.js';

const ok = (texte) => ({ etat: 'ok', texte }), limite = (texte) => ({ etat: 'limite', texte }), non = (texte) => ({ etat: 'non', texte });
// Écrit, relit et efface une petite note, dans une boîte à part : tes données ne sont pas touchées.
const essaiMemoire = () => new Promise((bon, rate) => {
  const r = indexedDB.open('cairn-essai', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('essai');
  r.onerror = () => rate(r.error);
  r.onsuccess = () => {
    const t = r.result.transaction('essai', 'readwrite'), m = t.objectStore('essai');
    m.put('ok', 1);
    const lu = m.get(1);
    t.oncomplete = () => { r.result.close(); indexedDB.deleteDatabase('cairn-essai'); if (lu.result === 'ok') bon(); else rate(new Error('relecture')); };
    t.onerror = () => { r.result.close(); rate(t.error); };
  };
});
const ESSAIS = [
  ['memoire', 'Mémoire', 'cadenas', async () => { try { await essaiMemoire(); } catch { return non('Tes séances ne peuvent pas être gardées. Quitte la navigation privée.'); } return await stockageDurable() || dansApk ? ok('Tes données sont gardées') : limite('Marche, mais installe l’appli pour que rien ne soit effacé'); }],
  ['hors-ligne', 'Sans réseau', 'orage', async () => (dansApk && !navigator.serviceWorker ? ok('Tout est dans l’appli') : navigator.serviceWorker?.controller ? ok('L’appli s’ouvre sans réseau') : limite('Ferme et rouvre l’appli une fois, avec du réseau'))],
  ['ecran', 'Écran allumé', 'soleil', async () => { if (dansApk && saitFaire('garderAllume')) return ok('Il reste allumé pendant une sortie'); if (!navigator.wakeLock) return non('Il va s’éteindre : allonge le délai dans les réglages du téléphone'); try { await (await navigator.wakeLock.request('screen')).release(); return ok('Il reste allumé pendant une sortie'); } catch { return limite('Refusé. Enlève l’économie d’énergie.'); } }],
  ['gps', 'GPS', 'carte', async () => { try { const { precision } = await positionActuelle(); return precision <= 30 ? ok(`Précis à ${Math.round(precision)} m`) : limite(`Précis à ${Math.round(precision)} m seulement. Réessaie dehors.`); } catch (e) { return non(e.message); } }],
  ['camera', 'Caméra', 'photo', async () => { const video = h('video', { class: 'essai-camera', muted: true, playsinline: true }); document.getElementById('essai-camera')?.replaceChildren(video); try { return await ouvrirCamera(video) ? ok('Elle marche') : non('Écran quitté'); } catch (e) { return non(e.message); } finally { fermerCamera(); video.remove(); } }],
];
let r = {}, enCours = false;
export const verification = () => resumeVerif(r); // pour le message « Signaler un bug »
export function ecranTelephone({ rafraichir }) {
  const ici = () => location.hash === '#/telephone';
  const noter = (id, nom, icon, x) => { r = { ...r, [id]: { nom, icon, ...x } }; if (ici()) rafraichir(); };
  const lancer = async () => {
    enCours = true; r = {};
    const parle = voixActive() && (dansApk || (Boolean(globalThis.speechSynthesis) && !sansVoixFrancaise())); // tout de suite, pendant l'appui : l'iPhone l'exige
    if (parle) dire('Bonjour, c’est Cairn.');
    vibrer();
    noter('voix', 'Voix', 'son', parle ? { etat: 'question', texte: 'Tu as entendu « Bonjour, c’est Cairn » ?' } : non(voixActive() ? sansVoixFrancaise() ? 'Pas de voix française dans ce téléphone : ajoute-en une dans ses réglages' : 'Ce navigateur ne sait pas parler' : 'Elle est coupée dans les réglages de Cairn'));
    noter('vibreur', 'Vibreur', 'telephone', navigator.vibrate ? { etat: 'question', texte: 'Le téléphone a vibré ?' } : limite(surIphone ? 'Pas possible sur iPhone : la voix prend le relais' : 'Pas de vibreur ici'));
    for (const [id, nom, icon, essai] of ESSAIS) { if (!ici()) break; noter(id, nom, icon, { etat: 'attente', texte: 'J’essaie…' }); noter(id, nom, icon, await essai()); }
    enCours = false;
    if (ici()) rafraichir(); else r = Object.fromEntries(Object.entries(r).filter(([, x]) => x.etat !== 'attente'));
  };
  const repondre = (id, oui) => () => { const x = r[id]; noter(id, x.nom, x.icon, oui ? ok('Ça marche') : non(id === 'voix' ? 'Monte le son et enlève le mode silencieux' : 'Regarde si les vibrations sont coupées dans les réglages')); };
  const lignes = Object.entries(r), bons = lignes.filter(([, x]) => x.etat === 'ok').length;
  const MARQUE = { ok: ['coche', 'Marche'], limite: ['attention', 'À améliorer'], non: ['croix', 'Ne marche pas'] };
  return { titre: 'Mon téléphone', retour: '#/reglages', contenu: [
    h('section', { class: 'carte' }, h('h2', {}, lignes.length ? enCours ? 'Vérification…' : lignes.some(([, x]) => x.etat === 'question') ? 'À toi de répondre' : `${bons} sur ${lignes.length} : ça marche` : 'Tout marche bien ?'),
      !lignes.length && h('p', {}, 'GPS, voix, caméra, mémoire… en 30 secondes. Rien n’est gardé ni envoyé.'),
      h('div', { id: 'essai-camera' }),
      lignes.length > 0 && h('ul', { class: 'liste verifs', 'aria-live': 'polite' }, lignes.map(([id, x]) => h('li', { class: `verif ${x.etat}` }, icone(x.icon),
        h('div', { class: 'pousse' }, h('p', { class: 'fort' }, x.nom), h('p', { class: 'discret' }, x.texte),
          x.etat === 'question' && h('div', { class: 'deux-boutons' }, h('button', { type: 'button', class: 'bouton secondaire', id: `oui-${id}`, onclick: repondre(id, true) }, 'Oui'), h('button', { type: 'button', class: 'bouton secondaire', id: `non-${id}`, onclick: repondre(id, false) }, 'Non'))),
        MARQUE[x.etat] && h('span', { class: 'marque', role: 'img', 'aria-label': MARQUE[x.etat][1] }, icone(MARQUE[x.etat][0]))))),
      !enCours && h('button', { type: 'button', class: 'bouton', id: 'verifier', onclick: lancer }, lignes.length ? 'Recommencer' : 'Vérifier mon téléphone'),
      !enCours && lignes.some(([, x]) => x.etat === 'non') && h('a', { class: 'bouton secondaire', href: '#/bug' }, 'Signaler un bug'))] };
}
