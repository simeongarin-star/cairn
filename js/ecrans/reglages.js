import { h } from '../interface/dom.js';
import { champ, choix, segments, montrerErreurs } from '../interface/champs.js';
import { occuper, boutonEnvoi, boutonSur } from '../interface/boutons.js';
import { essayer, message } from '../interface/message.js';
import { dateCourte } from '../interface/textes.js';
import { etat, importer } from '../donnees/magasin.js';
import { creerSauvegarde, lireSauvegarde } from '../logique/sauvegarde.js';
import { fermer, ouvrir, lireCoffre, coffrePossible, LONGUEUR_MIN } from '../logique/coffre.js';
import { tropFacile } from '../logique/solidite.js';
import { jourLocal } from '../logique/dates.js';
import { commencerVisite } from './accueil.js';
import { demanderPosition } from './position.js';
import { exporterFichier, stockageDurable, tropGros } from '../plateforme/fichiers.js';
import { dansApk } from '../plateforme/android.js';
import { installee } from '../plateforme/installation.js';
import { carteSauvegardeAuto } from './sauvegarde-auto.js';
import { chercher, installerApk, maj } from '../plateforme/mise-a-jour.js';
import { DATE, VERSION } from '../config/version.js';
import { effacerTout } from '../donnees/effacer.js';
import { reseau } from '../donnees/amis.js';
import { viderWidgets, widgetsPossibles } from './widgets.js';
import { dire, listeVoix, seTaire } from '../plateforme/voix.js';
import { activerVoix, choisirVoixPreferee, themeChoisi, choisirTheme, derniereSauvegarde, noterSauvegarde, voixActive, voixPreferee } from '../plateforme/preferences.js';

const compter = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
let enAttente = null; // sauvegarde lue, pas encore importée
let coffre = null; // sauvegarde fermée, qui attend son mot de passe
let proteger = 'non';
const motDePasse = (nom, id, neuf, aide) => champ(nom, h('input', { type: 'password', maxlength: 128, autocomplete: neuf ? 'new-password' : 'off' }), { id, aide });

