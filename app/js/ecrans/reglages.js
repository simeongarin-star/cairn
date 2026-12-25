import { h } from '../interface/dom.js';
import { segments } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { dateCourte } from '../interface/textes.js';
import { etat, importer } from '../donnees/magasin.js';
import { creerSauvegarde, lireSauvegarde } from '../logique/sauvegarde.js';
import { jourLocal } from '../logique/dates.js';
import { commencerVisite } from './accueil.js';
import { demanderPosition } from './position.js';
import { exporterFichier, stockageDurable, tropGros } from '../plateforme/fichiers.js';
import { dansApk } from '../plateforme/android.js';
import { installee } from '../plateforme/installation.js';
import { widgetsPossibles } from './widgets.js';
import { themeChoisi, choisirTheme, derniereSauvegarde, noterSauvegarde } from '../plateforme/preferences.js';

const compter = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
let enAttente = null; // sauvegarde lue, pas encore importée

export function ecranReglages({ rafraichir }) {
  const fichier = h('input', { type: 'file', accept: '.json,application/json', id: 'import', class: 'invisible', onchange: async () => {
    const f = fichier.files[0];
    if (!f) return;
    if (tropGros(f, 200)) { message('Ce fichier est trop gros.'); return; }
    const r = lireSauvegarde(await f.text());
    if (r.erreur) { enAttente = null; message(r.erreur); } else enAttente = r;
    rafraichir();
  } });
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
    h('section', { class: 'carte' }, h('h2', {}, 'Sauvegarde'),
      h('p', {}, 'Tes données n’existent que sur ce téléphone. Le fichier de sauvegarde permet de les récupérer ou de changer d’appareil. Garde-le pour toi : il contient ton profil, tes activités, tes tracés GPS (donc sûrement ton adresse) et tes spots de pêche.'),
      h('p', { class: 'discret' }, date ? `Dernière sauvegarde : ${dateCourte(jourLocal(new Date(date)))}` : 'Aucune sauvegarde pour l’instant.'),
      h('button', { type: 'button', class: 'bouton', id: 'exporter', onclick: () => essayer(async () => {
        const fait = await exporterFichier(`cairn-sauvegarde-${jourLocal()}.json`, JSON.stringify(creerSauvegarde(etat), null, 1));
        if (fait) { noterSauvegarde(); rafraichir(); message('Sauvegarde créée.'); }
      }) }, 'Exporter mes données'),
      fichier, h('label', { class: 'bouton secondaire', for: 'import' }, 'Importer une sauvegarde'),
      enAttente && h('div', { class: 'encadre' },
        h('p', { class: 'fort' }, `Sauvegarde${enAttente.exporteLe && !Number.isNaN(Date.parse(enAttente.exporteLe)) ? ` du ${dateCourte(jourLocal(new Date(enAttente.exporteLe)))}` : ''}`),
        h('p', {}, `${enAttente.donnees.profil ? '1 profil' : 'Pas de profil'}, ${compter(enAttente.donnees.activites.length, 'activité')}, ${compter(enAttente.donnees.mesures.length, 'mesure')}, ${compter(enAttente.donnees.trajets.length, 'trajet')}, ${compter(enAttente.donnees.spots.length, 'spot')}, ${compter(enAttente.donnees.seances.length, 'séance')} au planning.`),
        h('button', { type: 'button', class: 'bouton', onclick: () => lancer('fusion') }, 'Ajouter à mes données'),
        h('button', { type: 'button', class: 'bouton danger', onclick: () => lancer('remplacer') }, 'Remplacer toutes mes données'),
        h('button', { type: 'button', class: 'lien', onclick: () => { enAttente = null; rafraichir(); } }, 'Annuler')),
      etatStockage),
    etat.profil && h('section', { class: 'carte' }, h('h2', {}, 'Ma position'),
      h('p', {}, 'Pour ouvrir les cartes autour de toi et suivre tes sorties. Pour la couper, passe par les réglages du téléphone.'),
      h('button', { type: 'button', class: 'bouton secondaire', onclick: () => demanderPosition() }, 'Activer ma position')),
    etat.profil && widgetsPossibles() && h('section', { class: 'carte' }, h('h2', {}, 'Widgets'),
      h('p', {}, 'Ta semaine, ton rang ou les bonnes heures de pêche, directement sur ton écran d’accueil.'),
      h('a', { class: 'bouton secondaire', href: '#/widgets' }, 'Ajouter un widget')),
    etat.profil && h('section', { class: 'carte' }, h('h2', {}, 'Découvrir l’appli'),
      h('a', { class: 'bouton secondaire', href: '#/visite', onclick: commencerVisite }, 'Revoir la visite')),
    !installee() && h('section', { class: 'carte' }, h('h2', {}, 'Installer l’appli'),
      h('p', {}, 'Sur ton écran d’accueil, en plein écran et sans réseau.'),
      h('a', { class: 'bouton secondaire', href: '#/installer' }, 'Voir comment faire')),
  ] };
}
