// Préparer l'image d'une séance pour une story. Le trajet est absent par défaut, et jamais entier.
import { h } from '../interface/dom.js';
import { champ, segments } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { dessinerStory, versImage } from '../interface/story.js';
import { dateLongue, nomActivite } from '../interface/textes.js';
import { troisChiffres } from '../interface/seance.js';
import { sportParId } from '../config/sports.js';
import { etat } from '../donnees/magasin.js';
import { tracePublique } from '../logique/partage.js';
import { vitesse } from '../logique/nombres.js';
import { partagerImage, garderImage, imagePossible } from '../plateforme/fichiers.js';
import { dansApk } from '../plateforme/android.js';

// La toile, ses boutons et le dessin, pour une séance comme pour un bilan. lire : ce qu'il faut dessiner, relu à chaque fois.
export function atelier(nom, etiquette, sport, lire) {
  const toile = h('canvas', { class: 'story', role: 'img', 'aria-label': etiquette });
  let prete = null, tour = 0;
  const bouton = h('button', { type: 'button', class: 'bouton', id: 'partager-story', disabled: true, onclick: () => essayer(async () => {
    const r = await partagerImage(nom, prete);
    if (r === 'telechargee') message('Image enregistrée.');
  }) }, 'Partager l’image');
  const garder = dansApk && h('button', { type: 'button', class: 'bouton secondaire', id: 'garder-story', disabled: true, onclick: () => essayer(async () => { if (await garderImage(nom, prete)) message('Image enregistrée.'); }) }, 'Enregistrer l’image');
  const dessiner = () => essayer(async () => {
    const n = ++tour; // on tape vite : seul le dernier dessin compte
    bouton.disabled = true;
    if (garder) garder.disabled = true;
    const couleur = getComputedStyle(document.documentElement).getPropertyValue(`--sport-${sportParId(sport).id}`).trim();
    const essai = document.createElement('canvas');
    await dessinerStory(essai, { couleur, ...lire() });
    if (n !== tour) return;
    toile.width = essai.width; toile.height = essai.height;
    toile.getContext('2d').drawImage(essai, 0, 0);
    prete = await versImage(toile); // préparée d'avance : l'iPhone n'ouvre le partage que juste après l'appui
    if (n !== tour) return;
    bouton.disabled = false;
    if (garder) garder.disabled = false;
  });
  return { toile, dessiner, boutons: imagePossible() ? [bouton, garder] : h('p', { class: 'encadre' }, 'Installe la dernière APK de Cairn pour partager cette image. En attendant, fais une capture d’écran.') };
}
let projet = null;
export const boutonStory = (a) => h('a', { class: 'bouton secondaire', href: `#/story/${encodeURIComponent(a.id)}` }, 'Créer une image à partager');

export function ecranStory({ id, rafraichir }) {
  const a = etat.activites.find((x) => x.id === id);
  if (!a) return null;
  // À la pêche, le titre peut dire où tu étais : on part du nom du sport.
  if (projet?.id !== id) projet = { id, titre: a.peche ? sportParId(a.sport).nom : nomActivite(a).slice(0, 40), trajet: false, photo: -1, trace: tracePublique(a.trace) };
  const p = projet, photos = a.photos ?? [];
  const kmh = a.distance > 0 && a.duree > 0 ? a.distance / ((a.secondes ?? a.duree * 60) / 3600) : 0, valeurs = troisChiffres(a);
  const chiffres = a.sport === 'course' && kmh ? [...valeurs.slice(0, 2), ['Allure', vitesse(kmh, 'course')]] : valeurs;
  const { toile, boutons, dessiner } = atelier(`cairn-${a.debut.slice(0, 10)}.jpg`, `Image à partager : ${p.titre}`, a.sport, () => ({ titre: p.titre.trim() || sportParId(a.sport).nom, date: dateLongue(a.debut.slice(0, 10)), chiffres, trace: p.trajet ? p.trace : null, photo: photos[p.photo] }));
  dessiner();
  return { titre: 'Image à partager', retour: `#/activite/${encodeURIComponent(id)}`, sport: a.sport, contenu: [toile, boutons,
    h('section', { class: 'carte' },
      champ('Titre', h('input', { type: 'text', maxlength: 40, autocomplete: 'off', value: p.titre, oninput: (e) => { p.titre = e.target.value; dessiner(); } }), { id: 'story-titre' }),
      photos.length > 0 && [h('p', { class: 'fort' }, 'Fond'), segments('Fond', [[-1, 'Montagnes'], ...photos.map((_, i) => [i, photos.length > 1 ? `Photo ${i + 1}` : 'Ma photo'])], p.photo, (x) => { p.photo = x; rafraichir(); })],
      a.trace?.length > 0 && (p.trace ? [h('p', { class: 'fort' }, 'Trajet'), segments('Trajet', [['non', 'Sans'], ['oui', 'Avec sa forme']], p.trajet ? 'oui' : 'non', (v) => { p.trajet = v === 'oui'; rafraichir(); }),
        h('p', { class: 'discret' }, p.trajet ? 'Le début et la fin sont coupés, et il n’y a pas de carte. Quelqu’un qui connaît le coin peut quand même reconnaître la forme.' : 'L’image ne montre rien de ton trajet.')]
        : h('p', { class: 'discret' }, 'Ce trajet est trop court pour être montré sans dévoiler ton point de départ.')),
      h('p', { class: 'discret' }, 'Ni ton nom, ni le lieu, ni l’heure, ni tes notes ne sont sur l’image. Seul le titre vient de toi.'))] };
}
