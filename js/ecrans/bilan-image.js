// Le bilan d'un mois ou d'une année, en image à partager. Aucun lieu, aucun nom : seulement des totaux.
import { h } from '../interface/dom.js';
import { champ } from '../interface/champs.js';
import { nomPeriode } from '../interface/textes.js';
import { etat } from '../donnees/magasin.js';
import { bilan } from '../logique/journal.js';
import { periode, jourLocal, jourValide } from '../logique/dates.js';
import { duree, nombre } from '../logique/nombres.js';
import { atelier } from './story.js';

export const lienBilanImage = (type, p) => h('a', { class: 'bouton secondaire', href: `#/bilan/${type}~${p.debut}` }, 'En faire une image à partager');
let projet = null;

export function ecranBilanImage({ id }) {
  const [type, jour] = id.split('~');
  if (!['mois', 'annee'].includes(type) || !jourValide(jour) || jour > jourLocal()) return null;
  const p = periode(type, jour), b = bilan(etat.activites, p), nom = nomPeriode(type, p);
  if (!b.nombre) return null;
  if (projet?.id !== id) projet = { id, titre: type === 'mois' ? 'Mon mois de sport' : 'Mon année de sport' };
  const max = b.parSport[0]?.duree || 1;
  const { toile, boutons, dessiner } = atelier(`cairn-bilan-${p.debut.slice(0, type === 'mois' ? 7 : 4)}.jpg`, `Bilan à partager : ${nom}`, b.parSport[0]?.sport.id, () => ({
    titre: projet.titre.trim() || nom, date: nom,
    chiffres: [[b.nombre > 1 ? 'Séances' : 'Séance', nombre(b.nombre)], ['Temps', duree(b.duree)], b.distance >= 1 ? ['Distance', `${nombre(b.distance)} km`] : ['Jours actifs', nombre(b.joursActifs)]],
    barres: b.parSport.slice(0, 4).map((x) => [x.sport.nom, x.duree / max, duree(x.duree)]),
  }));
  dessiner();
  return { titre: 'Bilan en image', retour: '#/journal', contenu: [toile, boutons,
    h('section', { class: 'carte' }, champ('Titre', h('input', { type: 'text', maxlength: 40, autocomplete: 'off', value: projet.titre, oninput: (e) => { projet.titre = e.target.value; dessiner(); } }), { id: 'bilan-titre' }),
      h('p', { class: 'discret' }, `${nombre(b.joursActifs)} ${b.joursActifs > 1 ? 'jours actifs' : 'jour actif'} sur cette période. L’image ne montre ni ton nom, ni tes lieux, ni tes notes.`))] };
}
