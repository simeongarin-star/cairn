// Dessine des fils qui se croisent : ce qui passe devant coupe ce qui passe derrière.
import { h } from './dom.js';
import { morceaux, scene } from '../logique/noeuds.js';

const chemin = (l) => `M${l.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;
const traits = (fils) => morceaux(fils).flatMap(({ fil, points }) => { const d = chemin(points); return [h('path', { class: `fil-bord ${fil.c}`, d }), h('path', { class: `fil ${fil.c}`, d })]; });
export const dessinNoeud = (id, etape, texte, part = 1) => h('svg', { class: 'noeud', viewBox: '0 0 360 230', role: 'img', 'aria-label': texte }, traits(scene(id, etape, part)));

let numero = 0;
// Rejoue le geste d'une étape dans un dessin déjà à l'écran. Sans animation si le téléphone demande moins de mouvement.
export function animerNoeud(svg, id, etape, duree = 1600) {
  const moi = numero += 1, debut = performance.now();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const image = (t) => {
    if (moi !== numero || !svg.isConnected) return;
    const x = Math.min(1, (t - debut) / duree);
    svg.replaceChildren(...traits(scene(id, etape, x * x * (3 - 2 * x))));
    if (x < 1) requestAnimationFrame(image);
  };
  requestAnimationFrame(image);
}
