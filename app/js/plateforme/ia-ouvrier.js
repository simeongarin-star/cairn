// L'IA des poissons travaille ici, à part, pour ne pas figer l'écran. La photo n'est ni gardée ni envoyée.
import { calculer, preparerModele } from '../logique/reseau-neurones.js';

let modele = null;
self.onmessage = ({ data }) => {
  try {
    if (data.plan) modele = preparerModele(data.plan, data.poids);
    else self.postMessage({ scores: calculer(modele, data.pixels) });
  } catch (e) { self.postMessage({ erreur: String(e) }); }
};
