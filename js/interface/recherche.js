// Chercher une ville, un lac ou un lieu en France. surChoix reçoit { nom, detail, point }.
import { h } from './dom.js';
import { message } from './message.js';
import { chercherLieu } from '../plateforme/reseau.js';

export function recherche(surChoix, valeur = '', invite = 'Chercher un lieu') {
  const liste = h('ul', { class: 'resultats', id: 'resultats' });
  let minuterie;
  const choisir = (r) => { liste.replaceChildren(); surChoix(r); };
  const chercher = async () => {
    const texte = champ.value.trim();
    if (texte.length < 3) { liste.replaceChildren(); return; }
    try {
      const r = await chercherLieu(texte);
      if (champ.value.trim() !== texte) return;
      liste.replaceChildren(...(r.length ? r.map((x) => h('li', {}, h('button', { type: 'button', onclick: () => choisir(x) }, h('span', {}, x.nom), x.detail && h('span', { class: 'discret bloc' }, x.detail)))) : [h('li', { class: 'discret' }, 'Aucun lieu trouvé en France.')]));
    } catch (e) { message(e.message); }
  };
  const champ = h('input', { type: 'search', id: 'recherche', placeholder: invite, 'aria-label': invite, autocomplete: 'off', enterkeyhint: 'search', value: valeur,
    oninput: () => { clearTimeout(minuterie); minuterie = setTimeout(chercher, 450); } });
  return h('form', { class: 'recherche', role: 'search', onsubmit: (e) => { e.preventDefault(); clearTimeout(minuterie); chercher(); } }, champ, liste);
}
