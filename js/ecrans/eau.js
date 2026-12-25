// L'eau potable : sur la carte, le long d'un trajet, et la plus proche pendant une sortie. Tout est dans l'appli : ça marche sans réseau, et personne ne sait où tu cherches.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { message } from '../interface/message.js';
import { boutonEnvoi } from '../interface/boutons.js';
import { dateLongue, pluriel } from '../interface/textes.js';
import * as carte from '../interface/carte.js';
import { eauFrance } from '../plateforme/reseau.js';
import { SORTES, leLongDe, plusLongSansEau, plusProches } from '../logique/eau-potable.js';
import { dansZone, grouper } from '../logique/releves.js';
import { metresLisibles } from '../logique/navigation.js';
import { nombre } from '../logique/nombres.js';
import { jourLocal } from '../logique/dates.js';

const BORD = 250; // mètres : assez près du trajet pour y aller
let eaux = null, choisie = null;
// Vrai si la liste est là. Sinon elle arrive, et l'écran se redessine une fois.
function pretes(rafraichir) {
  if (eaux) return true;
  const ici = location.hash;
  eauFrance().then((x) => { eaux = x; if (location.hash === ici) rafraichir(); }, (e) => message(e.message));
  return false;
}
const hiver = () => [11, 12, 1, 2, 3].includes(Number(jourLocal().slice(5, 7)));
const avis = () => h('p', { class: 'discret' }, `${hiver() ? 'En hiver, beaucoup de fontaines sont coupées à cause du gel : pars avec de l’eau. ' : ''}La liste vient de bénévoles : il en manque, et certaines peuvent être fermées. Si tu lis « eau non potable », n’en bois pas.`);
const source = () => h('p', { class: 'discret' }, `Points d’eau du ${dateLongue(eaux.date).replace(/^\S+ /, '')} ${eaux.date.slice(0, 4)} : © les contributeurs d’`, h('a', { class: 'lien-texte', href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, 'OpenStreetMap'), ' (licence ODbL).');
const goutte = (x, auClic, classe = '') => carte.repere('eaux', [x.lat, x.lon], { classe: `eau ${classe}`, texte: icone('goutte'), titre: SORTES[x.sorte], auClic });
const nomDe = (x) => `${SORTES[x.sorte]}${x.saison ? ' (pas toute l’année)' : ''}`;

// Les gouttes de la zone affichée, regroupées quand il y en a trop. Appelé à chaque mouvement de la carte.
export function dessinerEaux(ouvrir) {
  if (!eaux) return;
  carte.effacer('eaux');
  const cadre = carte.limites(), vues = eaux.points.filter((x) => dansZone(x, cadre)), texte = document.getElementById('resume-eau');
  for (const g of grouper(vues, carte.enPixels, 56)) if (g.lieux.length > 1 && carte.zoomActuel() < 18) carte.bulle('eaux', g); else for (const x of g.lieux) goutte(x, () => ouvrir(x), choisie?.cle === x.cle ? 'choisi' : '');
  if (texte) texte.textContent = vues.length ? `${pluriel(vues.length, 'point')} d’eau sur cette carte` : 'Aucun point d’eau connu ici. Déplace la carte ou dézoome.';
}
// Le panneau « Eau potable » de la carte. allerVers : ouvre le calcul de trajet jusqu'au point.
export function panneauEau({ rafraichir, moi, seSituer, allerVers }) {
  const ouvrir = (x) => { choisie = x; rafraichir(); };
  if (!pretes(rafraichir)) return h('p', { class: 'attente', role: 'status' }, 'Je prépare les points d’eau…');
  setTimeout(() => { if (location.hash === '#/carte/eau') dessinerEaux(ouvrir); }, 60);
  const depuis = moi ? [moi.lat, moi.lon] : carte.centre(), liste = plusProches(eaux.points, depuis, 5);
  return [h('p', { class: 'fort', id: 'resume-eau', role: 'status' }),
    choisie && h('div', { class: 'encadre' }, h('p', { class: 'fort' }, nomDe(choisie)), moi && h('p', { class: 'discret' }, `À ${metresLisibles(plusProches([choisie], depuis, 1, 1e7)[0]?.metres ?? 0)} de toi à vol d’oiseau`),
      h('div', { class: 'deux-boutons' }, h('button', { type: 'button', class: 'bouton', onclick: () => { const x = choisie; choisie = null; allerVers({ nom: SORTES[x.sorte], point: [x.lat, x.lon] }); } }, 'Y aller'), h('button', { type: 'button', class: 'bouton secondaire', onclick: () => ouvrir(null) }, 'Fermer'))),
    !choisie && liste.length > 0 && [h('h3', {}, moi ? 'Les plus proches de toi' : 'Les plus proches du milieu de la carte'),
      h('ul', { class: 'liste' }, liste.map((x) => h('li', {}, h('button', { type: 'button', class: 'ligne', onclick: () => { carte.centrer([x.lat, x.lon], Math.max(16, carte.zoomActuel())); ouvrir(x); } },
        h('span', { class: 'jeton', 'data-sport': 'peche' }, icone('goutte')), h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, metresLisibles(x.metres)), h('span', { class: 'discret' }, nomDe(x))), icone('droite')))))],
    !moi && boutonEnvoi('Les plus proches de moi', seSituer), avis(), source()];
}
export const auBougerEau = (rafraichir) => () => { if (location.hash === '#/carte/eau') dessinerEaux((x) => { choisie = x; rafraichir(); }); };

