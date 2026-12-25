// « Préparer une grande sortie » : dis la distance et la date, l'appli place les sorties qui y mènent.
import { h } from '../interface/dom.js';
import { champ, choixSport } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { dateLongue, jourCourt, pluriel } from '../interface/textes.js';
import { etat, changerSeances } from '../donnees/magasin.js';
import { GRANDE, RYTHME } from '../config/grande-sortie.js';
import { SPORTS } from '../config/sports.js';
import { preparerGrande } from '../logique/grande-sortie.js';
import { estFaite } from '../logique/programme.js';
import { ajouterJours, jourLocal, jourValide } from '../logique/dates.js';
import { duree, nombre } from '../logique/nombres.js';
import { carteSac } from './sac.js';
import { hh } from './quand.js';

const vue = { sport: 'velo', km: GRANDE.velo.cible, date: null };
const quand = (d) => { const t = dateLongue(d); return `${t[0].toLowerCase()}${t.slice(1)}`; };

export function ecranGrandeSortie({ aller, rafraichir }) {
  const jour = jourLocal(), g = GRANDE[vue.sport], choisir = (x) => { Object.assign(vue, x); rafraichir(); };
  if (!vue.date || vue.date <= jour) vue.date = ajouterJours(jour, 56);
  const p = preparerGrande(vue, { activites: etat.activites, seances: etat.seances, emploi: etat.profil?.emploi ?? [], vacances: etat.profil?.vacances ?? [] }, jour);
  const actuelles = etat.seances.filter((s) => s.grande).sort((a, b) => a.date.localeCompare(b.date)), futures = actuelles.filter((s) => s.date >= jour && !estFaite(s, etat.activites)), derniere = futures.at(-1);
  const etiquette = h('span', { class: 'fort' }, `${vue.km} km`), max = Math.max(...p.sorties.map((s) => s.km)), jourJ = p.sorties.at(-1);
  const poser = () => essayer(async () => {
    const annuler = await changerSeances([...futures, ...p.retirees], p.sorties.map(({ km, ...s }) => s));
    aller('#/planning'); message(`${pluriel(p.sorties.length, 'sortie')} au planning.`, 'Annuler', annuler, 12);
  });
  return { titre: 'Grande sortie', retour: '#/planning', sport: vue.sport, contenu: [
    futures.length > 0 && h('section', { class: 'carte', id: 'grande-en-cours' }, h('h2', {}, derniere.titre), h('p', {}, `C’est ${quand(derniere.date)}. ${pluriel(actuelles.filter((s) => estFaite(s, etat.activites)).length, 'sortie')} de faite sur ${actuelles.length}.`.replace(/(\d+ sorties) de faite/, '$1 de faites')),
      futures.length > 1 && h('p', { class: 'discret' }, `La prochaine : ${futures[0].titre.replace('Sortie longue : ', '')}, ${quand(futures[0].date)}.`),
      h('a', { class: 'bouton secondaire', href: `#/prevue/${encodeURIComponent(futures[0].id)}` }, 'Voir la prochaine'),
      h('button', { type: 'button', class: 'lien', onclick: () => essayer(async () => { const annuler = await changerSeances(futures, []); message('Préparation retirée du planning.', 'Annuler', annuler, 12); }) }, 'Tout retirer du planning')),
    h('section', { class: 'carte' }, h('h2', {}, futures.length ? 'En préparer une autre' : 'Ta grande sortie'),
      choixSport(['velo', 'rando', 'marche', 'course'].map((id) => [id, SPORTS.find((s) => s.id === id).nom]), vue.sport, (sport) => choisir({ sport, km: GRANDE[sport].cible })),
      h('div', {}, h('label', { for: 'km-grande', class: 'entre' }, h('span', {}, 'Distance'), etiquette),
        h('input', { type: 'range', id: 'km-grande', min: g.min, max: g.max, step: g.pas, value: vue.km, oninput: (e) => { etiquette.textContent = `${e.target.value} km`; }, onchange: (e) => choisir({ km: Number(e.target.value) }) })),
      champ('Quel jour ?', h('input', { type: 'date', value: vue.date, min: ajouterJours(jour, 1), max: ajouterJours(jour, 7 * RYTHME.semainesMax), onchange: (e) => { const d = e.target.value; if (jourValide(d) && d > jour && d <= ajouterJours(jour, 7 * RYTHME.semainesMax)) choisir({ date: d }); } }), { id: 'date-grande' }),
      h('p', { class: 'discret' }, p.base ? `Ta plus longue sortie ${g.nom} de ces 6 dernières semaines : ${nombre(p.base, 1)} km. On part de là.` : `Aucune sortie ${g.nom} notée depuis 6 semaines : on commence à ${g.depart} km.`),
      vue.sport === 'course' && h('p', { class: 'discret' }, 'Jusqu’à 15 km : c’est la distance maximale de la Fédération d’athlétisme avant 18 ans.')),
    !p.assez ? h('section', { class: 'carte avis', id: 'trop-tot' }, h('p', { class: 'fort' }, p.besoin === null ? `${vue.km} km, c’est trop loin de ce que tu fais aujourd’hui` : `C’est un peu tôt pour ${vue.km} km`),
      h('p', {}, 'Monter trop vite, c’est le meilleur moyen de se blesser ou de finir dégoûté. Tu peux :'),
      p.dateSure && p.besoin !== null && h('button', { type: 'button', class: 'bouton', id: 'date-sure', onclick: () => choisir({ date: p.dateSure }) }, `Garder ${vue.km} km, le ${jourCourt(p.dateSure)}`),
      p.kmSur > 0 && h('button', { type: 'button', class: 'bouton secondaire', id: 'km-sur', onclick: () => choisir({ km: p.kmSur }) }, `Garder la date, avec ${p.kmSur} km`))
      : h('section', { class: 'carte', id: 'plan-grande' }, h('h2', {}, p.sorties.length > 1 ? `${pluriel(p.sorties.length - 1, 'sortie')} pour y arriver` : 'Tu es prêt'),
        h('ul', { class: 'barres zones paliers' }, p.sorties.map((s) => h('li', {}, h('span', {}, jourCourt(s.date)), h('span', { class: 'piste piste-pleine' }, h('span', { class: `barre${s === jourJ ? '' : ' douce'}`, largeur: `${(100 * s.km) / max}%` })), h('span', { class: 'valeur' }, `${nombre(s.km, 1)} km`)))),
        h('p', {}, `Une sortie longue par semaine, un peu plus longue à chaque fois, plus courte une semaine sur ${RYTHME.legereToutesLes} et juste avant le grand jour. Compte environ ${duree(jourJ.duree)} pour la grande.`),
        p.retirees.length > 0 && h('p', {}, h('span', { class: 'fort' }, 'Pour ne pas t’en rajouter : '), `${pluriel(p.retirees.length, 'séance')} d’endurance de ton programme ${p.retirees.length > 1 ? 'sont remplacées' : 'est remplacée'}. Tes sauts et ta muscu ne bougent pas.`),
        p.sansPlace.length > 0 && h('p', { class: 'fort' }, `${pluriel(p.sansPlace.length, 'semaine')} sans place libre : ajoute ces sorties toi-même, ou choisis une date plus tard.`),
        p.clubCeJour && h('p', { class: 'fort' }, 'Attention, tu as club ce jour-là : choisis plutôt un autre jour.'),
        p.sorties.some((s) => !s.heure) && h('p', { class: 'discret' }, 'Pour certaines, choisis l’heure toi-même : ton emploi du temps est plein.'),
        h('p', { class: 'discret' }, 'Chaque jour, le coach peut encore alléger selon ta forme. Si tu as mal, arrête et parles-en à un adulte.'),
        h('button', { type: 'button', class: 'bouton', id: 'poser-grande', onclick: poser }, futures.length ? 'Remplacer ma préparation' : 'Mettre au planning')),
    p.assez && carteSac(vue.sport, jourJ.duree, null, { ouvert: false }),
    p.assez && h('a', { class: 'bouton secondaire', href: '#/carte/trajet' }, icone('carte'), 'Trouver le trajet')] };
}
