// Créer un compte, se connecter, retrouver son accès, et les réglages du compte.
import { h } from '../interface/dom.js';
import { champ, segments, montrerErreurs } from '../interface/champs.js';
import { message, essayer } from '../interface/message.js';
import { dateCourte } from '../interface/textes.js';
import { jourLocal } from '../logique/dates.js';
import { comptePartage, adresseConnexion } from '../plateforme/serveur.js';
import { oublierSauvegarde } from '../donnees/sauvegarde-auto.js';
import { etat } from '../donnees/magasin.js';
import { boutonEnvoi, boutonSur, occuper } from '../interface/boutons.js';
import { reseau, amisPossibles, creerCompte, seConnecter, recupererCompte, seDeconnecter, supprimerCompte, changerMotDePasse, changerCodeAmi, partagerFiche, partageIci, lireAppareils, fermerAutresAppareils } from '../donnees/amis.js';

let secours = null; // affiché une seule fois, jamais enregistré
const secret = (nouveau) => h('input', { type: 'password', maxlength: 128, autocomplete: nouveau ? 'new-password' : 'current-password' });
const nom = () => h('input', { type: 'text', maxlength: 20, autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false' });
const voir = () => h('button', { type: 'button', class: 'lien', onclick: (e) => {
  const champs = e.target.form.querySelectorAll('[data-secret]'), montrer = champs[0].type === 'password';
  for (const c of champs) c.type = montrer ? 'text' : 'password';
  e.target.textContent = montrer ? 'Cacher le mot de passe' : 'Voir le mot de passe';
} }, 'Voir le mot de passe');
const AIDE_MDP = 'Au moins 15 caractères. Le plus simple : 3 ou 4 mots au hasard. N’utilise pas le mot de passe d’un autre site.';

// Formulaire commun : vérifie que tout est rempli, envoie, et place l'erreur du serveur sous le bon champ.
function formulaire(champs, bouton, envoyer, ...plus) {
  const b = h('button', { class: 'bouton' }, bouton);
  const f = h('form', { class: 'carte', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k.replace(/^compte-/, ''), x]));
    if (montrerErreurs(f, Object.fromEntries(champs.filter(([id]) => !v[id].trim()).map(([id]) => [`compte-${id}`, 'À remplir.'])))) return;
    occuper(b, async () => {
      try { await envoyer(v, f); } catch (x) {
        if (!x.champ) throw x;
        montrerErreurs(f, { [`compte-${x.champ}`]: x.message });
      }
    });
  } }, champs.map(([id, etiquette, saisie, aide]) => { if (saisie.type === 'password') saisie.dataset.secret = ''; return champ(etiquette, saisie, { id: `compte-${id}`, aide }); }),
    champs.some(([, , s]) => 'secret' in s.dataset) && voir(), b, plus);
  return f;
}
const CODE = (id, etiquette, aide) => [id, etiquette, h('input', { type: 'text', maxlength: 40, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false' }), aide];

const DEHORS = {
  creer: (aller) => ({ titre: 'Créer un compte', contenu: formulaire([
    CODE('invitation', 'Code d’invitation', 'Demande-le à la personne qui t’a parlé de Cairn.'),
    ['pseudo', 'Pseudo', nom(), 'Tes amis le verront. Évite ton nom de famille.'],
    ['motDePasse', 'Mot de passe', secret(true), AIDE_MDP],
  ], 'Créer mon compte', async (v) => { const r = await creerCompte(v); secours = r.secours; aller('#/compte/code'); },
  h('p', { class: 'discret' }, 'Le serveur garde ton pseudo, ton mot de passe (rendu illisible), tes amis, ce que tu publies et ce que tu leur proposes ou réponds. Pas d’e-mail, pas de nom. Tu peux tout supprimer quand tu veux. Si tu as moins de 15 ans, demande l’accord d’un parent.'),
  h('a', { class: 'lien', href: '#/compte/connexion' }, 'J’ai déjà un compte')) }),
  connexion: (aller) => ({ titre: 'Connexion', contenu: formulaire([['pseudo', 'Pseudo', nom()], ['motDePasse', 'Mot de passe', secret(false)]], 'Me connecter', async (v) => { await seConnecter(v); aller(etat.profil ? '#/amis' : '#/reglages'); },
    h('a', { class: 'lien', href: '#/compte/secours' }, 'Mot de passe oublié')) }),
  secours: (aller) => ({ titre: 'Mot de passe oublié', contenu: formulaire([['pseudo', 'Pseudo', nom()], CODE('code', 'Code de secours', 'Les 16 caractères notés à la création du compte.'), ['motDePasse', 'Nouveau mot de passe', secret(true), AIDE_MDP]], 'Changer mon mot de passe',
    async (v) => { const r = await recupererCompte(v); secours = r.secours; aller('#/compte/code'); }, h('p', { class: 'discret' }, 'Code perdu aussi ? La personne qui héberge le serveur peut t’en refaire un.')) }),
};
const ecranCode = (aller) => ({ titre: 'Ton code de secours', sansOnglets: true, contenu: h('section', { class: 'carte' },
  h('p', {}, 'Note ce code sur papier ou dans ton gestionnaire de mots de passe. C’est le seul moyen de revenir si tu oublies ton mot de passe, et il ne sera plus jamais affiché.'),
  h('p', { class: 'code' }, secours.match(/.{4}/g).join(' ')),
  h('button', { type: 'button', class: 'bouton', onclick: () => { secours = null; aller('#/amis'); } }, 'Je l’ai noté')) });

// Ce que le serveur garde. Écrit pour être lu avant de se connecter.
export const confidentialite = () => h('details', {}, h('summary', { class: 'lien' }, 'Ce que Cairn garde sur toi'), h('div', { class: 'encadre' },
  h('p', { class: 'discret' }, 'Sur le serveur : ton pseudo, un identifiant qui relie ton compte, tes amis, ce que tu publies, tes réponses, les séances que tu proposes (avec le lieu si tu l’écris, effacées après), ton rang si tu le partages, et la liste de tes appareils (par exemple « iPhone · Safari »). Ton adresse e-mail n’est pas gardée.'),
  h('p', { class: 'discret' }, 'Tes séances, tes mesures et tes spots restent sur ton téléphone. Si tu actives la sauvegarde automatique, une copie fermée avec ton mot de passe part aussi : le serveur la garde sans pouvoir la lire. Pas de publicité, pas de suivi. En cas de connexion refusée, l’adresse internet est notée dans le journal du serveur, pour la sécurité.'),
  h('p', { class: 'discret' }, 'Les cookies servent seulement à la connexion : la session (14 jours), la connexion en cours (10 minutes), un seul essai de reconnexion (30 minutes) et de relecture du compte (10 minutes), le message affiché après (1 minute), et le choix d’être reconnecté ou non (400 jours).'),
  h('p', { class: 'discret' }, 'Supprimer ton compte efface tout ça du serveur. Si tu as moins de 15 ans, demande l’accord d’un parent.'),
  reseau.contact && h('p', { class: 'discret' }, `Une question sur tes données : ${reseau.contact}`)));

let lecture = false;
function appareils() {
  if (!reseau.appareils && !lecture) { lecture = true; essayer(async () => { try { await lireAppareils(); } finally { lecture = false; } }); }
  const l = reseau.appareils ?? [];
  return h('section', { class: 'carte' }, h('h2', {}, 'Appareils connectés'),
    !reseau.appareils && h('p', { class: 'discret' }, 'Chargement…'),
    h('ul', { class: 'liste' }, l.map((a) => h('li', { class: 'ligne' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, a.appareil), h('span', { class: 'discret' }, a.actuel ? 'Cet appareil' : `Vu le ${dateCourte(jourLocal(new Date(a.vu)))}`))))),
    l.length > 1 && [h('p', { class: 'discret' }, 'Tu ne reconnais pas un appareil ? Déconnecte les autres, puis change ton mot de passe.'),
      boutonEnvoi('Déconnecter les autres', async () => { await fermerAutresAppareils(); message('Les autres appareils sont déconnectés.'); })]);
}
export function ecranCompte({ id, aller, rafraichir }) {
  if (!amisPossibles()) return null;
  if (secours) return ecranCode(aller);
  if (!reseau.moi && comptePartage()) return { titre: 'Mon compte', retour: '#/amis', contenu: reseau.pret ? h('a', { class: 'bouton', href: adresseConnexion() }, 'Se connecter') : h('p', { class: 'discret' }, reseau.erreur ?? 'Chargement…') };
  if (!reseau.moi) { const v = (DEHORS[id] ?? DEHORS.connexion)(aller); return { ...v, retour: etat.profil ? '#/amis' : '#/reglages' }; }
  const m = reseau.moi, partage = Boolean(m.fiche);
  return { titre: 'Mon compte', retour: '#/amis', contenu: [
    h('section', { class: 'carte' }, h('h2', {}, m.pseudo),
      h('p', {}, 'Montrer mon rang, mon niveau et le graphique de mes stats à mes amis :'),
      segments('Partage des stats', [['non', 'Non'], ['oui', 'Oui']], partage ? 'oui' : 'non', async (v) => { try { await partagerFiche(v === 'oui'); } catch (e) { message(e.message); } rafraichir(); }),
      partage && !partageIci() && [h('p', { class: 'avertissement' }, 'Tes stats viennent d’un autre appareil. Celui-ci ne les change pas.'), boutonEnvoi('Utiliser les stats de cet appareil', async () => { await partagerFiche(true); })],
      h('p', { class: 'discret' }, 'Tes amis voient les rangs, jamais tes mesures exactes ni ton poids.')),
    h('section', { class: 'carte' }, h('h2', {}, 'Mon code ami'), h('p', { class: 'code' }, m.codeAmi.replace(/(.{5})/, '$1 ')),
      boutonSur('Changer de code', 'L’ancien ne marchera plus : appuie encore', async () => { await changerCodeAmi(); message('Ton code ami a changé.'); }, 'bouton secondaire')),
    appareils(),
    ...(comptePartage() ? [
      h('a', { class: 'bouton secondaire', href: reseau.adresseCompte }, 'Gérer mon compte'),
      boutonEnvoi('Se déconnecter', async () => { await seDeconnecter(); }),
      h('p', { class: 'discret' }, 'Te déconnecter ferme ton compte sur tous tes appareils et sur les autres sites reliés. Tes séances restent sur ce téléphone.'),
      confidentialite(),
      h('details', {}, h('summary', { class: 'lien' }, 'Supprimer mon compte Cairn'), h('div', { class: 'encadre' },
        h('p', { class: 'discret' }, 'Tes publications, tes photos, tes amis et ta sauvegarde sont effacés du serveur. Tes séances restent sur ton téléphone, et ton compte sur les autres sites aussi.'),
        boutonSur('Supprimer définitivement', 'Appuie encore pour tout effacer', async () => { await supprimerCompte(); await oublierSauvegarde(); aller('#/amis'); message('Compte supprimé, avec tes publications et tes photos.'); }, 'bouton danger'))),
    ] : [formulaire([['ancien', 'Mot de passe actuel', secret(false)], ['motDePasse', 'Nouveau mot de passe', secret(true), AIDE_MDP]], 'Changer mon mot de passe', async (v, f) => { await changerMotDePasse(v.ancien, v.motDePasse); f.reset(); message('Mot de passe changé. Tes autres appareils sont déconnectés.'); }),
    boutonEnvoi('Me déconnecter', async () => { await seDeconnecter(); aller('#/amis'); message('Déconnecté. Tes séances restent sur ce téléphone.'); }),
    h('details', {}, h('summary', { class: 'lien' }, 'Supprimer mon compte'),
      formulaire([['confirmer', 'Mot de passe', secret(false)]], 'Supprimer définitivement', async (v) => { await supprimerCompte(v.confirmer); await oublierSauvegarde(); aller('#/amis'); message('Compte supprimé, avec tes publications et tes photos.'); },
        h('p', { class: 'discret' }, 'Tes publications, tes photos, tes amis et ta sauvegarde sont effacés du serveur. Tes séances restent sur ton téléphone.')))]),
  ] };
}
