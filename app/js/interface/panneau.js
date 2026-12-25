// Le panneau posé sur une carte : on tire la poignée, ou on la touche, pour voir plus de carte ou plus de réglages.
import { h } from './dom.js';
const TAILLES = ['bas', 'milieu', 'haut'];
let taille = 'milieu', ecran = '';

export function panneau(nom, ...contenu) {
  if (ecran !== location.hash) { ecran = location.hash; taille = 'milieu'; } // nouvel écran : taille normale
  let depart = null, bouge = false;
  const poser = (t) => {
    taille = t; zone.dataset.taille = t; zone.style.height = '';
    poignee.setAttribute('aria-expanded', String(t !== 'bas'));
  };
  const poignee = h('button', { type: 'button', class: 'poignee', id: 'poignee', 'aria-label': 'Agrandir ou réduire le panneau',
    onclick: () => { if (!bouge) poser(taille === 'bas' ? 'milieu' : 'bas'); bouge = false; },
    onpointerdown: (e) => { depart = { y: e.clientY, h: zone.offsetHeight }; bouge = false; poignee.setPointerCapture(e.pointerId); },
    onpointermove: (e) => {
      if (!depart || (!bouge && Math.abs(e.clientY - depart.y) < 6)) return;
      bouge = true;
      zone.dataset.taille = 'libre';
      zone.style.height = `${Math.max(80, Math.min(innerHeight * 0.85, depart.h + depart.y - e.clientY))}px`;
    },
    onpointerup: (e) => {
      if (depart && bouge) { // un petit geste suffit : on va à la taille suivante, vers le haut ou vers le bas
        const geste = depart.y - e.clientY, i = TAILLES.indexOf(taille);
        poser(TAILLES[Math.max(0, Math.min(2, i + (geste > 40 ? 1 : geste < -40 ? -1 : 0)))]);
      }
      depart = null;
    },
    onpointercancel: () => { depart = null; poser(taille); } });
  const zone = h('section', { class: 'panneau', 'aria-label': nom }, poignee, contenu);
  poser(taille);
  return zone;
}