// Le long d'un trajet : où remplir ta gourde, et le plus long morceau sans rien.
const parTrajet = new WeakMap();
export function eauxDuTrajet(t) {
  if (!eaux) return [];
  if (!parTrajet.has(t.points)) parTrajet.set(t.points, leLongDe(eaux.points, t.points, BORD).filter((x, i, l) => !i || x.km - l[i - 1].km > 0.15)); // deux robinets côte à côte : un seul suffit
  return parTrajet.get(t.points);
}
export const poserEaux = (t) => { for (const x of eauxDuTrajet(t)) goutte(x, () => message(`${nomDe(x)}, au kilomètre ${nombre(x.km, 1)}${x.ecart > 40 ? `, à ${x.ecart} m du trajet` : ''}.`), 'petite'); };
export function carteEauTrajet(t, rafraichir) {
  if (!pretes(rafraichir)) return null;
  const l = eauxDuTrajet(t), trou = plusLongSansEau(l, t.distance);
  poserEaux(t);
  if (!l.length) return t.distance >= 5 && h('p', { id: 'eau-trajet' }, icone('goutte'), ' Aucun point d’eau connu sur ce trajet : prends toute ton eau au départ.');
  return h('details', { class: 'consignes', id: 'eau-trajet' }, h('summary', {}, `Eau sur le trajet : ${pluriel(l.length, 'point')}`),
    h('ul', { class: 'puces' }, l.slice(0, 12).map((x) => h('li', {}, `Km ${nombre(x.km, 1)} : ${nomDe(x).toLowerCase()}${x.ecart > 40 ? `, à ${x.ecart} m du trajet` : ''}`)), l.length > 12 && h('li', {}, `Et ${l.length - 12} autres, sur la carte`)),
    trou.a - trou.de >= 5 && h('p', { class: 'fort' }, `Le plus long sans eau : ${nombre(trou.a - trou.de)} km, du km ${nombre(trou.de)} au km ${nombre(trou.a)}.`), avis(), source());
}
// Pendant une sortie : les trois plus proches. guider reçoit le point choisi.
export function eauProche(p, guider, rafraichir) {
  if (!pretes(rafraichir)) return h('p', { class: 'attente', role: 'status' }, 'Je prépare les points d’eau…');
  const l = p ? plusProches(eaux.points, [p.lat, p.lon], 3, 10000) : [];
  l.forEach((x) => goutte(x, null));
  return [!p ? h('p', {}, 'J’attends ta position.') : !l.length ? h('p', {}, 'Aucun point d’eau connu à moins de 10 km. Demande dans un café, une mairie ou chez quelqu’un.')
    : h('ul', { class: 'liste' }, l.map((x) => h('li', { class: 'ligne' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, metresLisibles(x.metres)), h('span', { class: 'discret' }, nomDe(x))), boutonEnvoi('M’y guider', () => guider(x))))),
  l.length > 0 && avis()];
}
