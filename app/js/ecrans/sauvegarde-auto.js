// La carte « Sauvegarde automatique » des réglages.
import { h } from '../interface/dom.js';
import { champ, montrerErreurs } from '../interface/champs.js';
import { occuper, boutonEnvoi, boutonSur } from '../interface/boutons.js';
import { essayer, message } from '../interface/message.js';
import { dateCourte } from '../interface/textes.js';
import { reseau } from '../donnees/amis.js';
import { auto, autoPossible, autoActive, activer, recuperer, sauver, toutArreter, lireListe } from '../donnees/sauvegarde-auto.js';
import { comptePartage, adresseConnexion } from '../plateforme/serveur.js';
import { sauvegardeAuto } from '../plateforme/preferences.js';
import { LONGUEUR_AUTO } from '../logique/coffre.js';
import { tropFacile } from '../logique/solidite.js';
import { jourLocal } from '../logique/dates.js';
import { nombre } from '../logique/nombres.js';
import { etat } from '../donnees/magasin.js';

const quand = (t) => { const d = new Date(t), jour = jourLocal(d); return `${jour === jourLocal() ? 'aujourd’hui' : dateCourte(jour)} à ${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`; };
const taille = (o) => (o < 100000 ? `${nombre(Math.max(1, o / 1000))} ko` : `${nombre(o / 1e6, 1)} Mo`);
const secret = (nom, id, neuf, aide) => champ(nom, h('input', { type: 'password', maxlength: 128, autocomplete: neuf ? 'new-password' : 'off' }), { id, aide });
let lecture = false;
const relire = () => { if (auto.liste || lecture) return; lecture = true; essayer(async () => { try { await lireListe(); } finally { lecture = false; } }); };

// Un formulaire à mot de passe : « verifier » renvoie les erreurs, « agir » fait le travail.
function formulaire(champs, bouton, verifier, agir) {
  const b = h('button', { class: 'bouton' }, bouton), f = h('form', { class: 'pile', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    if (!montrerErreurs(f, verifier(v))) occuper(b, () => agir(v, f));
  } }, champs, b);
  return f;
}
const reprendre = async (id, mot, f, rafraichir) => {
  const r = await recuperer(id, mot);
  if (r.faux) { if (f) montrerErreurs(f, { 'auto-mot': 'Ce n’est pas le bon mot de passe.' }); else message('Cette version a un autre mot de passe.'); return; }
  document.activeElement?.blur();
  rafraichir();
  message('Tes données sont revenues.', 'Annuler', r.annuler, 15);
};
const demanderMot = (id, bouton, rafraichir) => formulaire([secret('Mot de passe de la sauvegarde', 'auto-mot', false)], bouton, (v) => (v['auto-mot'] ? {} : { 'auto-mot': 'Entre le mot de passe.' }), (v, f) => reprendre(id, v['auto-mot'], f, rafraichir));
const oubli = (texte = 'J’ai oublié le mot de passe') => h('details', {}, h('summary', { class: 'lien' }, texte), h('div', { class: 'encadre' },
  h('p', {}, 'Personne ne peut l’ouvrir sans lui, même pas la personne qui héberge Cairn. Tu peux seulement l’effacer et en refaire une avec ce qu’il y a sur ce téléphone.'),
  boutonSur('Effacer cette sauvegarde', 'Elle sera perdue : appuie encore', async () => { await toutArreter(); await lireListe(); message('Sauvegarde effacée du serveur.'); }, 'bouton danger')));

function contenu(rafraichir) {
  if (!reseau.moi) return [h('p', {}, 'Tes données fermées à clé sur le serveur, tenues à jour toutes seules. Il faut un compte.'),
    reseau.pret ? h('a', { class: 'bouton secondaire', href: comptePartage() ? adresseConnexion('reglages') : '#/compte/connexion' }, 'Se connecter') : h('p', { class: 'discret' }, reseau.erreur ?? 'Connexion au serveur…')];
  relire();
  const l = auto.liste, derniere = l?.[0], r = sauvegardeAuto();
  if (autoActive()) return [
    h('p', {}, h('span', { class: 'fort' }, r.date ? `Dernière : ${quand(r.date)}. ` : 'Pas encore envoyée. '), 'Sans les photos.'),
    auto.erreur && h('p', { class: 'avertissement' }, auto.erreur),
    auto.autre ? h('div', { class: 'encadre' }, h('p', { class: 'fort' }, 'Un autre téléphone a sauvegardé'), h('p', {}, 'Pour ne rien écraser, la sauvegarde est en pause. Réunis les deux : tout est gardé, et la version la plus récente gagne.'),
      derniere && demanderMot(derniere.id, 'Réunir les deux', rafraichir), oubli())
      : boutonEnvoi('Sauvegarder maintenant', async () => { if (await sauver({ forcer: true })) message('Sauvegarde envoyée.'); }),
    l?.length > 0 && !auto.autre && h('details', {}, h('summary', { class: 'lien' }, 'Retrouver ce que j’ai effacé'), h('div', { class: 'encadre' }, h('p', { class: 'discret' }, 'Ce qui manque revient. Ce que tu as changé depuis reste.'),
      h('ul', { class: 'liste' }, l.map((x) => h('li', { class: 'ligne' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, quand(x.date)), h('span', { class: 'discret' }, taille(x.octets))), boutonEnvoi('Reprendre', () => reprendre(x.id, null, null, rafraichir), 'lien')))))),
    boutonSur('Arrêter et effacer du serveur', 'Appuie encore pour effacer', async () => { await toutArreter(); rafraichir(); message('Sauvegarde automatique arrêtée. Tes données restent sur ce téléphone.'); })];
  if (!l) return h('p', { class: 'discret' }, auto.erreur ?? 'Chargement…');
  if (derniere) return [h('p', {}, h('span', { class: 'fort' }, `Tu as une sauvegarde du ${quand(derniere.date)}. `), 'Entre son mot de passe pour retrouver tes données ici.'), demanderMot(derniere.id, 'Récupérer mes données', rafraichir), oubli()];
  if (!etat.profil) return h('p', {}, 'Aucune sauvegarde sur ce compte. Crée ton profil, puis reviens ici pour l’activer.');
  return [h('p', {}, 'Tes données sont fermées à clé sur ce téléphone, puis envoyées. Le serveur garde les 3 derniers jours et ne peut rien lire.'),
    formulaire([secret('Choisis un mot de passe', 'auto-neuf', true, `Au moins ${LONGUEUR_AUTO} caractères : 3 ou 4 mots au hasard. Pas celui d’un autre site.`), secret('Encore une fois', 'auto-encore', true)], 'Activer',
      (v) => { const m = v['auto-neuf']; return [...m].length < LONGUEUR_AUTO ? { 'auto-neuf': `Au moins ${LONGUEUR_AUTO} caractères.` } : tropFacile(m, reseau.moi?.pseudo) ? { 'auto-neuf': 'Trop facile à deviner. Essaie 3 ou 4 mots au hasard.' } : m !== v['auto-encore'] ? { 'auto-encore': 'Les deux ne sont pas pareils.' } : {}; },
      async (v) => { await activer(v['auto-neuf']); document.activeElement?.blur(); rafraichir(); message('Sauvegarde activée. Note bien ton mot de passe.'); }),
    h('p', { class: 'avertissement' }, 'Note-le sur papier ou dans ton gestionnaire de mots de passe : si tu l’oublies, personne ne peut le retrouver.')];
}
export const carteSauvegardeAuto = (rafraichir) => (autoPossible() ? h('section', { class: 'carte' }, h('h2', {}, 'Sauvegarde automatique'), contenu(rafraichir)) : null);
