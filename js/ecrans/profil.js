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
import { VERSION } from '../config/version.js';
import { reseau } from '../donnees/amis.js';
import { lienRecords } from './records.js';
import { lienPoint } from './point.js';
import { avisAllonge } from './corps.js';

export function ecranProfil({ rafraichir }) {
  const p = etat.profil;
  const c = calculerProfil(etat, jourLocal()), choisies = c.stats.filter((s) => s.coef > 0);
  const lignes = choisies.flatMap((s) => (s.stat.id === 'detente' ? [s, ...c.plus] : [s])); // la détente avec élan, juste sous la sèche
  const physique = [p.poste, p.taille && `${(p.taille / 100).toFixed(2).replace('.', ',')} m`, p.poids && `${nombre(p.poids, 1)} kg`].filter(Boolean).join(' · ');
  const manquantes = STATS_MIN_POUR_RANG_GLOBAL - c.remplies;

  return { titre: 'Profil', bandeau: 'scene', action: { href: '#/reglages', nom: 'Réglages', icone: 'reglages' }, contenu: [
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
    h('section', { class: 'carte' },
      h('h2', {}, 'Mes stats'),
      radar(choisies),
      reseau.moi && h('a', { class: 'lien', href: '#/compte' }, reseau.moi.fiche ? 'Partagé avec tes amis' : 'Partager avec mes amis'),
      h('ul', { class: 'stats' }, lignes.map((s) => h('li', {}, h('a', { class: 'stat', href: `#/stat/${s.stat.id}` }, pastille(s.rang),
        h('span', { class: 'fort stat-valeur' }, s.valeur === null ? 'À mesurer' : afficherValeur(s.stat, s.valeur)),
        h('span', { class: 'fort' }, s.stat.nom, s.coef !== 1 && h('span', { class: 'discret' }, ` ×${nombre(s.coef, 1)}`)),
        h('span', { class: 'discret stat-suite' }, s.valeur === null ? 'Touche pour voir comment faire' : phraseManque(s, p.poids).replace(/\.$/, '')),
        s.manque && h('span', { class: 'jauge fine', 'aria-hidden': 'true' }, h('span', { largeur: `${Math.round((s.score % 1) * 100)}%` })))))),
      reglerCoefs(p, rafraichir)),
    lienRecords(),
    lienPoint(),
    avisAllonge(),
    h('a', { class: 'carte identite', href: '#/corps' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, 'Taille et poids'), h('span', { class: 'discret' }, 'Vois-les changer dans le temps')), icone('droite')),
    carteModeles([...c.stats, ...c.plus]),
    h('a', { class: 'lien', href: '#/reglages', id: 'version-profil' }, `Cairn ${VERSION}`),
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
    h('p', { class: 'discret' }, `« À bosser » compte double (${PRIORITES_MAX} maximum). « Pas pour moi » enlève la stat de ton rang (${LAISSEES_MAX} maximum).`),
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
