// Les buts datés : sur la page de la stat pour les choisir, sur l'accueil pour ne pas les oublier.
import { h } from '../interface/dom.js';
import { champ, saisieNombre, montrerErreurs } from '../interface/champs.js';
import { barre } from '../interface/jauge.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { dateCourte, pluriel } from '../interface/textes.js';
import { etat, enregistrerProfil, nouvelId } from '../donnees/magasin.js';
import { butPossible, erreursBut, tropRapide, lireBut, butsEnCours } from '../logique/buts.js';
import { afficherValeur } from '../logique/profil.js';
import { ajouterJours, jourLocal } from '../logique/dates.js';
import { lireNombre } from '../logique/nombres.js';

const temps = (jours) => (jours <= 0 ? 'c’est aujourd’hui' : jours < 14 ? `encore ${pluriel(jours, 'jour')}` : `encore ${pluriel(Math.round(jours / 7), 'semaine')}`);
export function phraseBut(l, stat) {
  if (l.etat === 'atteint') return 'But atteint. Bravo !';
  if (l.etat === 'fini') return l.ecart === null ? 'La date est passée.' : `La date est passée, il manquait ${afficherValeur(stat, l.ecart)}. Tu peux en choisir un autre.`;
  if (l.etat === 'attente') return `Fais une première mesure pour voir où tu en es : ${temps(l.reste)}.`;
  const suite = { avance: 'Tu es en avance.', bon: 'Tu es dans les temps.', retard: 'Tu es un peu en retard : c’est la régularité qui compte, pas d’en faire plus d’un coup.' }[l.etat];
  return `Il reste ${afficherValeur(stat, l.ecart)}, ${temps(l.reste)}. ${suite}`;
}
const garder = (buts) => enregistrerProfil({ buts });
const mesButs = () => etat.profil.buts ?? [];

export function carteBut({ stat, valeur }) {
  if (!butPossible(stat)) return null;
  const jour = jourLocal(), but = mesButs().find((b) => b.stat === stat.id);
  if (but) {
    const l = lireBut(but, stat, valeur, jour);
    return h('section', { class: 'carte' }, h('div', { class: 'entre' }, h('h2', {}, 'Mon but'), h('span', { class: 'fort' }, afficherValeur(stat, but.valeur))),
      barre(l.part, `Chemin vers ${afficherValeur(stat, but.valeur)}`),
      h('p', {}, phraseBut(l, stat)), h('p', { class: 'discret' }, `Pour le ${dateCourte(but.date)}${but.depart ? `, en partant de ${afficherValeur(stat, but.depart)}` : ''}.`),
      h('button', { type: 'button', class: 'lien au-bord', onclick: () => essayer(async () => { const avant = mesButs(); await garder(avant.filter((b) => b.id !== but.id)); message('But retiré.', 'Annuler', () => garder(avant)); }) }, l.etat === 'atteint' || l.etat === 'fini' ? 'Choisir un autre but' : 'Retirer ce but'));
  }
  let prevenu = null;
  const avis = h('p', { class: 'avertissement', role: 'status', hidden: true }), bouton = h('button', { class: 'bouton secondaire' }, 'Me donner ce but');
  const formulaire = h('form', { class: 'pile', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire)), b = { valeur: lireNombre(v['but-valeur']), date: v['but-date'] };
    if (montrerErreurs(formulaire, erreursBut(stat, b, valeur, jour))) return;
    const cle = `${b.valeur}|${b.date}`;
    if (tropRapide(stat, b, valeur, jour) && prevenu !== cle) { prevenu = cle; avis.hidden = false; avis.textContent = 'C’est très rapide : presque personne ne progresse autant en si peu de temps. Vise un peu moins, ou plus tard. Tu peux quand même le garder.'; bouton.textContent = 'Le garder quand même'; return; }
    essayer(async () => { await garder([...mesButs(), { id: nouvelId(), stat: stat.id, valeur: b.valeur, date: b.date, cree: jour, ...(valeur !== null && { depart: valeur }) }]); message('C’est ton but. Il est aussi sur ton accueil.'); });
  } },
    h('div', { class: 'deux' }, champ(`Je vise (${stat.unite})`, saisieNombre(null), { id: 'but-valeur' }), champ('Avant le', h('input', { type: 'date', min: ajouterJours(jour, 1), value: ajouterJours(jour, 84) }), { id: 'but-date' })),
    avis, bouton);
  return h('details', { class: 'carte consignes' }, h('summary', {}, 'Me donner un but'), formulaire);
}

// Sur l'accueil : les deux buts qui finissent le plus tôt.
export function cartesButs() {
  const l = butsEnCours(etat, jourLocal()).filter((b) => b.etat !== 'fini' || b.reste > -14).slice(0, 2);
  return l.length > 0 && h('section', { class: 'carte' }, h('h2', {}, l.length > 1 ? 'Mes buts' : 'Mon but'), l.map((b) => h('a', { class: 'ligne', href: `#/stat/${b.stat.id}` },
    h('span', { class: 'pousse pile' }, h('span', { class: 'entre' }, h('span', { class: 'fort' }, b.stat.nom), h('span', { class: 'valeur' }, `${b.valeur === null ? '–' : afficherValeur(b.stat, b.valeur)} → ${afficherValeur(b.stat, b.but.valeur)}`)),
      barre(b.part, `${b.stat.nom} : chemin vers le but`), h('span', { class: 'discret' }, b.etat === 'atteint' ? 'Atteint. Bravo !' : b.etat === 'fini' ? 'La date est passée.' : `${temps(b.reste)[0].toUpperCase()}${temps(b.reste).slice(1)}`)), icone('droite'))));
}
