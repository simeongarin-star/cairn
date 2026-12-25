// Le test « Où j'en suis » : détente, sprint, tirs et force, toutes les 6 semaines, avec un avant/après.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { dateCourte, pluriel } from '../interface/textes.js';
import { etat, enregistrerProfil } from '../donnees/magasin.js';
import { lirePoint, signe, DUREE_POINT } from '../logique/point.js';
import { afficherValeur } from '../logique/profil.js';
import { jourLocal, ajouterJours } from '../logique/dates.js';
import { pointRepousse, repousserPoint } from '../plateforme/preferences.js';
import { atelier } from './story.js';

// [ce qu'on fait, où aller]
const FAIRE = {
  detente: ['Saute sur place, sans élan. La caméra mesure.', '#/test/detente'], vitesse: ['Sprint de 28 m, départ arrêté. La caméra mesure.', '#/test/vitesse'],
  shoot: ['Une séance de 20 tirs ou plus, comme d’habitude.', '#/basket'], force: ['Développé couché : une série de 3 à 12 répétitions, sans aller au maximum. Quelqu’un à côté de toi.', '#/stat/force'],
};
const lire = () => lirePoint({ points: etat.profil?.points, mesures: etat.mesures }, jourLocal());
const ecartLisible = (l) => (l.ecart === 0 ? 'pareil' : `${signe(l.ecart)}${afficherValeur(l.stat, Math.abs(l.ecart))}`);
let enImage = false;

export function ecranPoint({ rafraichir }) {
  const p = lire(), jour = jourLocal(), compares = p.lignes.filter((l) => l.ecart !== null);
  const commencer = () => essayer(async () => { const avant = etat.profil.points ?? []; await enregistrerProfil({ points: [...new Set([...avant, jour])] }); message(`C’est parti : tu as ${DUREE_POINT} jours pour les 4 tests.`, 'Annuler', () => enregistrerProfil({ points: avant })); });
  const bouton = (texte, classe = 'bouton') => h('button', { type: 'button', class: classe, id: 'commencer-point', onclick: commencer }, texte);
  const ligne = (l) => {
    const [quoi, href] = FAIRE[l.stat.id];
    if (l.apres === null && p.enCours) return h('li', {}, h('a', { class: 'ligne', href }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, l.stat.nom), h('span', { class: 'discret' }, quoi), l.avant !== null && h('span', { class: 'discret bloc' }, `La dernière fois : ${afficherValeur(l.stat, l.avant)}`)), icone('droite')));
    return h('li', { class: 'ligne' }, h('span', { class: 'pousse pile' }, h('span', { class: 'entre' }, h('span', { class: 'fort' }, l.stat.nom), l.ecart !== null && h('span', { class: l.progres > 0 ? 'nouveau' : 'discret' }, ecartLisible(l))),
      h('span', { class: 'avant-apres' }, h('span', { class: 'discret' }, l.avant === null ? 'pas de mesure' : afficherValeur(l.stat, l.avant)), icone('droite'), h('span', { class: 'fort' }, l.apres === null ? 'pas fait' : afficherValeur(l.stat, l.apres)))));
  };
  return { titre: 'Où j’en suis', retour: '#/profil', contenu: [
    !p.dernier && h('section', { class: 'carte' }, h('h2', {}, 'Quatre tests, toutes les 6 semaines'), h('p', {}, 'Détente, sprint, tirs et force. Toujours les mêmes, pour voir si ton entraînement marche. Tu as une semaine pour les faire, dans l’ordre que tu veux.'),
      h('p', { class: 'discret' }, 'Fais-les reposé, bien échauffé, et jamais deux tests durs le même jour si tu es fatigué. Une douleur ? Attends qu’elle passe.'), bouton('Commencer')),
    h('details', { class: 'carte consignes' }, h('summary', {}, 'Bien faire chaque test, en images'), h('ul', { class: 'liste' }, p.lignes.map((l) => h('li', {}, h('a', { class: 'ligne', href: `#/tuto/${l.stat.id}` }, h('span', { class: 'pousse fort' }, l.stat.nom), icone('droite')))))),
    p.dernier && h('section', { class: 'carte' }, h('div', { class: 'entre' }, h('h2', {}, p.enCours ? `${p.faits} sur 4` : 'Avant, après'), h('span', { class: 'discret' }, p.enCours ? `encore ${pluriel(p.reste, 'jour')}` : dateCourte(p.dernier))),
      p.avant && h('p', { class: 'discret' }, `Du ${dateCourte(p.avant)} au ${dateCourte(p.dernier)}.`),
      h('ul', { class: 'liste' }, p.lignes.map(ligne)),
      !p.avant && !p.enCours && h('p', { class: 'discret' }, 'C’est ton point de départ. La comparaison arrive au prochain test.'),
      compares.length > 0 && !compares.some((l) => l.progres > 0) && h('p', { class: 'discret' }, 'Pas de progrès cette fois : ça arrive, un test dépend aussi de la fatigue et du sommeil. Regarde sur plusieurs mois.')),
    p.dernier && !p.enCours && (p.du ? h('section', { class: 'carte' }, h('h2', {}, 'C’est le moment d’en refaire un'), bouton('Refaire les 4 tests')) : h('p', { class: 'discret' }, `Prochain test conseillé : le ${dateCourte(p.prochain)}. Avant, l’écart est trop petit pour vouloir dire quelque chose.`)),
    compares.length > 0 && (enImage ? image(p, compares, rafraichir) : h('button', { type: 'button', class: 'bouton secondaire', id: 'image-point', onclick: () => { enImage = true; rafraichir(); } }, 'En faire une image à partager'))] };
}
function image(p, compares, rafraichir) {
  const semaines = Math.round((Date.parse(p.dernier) - Date.parse(p.avant)) / 604800000), tete = [...compares].sort((a, b) => b.progres - a.progres)[0];
  const { toile, boutons, dessiner } = atelier('cairn-avant-apres.jpg', 'Avant et après, à partager', 'basket', () => ({ titre: 'Où j’en suis', date: `En ${pluriel(semaines, 'semaine')}`,
    chiffres: [[tete.stat.nom, ecartLisible(tete)]], barres: compares.map((l) => [l.stat.nom, l.stat.sens === 'bas' ? Math.min(1, l.stat.seuils.S / l.apres) : Math.min(1, l.apres / l.stat.seuils.S), `${afficherValeur(l.stat, l.avant)} → ${afficherValeur(l.stat, l.apres)}`]) }));
  dessiner();
  return h('section', { class: 'carte' }, h('h2', {}, 'Mon image'), toile, boutons, h('p', { class: 'discret' }, 'Ni ton nom ni les dates ne sont dessus.'), h('button', { type: 'button', class: 'lien', onclick: () => { enImage = false; rafraichir(); } }, 'Fermer'));
}