export function ecranReglages({ rafraichir }) {
  const fichier = h('input', { type: 'file', accept: '.json,application/json', id: 'import', class: 'invisible', onchange: async () => {
    const f = fichier.files[0];
    if (!f) return;
    if (tropGros(f, 200)) { message('Ce fichier est trop gros.'); return; }
    lire(await f.text());
  } });
  const lire = (texte) => {
    enAttente = null;
    coffre = lireCoffre(texte);
    if (!coffre) { const r = lireSauvegarde(texte); if (r.erreur) message(r.erreur); else enAttente = r; }
    rafraichir();
  };
  const ouverture = coffre && h('form', { class: 'encadre', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const essai = coffre, mot = new FormData(ouverture).get('mot-ouvrir');
    if (montrerErreurs(ouverture, mot ? {} : { 'mot-ouvrir': 'Entre le mot de passe du fichier.' })) return;
    occuper(ouverture.querySelector('.bouton'), async () => {
      const r = await ouvrir(essai, mot);
      if (coffre !== essai) return;
      if (r.erreur) montrerErreurs(ouverture, { 'mot-ouvrir': r.erreur }); else lire(r.texte);
    });
  } }, h('p', { class: 'fort' }, 'Cette sauvegarde est fermée'), motDePasse('Son mot de passe', 'mot-ouvrir', false),
    h('button', { class: 'bouton' }, 'Ouvrir'), h('button', { type: 'button', class: 'lien', onclick: () => { coffre = null; rafraichir(); } }, 'Annuler'));
  const export_ = h('form', { class: 'pile', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(export_)), ferme = proteger === 'oui', erreurs = {};
    if (ferme && [...v['mot-neuf']].length < LONGUEUR_MIN) erreurs['mot-neuf'] = `Au moins ${LONGUEUR_MIN} caractères.`;
    else if (ferme && tropFacile(v['mot-neuf'])) erreurs['mot-neuf'] = 'Trop facile à deviner. Essaie 3 ou 4 mots au hasard.';
    else if (ferme && v['mot-neuf'] !== v['mot-encore']) erreurs['mot-encore'] = 'Les deux ne sont pas pareils.';
    if (ferme && montrerErreurs(export_, erreurs)) return;
    occuper(export_.querySelector('#exporter'), async () => {
      const contenu = JSON.stringify(creerSauvegarde(etat), null, ferme ? 0 : 1);
      const fait = await exporterFichier(`cairn-sauvegarde-${jourLocal()}${ferme ? '-protegee' : ''}.json`, ferme ? await fermer(contenu, v['mot-neuf']) : contenu);
      if (fait) { noterSauvegarde(); proteger = 'non'; rafraichir(); message(ferme ? 'Sauvegarde créée. Note bien son mot de passe.' : 'Sauvegarde créée.'); }
    });
  } },
    coffrePossible() && segments('Protection', [['non', 'Lisible'], ['oui', 'Mot de passe']], proteger, (x) => { proteger = x; rafraichir(); }),
    h('p', { class: 'discret' }, proteger === 'oui' ? 'Si tu l’oublies, personne ne pourra ouvrir ce fichier. Il n’est gardé nulle part, même pas dans l’appli.' : 'Toute personne qui a ce fichier peut le lire.'),
    proteger === 'oui' && [motDePasse('Mot de passe', 'mot-neuf', true, 'Une phrase de plusieurs mots est plus solide, et plus facile à retenir.'), motDePasse('Encore une fois', 'mot-encore', true)],
    h('button', { class: 'bouton', id: 'exporter' }, 'Exporter mes données'));
  const date = derniereSauvegarde();
  const etatStockage = h('p', { class: 'discret' }, '');
  stockageDurable().then((ok) => {
    etatStockage.textContent = dansApk ? 'Si tu désinstalles Cairn, tes données partent avec. Sauvegarde souvent.' : ok ? 'Le navigateur protège tes données contre le nettoyage automatique.'
      : 'Le navigateur peut effacer tes données s’il manque de place. Installe l’appli et sauvegarde souvent.';
  });
  const lancer = (mode) => essayer(async () => {
    const annuler = await importer(enAttente.donnees, mode);
    enAttente = null;
    rafraichir();
    message('Sauvegarde importée.', 'Annuler', annuler, 15);
  });

  return { titre: 'Réglages', retour: '#/profil', contenu: [
    h('section', { class: 'carte' }, h('h2', {}, 'Apparence'),
      segments('Thème', [['auto', 'Auto'], ['clair', 'Clair'], ['sombre', 'Sombre']], themeChoisi(), (t) => { choisirTheme(t); rafraichir(); })),
    h('section', { class: 'carte' }, h('h2', {}, 'La voix'),
      segments('Voix', [['oui', 'Activée'], ['non', 'Coupée']], voixActive() ? 'oui' : 'non', (x) => { activerVoix(x === 'oui'); seTaire(); rafraichir(); }),
      voixActive() && !dansApk && listeVoix().length > 1 && champ('Qui parle ?', choix(listeVoix().map((v) => [v.voiceURI, v.name.replace(/^Microsoft | - .*$/g, '')]), voixPreferee() ?? listeVoix()[0].voiceURI, { onchange: (e) => { choisirVoixPreferee(e.target.value); dire('Dans 200 mètres, tourne à droite.'); } }), { id: 'qui-parle' }),
      voixActive() && h('button', { type: 'button', class: 'bouton secondaire', id: 'ecouter-voix', onclick: () => dire('Dans 200 mètres, tourne à droite.') }, 'Écouter')),
    carteSauvegardeAuto(rafraichir),
    h('section', { class: 'carte' }, h('h2', {}, 'Fichier de sauvegarde'),
      h('p', {}, 'Toutes tes données dans un fichier. Garde-le pour toi : il contient tes tracés GPS, donc sûrement ton adresse, et tes spots.'),
      h('p', { class: 'discret' }, date ? `Dernière sauvegarde : ${dateCourte(jourLocal(new Date(date)))}` : 'Aucune sauvegarde pour l’instant.'),
      export_,
      fichier, h('label', { class: 'bouton secondaire', for: 'import' }, 'Importer une sauvegarde'), ouverture,
      enAttente && h('div', { class: 'encadre' },
        h('p', { class: 'fort' }, `Sauvegarde${enAttente.exporteLe && !Number.isNaN(Date.parse(enAttente.exporteLe)) ? ` du ${dateCourte(jourLocal(new Date(enAttente.exporteLe)))}` : ''}`),
        h('p', {}, `${enAttente.donnees.profil ? '1 profil' : 'Pas de profil'}, ${compter(enAttente.donnees.activites.length, 'activité')}, ${compter(enAttente.donnees.mesures.length, 'mesure')}, ${compter(enAttente.donnees.trajets.length, 'trajet')}, ${compter(enAttente.donnees.spots.length, 'spot')}, ${compter(enAttente.donnees.seances.length, 'séance')} au planning.`),
        h('button', { type: 'button', class: 'bouton', onclick: () => lancer('fusion') }, 'Ajouter à mes données'),
        h('button', { type: 'button', class: 'bouton danger', onclick: () => lancer('remplacer') }, 'Remplacer toutes mes données'),
        h('button', { type: 'button', class: 'lien', onclick: () => { enAttente = null; rafraichir(); } }, 'Annuler')),
      etatStockage),
    etat.profil && h('section', { class: 'carte' }, h('h2', {}, 'Ma position'),
      h('p', {}, 'Pour les cartes et les sorties. Elle se coupe dans les réglages du téléphone.'),
      h('button', { type: 'button', class: 'bouton secondaire', onclick: () => demanderPosition() }, 'Activer ma position')),
    etat.profil && widgetsPossibles() && h('section', { class: 'carte' }, h('h2', {}, 'Widgets'),
      h('a', { class: 'bouton secondaire', href: '#/widgets' }, 'Ajouter un widget')),
    etat.profil && h('section', { class: 'carte' }, h('h2', {}, 'Découvrir l’appli'),
      h('a', { class: 'bouton secondaire', href: '#/visite', onclick: commencerVisite }, 'Revoir la visite')),
    !installee() && h('section', { class: 'carte' }, h('h2', {}, 'Installer l’appli'),
      h('p', {}, 'Sur ton écran d’accueil, en plein écran et sans réseau.'),
      h('a', { class: 'bouton secondaire', href: '#/installer' }, 'Voir comment faire')),
    h('section', { class: 'carte' }, h('h2', {}, 'Mises à jour'),
      h('p', { id: 'version' }, h('span', { class: 'fort bloc' }, `Version ${VERSION}`), h('span', { class: 'discret' }, `Du ${dateCourte(DATE)}. Les mises à jour se font seules, jamais pendant une séance.`)),
      ['prete', 'seule'].includes(maj.apk) ? h('button', { type: 'button', class: 'bouton', onclick: installerApk }, 'Installer la nouvelle version')
        : boutonEnvoi('Chercher une mise à jour', async () => { const trouve = await chercher(true); if (trouve !== null) message(trouve ? 'Une nouvelle version arrive.' : 'Tu as la dernière version.'); else message('Pas de réseau. Réessaie plus tard.'); }, 'bouton secondaire')),
    h('section', { class: 'carte' }, h('h2', {}, 'Un problème ?'),
      h('a', { class: 'bouton secondaire', href: '#/telephone' }, 'Vérifier mon téléphone'),
      h('a', { class: 'bouton secondaire', href: '#/bug' }, 'Signaler un bug')),
    etat.profil && h('details', { class: 'carte consignes', id: 'effacer' }, h('summary', {}, 'Effacer toutes mes données'),
      h('p', {}, `Ton profil, ${compter(etat.activites.length, 'séance')}, tes mesures, tes trajets, tes spots et ton planning partent de ce téléphone. On ne peut pas revenir en arrière.`),
      h('p', { class: 'discret' }, date ? `Ta dernière sauvegarde en fichier date du ${dateCourte(jourLocal(new Date(date)))}.` : 'Tu n’as jamais exporté tes données : fais-le d’abord si tu veux les garder.'),
      reseau.moi && h('p', { class: 'discret' }, 'Ton compte, ce que tu as publié et tes sauvegardes en ligne restent. Ils s’effacent dans ', h('a', { href: '#/compte' }, 'Mon compte'), '.'),
      h('button', { type: 'button', class: 'bouton secondaire', onclick: () => document.querySelector('#exporter').scrollIntoView({ block: 'center' }) }, 'Exporter d’abord'),
      etat.brouillons.gps ? h('p', { class: 'avertissement' }, 'Termine d’abord ta sortie GPS en cours.')
        : boutonSur('Tout effacer', 'Appuie encore pour tout effacer', async () => { viderWidgets(); await effacerTout(); location.replace(location.pathname); }, 'bouton danger')),
  ] };
}
