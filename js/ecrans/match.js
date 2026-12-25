// La feuille de match : ce qu'on remplit, et ce qu'on relit.
import { h } from '../interface/dom.js';
import { champ, saisieNombre } from '../interface/champs.js';
import { chiffre } from '../interface/seance.js';
import { PANIERS, pourDix, resultatMatch } from '../logique/basket.js';
import { duree, nombre } from '../logique/nombres.js';

const entier = (v) => saisieNombre(v, { inputmode: 'numeric' });
export function champsMatch(m) {
  const deux = (...x) => h('div', { class: 'deux' }, x), rempli = Object.keys(m).some((c) => !['points', 'rebonds', 'passes', 'minutes'].includes(c) && m[c] !== undefined && m[c] !== null);
  return [
    champ('Points', entier(m.points), { id: 'points', aide: 'Vide : calculés avec tes tirs, si tu les notes plus bas.' }),
    deux(champ('Rebonds', entier(m.rebonds), { id: 'rebonds' }), champ('Passes', entier(m.passes), { id: 'passes' })),
    champ('Minutes jouées', entier(m.minutes), { id: 'minutes', aide: 'Facultatif : le temps passé sur le terrain. Donne tes points pour 10 minutes.' }),
    h('details', { id: 'match-plus', open: rempli }, h('summary', { class: 'lien au-bord' }, 'Score, tirs et défense'), h('div', { class: 'pile' },
      champ('Adversaire', h('input', { type: 'text', maxlength: 40, autocomplete: 'off', value: m.adversaire ?? '' }), { id: 'adversaire', aide: 'Facultatif, comme tout ce qui suit. Reste sur ton téléphone.' }),
      deux(champ('Notre score', entier(m.nous), { id: 'nous' }), champ('Leur score', entier(m.eux), { id: 'eux' })),
      [['deux', '2 points'], ['trois', '3 points'], ['lf', 'Lancers']].map(([cle, nom]) => deux(champ(`${nom} marqués`, entier(m[cle]?.[0]), { id: `${cle}-ok` }), champ(`${nom} tentés`, entier(m[cle]?.[1]), { id: `${cle}-total` }))),
      deux(champ('Interceptions', entier(m.interceptions), { id: 'interceptions' }), champ('Contres', entier(m.contres), { id: 'contres' })))),
  ];
}
export function feuilleMatch({ match: m }) {
  const r = resultatMatch(m), tirs = PANIERS.filter(([cle]) => m[cle]?.[1] > 0), defense = [['Interceptions', m.interceptions], ['Contres', m.contres]].filter(([, v]) => Number.isInteger(v)), dix = pourDix(m);
  if (!r && !(m.minutes > 0) && !m.adversaire && !tirs.length && !defense.length) return null;
  return h('section', { class: 'carte' }, h('h2', {}, m.adversaire ? `Contre ${m.adversaire}` : 'Feuille de match'),
    r && h('p', { class: 'resultat-test' }, `${r}, ${m.nous} à ${m.eux}`),
    m.minutes > 0 && h('dl', { class: 'chiffres' }, chiffre('Minutes jouées', duree(m.minutes)), dix !== null && chiffre('Pts pour 10 min', nombre(dix, 1))),
    tirs.length > 0 && h('ul', { class: 'barres zones' }, tirs.map(([cle, nom]) => { const [ok, total] = m[cle], pct = (100 * ok) / total;
      return h('li', {}, h('span', {}, nom), h('span', { class: 'piste piste-pleine' }, h('span', { class: 'barre', largeur: `${pct}%` })), h('span', { class: 'valeur' }, `${ok}/${total} · ${nombre(pct)} %`)); })),
    defense.length > 0 && h('dl', { class: 'chiffres' }, defense.map(([nom, v]) => chiffre(nom, nombre(v)))));
}
