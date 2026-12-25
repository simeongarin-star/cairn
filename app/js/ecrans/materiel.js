// « J'ai le droit à la cuillère ? » : le matériel permis selon la catégorie et la date.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { dateCourte } from '../interface/textes.js';
import { materiel } from '../logique/peche.js';
import { jourLocal } from '../logique/dates.js';

const DIT = { oui: ['coche', 'Autorisé'], non: ['croix', 'Interdit'], presque: ['attention', 'Autorisé avec une limite'] };
// etang : les dates viennent du gestionnaire, on ne peut pas dire que c'est ouvert.
export function blocMateriel(categorie, etang = false) {
  const jour = jourLocal(), m = materiel(categorie, jour), vu = m.ferme ? materiel(categorie, m.reprise) : m;
  return h('div', { class: 'materiel' },
    etang && !m.ferme ? h('p', { class: 'etat-peche' }, icone('attention'), 'Dates d’ouverture : celles du panneau.') : h('p', { class: `etat-peche ${m.ferme ? 'ferme' : 'ouvert'}` }, icone(m.ferme ? 'croix' : 'coche'), m.ferme ? `Pêche fermée. Ouverture le ${dateCourte(m.reprise)}.` : m.brochet ? `Pêche ouverte, sauf le brochet jusqu’au ${dateCourte(m.brochet)}.` : 'Pêche ouverte aujourd’hui.'),
    h('h3', {}, m.ferme ? 'Ton matériel, à l’ouverture' : 'Ton matériel aujourd’hui'),
    h('ul', { class: 'liste' }, vu.liste.map(([nom, verdict, texte]) => h('li', { class: 'ligne' },
      h('span', { class: `verdict ${verdict}`, role: 'img', 'aria-label': DIT[verdict][1] }, icone(DIT[verdict][0])),
      h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, nom), h('span', { class: 'discret' }, texte || DIT[verdict][1]))))),
    h('p', { class: 'discret' }, `${vu.lignes === 1 ? '1 canne' : `${vu.lignes} cannes`} au plus, avec 2 hameçons ou 3 mouches par ligne. Règles nationales : ton département peut être plus strict.`));
}
