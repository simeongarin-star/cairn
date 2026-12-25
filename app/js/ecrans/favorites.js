// Refaire une séance de muscu : la même liste d'exercices, avec les poids proposés pour aujourd'hui.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { champ, montrerErreurs } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { etat, enregistrerProfil, nouvelId } from '../donnees/magasin.js';
import { exerciceParId, memeListe, exercicesDe } from '../logique/muscu.js';
import { nouvelleSeance } from './fin-seance.js';

const favorites = () => etat.profil?.favorites ?? [];
const MAX = 20;
export const refaire = (exercices, aller) => essayer(async () => {
  if (etat.brouillons.muscu) { message('Termine ou abandonne d’abord ta séance en cours.', 'L’ouvrir', () => aller('#/seance')); return; }
  await nouvelleSeance('muscu', { exercices: exercices.map((exo) => ({ exo, series: [] })), actif: 0 });
  aller('#/seance');
});
export const boutonRefaire = (a, aller, classe = 'bouton') => h('button', { type: 'button', class: classe, 'aria-label': 'Refaire cette séance', onclick: () => refaire(exercicesDe(a), aller) }, classe === 'bouton' ? [icone('jouer'), 'Refaire cette séance'] : 'Refaire');

export function carteFavorites(aller) {
  if (!favorites().length) return null;
  const retirer = (f) => essayer(async () => {
    const avant = favorites();
    await enregistrerProfil({ favorites: avant.filter((x) => x.id !== f.id) });
    message('Séance retirée des favorites.', 'Annuler', () => enregistrerProfil({ favorites: avant }));
  });
  return h('section', { class: 'carte' }, h('h2', {}, 'Mes séances favorites'), h('ul', { class: 'liste' }, favorites().map((f) => h('li', { class: 'ligne' },
    h('button', { type: 'button', class: 'rond jouer-favorite', 'aria-label': `Lancer : ${f.nom}`, onclick: () => refaire(f.exercices, aller) }, icone('jouer')),
    h('div', { class: 'pousse' }, h('span', { class: 'fort bloc' }, f.nom), h('span', { class: 'discret' }, f.exercices.map((id) => exerciceParId(id, etat.profil?.exercices).nom).join(', '))),
    h('button', { type: 'button', class: 'lien au-bord', 'aria-label': `Retirer ${f.nom} des favorites`, onclick: () => retirer(f) }, 'Retirer')))));
}

// Sur la page d'une séance : la garder sous un nom, une seule fois par liste d'exercices.
export function garderFavorite(a) {
  const exercices = exercicesDe(a), deja = favorites().find((f) => memeListe(f.exercices, exercices));
  if (!exercices.length) return null;
  if (deja) return h('p', { class: 'discret' }, `Dans tes favorites : « ${deja.nom} ».`);
  const formulaire = h('form', { novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const nom = new FormData(formulaire).get('nom-favorite').trim();
    if (montrerErreurs(formulaire, !nom ? { 'nom-favorite': 'Donne-lui un nom.' } : favorites().length >= MAX ? { 'nom-favorite': `${MAX} favorites au maximum. Retires-en une d’abord.` } : {})) return;
    essayer(async () => { await enregistrerProfil({ favorites: [...favorites(), { id: nouvelId(), nom, exercices }] }); message('Tu la retrouves dans Muscu.'); });
  } }, h('div', {}, champ('Son nom', h('input', { type: 'text', maxlength: 40, autocomplete: 'off', placeholder: 'Haut du corps' }), { id: 'nom-favorite' }), h('button', { class: 'bouton secondaire' }, 'Garder')));
  return h('details', {}, h('summary', { class: 'lien au-bord' }, 'Garder dans mes favorites'), formulaire);
}
