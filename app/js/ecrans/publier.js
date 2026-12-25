// Choisir ce qu'on montre, le voir en vrai, puis publier.
import { h } from '../interface/dom.js';
import { champ, segments, montrerErreurs } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { message, essayer } from '../interface/message.js';
import { occuper } from '../interface/boutons.js';
import { chiffresPublies, detailsPublies } from '../interface/publication.js';
import { dateCourte, nomActivite, resumeActivite } from '../interface/textes.js';
import * as carte from '../interface/carte.js';
import { etat } from '../donnees/magasin.js';
import { reseau, amisPossibles, publier, publicationDe } from '../donnees/amis.js';
import { trierRecentes } from '../logique/journal.js';
import { statsPubliques, tracePublique } from '../logique/partage.js';
import { photoAPublier, tropGros } from '../plateforme/fichiers.js';

const MAX = 4;
let projet = null; // ce qu'on prépare : rien ne part avant d'appuyer sur « Publier »

export function boutonPublier(a) {
  if (!amisPossibles()) return null;
  const deja = publicationDe(a.id);
  if (deja) return h('a', { class: 'bouton secondaire', href: `#/publication/${encodeURIComponent(deja.id)}` }, 'Voir la publication');
  return h('a', { class: 'bouton', href: reseau.moi ? `#/publier/${encodeURIComponent(a.id)}` : '#/amis' }, 'Publier pour mes amis');
}
function ecranChoisir() {
  const liste = trierRecentes(etat.activites).slice(0, 20);
  return { titre: 'Publier', retour: '#/amis', contenu: liste.length
    ? h('section', { class: 'carte' }, h('h2', {}, 'Quelle séance ?'), h('ul', { class: 'liste' }, liste.map((a) => h('li', {}, h('a', { class: 'ligne', href: `#/publier/${encodeURIComponent(a.id)}` }, h('span', { class: 'sport' }, icone(a.sport)),
      h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, nomActivite(a)), h('span', { class: 'discret' }, `${dateCourte(a.debut)} · ${resumeActivite(a)}`)), icone('droite'))))))
    : h('section', { class: 'carte vide' }, h('p', {}, 'Note d’abord une séance ou une sortie pêche. Tu pourras ensuite la publier ici.'), h('a', { class: 'bouton', href: '#/sports' }, 'Choisir un sport')) };
}
export function ecranPublier({ id, aller, rafraichir }) {
  if (!amisPossibles() || !reseau.moi) return null;
  if (id === 'choisir') return ecranChoisir();
  const a = etat.activites.find((x) => x.id === id);
  if (!a) return null;
  if (projet?.id !== id) {
    projet = { id, titre: nomActivite(a).slice(0, 60), texte: '', trajet: false, trace: tracePublique(a.trace), ajoutees: [],
      photos: [...(a.photos ?? []).map((image, i) => ({ image, nom: `Photo ${i + 1}`, choisie: false })), ...(a.peche?.prises ?? []).filter((p) => p.photo).map((p) => ({ image: p.photo, nom: p.espece, choisie: false }))] };
  }
  const p = projet, choisies = () => p.photos.filter((x) => x.choisie), stats = statsPubliques(a, etat.profil?.exercices);
  const fichier = h('input', { type: 'file', accept: 'image/*', multiple: true, id: 'photos', class: 'invisible', onchange: () => essayer(async () => {
    const fichiers = [...fichier.files];
    fichier.value = '';
    for (const f of fichiers) {
      if (choisies().length >= MAX) { message(`${MAX} photos au maximum.`); break; }
      if (tropGros(f, 40)) { message('Cette photo est trop lourde.'); continue; }
      try { p.photos.push({ image: await photoAPublier(f), nom: 'Photo ajoutée', choisie: true, prete: true }); } catch { message('Cette photo ne s’ouvre pas. Essaie une autre image.'); }
    }
    if (projet === p) rafraichir();
  }) });
  let zone = null;
  if (p.trajet && p.trace) {
    zone = carte.plan({ classe: 'plan-moyen' });
    carte.tracer('sorties', p.trace, { classe: `sport-${a.sport}` });
    carte.cadrer(p.trace.flat());
  }
  const envoyer = h('button', { class: 'bouton' }, 'Publier');
  const formulaire = h('form', { novalidate: true, class: 'carte', onsubmit: (e) => {
    e.preventDefault();
    if (montrerErreurs(formulaire, p.titre.trim() ? {} : { 'publier-titre': 'Donne un titre.' })) return;
    occuper(envoyer, async () => {
      envoyer.textContent = 'Envoi…';
      try {
        const photos = [];
        for (const x of choisies()) photos.push((x.prete ? x.image : await photoAPublier(x.image)).split(',')[1]);
        const r = await publier({ cle: a.id, sport: a.sport, titre: p.titre.trim(), texte: p.texte.trim(), jour: a.debut.slice(0, 10), stats, ...(p.trajet && p.trace && { trace: p.trace }), photos });
        projet = null;
        aller(r.deja ? `#/publication/${r.publication.id}` : '#/amis');
        message(r.deja ? 'Cette séance était déjà publiée.' : 'Publié pour tes amis.');
      } finally { envoyer.textContent = 'Publier'; }
    });
  } },
    champ('Titre', h('input', { type: 'text', maxlength: 60, value: p.titre, oninput: (e) => { p.titre = e.target.value; } }), { id: 'publier-titre' }),
    champ('Texte', h('textarea', { rows: 3, maxlength: 500, value: p.texte, oninput: (e) => { p.texte = e.target.value; } }), { id: 'publier-texte', aide: 'Facultatif' }),
    p.photos.length > 0 && h('div', { class: 'vignettes' }, p.photos.map((x) => h('button', { type: 'button', 'aria-pressed': String(x.choisie), 'aria-label': `${x.nom} : ${x.choisie ? 'sera publiée' : 'ne sera pas publiée'}`, onclick: () => {
      if (!x.choisie && choisies().length >= MAX) { message(`${MAX} photos au maximum.`); return; }
      x.choisie = !x.choisie;
      rafraichir();
    } }, h('img', { src: x.image, alt: '' })))),
    p.photos.length > 0 && h('p', { class: 'discret' }, `${choisies().length} sur ${MAX} : touche une photo pour la mettre ou l’enlever.`),
    fichier, h('label', { class: 'bouton secondaire', for: 'photos' }, 'Ajouter des photos'),
    a.sport === 'peche' && h('p', { class: 'avertissement' }, 'Ton spot n’est jamais envoyé. Vérifie quand même le fond des photos : un pont ou un clocher peut le trahir.'),
    a.trace?.length > 0 && (p.trace
      ? [segments('Trajet', [['non', 'Sans le trajet'], ['oui', 'Avec le trajet']], p.trajet ? 'oui' : 'non', (v) => { p.trajet = v === 'oui'; rafraichir(); }), zone,
        p.trajet && h('p', { class: 'discret' }, 'Voilà ce que tes amis verront. Le début et la fin sont coupés pour cacher ton adresse.')]
      : h('p', { class: 'discret' }, 'Ce trajet est trop court pour être montré sans dévoiler ton point de départ.')),
    h('h3', {}, 'Les chiffres publiés'), chiffresPublies(stats, 9, a.sport), detailsPublies(stats),
    h('p', { class: 'discret' }, 'Seuls tes amis voient tes publications. Tes notes et ton poids restent sur ton téléphone.'),
    envoyer);
  return { titre: 'Publier', retour: `#/activite/${encodeURIComponent(id)}`, contenu: formulaire };
}
