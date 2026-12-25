import { h } from './interface/dom.js';
import { icone } from './interface/icones.js';
import { message } from './interface/message.js';
import { charger, abonner, etat } from './donnees/magasin.js';
import { abonnerAmis, chercherServeur, amisPossibles, aRepondre, prendreAnnonce } from './donnees/amis.js';
import { ecranBienvenue, ecranVisite } from './ecrans/accueil.js';
import { ecranAmis, ecranAmi, ecranPublication } from './ecrans/amis.js';
import { ecranPublier } from './ecrans/publier.js';
import { ecranProposer } from './ecrans/proposer.js';
import { suivreMisesAJour, peutRecharger } from './plateforme/mise-a-jour.js';
import { suivreSauvegarde, abonnerAuto } from './donnees/sauvegarde-auto.js';
import { ecranCompte } from './ecrans/compte.js';
import { ecranProfil } from './ecrans/profil.js';
import { ecranProfilModifier } from './ecrans/profil-modifier.js';
import { ecranStat } from './ecrans/stat.js';
import { ecranCorps } from './ecrans/corps.js';
import { ecranPoint } from './ecrans/point.js';
import { ecranRecords } from './ecrans/records.js';
import { ecranSos } from './ecrans/sos.js';
import { ecranBilanImage } from './ecrans/bilan-image.js';
import { ecranTest } from './ecrans/tests-filmes.js';
import { ecranAujourdhui } from './ecrans/aujourdhui.js';
import { toutesEnCours } from './ecrans/lancer.js';
import { ecranJournal } from './ecrans/journal.js';
import { ecranActivite } from './ecrans/activite.js';
import { ecranBasket, ecranShoot } from './ecrans/basket.js';
import { ecranMuscu, ecranSeance, ecranExercice } from './ecrans/muscu.js';
import { ecranModeles } from './ecrans/modeles.js';
import { reprendreRepos } from './interface/repos.js';
import { ecranReglages } from './ecrans/reglages.js';
import { ecranInstaller } from './ecrans/installer.js';
import { ecranSports, ecranSport } from './ecrans/sports.js';
import { ecranCarte } from './ecrans/carte.js';
import { ecranGps, fermerGps } from './ecrans/gps.js';
import { ecranPeche, ecranSortiePeche } from './ecrans/peche.js';
import { ecranSpot, ecranSpotModifier, ecranRegles } from './ecrans/spots.js';
import { ecranCartePeche } from './ecrans/peche-carte.js';
import { proposerPosition } from './ecrans/position.js';
import { ecranMeteoPeche } from './ecrans/peche-meteo.js';
import { ecranCarnet, ecranPrise } from './ecrans/carnet.js';
import { ecranTerrains, ecranTerrain, ecranTerrainModifier } from './ecrans/terrains.js';
import { ecranGuidee } from './ecrans/consignes.js';
import { ecranStory } from './ecrans/story.js';
import { ecranCouper } from './ecrans/couper.js';
import { ecranPlanning, ecranProgramme, ecranEmploi, ecranSeancePrevue } from './ecrans/planning.js';
import { ecranCalendrier } from './ecrans/calendrier.js';
import { ecranCoach } from './ecrans/coach.js';
import { ecranCoordination } from './ecrans/coordination.js';
import { ecranReprise } from './ecrans/reprise.js';
import { ecranSouplesse } from './ecrans/souplesse.js';
import { ecranBug } from './ecrans/bug.js';
import { ecranReussites } from './ecrans/reussites.js';
import { ecranLancer, ecranWidgets, suivreWidgets } from './ecrans/widgets.js';
import { retrouver } from './donnees/enregistreur.js';

