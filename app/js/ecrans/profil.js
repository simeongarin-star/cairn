import { h } from '../interface/dom.js';
import { panorama } from '../interface/scene.js';
import { radar } from '../interface/radar.js';
import { carteModeles } from './modeles.js';
import { barre } from '../interface/jauge.js';
import { pastille, echelle } from '../interface/rang.js';
import { icone } from '../interface/icones.js';
import { etat, enregistrerProfil } from '../donnees/magasin.js';
import { calculerProfil, phraseManque, afficherValeur, coefDe, changerCoef } from '../logique/profil.js';
import { segments } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { jourLocal } from '../logique/dates.js';
import { nombre } from '../logique/nombres.js';
import { RANGS, STATS, COEFS, PRIORITES_MAX, LAISSEES_MAX, STATS_MIN_POUR_RANG_GLOBAL } from '../config/seuils.js';
import { reseau } from '../donnees/amis.js';
import { derniereSauvegarde, premiersPasCaches, cacherPremiersPas } from '../plateforme/preferences.js';

export function ecranProfil({ rafraichir }) {
  const p = etat.profil;
  const c = calculerProfil(etat, jourLocal()), choisies = c.stats.filter((s) => s.coef > 0);
  const lignes = choisies.flatMap((s) => (s.stat.id === 'detente' ? [s, ...c.plus] : [s])); // la détente avec élan, juste sous la sèche
  const physique = [p.poste, p.taille && `${(p.taille / 100).toFixed(2).replace('.', ',')} m`, p.poids && `${nombre(p.poids, 1)} kg`].filter(Boolean).join(' · ');
  const manquantes = STATS_MIN_POUR_RANG_GLOBAL - c.remplies;
  const aSauvegarder = etat.activites.length + etat.mesures.length >= 5 &&
    Date.now() - (derniereSauvegarde() ?? 0) > 14 * 86400000;

  return { titre: 'Profil', bandeau: 'profil', action: { href: '#/reglages', nom: 'Réglages', icone: 'reglages' }, contenu: [
    h('section', { class: 'bandeau bandeau-profil' }, panorama(c.global ? RANGS.indexOf(c.global.rang) + 1 : 0),
      h('div', { class: 'identite' },
        p.photo ? h('img', { class: 'photo', src: p.photo, alt: '' }) : h('div', { class: 'photo', 'aria-hidden': 'true' }, (p.pseudo || '?')[0].toUpperCase()),
        h('div', { class: 'pousse' }, h('h2', {}, p.pseudo), physique && h('p', { class: 'discret' }, physique)),
        h('a', { class: 'lien', href: '#/profil/modifier' }, 'Modifier')),
      h('div', { class: 'mon-rang' }, c.global
        ? [h('p', { class: 'fort' }, 'Rang global'), h('strong', {}, c.global.rang), h('p', { class: 'discret' }, c.global.suivant ? `${Math.floor(c.global.part * 100)} % vers le rang ${c.global.suivant}` : 'Rang maximum')]
        : [h('p', { class: 'fort' }, 'Ton cairn attend sa première pierre'), h('p', { class: 'discret' }, `Mesure encore ${manquantes} stat${manquantes > 1 ? 's' : ''} pour avoir ton rang.`)])),
    h('section', { class: 'carte remonte' },
      h('div', { class: 'niveau' },
        h('p', {}, h('span', { class: 'fort' }, `Niveau ${c.niveau}`), h('span', { class: 'discret' }, `${nombre(c.acquis)} / ${nombre(c.requis)} XP`)),
        barre(c.acquis / c.requis, 'XP vers le niveau suivant')),
      c.global && echelle(c.global)),
    aSauvegarder && h('a', { class: 'carte avis', href: '#/reglages' }, 'Pense à faire une sauvegarde : tes données n’existent que sur ce téléphone.'),
    premiersPas(rafraichir),
    h('section', { class: 'carte' },
      h('h2', {}, 'Mes stats'),
      radar(choisies),
      reseau.moi && h('a', { class: 'lien', href: '#/compte' }, reseau.moi.fiche ? 'Partagé avec tes amis' : 'Partager avec mes amis'),
      h('ul', { class: 'liste' }, lignes.map((s) => h('li', {}, h('a', { class: 'ligne', href: `#/stat/${s.stat.id}` },
        pastille(s.rang),
        h('span', { class: 'pousse' },
          h('span', { class: 'entre' }, h('span', {}, h('span', { class: 'fort' }, s.stat.nom), s.coef !== 1 && h('span', { class: 'discret' }, ` ×${nombre(s.coef, 1)}`)), h('span', { class: 'valeur' }, s.valeur === null ? '' : afficherValeur(s.stat, s.valeur))),
          h('span', { class: 'discret bloc' }, phraseManque(s, p.poids)),
          s.manque && h('span', { class: 'jauge fine', 'aria-hidden': 'true' }, h('span', { largeur: `${Math.round((s.score % 1) * 100)}%` }))),
        icone('droite'))))),
      reglerCoefs(p, rafraichir)),
    carteModeles([...c.stats, ...c.plus]),
    h('a', { class: 'bouton', href: '#/activite/nouvelle' }, 'Ajouter une activité'),
  ] };
}

