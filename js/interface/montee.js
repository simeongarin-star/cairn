// Un rang de passé : la nouvelle pierre tombe sur ton cairn. On touche pour fermer ; sans animation si le téléphone le demande.
import { h } from './dom.js';
import { panorama, poserPierres } from './scene.js';
import { vibrer } from '../plateforme/voix.js';
import { monteeDeRang } from '../logique/rangs.js';

export function feterRang(avant, apres) {
  const m = monteeDeRang(avant.global?.rang, apres.global?.rang);
  if (!m) return false;
  document.querySelector('.montee')?.remove();
  const paysage = panorama(m.pierres, '120 96 283 330'), fermer = h('button', { type: 'button', class: 'bouton', id: 'montee-fermer', onclick: () => boite.close() }, 'Continuer');
  const boite = h('dialog', { class: 'montee', 'aria-labelledby': 'montee-titre', onclose: () => { removeEventListener('hashchange', partir); boite.remove(); }, onclick: (e) => { if (e.target === boite) boite.close(); } },
    paysage, h('div', { class: 'montee-texte' }, h('h2', { id: 'montee-titre' }, `Rang ${m.rang}`), h('p', {}, m.premier ? 'Ton cairn est commencé.' : m.rang === 'S' ? 'La dernière pierre. Ton cairn est complet.' : 'Une pierre de plus sur ton cairn.'), fermer));
  const partir = () => boite.close();
  setTimeout(() => { // l'écran suivant s'affiche d'abord, la fête vient par-dessus
    document.body.append(boite);
    boite.showModal();
    fermer.focus({ preventScroll: true });
    setTimeout(() => vibrer(), poserPierres(boite, m.nouvelles));
    addEventListener('hashchange', partir);
  }, 450);
  return true;
}
