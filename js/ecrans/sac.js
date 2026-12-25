// « À emporter » : la liste à cocher avant de partir. Les coches restent tant que l'appli est ouverte.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { BOISSON } from '../config/sac.js';
import { EAU } from '../config/temps.js';
import { sac } from '../logique/sac.js';

const pris = new Set();
export function carteSac(sport, minutes, prevision = null, { ouvert = true } = {}) {
  const liste = sac(sport, minutes, prevision), compte = h('span', { class: 'discret', role: 'status' }), sucree = prevision?.eau >= EAU.sucree || minutes >= 120;
  const compter = () => { const n = liste.filter((x) => pris.has(`${sport}|${x.id}`)).length; compte.textContent = n === liste.length ? 'Tout est prêt' : `${n} sur ${liste.length}`; };
  compter();
  return h('details', { class: 'encadre consignes a-emporter', id: 'a-emporter', open: ouvert }, h('summary', {}, h('span', { class: 'pousse' }, 'À emporter'), compte),
    h('ul', { class: 'cocher' }, liste.map((x, i) => { const cle = `${sport}|${x.id}`;
      return h('li', {}, h('input', { type: 'checkbox', id: `sac-${i}`, checked: pris.has(cle), onchange: (e) => { if (e.target.checked) pris.add(cle); else pris.delete(cle); compter(); } }),
        h('label', { for: `sac-${i}` }, h('span', { class: 'fort bloc' }, x.genre !== 'sac' && icone(x.genre), x.nom), h('span', { class: 'discret' }, x.detail))); })),
    sucree && h('p', { class: 'discret' }, `Longue sortie : que de l’eau pure, ce n’est pas l’idéal. ${BOISSON.titre} : ${BOISSON.texte} `, h('a', { class: 'lien-texte', href: BOISSON.source, target: '_blank', rel: 'noopener' }, 'Source : Vidal')));
}
