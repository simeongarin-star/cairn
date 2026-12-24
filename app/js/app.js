import { h } from './interface/dom.js';
import { icone } from './interface/icones.js';
import { message } from './interface/message.js';
import { charger, abonner, etat } from './donnees/magasin.js';
import { abonnerAmis, chercherServeur, amisPossibles, demandesRecues, prendreAnnonce } from './donnees/amis.js';
import { ecranBienvenue, ecranVisite } from './ecrans/accueil.js';
import { ecranAmis, ecranAmi, ecranPublication } from './ecrans/amis.js';
import { ecranPublier } from './ecrans/publier.js';
import { ecranCompte } from './ecrans/compte.js';
import { ecranProfil } from './ecrans/profil.js';
import { ecranProfilModifier } from './ecrans/profil-modifier.js';
import { ecranStat } from './ecrans/stat.js';
import { ecranTest } from './ecrans/tests-filmes.js';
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
import { ecranSpot, ecranSpotModifier, ecranRegles, ecranCartePeche } from './ecrans/spots.js';
import { ecranMeteoPeche } from './ecrans/peche-meteo.js';
import { ecranCarnet, ecranPrise } from './ecrans/carnet.js';
import { ecranTerrains, ecranTerrain, ecranTerrainModifier } from './ecrans/terrains.js';
import { ecranGuidee } from './ecrans/consignes.js';
import { ecranPlanning, ecranProgramme, ecranEmploi, ecranSeancePrevue } from './ecrans/planning.js';
import { ecranCoach } from './ecrans/coach.js';
import { retrouver } from './donnees/enregistreur.js';

// Chaque adresse (#/…) correspond à un écran : le bouton retour du téléphone marche tout seul.
const ROUTES = [
  [/^#\/profil$/, ecranProfil, 'profil'],
  [/^#\/profil\/modifier$/, ecranProfilModifier, 'profil'],
  [/^#\/stat\/([^/]+)$/, ecranStat, 'profil'],
  [/^#\/test\/([a-z]+)$/, ecranTest, 'profil'],
  [/^#\/modeles$/, ecranModeles, 'profil'],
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
  [/^#\/prise\/([^/]+)$/, ecranPrise, 'sports'],
  [/^#\/peche\/carte$/, ecranCartePeche, 'sports'],
  [/^#\/peche\/regles$/, ecranRegles, 'sports'],
  [/^#\/peche\/meteo(?:\/([^/]+))?$/, ecranMeteoPeche, 'sports'],
  [/^#\/spot\/(nouveau)$/, ecranSpotModifier, 'sports'],
  [/^#\/spot\/([^/]+)\/modifier$/, ecranSpotModifier, 'sports'],
  [/^#\/spot\/([^/]+)$/, ecranSpot, 'sports'],
  [/^#\/carte(?:\/([a-z]+))?$/, ecranCarte, 'carte'],
  [/^#\/gps$/, ecranGps, 'carte'],
  [/^#\/planning$/, ecranPlanning, 'planning'],
  [/^#\/coach$/, ecranCoach, 'planning'],
  [/^#\/planning\/programme$/, ecranProgramme, 'planning'],
  [/^#\/planning\/emploi$/, ecranEmploi, 'planning'],
  [/^#\/prevue\/([^/]+)$/, ecranSeancePrevue, 'planning'],
  [/^#\/guidee$/, ecranGuidee, 'planning'],
  [/^#\/reglages$/, ecranReglages, 'profil'],
  [/^#\/installer$/, ecranInstaller, 'profil'],
  [/^#\/visite$/, ecranVisite, 'profil'],
  [/^#\/amis$/, ecranAmis, 'amis'],
  [/^#\/publication\/([^/]+)$/, ecranPublication, 'amis'],
  [/^#\/compte(?:\/([a-z]+))?$/, ecranCompte, 'amis'],
  [/^#\/ami\/([^/]+)$/, ecranAmi, 'amis'],
  [/^#\/publier\/([^/]+)$/, ecranPublier, 'amis'],
];
// Les écrans d'un sport prennent sa couleur.
const COULEURS = [[/^#\/(basket|shoot|terrain)/, 'basket'], [/^#\/(muscu|seance|exercice)/, 'muscu'], [/^#\/(peche|spot|prise)/, 'peche']];
const ONGLETS = [['profil', 'Profil'], ['sports', 'Sports'], ['carte', 'Carte'], ['planning', 'Planning'], ['journal', 'Journal']];
const AMIS = ['amis', 'Amis']; // seulement si l'appli est sur un serveur avec des comptes
const SANS_PROFIL = /^#\/(profil\/modifier|reglages|installer)$/; // tout le reste attend que le profil existe

const lireId = (x) => { try { return x && decodeURIComponent(x); } catch { return ''; } }; // adresse abîmée : on revient au profil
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
  location.replace('#/profil');
}
function montrer(vue, onglet) {
  document.body.classList.toggle('plein', Boolean(vue.plein));
  document.body.classList.toggle('en-scene', Boolean(vue.scene));
  document.body.classList.toggle('a-bandeau', Boolean(vue.bandeau));
  document.body.classList.toggle('au-profil', vue.bandeau === 'profil');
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
  const sens = ici === ancien || ici === chemin.at(-2) ? 'vient' : ONGLETS.some(([id]) => ici === `#/${id}`) ? 'change' : 'va';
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
  document.getElementById('onglets').replaceChildren(...[...ONGLETS, ...(amisPossibles() ? [AMIS] : [])].map(([id, nom]) =>
    h('a', { href: `#/${id}`, 'aria-current': id === ongletActif ? 'page' : null }, icone(id),
      id === 'amis' && demandesRecues() > 0 && h('span', { class: 'point', role: 'img', 'aria-label': 'Nouvelle demande' }), nom)));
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
  abonnerAmis(() => { if (/^#\/(amis|ami\/|compte|publication\/|profil$|activite\/)/.test(location.hash) && !document.activeElement?.matches('input, textarea')) rafraichir(); else dessinerOnglets(); });
  addEventListener('hashchange', () => { const retour = retourPrevu; afficher(); animer(retour); scrollTo(0, 0); document.querySelector('h1')?.focus({ preventScroll: true }); });
  if (await retrouver()) location.replace('#/gps'); // une sortie GPS était en cours
  afficher();
  reprendreRepos();
  chercherServeur().then(() => { const a = ANNONCES[prendreAnnonce()]; if (a) message(a); });
  addEventListener('pageshow', (e) => { if (e.persisted) chercherServeur(); }); // bouton Précédent : pas de vieille page connectée
  horsLigne();
}

// Le service worker garde une copie de l'appli pour qu'elle s'ouvre sans réseau.
// Sur le PC de développement, il faut ajouter ?sw=1 : sinon on verrait d'anciennes versions du code.
async function horsLigne() {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (!('serviceWorker' in navigator) || (local && !location.search.includes('sw=1'))) return;
  try {
    const avaitVersion = Boolean(navigator.serviceWorker.controller);
    const proposer = (sw) => message('Une nouvelle version est prête.', 'Mettre à jour', () => sw.postMessage('activer'), 0);
    const reg = await navigator.serviceWorker.register('sw.js');
    if (reg.waiting && avaitVersion) proposer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const sw = reg.installing;
      sw.addEventListener('statechange', () => { if (sw.state === 'installed' && navigator.serviceWorker.controller) proposer(sw); });
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (avaitVersion) location.reload(); });
  } catch (e) { console.warn('Mode hors ligne indisponible', e); }
}

demarrer();
