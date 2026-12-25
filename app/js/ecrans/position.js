// À l'arrivée, Cairn explique pourquoi il veut la position. Le téléphone ne pose sa question qu'après « Activer ».
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { occuper } from '../interface/boutons.js';
import { message } from '../interface/message.js';
import { etat } from '../donnees/magasin.js';
import { dansApk } from '../plateforme/android.js';
import { accordPosition, positionActuelle } from '../plateforme/position.js';
import { reponsePosition, noterPosition, noterVueCarte } from '../plateforme/preferences.js';

const SEMAINE = 7 * 86400000;
export async function demanderPosition() {
  try {
    const p = await positionActuelle();
    noterPosition('oui');
    noterVueCarte({ lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5), zoom: 13 }); // la première carte s'ouvre autour de toi
    message('C’est activé. La carte s’ouvrira autour de toi.');
  } catch (e) {
    noterPosition(e.refus ? 'non' : 'oui'); // refusée : on n'insiste pas ; introuvable à l'intérieur : elle est quand même permise
    message(e.refus ? 'Position refusée. Tu peux changer d’avis dans les réglages du téléphone.' : 'C’est activé, mais ta position est introuvable ici. Réessaie dehors.', null, null, 6);
  }
}

let ouverte = false;
export async function proposerPosition() {
  if (ouverte || !etat.profil || location.hash !== '#/accueil' || !navigator.geolocation) return;
  const deja = reponsePosition();
  if (deja === 'oui' || deja === 'non' || Date.now() - Number(deja || 0) < SEMAINE) return;
  ouverte = true;
  const accord = await accordPosition();
  if (accord === 'granted' || (accord === 'denied' && !dansApk) || location.hash !== '#/accueil') { ouverte = false; return; }
  let repondu = false; // fermée sans répondre (Échap, bouton retour) : c'est « Plus tard »
  const fermer = () => { repondu = true; boite.classList.add('part'); setTimeout(() => boite.close(), 130); };
  const activer = h('button', { type: 'button', class: 'bouton', id: 'activer-position', onclick: () => occuper(activer, async () => { noterPosition(String(Date.now())); await demanderPosition(); fermer(); }) }, icone('position'), 'Activer ma position');
  const boite = h('dialog', { class: 'boite', 'aria-labelledby': 'boite-titre', onclose: () => { ouverte = false; boite.remove(); if (!repondu) noterPosition(String(Date.now())); } },
    h('span', { class: 'galet boite-pierre', 'aria-hidden': 'true' }, icone('position')),
    h('h2', { id: 'boite-titre' }, 'Cairn autour de toi'),
    h('p', {}, 'Avec ta position, l’appli te montre ce qui est tout près :'),
    h('ul', { class: 'boite-liste' }, [['rando', 'rando', 'Les circuits et le guidage pendant tes sorties'], ['peche', 'peche', 'Les rivières et les étangs, avec la météo'], ['basket', 'basket', 'Les terrains de basket']].map(([dessin, sport, texte]) => h('li', { 'data-sport': sport }, icone(dessin), h('span', {}, texte)))),
    h('p', { class: 'discret' }, 'Tes amis ne la voient pas. L’endroit où tu cherches est envoyé aux services de cartes, sans ton nom.'),
    activer, h('button', { type: 'button', class: 'lien', id: 'plus-tard', onclick: () => { noterPosition(String(Date.now())); fermer(); } }, 'Plus tard'));
  document.body.append(boite);
  boite.showModal();
}
