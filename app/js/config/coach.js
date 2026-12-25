// LES RÈGLES ET LES CONSEILS DU COACH. Pas d'IA : tout est écrit ici, et se change ici.
export const QUESTIONS = [
  { id: 'douleur', nom: 'As-tu mal quelque part ?', choix: [[0, 'Non'], [1, 'Une gêne'], [2, 'Oui, mal']] },
  { id: 'fatigue', nom: 'Tes jambes ?', choix: [[0, 'Fraîches'], [1, 'Normales'], [2, 'Lourdes']] },
  { id: 'sommeil', nom: 'Ta nuit ?', choix: [[0, 'Bonne'], [1, 'Moyenne'], [2, 'Mauvaise']] },
];
export const LIMITES = {
  joursDeSauts: 4,   // sur 7 jours, matchs et club compris. Choix prudent, pas un chiffre d'étude.
  gene: 3,           // une gêne notée 3 fois en 7 jours : il faut la montrer
  gardes: 60,        // réponses gardées
};
// Ce qui fatigue vraiment les jambes : le coach n'enchaîne pas dessus. Repères prudents, à ajuster ici.
export const JAMBES = {
  seriesMuscu: 5,                                   // séries d'exercices du groupe « Jambes » dans la séance
  sorties: {                                        // à partir de cette durée (min), cette distance (km) ou cette montée (m)
    course: { duree: 60, distance: 10, denivele: 400 }, velo: { duree: 120, distance: 50, denivele: 800 },
    rando: { duree: 180, distance: 15, denivele: 600 }, marche: { duree: 180, distance: 15, denivele: 600 },
  },
  genres: ['force', 'dunk', 'complet', 'rythme', 'longue'], // séances du programme qui les font beaucoup travailler
};
export const BIEN_SAUTER = [
  'Atterris sans bruit, genoux au-dessus des pieds, jamais vers l’intérieur.',
  'Chaque saut à fond, puis une vraie pause. Enchaîner fatigue sans faire sauter plus haut.',
  'Dès que tu sautes moins haut, c’est fini pour aujourd’hui.',
  'Une douleur au genou ou au tendon : tu arrêtes, même si tu es chaud.',
];
export const GESTES = {
  squat: 'Squat : pieds à plat, dos droit, descends en contrôlant puis remonte vite.',
  'trap-bar': 'Barre hexagonale : dos plat, pousse le sol avec les jambes. Léger et rapide.',
  mollets: 'Mollets : monte tout en haut, 1 seconde, descends lentement.',
  gainage: 'Gainage : fesses serrées, dos plat. Arrête quand le bassin tombe.',
  'squat-bulgare': 'Squat bulgare : pied avant à plat, descends droit, tiens-toi à un mur si tu trembles.',
  fentes: 'Fentes : grand pas, le genou arrière frôle le sol, le buste reste droit.',
  'developpe-couche': 'Développé couché : quelqu’un à côté de toi, omoplates serrées, pieds au sol.',
  rowing: 'Rowing : dos plat, tire les coudes vers l’arrière.',
  tractions: 'Tractions : sans élan, descends jusqu’en bas.',
  pompes: 'Pompes : corps droit, coudes à 45°. Sur les genoux si besoin.',
  dips: 'Dips : chaise calée contre un mur, descends seulement tant que l’épaule ne tire pas.',
};
