// Les mises à jour se font toutes seules, au bon moment : quand l'appli vient de s'ouvrir ou quand on la quitte. Jamais pendant une séance ou un formulaire.
// 1. L'appli elle-même (iPhone, navigateur, et l'intérieur de l'APK) : le service worker prépare la nouvelle version à côté de l'ancienne.
// 2. L'APK : Android la remplace. La première fois il demande un accord, ensuite il peut le faire seul (Android 12 et plus).
import { android, dansApk, saitFaire } from './android.js';

const ENTRE = 30 * 60000, DEBUT = 12000; // on cherche au plus toutes les 30 min ; « vient de s'ouvrir » dure 12 s
const debut = Date.now();
export const maj = { apk: null, prete: false }; // apk : null, 'a-jour', 'prete', 'seule' ou 'erreur'
let touche = false, tranquille = () => false, avertir = () => {}, enregistrement = null, chercheLe = 0, enAttente = null, aRecharger = false;

const CALMES = /^(#\/(accueil|profil|journal|planning|sports|amis|records|corps|modeles|peche|reglages)?)?$/;
export const peutRecharger = ({ hash, brouillons, saisie }) => !brouillons && !saisie && CALMES.test(hash);
const calme = () => tranquille();

// La version qui tourne : le nom de la copie gardée par le service worker.
export const versionInstallee = async () => { try { return (await caches.keys()).filter((n) => n.startsWith('cairn-')).map((n) => n.slice(6)).join(' puis ') || 'sans copie hors ligne'; } catch { return 'inconnue'; } };
function appliquer() { enAttente?.postMessage('activer'); enAttente = null; maj.prete = false; }
const demandee = () => { maj.voulue = true; appliquer(); }; // la personne l'a demandée : on recharge quoi qu'il arrive
function nouvelle(sw) {
  enAttente = sw; maj.prete = true;
  if ((document.hidden || (Date.now() - debut < DEBUT && !touche)) && calme()) appliquer();
  else avertir('Une nouvelle version est prête.', 'Mettre à jour', demandee);
}
export async function chercher(forcer = false) {
  if (!forcer && Date.now() - chercheLe < ENTRE) return;
  chercheLe = Date.now();
  // Renvoie true si quelque chose arrive, false si rien, null sans réseau.
  const [r] = await Promise.all([enregistrement ? enregistrement.update().catch(() => null) : false, chercherApk()]);
  return r === null ? null : Boolean(r && (r.installing || r.waiting)) || ['prete', 'seule'].includes(maj.apk);
}
async function chercherApk() {
  if (!saitFaire('miseAJour')) return;
  try {
    const r = await fetch('apk/version.json', { cache: 'no-store', signal: AbortSignal.timeout(10000) }), v = r.ok ? await r.json() : null;
    if (Number.isInteger(v?.numero) && /^[0-9a-f]{64}$/.test(v.empreinte)) android('miseAJour', v.numero, v.empreinte);
  } catch { /* pas de réseau : la prochaine fois */ }
}
let demandeeApk = false;
export const installerApk = () => { demandeeApk = true; android('installerApk'); };

export async function suivreMisesAJour({ calme: f, message }) {
  tranquille = f; avertir = message;
  addEventListener('pointerdown', () => { touche = true; }, { once: true, capture: true });
  addEventListener('cairn-apk', (e) => {
    maj.apk = e.detail;
    if (e.detail === 'seule' && demandeeApk) { demandeeApk = false; android('installerApk'); } // de retour des réglages d'Android, l'accord vient d'être donné
    else if (e.detail === 'prete' && !demandeeApk) message('Nouvelle version de l’appli Android. Cairn se fermera une seconde.', 'Installer', installerApk);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { if (aRecharger && calme()) location.reload(); else if (demandeeApk) chercherApk(); else chercher(); return; }
    if (!calme()) return;
    if (enAttente) appliquer(); else if (maj.apk === 'seule') { maj.apk = null; android('installerApk'); }
  });
  setInterval(() => { if (!document.hidden) chercher(); }, ENTRE);
  const local = ['localhost', '127.0.0.1'].includes(location.hostname); // sur le PC de développement, il faut ?sw=1 : sinon on verrait d'anciennes versions du code
  if (!('serviceWorker' in navigator) || (local && !location.search.includes('sw=1'))) { chercher(); return; }
  try {
    const avait = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!avait) return; if (calme() || maj.voulue) location.reload(); else aRecharger = true; });
    enregistrement = await navigator.serviceWorker.register('sw.js');
    if (enregistrement.waiting && avait) nouvelle(enregistrement.waiting);
    enregistrement.addEventListener('updatefound', () => {
      const sw = enregistrement.installing;
      sw.addEventListener('statechange', () => { if (sw.state === 'installed' && navigator.serviceWorker.controller) nouvelle(sw); });
    });
    chercher();
  } catch (e) { console.warn('Mode hors ligne indisponible', e); }
}
