import { h } from './interface/dom.js';
import { icone } from './interface/icones.js';
import { message } from './interface/message.js';
import { charger, abonner } from './donnees/magasin.js';
import { ecranProfil } from './ecrans/profil.js';
import { ecranProfilModifier } from './ecrans/profil-modifier.js';
import { ecranStat } from './ecrans/stat.js';
import { ecranJournal } from './ecrans/journal.js';
import { ecranActivite } from './ecrans/activite.js';
import { ecranBasket, ecranShoot } from './ecrans/basket.js';
import { ecranMuscu, ecranSeance, ecranExercice } from './ecrans/muscu.js';
import { ecranModeles } from './ecrans/modeles.js';
import { reprendreRepos } from './interface/repos.js';
import { ecranReglages } from './ecrans/reglages.js';
import { ecranSports, ecranSport } from './ecrans/sports.js';
import { ecranCarte } from './ecrans/carte.js';
import { ecranGps, fermerGps } from './ecrans/gps.js';
import { ecranPeche, ecranSortiePeche, ecranSpot } from './ecrans/peche.js';
import { ecranPlanning, ecranProgramme, ecranEmploi, ecranSeancePrevue } from './ecrans/planning.js';
import { retrouver } from './donnees/enregistreur.js';

// Chaque adresse (#/…) correspond à un écran : le bouton retour du téléphone marche tout seul.
const ROUTES = [
  [/^#\/profil$/, ecranProfil, 'profil'],
  [/^#\/profil\/modifier$/, ecranProfilModifier, 'profil'],
  [/^#\/stat\/([^/]+)$/, ecranStat, 'profil'],
  [/^#\/modeles$/, ecranModeles, 'profil'],
  [/^#\/basket$/, ecranBasket, 'sports'],
  [/^#\/shoot$/, ecranShoot, 'sports'],
  [/^#\/muscu$/, ecranMuscu, 'sports'],
  [/^#\/seance$/, ecranSeance, 'sports'],
  [/^#\/exercice\/([^/]+)$/, ecranExercice, 'sports'],
  [/^#\/journal$/, ecranJournal, 'journal'],
  [/^#\/activite\/([^/]+)$/, ecranActivite, 'journal'],
  [/^#\/sports$/, ecranSports, 'sports'],
  [/^#\/sport\/([^/]+)$/, ecranSport, 'sports'],
  [/^#\/peche$/, ecranPeche, 'sports'],
  [/^#\/peche\/sortie$/, ecranSortiePeche, 'sports'],
  [/^#\/spot\/([^/]+)$/, ecranSpot, 'sports'],
  [/^#\/carte(?:\/([a-z]+))?$/, ecranCarte, 'carte'],
  [/^#\/gps$/, ecranGps, 'carte'],
  [/^#\/planning$/, ecranPlanning, 'planning'],
  [/^#\/planning\/programme$/, ecranProgramme, 'planning'],
  [/^#\/planning\/emploi$/, ecranEmploi, 'planning'],
  [/^#\/prevue\/([^/]+)$/, ecranSeancePrevue, 'planning'],
  [/^#\/reglages$/, ecranReglages, 'profil'],
];
const ONGLETS = [['profil', 'Profil'], ['sports', 'Sports'], ['carte', 'Carte'], ['planning', 'Planning'], ['journal', 'Journal']];

const lireId = (x) => { try { return x && decodeURIComponent(x); } catch { return ''; } }; // adresse abîmée : on revient au profil
const aller = (adresse) => { location.hash = adresse; };

function afficher() {
  for (const [motif, ecran, onglet] of ROUTES) {
    const trouve = location.hash.match(motif);
    if (!trouve) continue;
    if (ecran !== ecranGps) fermerGps();
    const vue = ecran({ id: lireId(trouve[1]), aller, rafraichir });
    if (!vue) break; // élément introuvable
    document.body.classList.toggle('plein', Boolean(vue.plein));
    document.getElementById('onglets').hidden = Boolean(vue.sansOnglets);
    document.title = vue.titre === 'Cairn' ? vue.titre : `${vue.titre} · Cairn`;
    document.getElementById('entete').replaceChildren(...[
      vue.retour && h('a', { class: 'rond', href: vue.retour, 'aria-label': 'Retour' }, icone('gauche')), h('h1', { tabindex: -1 }, vue.titre),
      vue.action && h('a', { class: 'rond droite', href: vue.action.href, 'aria-label': vue.action.nom }, icone(vue.action.icone))].filter(Boolean));
    document.getElementById('ecran').replaceChildren(...[vue.contenu].flat(Infinity).filter(Boolean));
    document.getElementById('onglets').replaceChildren(...ONGLETS.map(([id, nom]) =>
      h('a', { href: `#/${id}`, 'aria-current': id === onglet ? 'page' : null }, icone(id), nom)));
    return;
  }
  location.replace('#/profil');
}

// Redessine sans perdre la position ni le bouton actif.
function rafraichir() {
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
  addEventListener('hashchange', () => { afficher(); scrollTo(0, 0); document.querySelector('h1')?.focus({ preventScroll: true }); });
  if (await retrouver()) location.replace('#/gps'); // une sortie GPS était en cours
  afficher();
  reprendreRepos();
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
