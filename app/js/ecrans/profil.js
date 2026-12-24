import { h } from '../interface/dom.js';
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
import { STATS, COEFS, PRIORITES_MAX, LAISSEES_MAX, STATS_MIN_POUR_RANG_GLOBAL } from '../config/seuils.js';
import { reseau } from '../donnees/amis.js';
import { derniereSauvegarde } from '../plateforme/preferences.js';

export function ecranProfil() {
  const p = etat.profil;
  const c = calculerProfil(etat, jourLocal()), choisies = c.stats.filter((s) => s.coef > 0);
  const physique = [p.poste, p.taille && `${(p.taille / 100).toFixed(2).replace('.', ',')} m`, p.poids && `${nombre(p.poids, 1)} kg`].filter(Boolean).join(' · ');
  const manquantes = STATS_MIN_POUR_RANG_GLOBAL - c.remplies;
  const aSauvegarder = etat.activites.length + etat.mesures.length >= 5 &&
    Date.now() - (derniereSauvegarde() ?? 0) > 14 * 86400000;

  return { titre: 'Profil', action: { href: '#/reglages', nom: 'Réglages', icone: 'reglages' }, contenu: [
    h('section', { class: 'carte' },
      h('div', { class: 'identite' },
        p.photo ? h('img', { class: 'photo', src: p.photo, alt: '' }) : h('div', { class: 'photo', 'aria-hidden': 'true' }, (p.pseudo || '?')[0].toUpperCase()),
        h('div', { class: 'pousse' }, h('h2', {}, p.pseudo), h('p', { class: 'discret' }, physique)),
        h('a', { class: 'lien', href: '#/profil/modifier' }, 'Modifier')),
      h('div', { class: 'rang-global' },
        pastille(c.global?.rang, true),
        h('div', { class: 'pousse' },
          h('p', { class: 'fort titre-rang' }, c.global ? `Rang global ${c.global.rang}` : 'Pas encore de rang global'),
          c.global
            ? h('p', { class: 'discret' }, c.global.suivant ? `${Math.floor(c.global.part * 100)} % du chemin vers le rang ${c.global.suivant}` : 'Rang maximum')
            : h('p', { class: 'discret' }, `Remplis encore ${manquantes} stat${manquantes > 1 ? 's' : ''}.`))),
      c.global && echelle(c.global),
      h('div', { class: 'niveau' },
        h('p', {}, h('span', { class: 'fort' }, `Niveau ${c.niveau}`), h('span', { class: 'discret' }, `${nombre(c.acquis)} / ${nombre(c.requis)} XP`)),
        barre(c.acquis / c.requis, 'XP vers le niveau suivant'))),
    aSauvegarder && h('a', { class: 'carte avis', href: '#/reglages' }, 'Pense à faire une sauvegarde : tes données n’existent que sur ce téléphone.'),
    h('section', { class: 'carte' },
      h('h2', {}, 'Mes stats'),
      radar(choisies),
      reseau.moi && h('a', { class: 'lien', href: '#/compte' }, reseau.moi.fiche ? 'Partagé avec tes amis' : 'Partager avec mes amis'),
      h('ul', { class: 'liste' }, choisies.map((s) => h('li', {}, h('a', { class: 'ligne', href: `#/stat/${s.stat.id}` },
        pastille(s.rang),
        h('span', { class: 'pousse' },
          h('span', { class: 'entre' }, h('span', {}, h('span', { class: 'fort' }, s.stat.nom), s.coef !== 1 && h('span', { class: 'discret' }, ` ×${nombre(s.coef, 1)}`)), h('span', { class: 'valeur' }, s.valeur === null ? '' : afficherValeur(s.stat, s.valeur))),
          h('span', { class: 'discret bloc' }, phraseManque(s, p.poids)),
          s.manque && h('span', { class: 'jauge fine', 'aria-hidden': 'true' }, h('span', { largeur: `${Math.round((s.score % 1) * 100)}%` }))),
        icone('droite'))))),
      reglerCoefs(p)),
    carteModeles(c.stats),
    h('a', { class: 'bouton', href: '#/activite/nouvelle' }, 'Ajouter une activité'),
  ] };
}

let coefsOuverts = false; // reste ouvert quand l'écran se redessine
function reglerCoefs(p) {
  const bloc = h('details', { class: 'coefs', open: coefsOuverts },
    h('summary', { class: 'lien', onclick: () => { coefsOuverts = !bloc.open; } }, 'Choisir ce que je veux développer'),
    h('p', { class: 'discret' }, `« À bosser » compte double dans ton rang global (${PRIORITES_MAX} maximum). « Pas pour moi » enlève la stat de ton profil et de ton rang (${LAISSEES_MAX} maximum), sans effacer tes mesures.`),
    STATS.filter((s) => s.id !== 'regularite').map((s) => h('div', { class: 'champ' }, h('p', { class: 'fort' }, s.nom),
      segments(s.nom, COEFS, coefDe(s.id, p.coefs), (c) => {
        const x = changerCoef(p.coefs, s.id, c);
        if (x.erreur) message(x.erreur); else essayer(() => enregistrerProfil({ coefs: x.coefs }));
      }))),
    h('p', { class: 'discret' }, 'La régularité compte toujours pour la moitié.'));
  return bloc;
}
