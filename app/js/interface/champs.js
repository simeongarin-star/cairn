import { h } from './dom.js';
import { icone } from './icones.js';

// Un champ = une étiquette + une saisie + la place pour un message d'erreur.
export function champ(etiquette, saisie, { id, aide } = {}) {
  saisie.id = id;
  saisie.name = id;
  saisie.setAttribute('aria-describedby', `${id}-info`);
  return h('div', { class: 'champ' },
    h('label', { for: id }, etiquette), saisie,
    h('p', { class: 'champ-info', id: `${id}-info`, 'data-aide': aide ?? '' }, aide ?? ''));
}
// inputmode ouvre le clavier numérique sans bloquer la virgule française.
export const saisieNombre = (valeur, plus = {}) => h('input', {
  type: 'text', inputmode: 'decimal', autocomplete: 'off', maxlength: 8,
  value: valeur === null || valeur === undefined ? '' : String(valeur).replace('.', ','), ...plus,
});
export const choix = (options, valeur, plus = {}) => h('select', { ...plus, value: valeur ?? '' },
  options.map(([v, nom]) => h('option', { value: v }, nom)));

export function montrerErreurs(formulaire, erreurs) {
  let premier = null;
  for (const info of formulaire.querySelectorAll('.champ-info')) {
    const id = info.id.replace(/-info$/, '');
    const saisie = formulaire.querySelector(`#${id}`);
    const erreur = erreurs[id];
    info.textContent = erreur ?? info.dataset.aide;
    info.classList.toggle('erreur', Boolean(erreur));
    saisie.setAttribute('aria-invalid', String(Boolean(erreur)));
    if (erreur) premier ??= saisie;
  }
  premier?.focus();
  return premier !== null;
}

// Un sport se choisit par son dessin. Ce sont de vrais boutons radio : clavier et formulaires marchent tout seuls.
export const choixSport = (options, actif, surChoix, nom = 'sport') => h('div', { class: 'choix-sports', role: 'radiogroup', 'aria-label': 'Sport' }, options.map(([id, texte]) => h('div', { 'data-sport': id },
  h('input', { type: 'radio', name: nom, id: `${nom}-${id}`, value: id, checked: id === actif, onchange: () => surChoix(id) }), h('label', { for: `${nom}-${id}` }, icone(id), texte === 'Randonnée' ? 'Rando' : texte))));

// Boutons collés, un seul actif (semaine/mois, clair/sombre…).
export const segments = (nom, options, actif, surChoix) => h('div', { class: 'segments', role: 'group', 'aria-label': nom },
  options.map(([v, texte]) => h('button', {
    type: 'button', id: `seg-${nom.replace(/\W+/g, '-')}-${v}`, 'aria-pressed': String(v === actif), onclick: () => surChoix(v),
  }, texte)));
