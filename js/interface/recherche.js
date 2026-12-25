// Chercher une ville, un lac ou un lieu en France. surChoix reçoit { nom, detail, point }.
// sources : pour chercher ailleurs aussi. Chacune reçoit le texte et rend [{ titre, liste }], tout de suite ou plus tard ; ce qui est sur le téléphone s'affiche d'abord.
import { h } from './dom.js';
import { message } from './message.js';
import { chercherLieu } from '../plateforme/reseau.js';

export function recherche(surChoix, valeur = '', invite = 'Chercher un lieu', sources = null) {
  const liste = h('ul', { class: 'resultats', id: 'resultats' });
  let minuterie;
  const choisir = (r) => { liste.replaceChildren(); surChoix(r); };
  const ligne = (x) => h('li', {}, h('button', { type: 'button', onclick: () => choisir(x) }, h('span', {}, x.nom), x.detail && h('span', { class: 'discret bloc' }, x.detail)));
  const partout = async (texte) => {
    const parts = sources.map(() => null), rates = [], montrer = () => {
      if (champ.value.trim() !== texte) return;
      const groupes = parts.flatMap((p) => p ?? []).filter((g) => g.liste.length), fini = parts.every(Boolean);
      liste.replaceChildren(...groupes.flatMap((g) => [h('li', { class: 'resultats-titre' }, g.titre), ...g.liste.map(ligne)]), ...(fini ? groupes.length ? [] : [h('li', { class: 'discret' }, rates[0] ?? 'Rien trouvé à ce nom.')] : [h('li', { class: 'discret', role: 'status' }, 'Je cherche…')]));
      if (fini && groupes.length && rates[0]) message(rates[0]);
    };
    sources.forEach((s, i) => { Promise.resolve().then(() => s(texte)).catch((e) => { rates.push(e.message); return []; }).then((r) => { parts[i] = r; montrer(); }); });
  };
  const chercher = async () => {
    const texte = champ.value.trim();
    if (texte.length < 3) { liste.replaceChildren(); return; }
    if (sources) { partout(texte); return; }
    try {
      const r = await chercherLieu(texte);
      if (champ.value.trim() !== texte) return;
      liste.replaceChildren(...(r.length ? r.map(ligne) : [h('li', { class: 'discret' }, 'Aucun lieu trouvé en France.')]));
    } catch (e) { message(e.message); }
  };
  const champ = h('input', { type: 'search', id: 'recherche', placeholder: invite, 'aria-label': invite, autocomplete: 'off', enterkeyhint: 'search', value: valeur,
    oninput: () => { clearTimeout(minuterie); minuterie = setTimeout(chercher, 450); } });
  return h('form', { class: 'recherche', role: 'search', onsubmit: (e) => { e.preventDefault(); clearTimeout(minuterie); chercher(); } }, champ, liste);
}
