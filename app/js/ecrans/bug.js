// Signaler un bug : Cairn prépare un message, on le relit, on l'envoie soi-même à qui on veut. Rien ne part tout seul.
import { h } from '../interface/dom.js';
import { champ, choix } from '../interface/champs.js';
import { boutonEnvoi } from '../interface/boutons.js';
import { message } from '../interface/message.js';
import { lireTelephone, messageBug } from '../logique/telephone.js';
import { derniersSoucis } from '../plateforme/soucis.js';
import { partagerTexte, copierTexte } from '../plateforme/fichiers.js';
import { dansApk, saitFaire } from '../plateforme/android.js';
import { installee } from '../plateforme/installation.js';
import { VERSION } from '../config/version.js';
import { versionInstallee } from '../plateforme/mise-a-jour.js';
import { verification } from './telephone.js';

const ECRANS = ['Accueil', 'Carte', 'Sortie GPS', 'Séance ou muscu', 'Basket et tirs', 'Pêche', 'Coach et planning', 'Tests filmés', 'Profil et stats', 'Amis et compte', 'Sauvegarde', 'Installation'];
const brouillon = { texte: '', ecran: '' };
let version = null;
export function ecranBug({ rafraichir }) {
  if (version === null) { version = ''; versionInstallee().then((v) => { version = v; if (location.hash === '#/bug' && !document.activeElement?.matches('textarea, select')) rafraichir(); else apercu(); }); }
  const t = lireTelephone(navigator.userAgent, { ecranTactile: navigator.maxTouchPoints > 1 });
  const infos = () => [['Version', `${VERSION} (${version || 'copie inconnue'})`], ['Téléphone', t.systeme], ['Navigateur', t.navigateur],
    ['Installée', dansApk ? `APK${saitFaire('miseAJour') ? ' 1.4 ou plus' : ' avant la 1.4'}` : installee() ? 'oui, sur l’écran d’accueil' : 'non'], ...(verification() ? [['Vérification', verification()]] : []), ['Taille de l’écran', `${innerWidth} × ${innerHeight}`], ['Réseau', navigator.onLine === false ? 'non' : 'oui']];
  const complet = () => messageBug({ texte: brouillon.texte, ecran: brouillon.ecran, infos: infos(), soucis: derniersSoucis() });
  const zone = h('pre', { class: 'apercu-message', id: 'apercu-bug' }, complet()), apercu = () => { zone.textContent = complet(); };
  const garder = (cle) => (e) => { brouillon[cle] = e.target.value; apercu(); };
  const envoyer = async () => {
    const fait = await partagerTexte(complet());
    if (fait === 'annule') return;
    message(fait === 'copie' ? 'Message copié. Colle-le dans une conversation.' : 'Merci, ça aide à corriger.');
    if (fait === 'partage' && !dansApk) { brouillon.texte = ''; brouillon.ecran = ''; rafraichir(); }
  };
  return { titre: 'Signaler un bug', retour: '#/reglages', contenu: [
    h('section', { class: 'carte' },
      champ('Où ça ?', choix([['', 'Je ne sais pas'], ...ECRANS.map((x) => [x, x])], brouillon.ecran, { onchange: garder('ecran') }), { id: 'bug-ecran' }),
      champ('Que s’est-il passé ?', h('textarea', { rows: 4, maxlength: 1500, value: brouillon.texte, oninput: garder('texte'), placeholder: 'J’ai touché…, je m’attendais à…, et il s’est passé…' }), { id: 'bug-texte', aide: 'Une capture d’écran aide beaucoup : ajoute-la dans la conversation.' })),
    h('section', { class: 'carte' }, h('h2', {}, 'Le message'), zone,
      h('p', { class: 'discret' }, 'Seulement ce que tu lis ici part, et seulement si tu l’envoies.'),
      boutonEnvoi('Envoyer', envoyer, 'bouton'),
      h('button', { type: 'button', class: 'lien', onclick: async () => { try { await copierTexte(complet()); message('Message copié.'); } catch { message('Copie impossible. Appuie longtemps sur le message pour le copier.'); } } }, 'Copier le message'))] };
}
