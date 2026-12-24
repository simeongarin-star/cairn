// Les calculs des tests filmés. Toutes les vidéos restent sur le téléphone.
import { hauteurSaut } from './mesures.js';

export const CERCLE = 305; // cm, hauteur officielle du cercle
export const RALENTIS = [[1, 'Normale'], [2, '÷ 2'], [4, '÷ 4'], [8, '÷ 8']];
export const SPRINT = 28; // m
const SON = 343; // m/s

// Images par seconde, d'après l'heure de quelques images. La médiane ignore une image sautée.
export function cadence(temps) {
  const e = temps.slice(1).map((t, i) => t - temps[i]).filter((x) => x > 0.001).sort((a, b) => a - b);
  return e.length < 3 ? null : Math.round(1 / e[Math.floor(e.length / 2)]);
}
// Hauteur du saut d'après le temps en l'air. marge : ce que change une image de plus. trou : le plus long moment sans image près d'un repère.
export function sautFilme(decollage, atterrissage, ips, ralenti = 1, trou = 0) {
  const secondes = (atterrissage - decollage) / ralenti;
  if (!(secondes > 0)) return { erreur: 'Le retour au sol doit être après le décollage.' };
  if (secondes > 1.05) return { erreur: 'Trop long pour un saut. Ta vidéo est sûrement ralentie : choisis sa vitesse.' };
  if (secondes < 0.2) return { erreur: 'Trop court pour un saut. Vérifie les deux images et la vitesse de la vidéo.' };
  const valeur = hauteurSaut(secondes);
  return { secondes, valeur, marge: Math.max(1, Math.round(hauteurSaut(secondes + Math.max(1 / ips, trou) / ralenti) - valeur)) };
}
// Allonge bras levé, si tu ne l'as jamais mesurée. Ça varie de plusieurs cm d'une personne à l'autre.
export const allongeEstimee = (taille) => (taille ? Math.round(taille * 1.33) : null);
// Hauteur des doigts sur l'image : le sol et le cercle servent de règle. Juste seulement si tu sautes près du panier.
export function hauteurTouchee({ sol, cercle, doigts }) {
  const h = (CERCLE * (sol - doigts)) / (sol - cercle);
  return sol > cercle && h > 150 && h < 420 ? Math.round(h) : null;
}
// Des ordres de grandeur, pas des calculs exacts. La vidéo : le cercle et les doigts ne sont pas à la même distance de la caméra.
export const MARGE_VIDEO = 8;
export const margeToucher = ({ video, estimee }) => (video ? MARGE_VIDEO : 2) + (estimee ? 5 : 0);
export const margeSprint = ({ video, pas, estime }) => (video ? 0.1 : 0.2) + (estime ? 0.4 : pas ? 0.1 : 0);
export const longueurPas = (metres, pas) => (metres > 0 && pas > 0 && metres / pas >= 0.3 && metres / pas <= 1.6 ? metres / pas : null);
export const pasEstime = (taille) => (taille ? (0.41 * taille) / 100 : null);
export const pasPourSprint = (pas) => Math.round(SPRINT / pas);
// Le bip met un peu de temps à arriver jusqu'au départ : on ne le compte pas dans ta course.
export const tempsSprint = (depart, arrivee, { bip }) => Math.round(((arrivee - depart) / 1000 - (bip ? SPRINT / SON : 0)) * 100) / 100;

// Repère le passage devant la caméra. part : la part du milieu de l'image qui vient de changer, de 0 à 1.
export function creerDetecteur() {
  const calme = [];
  return {
    apprendre(part) { calme.push(part); if (calme.length > 90) calme.shift(); },
    seuil() {
      if (calme.length < 5) return 0.12;
      const m = calme.reduce((a, b) => a + b, 0) / calme.length, e = Math.sqrt(calme.reduce((a, b) => a + (b - m) ** 2, 0) / calme.length);
      return Math.min(0.6, Math.max(0.12, m + 6 * e));
    },
    passe(part) { return part > this.seuil(); },
  };
}
// Compare deux images en gris de la même taille.
export function partChangee(avant, apres, ecart = 28) {
  if (!avant || avant.length !== apres.length) return 0;
  let n = 0;
  for (let i = 0; i < apres.length; i++) if (Math.abs(apres[i] - avant[i]) > ecart) n++;
  return n / apres.length;
}
