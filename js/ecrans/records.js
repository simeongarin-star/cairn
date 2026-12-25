// « Mes records » : tous les sports sur une page, avec les dates, et une image à partager.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { jeton } from '../interface/seance.js';
import { dateCourte } from '../interface/textes.js';
import { etat } from '../donnees/magasin.js';
import { tousLesRecords, estRecent } from '../logique/records.js';
import { afficherValeur } from '../logique/profil.js';
import { chronoCourt } from '../logique/kilometres.js';
import { texteSerie } from '../logique/muscu.js';
import { nombre, vitesse } from '../logique/nombres.js';
import { jourLocal } from '../logique/dates.js';
import { atelier } from './story.js';

const ECRIRE = {
  stat: (r) => afficherValeur(r.stat, r.valeur), km: (r) => `${nombre(r.valeur, 1)} km`, m: (r) => `${nombre(r.valeur)} m`, chrono: (r) => chronoCourt(r.valeur), vitesse: (r) => vitesse(r.valeur, r.sport),
  pct: (r) => `${nombre(r.valeur)} %`, n: (r) => nombre(r.valeur), serie: (r) => texteSerie(r.exo, r.serie), cm: (r) => `${nombre(r.valeur, 1)} cm`, kg: (r) => `${nombre(r.valeur, 2)} kg`,
};
const ecrireRecord = (r) => ECRIRE[r.unite](r);
const adresse = (r) => (r.unite === 'stat' ? `#/stat/${r.stat.id}` : r.unite === 'serie' ? `#/exercice/${encodeURIComponent(r.exo.id)}` : `#/activite/${encodeURIComponent(r.activite)}`);
const LONGUEUR = 6; // au-delà, le reste se déplie
export const lienRecords = () => h('a', { class: 'carte identite', href: '#/records' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, 'Mes records'), h('span', { class: 'discret' }, 'Tous tes sports, avec les dates')), icone('droite'));

let choisis = null; // les records à mettre sur l'image
export function ecranRecords({ rafraichir }) {
  const jour = jourLocal(), groupes = tousLesRecords(etat), tous = groupes.flatMap((g) => g.lignes.map((r) => ({ ...r, groupe: g })));
  if (!tous.length) return { titre: 'Mes records', retour: '#/profil', contenu: h('section', { class: 'carte vide' }, h('h2', {}, 'Rien à battre pour l’instant'), h('p', {}, 'Note une séance ou fais un test : ton premier record est là tout de suite.'), h('a', { class: 'bouton', href: '#/sports' }, 'Choisir mon sport')) };
  const ligne = (r) => h('li', {}, h('a', { class: 'ligne', href: adresse(r) }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, r.nom), h('span', { class: 'discret' }, dateCourte(r.jour), estRecent(r.jour, jour) && [' · ', h('span', { class: 'nouveau' }, 'récent')])), h('span', { class: 'valeur fort' }, ecrireRecord(r)), icone('droite')));
  return { titre: 'Mes records', retour: '#/profil', contenu: [
    groupes.map((g) => h('section', { class: 'carte' }, h('div', { class: 'identite' }, g.sport && jeton(g.sport), h('h2', { class: 'pousse' }, g.nom)),
      h('ul', { class: 'liste' }, g.lignes.slice(0, LONGUEUR).map(ligne)),
      g.lignes.length > LONGUEUR && h('details', {}, h('summary', { class: 'lien au-bord' }, `Voir les ${g.lignes.length - LONGUEUR} autres`), h('ul', { class: 'liste' }, g.lignes.slice(LONGUEUR).map(ligne))))),
    image(tous, rafraichir)] };
}
function image(tous, rafraichir) {
  const existe = (cle) => tous.some((r) => r.cle === cle);
  if (!choisis) return h('button', { type: 'button', class: 'bouton secondaire', id: 'image-records', onclick: () => { choisis = [...tous].sort((a, b) => b.jour.localeCompare(a.jour)).slice(0, 3).map((r) => r.cle); rafraichir(); } }, 'En faire une image à partager');
  choisis = choisis.filter(existe);
  const pris = choisis.map((cle) => tous.find((r) => r.cle === cle));
  const basculer = (cle) => { choisis = choisis.includes(cle) ? choisis.filter((x) => x !== cle) : [...choisis, cle].slice(-3); rafraichir(); };
  let vue = null;
  if (pris.length) {
    vue = atelier('cairn-records.jpg', `Mes records à partager : ${pris.map((r) => r.nom).join(', ')}`, pris[0].groupe.sport ?? 'basket', () => ({ titre: pris.length > 1 ? 'Mes records' : 'Mon record', date: 'Records personnels', chiffres: pris.map((r) => [r.nom, ecrireRecord(r)]) }));
    vue.dessiner();
  }
  return h('section', { class: 'carte', id: 'atelier-records' }, h('h2', {}, 'Mon image'), h('p', { class: 'discret' }, 'Choisis 3 records au plus. Le premier est écrit en grand. Ni ton nom, ni tes lieux, ni les dates ne sont dessus.'),
    h('div', { class: 'puces-noms' }, tous.map((r) => h('button', { type: 'button', class: 'puce', id: `record-${r.cle.replace(/[^\w-]/g, '_')}`, 'aria-pressed': String(choisis.includes(r.cle)), onclick: () => basculer(r.cle) }, r.nom === r.groupe.nom || ['tests', 'basket', 'muscu', 'peche'].includes(r.groupe.id) ? r.nom : `${r.groupe.nom} : ${r.nom[0].toLowerCase()}${r.nom.slice(1)}`))),
    vue ? [vue.toile, vue.boutons] : h('p', {}, 'Choisis au moins un record.'),
    h('button', { type: 'button', class: 'lien', onclick: () => { choisis = null; rafraichir(); } }, 'Fermer'));
}
