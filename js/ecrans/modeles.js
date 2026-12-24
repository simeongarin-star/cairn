import { h } from '../interface/dom.js';
import { barre } from '../interface/jauge.js';
import { icone } from '../interface/icones.js';
import { champ, saisieNombre, montrerErreurs, segments } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { pluriel } from '../interface/textes.js';
import { etat, enregistrerProfil, nouvelId } from '../donnees/magasin.js';
import { ATHLETES, METRIQUES, GENRES, FAMILLES } from '../config/athletes.js';
import { mesChiffres, comparer, filtrerAthletes } from '../logique/modeles.js';
import { calculerProfil } from '../logique/profil.js';
import { jourLocal } from '../logique/dates.js';
import { lireNombre, nombre } from '../logique/nombres.js';

const tous = () => [...(etat.profil?.athletes ?? []), ...ATHLETES];
const suivis = () => (etat.profil?.modeles ?? []).map((id) => tous().find((a) => a.id === id)).filter(Boolean);
const avecUnite = (m, v) => `${nombre(v, m.decimales)} ${m.unite}`;
const enBref = (a) => (a.sport === 'Basket' && a.chiffres.points ? [avecUnite(METRIQUES.points, a.chiffres.points), a.chiffres.pct3 && `${avecUnite(METRIQUES.pct3, a.chiffres.pct3)} à 3 points`] : Object.entries(a.chiffres).slice(0, 2).map(([id, v]) => avecUnite(METRIQUES[id], v))).filter(Boolean).join(' · ');
const PAR_PAGE = 20;
let ajout = false;
const vue = { onglet: null, texte: '', genre: '', famille: '', combien: PAR_PAGE };

export function carteModeles(stats) { // le résumé affiché sur le profil
  const liste = suivis(), moi = mesChiffres(etat.activites, stats);
  return h('section', { class: 'carte' }, h('h2', {}, 'Mes idoles'),
    !liste.length && h('p', { class: 'discret' }, 'Vince Carter, Jordan, Curry… Choisis-en autant que tu veux et avance vers leurs chiffres, un palier à la fois.'),
    h('ul', { class: 'liste' }, liste.slice(0, 3).map((a) => {
      const prochain = comparer(a.chiffres, moi).find((c) => c.palier !== null);
      return h('li', {}, h('a', { class: 'ligne', href: '#/modeles', onclick: () => { vue.onglet = 'miennes'; } }, h('span', { class: 'pousse' }, h('span', { class: 'fort' }, a.nom),
        h('span', { class: 'discret bloc' }, prochain ? `${prochain.metrique.nom} : prochain palier ${avecUnite(prochain.metrique, prochain.palier)}` : enBref(a))), icone('droite')));
    })),
    h('a', { class: 'bouton secondaire', href: '#/modeles', onclick: () => { vue.onglet = liste.length ? 'miennes' : 'trouver'; } }, liste.length > 3 ? `Voir mes ${liste.length} idoles` : liste.length ? 'Voir mes idoles' : 'Choisir mes idoles'));
}

export function ecranModeles({ rafraichir }) {
  if (!etat.profil) return null;
  const choisis = suivis(), onglet = (vue.onglet ??= choisis.length ? 'miennes' : 'trouver'); // reste sur « En trouver » après un premier choix
  const basculer = (a, suivre) => essayer(async () => {
    const avant = etat.profil.modeles ?? [];
    await enregistrerProfil({ modeles: suivre ? [...new Set([...avant, a.id])] : avant.filter((x) => x !== a.id) });
    if (!suivre) message(`${a.nom} : retrait de tes idoles.`, 'Annuler', () => enregistrerProfil({ modeles: avant }));
  });
  return { titre: 'Mes idoles', retour: '#/profil', contenu: [
    segments('Idoles', [['miennes', choisis.length ? `Les miennes (${choisis.length})` : 'Les miennes'], ['trouver', 'En trouver']], onglet, (x) => { vue.onglet = x; rafraichir(); }),
    onglet === 'miennes' ? miennes(choisis, basculer, () => { vue.onglet = 'trouver'; rafraichir(); }) : trouver(new Set(choisis.map((a) => a.id)), basculer, rafraichir)] };
}

function miennes(choisis, basculer, chercher) {
  if (!choisis.length) return h('section', { class: 'carte' }, h('h2', {}, 'Personne pour l’instant'), h('p', {}, 'Choisis une ou plusieurs idoles : leurs chiffres se comparent aux tiens.'), h('button', { type: 'button', class: 'bouton', onclick: chercher }, 'Trouver une idole'));
  const c = calculerProfil(etat, jourLocal()), moi = mesChiffres(etat.activites, [...c.stats, ...c.plus]);
  return [h('p', { class: 'discret' }, 'Ce sont des pros, à leur meilleur niveau et souvent en match. Sers-t’en comme direction : ce qui compte, c’est ton prochain palier.'),
    choisis.map((a, i) => h('details', { class: 'carte consignes', open: i === 0 }, h('summary', {}, a.nom),
      h('p', { class: 'discret' }, a.quoi ?? 'Fiche ajoutée par toi'),
      comparer(a.chiffres, moi).map((c) => h('div', { class: 'comparaison' },
        h('p', {}, h('span', {}, c.metrique.nom), h('span', { class: 'fort valeur' }, avecUnite(c.metrique, c.cible))),
        barre(c.part, `${c.metrique.nom}, par rapport à ${a.nom}`),
        h('p', { class: 'discret' }, c.valeur === null ? c.metrique.comment
          : c.atteint ? `Toi : ${avecUnite(c.metrique, c.valeur)}. Tu y es !`
            : `Toi : ${avecUnite(c.metrique, c.valeur)}. Prochain palier : ${avecUnite(c.metrique, c.palier)}`))),
      a.exemple && h('p', {}, h('span', { class: 'fort' }, 'À prendre en exemple : '), a.exemple),
      a.idee && h('p', {}, h('span', { class: 'fort' }, 'Idée de séance : '), a.idee),
      a.source && h('p', { class: 'discret' }, `Source des chiffres : ${a.source}`),
      h('button', { type: 'button', class: 'lien', onclick: () => basculer(a, false) }, 'Ne plus suivre')))];
}

