// L'écran de poche : tout est noir et rien ne répond, sauf un appui long. Le GPS et la voix continuent.
import { h } from './dom.js';
import { icone } from './icones.js';

const TENIR = 1500; // ms
let voile = null, horloge = null, finir = null;
const DERRIERE = ['entete', 'ecran', 'onglets', 'repos'];
const figer = (oui) => { for (const id of DERRIERE) { const el = document.getElementById(id); if (el) el.inert = oui; } };

export const bloque = () => Boolean(voile);
// lire() renvoie [[nom, valeur], …] : les chiffres affichés en grand.
export function bloquer(lire, surFin) {
  if (voile) return;
  finir = surFin;
  const chiffres = h('dl', { class: 'verrou-chiffres' }), aide = h('p', { class: 'verrou-aide' }, 'Reste appuyé pour débloquer');
  let debut = 0;
  const lacher = () => { debut = 0; bouton.classList.remove('tenu'); };
  const bouton = h('button', { type: 'button', class: 'verrou-bouton', id: 'debloquer', 'aria-label': 'Débloquer l’écran',
    onpointerdown: () => { debut = Date.now(); bouton.classList.add('tenu'); setTimeout(() => { if (debut && Date.now() - debut >= TENIR - 20) debloquer(); }, TENIR); },
    onpointerup: lacher, onpointercancel: lacher, onpointerleave: lacher,
    onclick: (e) => { if (e.detail === 0) debloquer(); } }, icone('cadenas')); // clavier et lecteur d'écran : un seul appui
  voile = h('div', { class: 'verrou', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Écran bloqué' }, chiffres, h('div', { class: 'verrou-bas' }, bouton, aide));
  for (const x of ['touchstart', 'touchmove', 'contextmenu']) voile.addEventListener(x, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  const ecrire = () => chiffres.replaceChildren(...lire().map(([nom, valeur]) => h('div', {}, h('dt', {}, nom), h('dd', {}, valeur))));
  ecrire();
  horloge = setInterval(ecrire, 1000);
  document.body.append(voile);
  figer(true);
  bouton.focus({ preventScroll: true });
}
export function debloquer() {
  if (!voile) return;
  clearInterval(horloge);
  voile.remove();
  voile = null;
  figer(false);
  finir?.();
}
