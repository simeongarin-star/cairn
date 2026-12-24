import { h } from './dom.js';

let minuterie;
// Message en bas de l'écran, avec un bouton facultatif (« Annuler »).
export function message(texte, bouton, surClic, secondes = bouton ? 8 : 4) {
  const zone = document.getElementById('messages');
  const fermer = () => { clearTimeout(minuterie); zone.replaceChildren(); };
  clearTimeout(minuterie);
  zone.replaceChildren(h('div', { class: 'message' }, h('span', {}, texte),
    bouton && h('button', { type: 'button', onclick: async () => { fermer(); await essayer(surClic); } }, bouton)));
  if (secondes) minuterie = setTimeout(fermer, secondes * 1000);
}

// Lance une action et explique l'échec au lieu de le cacher.
export async function essayer(action) {
  try { return await action(); } catch (e) {
    if (e?.name === 'ErreurServeur') { message(e.message, null, null, 6); return undefined; }
    console.error(e);
    message(e?.name === 'QuotaExceededError'
      ? 'Mémoire du téléphone pleine : rien n’a été enregistré. Libère de la place et réessaie.'
      : 'L’action n’a pas marché, rien n’a été enregistré. Réessaie.');
    return undefined;
  }
}