function trouver(ids, basculer, rafraichir) {
  const compte = h('p', { class: 'discret', role: 'status' }), liste = h('ul', { class: 'liste' }), suite = h('button', { type: 'button', class: 'bouton secondaire', onclick: () => { vue.combien += PAR_PAGE; dessiner(); } }, 'En voir plus');
  // Redessine seulement la liste : le clavier reste ouvert pendant qu'on tape.
  const dessiner = () => {
    const l = filtrerAthletes(tous(), vue);
    compte.textContent = l.length ? pluriel(l.length, 'nom') : 'Personne avec ces filtres. Tu peux ajouter une fiche toi-même, plus bas.';
    liste.replaceChildren(...l.slice(0, vue.combien).map((a) => { const suivi = ids.has(a.id);
      return h('li', { class: 'ligne' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, a.nom), h('span', { class: 'discret' }, enBref(a))),
        h('button', { type: 'button', class: 'puce', id: `suivre-${a.id}`, 'aria-pressed': String(suivi), 'aria-label': `Suivre ${a.nom}`, onclick: () => basculer(a, !suivi) }, suivi ? 'Suivi' : 'Suivre')); }));
    suite.hidden = l.length <= vue.combien;
  };
  const choisir = (cle) => (v) => { vue[cle] = v; vue.combien = PAR_PAGE; rafraichir(); };
  dessiner();
  return [h('input', { type: 'search', id: 'chercher-idole', placeholder: 'Chercher un nom', 'aria-label': 'Chercher un nom', autocomplete: 'off', value: vue.texte, oninput: (e) => { vue.texte = e.target.value; vue.combien = PAR_PAGE; dessiner(); } }),
    segments('Genre', GENRES, vue.genre, choisir('genre')),
    h('div', { class: 'puces-noms', role: 'group', 'aria-label': 'Style de jeu' }, FAMILLES.map(([id, nom]) => h('button', { type: 'button', class: 'puce', id: `famille-${id}`, 'aria-pressed': String(vue.famille === id), onclick: () => choisir('famille')(vue.famille === id ? '' : id) }, nom))),
    h('section', { class: 'carte' }, compte, liste, suite),
    h('section', { class: 'carte' }, h('h2', {}, 'Il manque quelqu’un ?'), ajout ? formulaireAthlete(rafraichir) : h('button', { type: 'button', class: 'bouton secondaire', onclick: () => { ajout = true; rafraichir(); } }, 'Ajouter une fiche'))];
}

function formulaireAthlete(rafraichir) {
  const formulaire = h('form', { novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire)), nom = v['athlete-nom'].trim();
    const erreurs = {}, chiffres = {};
    if (!nom) erreurs['athlete-nom'] = 'Entre son nom.';
    for (const [id, m] of Object.entries(METRIQUES)) {
      const n = lireNombre(v[`athlete-${id}`]);
      if (n === null) continue;
      if (!(n > 0 && n <= (m.unite === '%' ? 100 : 300))) erreurs[`athlete-${id}`] = 'Vérifie ce chiffre.';
      chiffres[id] = n;
    }
    if (nom && !Object.keys(chiffres).length) erreurs['athlete-nom'] = 'Remplis au moins un chiffre ci-dessous.';
    if (montrerErreurs(formulaire, erreurs)) return;
    await essayer(async () => {
      const id = nouvelId();
      ajout = false; vue.onglet = 'miennes';
      await enregistrerProfil({ athletes: [...(etat.profil.athletes ?? []), { id, nom, chiffres }], modeles: [...(etat.profil.modeles ?? []), id] });
    });
  } },
    h('div', {},
      champ('Nom', h('input', { type: 'text', maxlength: 40, autocomplete: 'off' }), { id: 'athlete-nom' }),
      h('p', { class: 'discret' }, 'Remplis seulement ce que tu veux comparer.'),
      Object.entries(METRIQUES).map(([id, m]) => champ(`${m.nom} (${m.unite})`, saisieNombre(null), { id: `athlete-${id}` })),
      h('button', { class: 'bouton' }, 'Ajouter'),
      h('button', { type: 'button', class: 'lien', onclick: () => { ajout = false; rafraichir(); } }, 'Annuler')));
  return formulaire;
}