// Chaque adresse (#/…) correspond à un écran : le bouton retour du téléphone marche tout seul.
const ROUTES = [
  [/^#\/accueil$/, ecranAujourdhui, 'accueil'],
  [/^#\/profil$/, ecranProfil, 'profil'],
  [/^#\/profil\/modifier$/, ecranProfilModifier, 'profil'],
  [/^#\/stat\/([^/]+)$/, ecranStat, 'profil'],
  [/^#\/test\/([a-z]+)$/, ecranTest, 'profil'],
  [/^#\/modeles$/, ecranModeles, 'profil'],
  [/^#\/corps$/, ecranCorps, 'profil'],
  [/^#\/point$/, ecranPoint, 'profil'],
  [/^#\/records$/, ecranRecords, 'profil'],
  [/^#\/sos$/, ecranSos, 'sports'],
  [/^#\/basket$/, ecranBasket, 'sports'],
  [/^#\/shoot$/, ecranShoot, 'sports'],
  [/^#\/basket\/terrains$/, ecranTerrains, 'sports'],
  [/^#\/terrain\/(nouveau)$/, ecranTerrainModifier, 'sports'],
  [/^#\/terrain\/([^/]+)\/modifier$/, ecranTerrainModifier, 'sports'],
  [/^#\/terrain\/([^/]+)$/, ecranTerrain, 'sports'],
  [/^#\/muscu$/, ecranMuscu, 'sports'],
  [/^#\/seance$/, ecranSeance, 'sports'],
  [/^#\/exercice\/([^/]+)$/, ecranExercice, 'sports'],
  [/^#\/journal$/, ecranJournal, 'journal'],
  [/^#\/activite\/([^/]+)$/, ecranActivite, 'journal'],
  [/^#\/sports$/, ecranSports, 'sports'],
  [/^#\/sport\/([^/]+)$/, ecranSport, 'sports'],
  [/^#\/peche$/, ecranPeche, 'sports'],
  [/^#\/peche\/sortie$/, ecranSortiePeche, 'sports'],
  [/^#\/peche\/carnet$/, ecranCarnet, 'sports'],
  [/^#\/peche\/reussites$/, ecranReussites, 'sports'],
  [/^#\/prise\/([^/]+)$/, ecranPrise, 'sports'],
  [/^#\/peche\/carte$/, ecranCartePeche, 'sports'],
  [/^#\/peche\/regles$/, ecranRegles, 'sports'],
  [/^#\/peche\/meteo(?:\/([^/]+))?$/, ecranMeteoPeche, 'sports'],
  [/^#\/spot\/(nouveau)$/, ecranSpotModifier, 'sports'],
  [/^#\/spot\/([^/]+)\/modifier$/, ecranSpotModifier, 'sports'],
  [/^#\/spot\/([^/]+)$/, ecranSpot, 'sports'],
  [/^#\/carte(?:\/([a-z]+))?$/, ecranCarte, 'carte'],
  [/^#\/gps$/, ecranGps, 'carte'],
  [/^#\/planning$/, ecranPlanning, 'journal'],
  [/^#\/coach$/, ecranCoach, 'journal'],
  [/^#\/coordination(?:\/(detente|basket))?$/, ecranCoordination, 'sports'],
  [/^#\/reprise$/, ecranReprise, 'journal'],
  [/^#\/souplesse$/, ecranSouplesse, 'sports'],
  [/^#\/planning\/programme$/, ecranProgramme, 'journal'],
  [/^#\/planning\/emploi$/, ecranEmploi, 'journal'],
  [/^#\/planning\/calendrier$/, ecranCalendrier, 'journal'],
  [/^#\/prevue\/([^/]+)$/, ecranSeancePrevue, 'journal'],
  [/^#\/guidee$/, ecranGuidee, 'journal'],
  [/^#\/reglages$/, ecranReglages, 'profil'],
  [/^#\/bug$/, ecranBug, 'profil'],
  [/^#\/installer$/, ecranInstaller, 'profil'],
  [/^#\/widgets$/, ecranWidgets, 'profil'],
  [/^#\/lancer\/(basket|muscu|course|velo|rando|marche|peche|autre)$/, ecranLancer, 'sports'],
  [/^#\/visite$/, ecranVisite, 'profil'],
  [/^#\/amis$/, ecranAmis, 'accueil'],
  [/^#\/proposer$/, ecranProposer, 'accueil'],
  [/^#\/publication\/([^/]+)$/, ecranPublication, 'accueil'],
  [/^#\/compte(?:\/([a-z]+))?$/, ecranCompte, 'accueil'],
  [/^#\/ami\/([^/]+)$/, ecranAmi, 'accueil'],
  [/^#\/publier\/([^/]+)$/, ecranPublier, 'accueil'],
  [/^#\/story\/([^/]+)$/, ecranStory, 'journal'],
  [/^#\/bilan\/([^/]+)$/, ecranBilanImage, 'journal'],
  [/^#\/couper\/([^/]+)$/, ecranCouper, 'journal'],
];
// Les écrans d'un sport prennent sa couleur.
const COULEURS = [[/^#\/(basket|shoot|terrain|coordination)/, 'basket'], [/^#\/(muscu|seance|exercice)/, 'muscu'], [/^#\/(peche|spot|prise)/, 'peche']];
// Cinq onglets, avec la pierre « Démarrer » au milieu. « Suivi » réunit le journal et le planning ; les amis sont dans l'accueil.
const ONGLETS = [['accueil', 'Accueil', 'accueil'], ['carte', 'Carte', 'carte'], ['sports', 'Démarrer', 'jouer'], ['journal', 'Suivi', 'suivi'], ['profil', 'Profil', 'profil']];
const SUR_PLACE = ['#/amis', '#/planning']; // on y va par un bouton en haut de l'écran : pas de glissement
const moment = (x = new Date().getHours()) => (x < 5 || x >= 21 ? 'nuit' : x < 9 ? 'aube' : x < 18 ? 'jour' : 'soir');
const SANS_PROFIL = /^#\/(profil\/modifier|reglages|installer|bug|sos|compte(\/[a-z]+)?)$/; // tout le reste attend que le profil existe

const lireId = (x) => { try { return x && decodeURIComponent(x); } catch { return ''; } }; // adresse abîmée : on revient à l'accueil
const aller = (adresse) => { location.hash = adresse; };

function afficher() {
  if (!etat.profil && !SANS_PROFIL.test(location.hash)) { montrer(ecranBienvenue()); return; }
  for (const [motif, ecran, onglet] of ROUTES) {
    const trouve = location.hash.match(motif);
    if (!trouve) continue;
    if (ecran !== ecranGps) fermerGps();
    const vue = ecran({ id: lireId(trouve[1]), aller, rafraichir });
    if (!vue) break; // élément introuvable
    montrer(vue, onglet);
    return;
  }
  location.replace('#/accueil');
}
function montrer(vue, onglet) {
  document.body.classList.toggle('plein', Boolean(vue.plein));
  document.body.classList.toggle('en-scene', Boolean(vue.scene));
  document.body.classList.toggle('a-bandeau', Boolean(vue.bandeau));
  document.body.classList.toggle('au-paysage', vue.bandeau === 'scene');
  if (vue.bandeau === 'scene') document.body.dataset.moment = moment(); else delete document.body.dataset.moment; // le ciel suit l'heure
  const sport = vue.sport ?? COULEURS.find(([motif]) => motif.test(location.hash))?.[1];
  if (sport) document.body.dataset.sport = sport; else delete document.body.dataset.sport;
  document.getElementById('onglets').hidden = Boolean(vue.sansOnglets) || !etat.profil;
  window.appliquerTheme?.(); // la barre du téléphone prend la couleur du haut de l'écran
  document.title = vue.titre === 'Cairn' ? vue.titre : `${vue.titre} · Cairn`;
  document.getElementById('entete').replaceChildren(...[
    vue.retour && h('a', { class: 'rond', href: vue.retour, 'aria-label': 'Retour' }, icone('gauche')), h('h1', { tabindex: -1 }, vue.titre),
    vue.action && h('a', { class: 'rond droite', href: vue.action.href, 'aria-label': vue.action.nom }, icone(vue.action.icone))].filter(Boolean));
  document.getElementById('ecran').replaceChildren(...[vue.contenu].flat(Infinity).filter(Boolean));
  ongletActif = onglet;
  retourPrevu = vue.retour ?? null;
  dessinerOnglets();
}
// L'écran arrive de la droite, et repart par la droite quand on revient. Un onglet apparaît sur place.
let chemin = [], finAnimation = 0;
function animer(ancien) {
  const ici = location.hash, ecran = document.getElementById('ecran');
  const sens = ici === ancien || ici === chemin.at(-2) ? 'vient' : SUR_PLACE.includes(ici) || ONGLETS.some(([id]) => ici === `#/${id}`) ? 'change' : 'va';
  if (sens === 'vient') { chemin.pop(); if (chemin.at(-1) !== ici) chemin = [ici]; } else chemin = sens === 'change' ? [ici] : [...chemin.slice(-20), ici];
  ecran.classList.remove('va', 'vient', 'change');
  void ecran.offsetWidth; // sans ça, la même animation ne repart pas
  ecran.classList.add(sens);
  clearTimeout(finAnimation);
  finAnimation = setTimeout(() => ecran.classList.remove(sens), 1100); // sinon tout rejouerait au prochain appui
}
let retourPrevu = null;
let ongletActif = null;
function dessinerOnglets() {
  const ouvertes = etat.profil ? toutesEnCours() : [], reprise = ouvertes[0];
  document.getElementById('onglets').replaceChildren(...ONGLETS.map(([id, nom, dessin]) => (id === 'sports'
    ? h('a', { class: 'demarrer', href: ouvertes.length === 1 ? reprise.href : '#/sports', 'aria-current': id === ongletActif ? 'page' : null }, h('span', { class: 'galet' }, icone(dessin)), reprise ? 'Reprendre' : nom)
    : h('a', { href: `#/${id}`, 'aria-current': id === ongletActif ? 'page' : null }, icone(dessin),
      id === 'accueil' && amisPossibles() && aRepondre() > 0 && h('span', { class: 'point', role: 'img', 'aria-label': 'Un ami attend ta réponse' }), nom))));
}

// Ce que dit le serveur après une connexion avec le compte partagé.
const ANNONCES = {
  ok: 'Tu es connecté.', echec: 'La connexion n’a pas marché. Réessaie.', refuse: 'Ce compte n’a pas accès à Cairn.', plein: 'Il n’y a plus de place pour un nouveau compte.',
  email: 'Vérifie d’abord l’adresse e-mail de ton compte, puis reconnecte-toi.', trop: 'Trop d’essais. Attends quelques minutes.', indisponible: 'La connexion est indisponible pour le moment. Tes séances marchent quand même.',
};
// Redessine sans perdre la position ni le bouton actif.
function rafraichir() {
  document.getElementById('ecran').classList.remove('va', 'vient', 'change');
  const actif = document.activeElement?.id, y = scrollY, haut = document.querySelector('.panneau')?.scrollTop;
  afficher();
  if (actif) document.getElementById(actif)?.focus({ preventScroll: true });
  scrollTo(0, y);
  if (haut) document.querySelector('.panneau')?.scrollTo(0, haut);
}

async function demarrer() {
  try { await charger(); } catch (e) {
    console.error(e);
    document.getElementById('ecran').replaceChildren(h('section', { class: 'carte' }, h('h2', {}, 'Impossible d’ouvrir tes données'),
      h('p', {}, 'Le navigateur bloque le stockage. Quitte la navigation privée, puis recharge la page.')));
    return;
  }
  abonner(rafraichir);
  abonnerAmis(() => { if (/^#\/(amis|ami\/|compte|publication\/|profil$|accueil$|activite\/|reglages$)/.test(location.hash) && !document.activeElement?.matches('input, textarea')) rafraichir(); else dessinerOnglets(); });
  addEventListener('hashchange', () => { const retour = retourPrevu; afficher(); animer(retour); scrollTo(0, 0); document.querySelector('h1')?.focus({ preventScroll: true }); proposerPosition(); });
  if (await retrouver()) location.replace('#/gps'); // une sortie GPS était en cours
  afficher();
  proposerPosition();
  reprendreRepos();
  suivreWidgets();
  suivreSauvegarde();
  abonnerAuto(() => { if (location.hash === '#/reglages' && !document.activeElement?.matches('input')) rafraichir(); });
  chercherServeur().then(() => { const a = ANNONCES[prendreAnnonce()]; if (a) message(a); });
  addEventListener('pageshow', (e) => { if (e.persisted) chercherServeur(); }); // bouton Précédent : pas de vieille page connectée
  suivreMisesAJour({ message: (texte, bouton, action) => message(texte, bouton, action, 0),
    calme: () => peutRecharger({ hash: location.hash, brouillons: Object.keys(etat.brouillons).length > 0, saisie: document.activeElement?.matches('input, textarea, select') }) });
}

demarrer();
