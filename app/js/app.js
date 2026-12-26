import { h } from './interface/dom.js';
import { icone } from './interface/icones.js';
import { message } from './interface/message.js';
import { charger as ouvrirDonnees, abonner, etat } from './donnees/magasin.js';
import { abonnerAmis, chercherServeur, amisPossibles, aRepondre, prendreAnnonce } from './donnees/amis.js';
import { suivreMisesAJour, peutRecharger } from './plateforme/mise-a-jour.js';
import { suivreSauvegarde, abonnerAuto } from './donnees/sauvegarde-auto.js';
import { toutesEnCours } from './ecrans/lancer.js';
import { reprendreRepos } from './interface/repos.js';
import { proposerPosition } from './ecrans/position.js';
import { suivreWidgets } from './ecrans/widgets.js';
import { retrouver } from './donnees/enregistreur.js';

// Chaque adresse (#/…) correspond à un écran : le bouton retour du téléphone marche tout seul.
// 'sos.ecranSos' : la fonction ecranSos du fichier ecrans/sos.js, chargé seulement quand il faut.
const ROUTES = [
  [/^#\/accueil$/, 'aujourdhui.ecranAujourdhui', 'accueil'],
  [/^#\/profil$/, 'profil.ecranProfil', 'profil'],
  [/^#\/profil\/modifier$/, 'profil-modifier.ecranProfilModifier', 'profil'],
  [/^#\/stat\/([^/]+)$/, 'stat.ecranStat', 'profil'],
  [/^#\/test\/([a-z]+)$/, 'tests-filmes.ecranTest', 'profil'],
  [/^#\/modeles$/, 'modeles.ecranModeles', 'profil'],
  [/^#\/corps$/, 'corps.ecranCorps', 'profil'],
  [/^#\/point$/, 'point.ecranPoint', 'profil'],
  [/^#\/records$/, 'records.ecranRecords', 'profil'],
  [/^#\/sos$/, 'sos.ecranSos', 'sports'],
  [/^#\/secours\/([a-z]+)$/, 'secours.ecranSecours', 'sports'],
  [/^#\/basket$/, 'basket.ecranBasket', 'sports'],
  [/^#\/shoot$/, 'shoot.ecranShoot', 'sports'],
  [/^#\/shoot\/bases(?:\/([1-7]))?$/, 'shoot.ecranBases', 'sports'],
  [/^#\/shoot\/seances$/, 'shoot.ecranSeancesShoot', 'sports'],
  [/^#\/shoot\/seance\/([^/]+)$/, 'shoot.ecranSeanceShoot', 'sports'],
  [/^#\/basket\/terrains$/, 'terrains.ecranTerrains', 'sports'],
  [/^#\/terrain\/(nouveau)$/, 'terrains.ecranTerrainModifier', 'sports'],
  [/^#\/terrain\/([^/]+)\/modifier$/, 'terrains.ecranTerrainModifier', 'sports'],
  [/^#\/terrain\/([^/]+)$/, 'terrains.ecranTerrain', 'sports'],
  [/^#\/muscu$/, 'muscu.ecranMuscu', 'sports'],
  [/^#\/seance$/, 'muscu.ecranSeance', 'sports'],
  [/^#\/exercice\/([^/]+)$/, 'muscu.ecranExercice', 'sports'],
  [/^#\/journal$/, 'journal.ecranJournal', 'journal'],
  [/^#\/activite\/([^/]+)$/, 'activite.ecranActivite', 'journal'],
  [/^#\/sports$/, 'sports.ecranSports', 'sports'],
  [/^#\/sport\/([^/]+)$/, 'sports.ecranSport', 'sports'],
  [/^#\/peche$/, 'peche.ecranPeche', 'sports'],
  [/^#\/peche\/sortie$/, 'peche.ecranSortiePeche', 'sports'],
  [/^#\/peche\/carnet$/, 'carnet.ecranCarnet', 'sports'],
  [/^#\/peche\/reussites$/, 'reussites.ecranReussites', 'sports'],
  [/^#\/prise\/([^/]+)$/, 'carnet.ecranPrise', 'sports'],
  [/^#\/peche\/carte$/, 'peche-carte.ecranCartePeche', 'sports'],
  [/^#\/peche\/regles$/, 'spots.ecranRegles', 'sports'],
  [/^#\/peche\/meteo(?:\/([^/]+))?$/, 'peche-meteo.ecranMeteoPeche', 'sports'],
  [/^#\/spot\/(nouveau)$/, 'spots.ecranSpotModifier', 'sports'],
  [/^#\/spot\/([^/]+)\/modifier$/, 'spots.ecranSpotModifier', 'sports'],
  [/^#\/spot\/([^/]+)$/, 'spots.ecranSpot', 'sports'],
  [/^#\/carte(?:\/([a-z]+))?$/, 'carte.ecranCarte', 'carte'],
  [/^#\/gps$/, 'gps.ecranGps', 'carte'],
  [/^#\/planning$/, 'planning.ecranPlanning', 'journal'],
  [/^#\/coach$/, 'coach.ecranCoach', 'journal'],
  [/^#\/coach\/profil$/, 'coach-profil.ecranCoachProfil', 'journal'],
  [/^#\/peche\/noeuds$/, 'noeuds.ecranNoeuds', 'sports'],
  [/^#\/peche\/poissons$/, 'poissons.ecranPoissons', 'sports'],
  [/^#\/poisson\/([^/]+)$/, 'poissons.ecranPoisson', 'sports'],
  [/^#\/noeud\/([^/]+)$/, 'noeuds.ecranNoeud', 'sports'],
  [/^#\/montage\/([^/]+)$/, 'noeuds.ecranMontage', 'sports'],
  [/^#\/tuto\/([^/]+)$/, 'tutos-tests.ecranTuto', 'profil'],
  [/^#\/muscu\/gestes$/, 'gestes.ecranGestes', 'sports'],
  [/^#\/telephone$/, 'telephone.ecranTelephone', 'profil'],
  [/^#\/geste\/([^/]+)$/, 'gestes.ecranGeste', 'sports'],
  [/^#\/quand$/, 'quand.ecranQuand', 'journal'],
  [/^#\/grande-sortie$/, 'grande-sortie.ecranGrandeSortie', 'journal'],
  [/^#\/coordination(?:\/(detente|basket))?$/, 'coordination.ecranCoordination', 'sports'],
  [/^#\/reprise$/, 'reprise.ecranReprise', 'journal'],
  [/^#\/souplesse$/, 'souplesse.ecranSouplesse', 'sports'],
  [/^#\/planning\/programme$/, 'planning.ecranProgramme', 'journal'],
  [/^#\/planning\/emploi$/, 'planning.ecranEmploi', 'journal'],
  [/^#\/planning\/calendrier$/, 'calendrier.ecranCalendrier', 'journal'],
  [/^#\/prevue\/([^/]+)$/, 'planning.ecranSeancePrevue', 'journal'],
  [/^#\/guidee$/, 'consignes.ecranGuidee', 'journal'],
  [/^#\/reglages$/, 'reglages.ecranReglages', 'profil'],
  [/^#\/bug$/, 'bug.ecranBug', 'profil'],
  [/^#\/installer$/, 'installer.ecranInstaller', 'profil'],
  [/^#\/widgets$/, 'widgets.ecranWidgets', 'profil'],
  [/^#\/lancer\/(basket|muscu|course|velo|rando|marche|peche|natation|foot|tennis|autre)$/, 'widgets.ecranLancer', 'sports'],
  [/^#\/visite$/, 'accueil.ecranVisite', 'profil'],
  [/^#\/amis$/, 'amis.ecranAmis', 'accueil'],
  [/^#\/proposer$/, 'proposer.ecranProposer', 'accueil'],
  [/^#\/publication\/([^/]+)$/, 'amis.ecranPublication', 'accueil'],
  [/^#\/compte(?:\/([a-z]+))?$/, 'compte.ecranCompte', 'accueil'],
  [/^#\/ami\/([^/]+)$/, 'amis.ecranAmi', 'accueil'],
  [/^#\/publier\/([^/]+)$/, 'publier.ecranPublier', 'accueil'],
  [/^#\/story\/([^/]+)$/, 'story.ecranStory', 'journal'],
  [/^#\/bilan\/([^/]+)$/, 'bilan-image.ecranBilanImage', 'journal'],
  [/^#\/couper\/([^/]+)$/, 'couper.ecranCouper', 'journal'],
];
// Les écrans d'un sport prennent sa couleur.
const COULEURS = [[/^#\/(basket|shoot|terrain|coordination)/, 'basket'], [/^#\/(muscu|seance|exercice|geste)/, 'muscu'], [/^#\/(peche|spot|prise|noeud|montage|poisson)/, 'peche']];
// Cinq onglets, avec la pierre « Démarrer » au milieu. « Suivi » réunit le journal et le planning ; les amis sont dans l'accueil.
const ONGLETS = [['accueil', 'Accueil', 'accueil'], ['carte', 'Carte', 'carte'], ['sports', 'Démarrer', 'jouer'], ['journal', 'Suivi', 'suivi'], ['profil', 'Profil', 'profil']];
const SUR_PLACE = ['#/amis', '#/planning']; // on y va par un bouton en haut de l'écran : pas de glissement
const moment = (x = new Date().getHours()) => (x < 5 || x >= 21 ? 'nuit' : x < 9 ? 'aube' : x < 18 ? 'jour' : 'soir');
const SANS_PROFIL = /^#\/(profil\/modifier|reglages|installer|bug|telephone|sos|secours\/[a-z]+|compte(\/[a-z]+)?)$/; // tout le reste attend que le profil existe

const lireId = (x) => { try { return x && decodeURIComponent(x); } catch { return ''; } }; // adresse abîmée : on revient à l'accueil
const aller = (adresse) => { location.hash = adresse; };

const modules = new Map(); // les écrans déjà chargés
const charger = async (fichier) => { if (!modules.has(fichier)) modules.set(fichier, await import(`./ecrans/${fichier}.js`)); };
let attente = null; // l'écran demandé, en train d'arriver
// ensuite : ce qu'il faut faire une fois l'écran affiché.
function afficher(ensuite = () => {}) {
  const trouvee = !etat.profil && !SANS_PROFIL.test(location.hash) ? [/^/, 'accueil.ecranBienvenue'] : ROUTES.find(([motif]) => motif.test(location.hash));
  if (!trouvee) { location.replace('#/accueil'); return; }
  const [motif, ecran, onglet] = trouvee, [fichier, nom] = ecran.split('.');
  if (!modules.has(fichier)) {
    if (attente?.hash === location.hash) return; // déjà demandé
    const moi = attente = { hash: location.hash };
    charger(fichier).then(() => { if (attente === moi) { attente = null; afficher(ensuite); } }, (e) => {
      console.error(e);
      if (attente === moi) { attente = null; message('Cet écran n’a pas pu se charger. Vérifie ta connexion.', 'Réessayer', () => location.reload()); }
    });
    return;
  }
  attente = null;
  if (fichier !== 'gps') modules.get('gps')?.fermerGps();
  const vue = modules.get(fichier)[nom]({ id: lireId(location.hash.match(motif)[1]), aller, rafraichir });
  if (!vue) { location.replace('#/accueil'); return; } // élément introuvable
  montrer(vue, onglet);
  ensuite();
}
// Une fois l'appli ouverte, les autres écrans arrivent un par un pendant que le téléphone ne fait rien : les ouvrir est ensuite immédiat, même sans réseau.
async function chargerLeReste() {
  const libre = () => new Promise((ok) => { if (globalThis.requestIdleCallback) requestIdleCallback(ok, { timeout: 2000 }); else setTimeout(ok, 60); });
  for (const fichier of new Set(ROUTES.map(([, ecran]) => ecran.split('.')[0]))) { await libre(); try { await charger(fichier); } catch (e) { console.warn(e); return; } }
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
  const premier = ROUTES.find(([motif]) => motif.test(location.hash || '#/accueil'));
  if (premier) charger(premier[1].split('.')[0]).catch(() => {}); // en même temps que tes données : rien n'attend
  try { await ouvrirDonnees(); } catch (e) {
    console.error(e);
    document.getElementById('ecran').replaceChildren(h('section', { class: 'carte' }, h('h2', {}, 'Impossible d’ouvrir tes données'),
      h('p', {}, 'Le navigateur bloque le stockage. Quitte la navigation privée, puis recharge la page.')));
    return;
  }
  abonner(rafraichir);
  abonnerAmis(() => { if (/^#\/(amis|ami\/|compte|publication\/|profil$|accueil$|activite\/|reglages$)/.test(location.hash) && !document.activeElement?.matches('input, textarea')) rafraichir(); else dessinerOnglets(); });
  addEventListener('hashchange', () => { const retour = retourPrevu; afficher(() => { animer(retour); scrollTo(0, 0); document.querySelector('h1')?.focus({ preventScroll: true }); proposerPosition(); }); });
  if (await retrouver()) location.replace('#/gps'); // une sortie GPS était en cours
  afficher(proposerPosition);
  setTimeout(chargerLeReste, 1500);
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
