import { h } from '../interface/dom.js';
import { barre } from '../interface/jauge.js';
import { icone } from '../interface/icones.js';
import { champ, saisieNombre, montrerErreurs } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { etat, enregistrerProfil, nouvelId } from '../donnees/magasin.js';
import { ATHLETES, METRIQUES } from '../config/athletes.js';
import { mesChiffres, comparer } from '../logique/modeles.js';
import { calculerProfil } from '../logique/profil.js';
import { jourLocal } from '../logique/dates.js';
import { lireNombre, nombre } from '../logique/nombres.js';

const tous = () => [...(etat.profil?.athletes ?? []), ...ATHLETES];
const suivis = () => (etat.profil?.modeles ?? []).map((id) => tous().find((a) => a.id === id)).filter(Boolean);
const avecUnite = (m, v) => `${nombre(v, m.decimales)} ${m.unite}`;
let ajout = false;

export function carteModeles(stats) { // le résumé affiché sur le profil
  const liste = suivis(), moi = mesChiffres(etat.activites, stats);
  return h('section', { class: 'carte' }, h('h2', {}, 'Mes modèles'),
    !liste.length && h('p', { class: 'discret' }, 'Choisis des athlètes qui t’inspirent et avance vers leurs chiffres, un palier à la fois.'),
    h('ul', { class: 'liste' }, liste.map((a) => {
      const prochain = comparer(a.chiffres, moi).find((c) => c.palier !== null);
      return h('li', {}, h('a', { class: 'ligne', href: '#/modeles' }, h('span', { class: 'pousse' }, h('span', { class: 'fort' }, a.nom),
        h('span', { class: 'discret bloc' }, prochain ? `${prochain.metrique.nom} : prochain palier ${avecUnite(prochain.metrique, prochain.palier)}` : 'Note des séances pour te comparer.')), icone('droite')));
    })),
    h('a', { class: 'bouton secondaire', href: '#/modeles' }, liste.length ? 'Voir mes modèles' : 'Choisir mes modèles'));
}

export function ecranModeles({ rafraichir }) {
  if (!etat.profil) return null;
  const moi = mesChiffres(etat.activites, calculerProfil(etat, jourLocal()).stats);
  const choisis = suivis(), ids = new Set(choisis.map((a) => a.id));
  const basculer = (a, suivre) => essayer(async () => {
    const avant = etat.profil.modeles ?? [];
    await enregistrerProfil({ modeles: suivre ? [...avant, a.id] : avant.filter((x) => x !== a.id) });
    if (!suivre) message(`${a.nom} retiré de tes modèles.`, 'Annuler', () => enregistrerProfil({ modeles: avant }));
  });
  const autres = tous().filter((a) => !ids.has(a.id));

  return { titre: 'Mes modèles', retour: '#/profil', contenu: [
    h('p', { class: 'discret' }, 'Ce sont des pros, à leur meilleur niveau et souvent en match. Sers-t’en comme direction : ce qui compte, c’est ton prochain palier.'),
    choisis.map((a) => h('section', { class: 'carte' },
      h('div', {}, h('h2', {}, a.nom), h('p', { class: 'discret' }, a.quoi ?? 'Ajouté par toi')),
      comparer(a.chiffres, moi).map((c) => h('div', { class: 'comparaison' },
        h('p', {}, h('span', {}, c.metrique.nom), h('span', { class: 'fort valeur' }, avecUnite(c.metrique, c.cible))),
        barre(c.part, `${c.metrique.nom}, par rapport à ${a.nom}`),
        h('p', { class: 'discret' }, c.valeur === null ? c.metrique.comment
          : c.atteint ? `Toi : ${avecUnite(c.metrique, c.valeur)}. Tu y es !`
            : `Toi : ${avecUnite(c.metrique, c.valeur)}. Prochain palier : ${avecUnite(c.metrique, c.palier)}`))),
      a.exemple && h('p', {}, h('span', { class: 'fort' }, 'À prendre en exemple : '), a.exemple),
      a.idee && h('p', {}, h('span', { class: 'fort' }, 'Idée de séance : '), a.idee),
      a.source && h('p', { class: 'discret' }, `Source des chiffres : ${a.source}`),
      h('button', { type: 'button', class: 'lien', onclick: () => basculer(a, false) }, 'Ne plus suivre'))),
    h('section', { class: 'carte' }, h('h2', {}, choisis.length ? 'Suivre un autre athlète' : 'Choisis tes modèles'),
      h('ul', { class: 'liste' }, autres.map((a) => h('li', { class: 'ligne' },
        h('span', { class: 'pousse' }, h('span', { class: 'fort' }, a.nom), h('span', { class: 'discret bloc' }, [a.sport, a.quoi ?? 'Ajouté par toi'].filter(Boolean).join(' · '))),
        h('button', { type: 'button', class: 'lien', 'aria-label': `Suivre ${a.nom}`, onclick: () => basculer(a, true) }, 'Suivre')))),
      ajout ? formulaireAthlete(rafraichir) : h('button', { type: 'button', class: 'bouton secondaire', onclick: () => { ajout = true; rafraichir(); } }, 'Ajouter un athlète')),
  ] };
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
      ajout = false;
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
