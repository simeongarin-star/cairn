// L'objectif en kilomètres du mois : sur la page du sport pour le choisir, sur l'accueil et dans le suivi pour le voir avancer.
import { h } from '../interface/dom.js';
import { champ, saisieNombre, montrerErreurs } from '../interface/champs.js';
import { barre } from '../interface/jauge.js';
import { icone } from '../interface/icones.js';
import { jeton } from '../interface/seance.js';
import { essayer, message } from '../interface/message.js';
import { pluriel } from '../interface/textes.js';
import { etat, enregistrerProfil } from '../donnees/magasin.js';
import { erreurKm, kmConseilles, lireKm } from '../logique/objectif-km.js';
import { jourLocal } from '../logique/dates.js';
import { lireNombre, nombre } from '../logique/nombres.js';
import { sportParId } from '../config/sports.js';

const miens = () => etat.profil?.kmMois ?? {};
const changer = (kmMois) => enregistrerProfil({ kmMois });
const km = (v) => `${nombre(v, v < 10 ? 1 : 0)} km`;
function phrase(l) {
  if (l.etat === 'atteint') return 'Objectif atteint ce mois-ci. Bravo !';
  const reste = `Encore ${km(l.manque)}, et ${pluriel(l.reste, 'jour')} pour le faire.`;
  return { avance: `${reste} Tu es en avance.`, bon: `${reste} Tu es dans les temps.`, retard: `${reste} Pas grave si tu n’y arrives pas : n’en fais pas trop d’un coup.` }[l.etat];
}
export function carteKm(sport) {
  if (!etat.profil) return null;
  const but = miens()[sport], jour = jourLocal();
  if (but) {
    const l = lireKm(but, etat.activites, sport, jour);
    return h('section', { class: 'carte', id: 'objectif-km' }, h('div', { class: 'entre' }, h('h2', {}, 'Mon objectif du mois'), h('span', { class: 'fort' }, `${nombre(l.faits, l.faits < 10 ? 1 : 0)} sur ${km(but)}`)),
      barre(l.part, 'Objectif du mois'), h('p', {}, phrase(l)), h('p', { class: 'discret' }, 'Il recommence à zéro chaque mois.'),
      h('button', { type: 'button', class: 'lien au-bord', onclick: () => essayer(async () => { const avant = miens(), { [sport]: _, ...reste } = avant; await changer(reste); message('Objectif retiré.', 'Annuler', () => changer(avant)); }) }, 'Changer ou retirer'));
  }
  const conseil = kmConseilles(etat.activites, sport, jour), avis = h('p', { class: 'avertissement', role: 'status', hidden: true }), bouton = h('button', { class: 'bouton secondaire' }, 'Me donner cet objectif');
  let prevenu = null;
  const formulaire = h('form', { class: 'pile', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const v = lireNombre(new FormData(formulaire).get('km-mois')), erreur = erreurKm(sport, v);
    if (montrerErreurs(formulaire, erreur ? { 'km-mois': erreur } : {})) return;
    if (v > conseil && prevenu !== v) { prevenu = v; avis.hidden = false; avis.textContent = `C’est beaucoup plus que d’habitude. Pour tes tendons, reste sous ${conseil} km ce mois-ci. Tu peux quand même le garder.`; bouton.textContent = 'Le garder quand même'; return; }
    essayer(async () => { await changer({ ...miens(), [sport]: v }); message('C’est ton objectif. Il est aussi sur ton accueil.'); });
  } }, champ('Kilomètres par mois', saisieNombre(null, { placeholder: String(conseil) }), { id: 'km-mois', aide: `Conseillé pour toi : ${conseil} km au plus.` }), avis, bouton);
  return h('details', { class: 'carte consignes', id: 'objectif-km' }, h('summary', {}, 'Me donner un objectif en km'), formulaire);
}
// En résumé, tous sports confondus.
export function cartesKm() {
  const l = Object.entries(miens());
  return l.length > 0 && h('section', { class: 'carte serree' }, h('h2', {}, l.length > 1 ? 'Mes objectifs du mois' : 'Mon objectif du mois'), h('ul', { class: 'liste' }, l.map(([sport, but]) => { const x = lireKm(but, etat.activites, sport, jourLocal());
    return h('li', {}, h('a', { class: 'ligne', href: `#/sport/${sport}` }, jeton(sport), h('span', { class: 'pousse pile' }, h('span', { class: 'entre' }, h('span', { class: 'fort' }, sportParId(sport).nom), h('span', { class: 'valeur' }, `${nombre(x.faits, x.faits < 10 ? 1 : 0)} sur ${km(but)}`)), barre(x.part, `${sportParId(sport).nom} : objectif du mois`)), icone('droite'))); })));
}