// Sur l'accueil : pendant la semaine de test, ou quand il est temps d'en refaire un. Jamais les premiers jours.
export function cartePoint(rafraichir) {
  const p = lire();
  if (!p.enCours && (!p.du || etat.activites.length < 5 || pointRepousse() > jourLocal())) return null;
  if (p.enCours && p.faits === 4) return null;
  return h('section', { class: 'carte' }, h('h2', {}, p.enCours ? `Où j’en suis : ${p.faits} sur 4` : p.dernier ? 'Six semaines déjà' : 'Tu veux voir où tu en es ?'),
    h('p', {}, p.enCours ? `Encore ${pluriel(p.reste, 'jour')} pour finir tes tests.` : p.dernier ? 'Refais les 4 mêmes tests, et vois ce qui a changé.' : 'Quatre tests maintenant, les mêmes dans 6 semaines : tu sauras si ton entraînement marche.'),
    h('a', { class: 'bouton secondaire', href: '#/point' }, p.enCours ? 'Continuer' : 'Voir les tests'),
    !p.enCours && h('button', { type: 'button', class: 'lien', onclick: () => { repousserPoint(ajouterJours(jourLocal(), 14)); rafraichir(); } }, 'Plus tard'));
}
export const lienPoint = () => h('a', { class: 'carte identite', href: '#/point' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, 'Où j’en suis'), h('span', { class: 'discret' }, '4 tests toutes les 6 semaines, avant et après')), icone('droite'));