// On choisit d'abord, rien ne change avant d'appuyer sur OK.
let coefsChoisis = null; // null : le panneau est fermé
function reglerCoefs(p, rafraichir) {
  const bosses = STATS.filter((s) => coefDe(s.id, p.coefs) > 1).map((s) => s.nom);
  const fermer = () => { coefsChoisis = null; rafraichir(); };
  if (!coefsChoisis) return [bosses.length > 0 && h('p', { class: 'discret' }, `À bosser en ce moment : ${bosses.join(' et ')}.`),
    h('button', { type: 'button', class: 'bouton secondaire', id: 'coefs', onclick: () => { coefsChoisis = { ...p.coefs }; rafraichir(); } }, 'Choisir ce que je veux développer')];
  return h('div', { class: 'encadre' }, h('h3', {}, 'Ce que je veux développer'),
    h('p', { class: 'discret' }, `« À bosser » compte double dans ton rang global (${PRIORITES_MAX} maximum). « Pas pour moi » enlève la stat de ton profil et de ton rang (${LAISSEES_MAX} maximum), sans effacer tes mesures.`),
    STATS.filter((s) => s.id !== 'regularite').map((s) => h('div', { class: 'champ' }, h('p', { class: 'fort' }, s.nom),
      segments(s.nom, COEFS, coefDe(s.id, coefsChoisis), (c) => {
        const x = changerCoef(coefsChoisis, s.id, c);
        if (x.erreur) { message(x.erreur); return; }
        coefsChoisis = x.coefs; rafraichir();
      }))),
    h('p', { class: 'discret' }, 'La régularité compte toujours pour la moitié.'),
    h('div', { class: 'deux-boutons' }, h('button', { type: 'button', class: 'bouton secondaire', onclick: fermer }, 'Annuler'),
      h('button', { type: 'button', class: 'bouton', onclick: () => essayer(async () => { await enregistrerProfil({ coefs: coefsChoisis }); fermer(); message('C’est noté : ton rang est recalculé.'); }) }, 'OK')));
}

// Les premiers pas : la carte disparaît quand tout est fait, ou quand on la cache.
function premiersPas(rafraichir) {
  if (premiersPasCaches()) return null;
  // [titre, à quoi ça sert, adresse, texte du bouton, fait]
  const pas = [
    ['Note ta première séance', 'Choisis un sport, lance-toi, puis enregistre. Tu gagnes de l’XP et tu montes de niveau.', '#/sports', 'Choisir mon sport', etat.activites.length > 0],
    ['Mesure ta détente', 'Contre un mur ou avec la caméra, en 2 minutes. C’est ta première stat avec un rang.', '#/stat/detente', 'Mesurer ma détente', etat.mesures.some((m) => m.stat === 'detente')],
    ['Choisis tes idoles', 'Jordan, Curry, Wembanyama… Tu vois tes chiffres à côté des leurs.', '#/modeles', 'Voir les idoles', etat.profil.modeles?.length > 0],
    ['Trouve un chemin', 'Des circuits balisés partout en France, avec le guidage par GPS.', '#/carte/circuits', 'Chercher un circuit', etat.trajets.length > 0 || etat.activites.some((a) => a.trace)],
  ], faits = pas.filter((x) => x[4]).length, prochain = pas.findIndex((x) => !x[4]);
  if (faits === pas.length) return null;
  return h('section', { class: 'carte' }, h('div', { class: 'entre' }, h('h2', {}, 'Pour bien commencer'), h('span', { class: 'discret' }, `${faits} sur ${pas.length}`)),
    h('ol', { class: 'pas' }, pas.map(([titre, detail, href, bouton, fait], i) => h('li', { class: fait ? 'faite' : i === prochain ? 'maintenant' : null },
      h('span', { class: 'numero' }, fait ? [icone('coche'), h('span', { class: 'invisible' }, 'Fait')] : i + 1),
      i === prochain ? h('div', { class: 'pas-texte' }, h('p', { class: 'fort' }, titre), h('p', { class: 'discret' }, detail), h('a', { class: 'bouton', href }, bouton, icone('droite')))
        : h('a', { class: 'pas-texte', href }, h('span', { class: fait ? 'discret' : null }, titre), !fait && icone('droite'))))),
    h('button', { type: 'button', class: 'lien', onclick: () => { cacherPremiersPas(); rafraichir(); } }, 'Ne plus afficher'));
}
