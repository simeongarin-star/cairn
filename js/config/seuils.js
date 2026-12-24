// TOUS LES SEUILS DE L'APPLI SONT ICI.
// Change un nombre, recharge l'appli : les rangs se recalculent tout seuls.

export const RANGS = ['E', 'D', 'C', 'B', 'A', 'S'];

// Nombre de stats à remplir avant d'afficher un rang global.
export const STATS_MIN_POUR_RANG_GLOBAL = 3;

// seuils : valeur à atteindre pour chaque rang (en dessous de D, c'est E).
// sens   : 'haut' = plus c'est grand, mieux c'est ; 'bas' = plus c'est petit, mieux c'est.
// min/max : garde-fous contre les fautes de frappe, sans effet sur les rangs.
export const STATS = [
  {
    id: 'detente', nom: 'Détente', unite: 'cm', decimales: 1, sens: 'haut',
    seuils: { D: 35, C: 45, B: 55, A: 65, S: 75 },
    min: 5, max: 130, methodes: ['directe', 'tempsDeVol', 'ralenti'],
    aide: 'Hauteur de saut : différence entre ta main levée debout et le point touché en sautant.',
  },
  {
    id: 'shoot', nom: 'Adresse au shoot', unite: '%', decimales: 1, sens: 'haut',
    seuils: { D: 25, C: 33, B: 41, A: 49, S: 57 },
    min: 0, max: 100, methodes: ['tirs'],
    aide: 'Tirs dans le jeu, sans les lancers francs. Se remplit tout seul après une séance de shoot d’au moins 20 tirs.',
  },
  {
    id: 'force', nom: 'Force', unite: '× poids', decimales: 2, sens: 'haut',
    seuils: { D: 0.5, C: 0.7, B: 0.9, A: 1.15, S: 1.4 },
    min: 0.1, max: 3, methodes: ['serie'],
    aide: 'Développé couché, estimé à partir d’une série normale de 3 à 12 répétitions. Garde 1 ou 2 répétitions de réserve : pas besoin de tester ton max. Se remplit tout seul avec tes séances de muscu.',
  },
  {
    id: 'vitesse', nom: 'Vitesse', unite: 's', decimales: 2, sens: 'bas',
    seuils: { D: 5.5, C: 5, B: 4.6, A: 4.25, S: 3.95 },
    min: 3, max: 15, methodes: ['directe'],
    aide: 'Sprint sur 28 m, départ arrêté : la longueur d’un terrain de basket officiel.',
  },
  {
    id: 'endurance', nom: 'Endurance', unite: 'km/h', decimales: 1, sens: 'haut',
    seuils: { D: 10, C: 12, B: 14, A: 16, S: 18 },
    min: 5, max: 26, methodes: ['directe', 'demiCooper'],
    aide: 'Ta VMA, comme en EPS. Demi-Cooper : la distance courue en 6 minutes.',
  },
  {
    id: 'regularite', nom: 'Régularité', unite: 'j/sem', decimales: 1, sens: 'haut',
    seuils: { D: 1, C: 2, B: 3, A: 4, S: 5 },
    min: 0, max: 7, methodes: [], // calculée toute seule à partir du journal
    aide: 'Jours actifs par semaine, en moyenne sur les 4 dernières semaines. Le rang S est à 5 jours : le repos fait partie de l’entraînement.',
  },
];

export const XP = {
  parActivite: 10,         // bonus fixe, puis des XP par minute (voir sports.js)
  minutesMaxComptees: 120, // au-delà, plus d'XP : inutile de s'épuiser
  parMesure: 15,           // une fois par stat et par semaine
  parRangAtteint: 50,      // pour chaque rang gagné sur une stat mesurée
  premierNiveau: 100,      // XP pour passer du niveau 1 au niveau 2
  enPlusParNiveau: 50,     // chaque niveau coûte 50 XP de plus que le précédent
};
