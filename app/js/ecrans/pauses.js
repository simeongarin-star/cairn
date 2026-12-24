// Semaines de pause (blessure, examens, vacances…) : elles ne comptent ni dans la régularité, ni contre l'objectif.
import { h } from '../interface/dom.js';
import { essayer } from '../interface/message.js';
import { jourCourt } from '../interface/textes.js';
import { etat, enregistrerProfil } from '../donnees/magasin.js';
import { ajouterJours, debutSemaine, jourLocal } from '../logique/dates.js';

export const pauses = () => etat.profil?.pauses ?? []; // les lundis des semaines de pause
export const enPause = (jour) => pauses().includes(debutSemaine(jour));
export function boutonPause(jour, nom) {
  const lundi = debutSemaine(jour), oui = enPause(jour);
  return h('button', { type: 'button', id: `pause-${lundi}`, class: 'bascule', role: 'switch', 'aria-checked': String(oui),
    onclick: () => essayer(() => enregistrerProfil({ pauses: oui ? pauses().filter((x) => x !== lundi) : [...pauses(), lundi].sort() })) },
  h('span', {}, nom), h('span', { class: 'fort' }, oui ? 'Oui' : 'Non'));
}
export function cartePauses() {
  const lundi = debutSemaine(jourLocal());
  return h('section', { class: 'carte' }, h('h2', {}, 'Semaines de pause'),
    h('p', { class: 'discret' }, 'Une blessure, des examens, pas dispo ? Mets la semaine en pause : elle ne fait pas baisser ton rang.'),
    [0, 1, 2, 3].map((n) => { const l = ajouterJours(lundi, -7 * n); return boutonPause(l, n ? `Semaine du ${jourCourt(l)}` : 'Cette semaine'); }));
}
