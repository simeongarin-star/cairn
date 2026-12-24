// Les façons de mesurer une stat.
import { nombre } from './nombres.js';

export const REPS_MIN = 3, REPS_MAX = 12, TIRS_MIN = 20;

// Formule d'Epley : fiable entre 3 et 12 répétitions, donc on refuse le reste.
export const estimerMax = (charge, reps) => charge * (1 + reps / 30);
export const chargePour = (max, reps) => max / (1 + reps / 30);

// h = g × t² / 8, avec g = 9,81 m/s² ; × 100 pour passer en cm.
export const hauteurSaut = (secondes) => (100 * 9.81 * secondes ** 2) / 8;

const entier = (n) => Number.isInteger(n);

// Le chiffre avec son erreur possible, quand on la connaît : « 37 cm ± 3 ».
export const avecErreur = (texte, marge) => (marge > 0 ? `${texte} ± ${nombre(marge, 1)}` : texte);

export const METHODES = {
  directe: {
    nom: 'Valeur directe',
    champs: (stat) => [{ id: 'valeur', nom: `${stat.nom} (${stat.unite})` }],
    calculer: ({ valeur }) => ({ valeur }),
  },
  tempsDeVol: {
    nom: 'Temps de vol',
    champs: () => [{ id: 'secondes', nom: 'Temps en l’air (secondes)' }],
    aide: 'Atterris jambes tendues, comme au décollage : plier les genoux en l’air fausse le résultat.',
    calculer: ({ secondes }) => ({ valeur: hauteurSaut(secondes) }),
    resume: (d) => `${nombre(d.secondes, 3)} s en l’air`,
  },
  ralenti: {
    nom: 'Vidéo ralentie',
    champs: () => [{ id: 'images', nom: 'Images entre décollage et atterrissage' }, { id: 'ips', nom: 'Images par seconde de la vidéo' }],
    aide: 'Filme tes pieds au ralenti (120 ou 240 images par seconde) et compte les images où ils ne touchent pas le sol. Atterris jambes tendues.',
    calculer: ({ images, ips }) => {
      if (!entier(images) || images < 1) return { erreur: 'Entre un nombre d’images entier.' };
      if (ips < 24 || ips > 1000) return { erreur: 'Entre 24 et 1 000 images par seconde.' };
      return { valeur: hauteurSaut(images / ips) };
    },
    resume: (d) => `${d.images} images à ${d.ips} i/s`,
  },
  filme: { nom: 'Saut filmé', calculer: ({ secondes }) => ({ valeur: hauteurSaut(secondes) }), resume: () => 'filmé' },
  toucher: {
    nom: 'Hauteur touchée',
    champs: () => [{ id: 'allonge', nom: 'Allonge bras levé (cm)' }, { id: 'touche', nom: 'Hauteur touchée en sautant (cm)' }],
    aide: 'Allonge : pieds à plat contre un mur, le plus haut que tu touches. Le cercle est à 305 cm.',
    calculer: ({ allonge, touche }) => (allonge < 130 || allonge > 320 ? { erreur: 'L’allonge doit être entre 130 et 320 cm.' } : { valeur: touche - allonge }),
    resume: (d) => `${nombre(d.touche)} cm touchés, allonge ${d.estimee ? 'estimée' : 'mesurée'}`,
  },
  sprintFilme: { nom: 'Sprint filmé', calculer: ({ secondes }) => ({ valeur: secondes }), resume: (d) => `filmé, distance ${d.pas ? (d.estime ? 'estimée' : 'comptée en pas') : 'officielle'}` },
  tirs: {
    nom: 'Série de tirs',
    champs: () => [{ id: 'marques', nom: 'Tirs marqués' }, { id: 'tentes', nom: 'Tirs tentés' }],
    calculer: ({ marques, tentes }) => {
      if (!entier(marques) || !entier(tentes) || marques < 0) return { erreur: 'Entre des nombres entiers.' };
      if (tentes < TIRS_MIN) return { erreur: `Il faut au moins ${TIRS_MIN} tirs pour un pourcentage fiable.` };
      if (marques > tentes) return { erreur: 'Tu ne peux pas marquer plus de tirs que tu n’en tentes.' };
      return { valeur: (100 * marques) / tentes };
    },
    resume: (d) => `${d.marques} sur ${d.tentes}`,
  },
  serie: {
    nom: 'Série normale',
    champs: () => [{ id: 'charge', nom: 'Charge totale, barre comprise (kg)' }, { id: 'reps', nom: 'Répétitions' }],
    calculer: ({ charge, reps }, { poids } = {}) => {
      if (!poids) return { erreur: 'Renseigne d’abord ton poids dans ton profil.' };
      if (charge <= 0) return { erreur: 'La charge doit être supérieure à 0.' };
      if (!entier(reps) || reps < REPS_MIN || reps > REPS_MAX) {
        return { erreur: `Utilise une série de ${REPS_MIN} à ${REPS_MAX} répétitions : l’estimation est plus juste, et plus sûre.` };
      }
      return { valeur: estimerMax(charge, reps) / poids };
    },
    resume: (d) => `${nombre(d.charge, 1)} kg × ${d.reps}`,
  },
  demiCooper: {
    nom: 'Demi-Cooper (6 min)',
    champs: () => [{ id: 'metres', nom: 'Distance en 6 minutes (m)' }],
    calculer: ({ metres }) => ({ valeur: metres / 100 }), // m en 6 min ÷ 100 = km/h
    resume: (d) => `${nombre(d.metres)} m en 6 min`,
  },
};

export function mesurer(stat, methode, donnees, profil) {
  if (Object.values(donnees).some((v) => v === null || !Number.isFinite(v))) {
    return { erreur: 'Remplis tous les champs avec des nombres.' };
  }
  const r = METHODES[methode].calculer(donnees, profil);
  if (r.erreur) return r;
  if (r.valeur < stat.min || r.valeur > stat.max) {
    return { erreur: `Résultat hors limites (entre ${nombre(stat.min, 2)} et ${nombre(stat.max, 2)} ${stat.unite}). Vérifie ta saisie.` };
  }
  return { valeur: Math.round(r.valeur * 1000) / 1000 };
}
// Une sauvegarde abîmée peut contenir des détails illisibles : on ne les montre pas, l'écran s'ouvre quand même.
export function resumeMesure(m) {
  try { return (m.details && METHODES[m.methode]?.resume?.(m.details)) || null; } catch { return null; }
}
