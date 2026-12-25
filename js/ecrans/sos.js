// « SOS » : le 112 en un appui, ta position en grand pour la lire aux secours, et l'envoyer à un proche.
// Rien ne part tout seul : la position reste à l'écran tant que tu ne l'envoies pas toi-même.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { boutonEnvoi } from '../interface/boutons.js';
import { message } from '../interface/message.js';
import { etat } from '../donnees/magasin.js';
import { direct } from '../donnees/enregistreur.js';
import { texteSos, lirePosition, ageDe } from '../logique/sos.js';
import { suivrePosition } from '../plateforme/position.js';
import { partagerTexte, copierTexte } from '../plateforme/fichiers.js';
import { android, dansApk, saitFaire } from '../plateforme/android.js';
import { FICHES } from '../config/secours.js';

export const boutonSos = (classe = 'lien') => h('a', { class: classe, href: '#/sos', id: 'sos' }, icone('attention'), 'SOS');
export function boutonAppel() {
  const texte = [icone('telephone'), 'Appeler le 112'];
  return !dansApk ? h('a', { class: 'bouton danger haut', id: 'appeler', href: 'tel:112' }, texte)
    : saitFaire('appeler') ? h('button', { type: 'button', class: 'bouton danger haut', id: 'appeler', onclick: () => android('appeler') }, texte)
      : h('p', { class: 'encadre fort' }, 'Compose le 112 dans l’appli Téléphone.');
}
let arreter = null;

export function ecranSos() {
  arreter?.();
  let p = etat.brouillons.gps && direct.derniere ? direct.derniere : null;
  const chiffres = h('p', { class: 'sos-position', role: 'status' }), detail = h('p', { class: 'discret' }), souci = h('p', { class: 'avertissement', hidden: true });
  const envoyer = boutonEnvoi('Envoyer ma position à un proche', async () => { if (await partagerTexte(texteSos(p)) === 'copie') message('Message copié : colle-le dans un SMS.'); }, 'bouton secondaire haut');
  const copier = boutonEnvoi('Copier', async () => { await copierTexte(texteSos(p)); message('Copié.'); }, 'lien');
  const ecrire = () => {
    envoyer.disabled = !p; copier.hidden = !p; detail.hidden = !p && !souci.hidden;
    chiffres.replaceChildren(...(p ? lirePosition(p).map((x) => h('span', {}, x)) : [souci.hidden ? 'Je cherche ta position…' : 'Position introuvable']));
    detail.textContent = p ? [`À ${Math.max(1, Math.round(p.precision))} m près`, Number.isFinite(p.alt) && `altitude ${Math.round(p.alt)} m`, ageDe(p.t, Date.now())].filter(Boolean).join(' · ') : 'Mets-toi à découvert, loin des murs et des arbres. Ça marche même sans réseau.';
  };
  const arret = suivrePosition((x) => { if (!chiffres.isConnected) { arreter?.(); return; } p = x; souci.hidden = true; ecrire(); }, (texte) => { if (!chiffres.isConnected) { arreter?.(); return; } souci.textContent = texte; souci.hidden = Boolean(p); ecrire(); });
  const battre = setInterval(() => (chiffres.isConnected ? ecrire() : arreter?.()), 5000);
  arreter = () => { arret(); clearInterval(battre); arreter = null; };
  ecrire();
  return { titre: 'SOS', retour: etat.brouillons.gps ? '#/gps' : etat.brouillons.peche ? '#/peche/sortie' : '#/sports', contenu: [
    h('section', { class: 'carte' }, boutonAppel(), h('p', {}, 'Gratuit, partout en Europe, même sans forfait. Il répond aussi quand ton opérateur n’a pas de réseau, si un autre en a.'),
      h('p', {}, h('span', { class: 'fort' }, 'Tu ne peux pas parler ? '), 'Envoie un SMS au 114.')),
    h('section', { class: 'carte' }, h('h2', {}, 'Je suis ici'), chiffres, detail, souci, envoyer, copier),
    h('section', { class: 'carte' }, h('h2', {}, 'Que faire ?'), h('p', { class: 'discret' }, 'Ces fiches se lisent sans réseau.'),
      h('ul', { class: 'liste', id: 'fiches-secours' }, FICHES.map((f) => h('li', {}, h('a', { class: 'ligne', href: `#/secours/${f.id}` }, icone(f.icone), h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, f.nom), h('span', { class: 'discret' }, f.resume)), icone('droite')))))),
    h('section', { class: 'carte' }, h('h2', {}, 'Ce qu’il faut dire'), h('ol', { class: 'sos-dire' }, ['Où tu es : lis les deux nombres, puis le chemin ou la commune.', 'Ce qui s’est passé, et combien de personnes sont blessées.', 'Ton numéro de téléphone.', 'Ne raccroche pas en premier.'].map((x) => h('li', {}, x)))),
    h('p', { class: 'discret' }, 'Cairn ne prévient personne à ta place et ne garde pas cette position. Le message contient ta position et un lien Google Maps : il part seulement si tu l’envoies.')] };
}
