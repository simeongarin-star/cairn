import { h } from './dom.js';
import { essayer } from './message.js';

// Bloque le bouton pendant l'envoi : un double appui n'envoie pas deux fois.
export async function occuper(bouton, action) {
  if (!bouton || bouton.disabled) return undefined;
  bouton.disabled = true;
  try { return await essayer(action); } finally { bouton.disabled = false; }
}
export const boutonEnvoi = (texte, action, classe = 'bouton secondaire') => {
  const b = h('button', { type: 'button', class: classe, onclick: () => occuper(b, action) }, texte);
  return b;
};
// Pour ce qui ne peut pas s'annuler : il faut appuyer deux fois, avec un texte clair entre les deux.
export function boutonSur(texte, confirmation, action, classe = 'lien') {
  let pret = false;
  const b = h('button', { type: 'button', class: classe, onclick: () => {
    if (pret) { occuper(b, action); return; }
    pret = true;
    b.textContent = confirmation;
    setTimeout(() => { pret = false; b.textContent = texte; }, 5000);
  } }, texte);
  return b;
}
