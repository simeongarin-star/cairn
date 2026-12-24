// TOUS LES SEUILS DE L'APPLI SONT ICI.
// Change un nombre, recharge l'appli : les rangs se recalculent tout seuls.

export const RANGS = ['E', 'D', 'C', 'B', 'A', 'S'];

// Nombre de stats à remplir avant d'afficher un rang global.
export const STATS_MIN_POUR_RANG_GLOBAL = 3;

// Le poids de chaque stat dans le rang global. Chacun choisit ; la régularité est fixe, car elle donne déjà de l'XP.
export const COEFS = [[2, 'À bosser'], [1, 'Normal'], [0, 'Pas pour moi']]; // 0 : la stat disparaît du profil
export const COEF_REGULARITE = 0.5;
export const PRIORITES_MAX = 2; // sinon il suffirait de tout miser sur ses points forts
export const LAISSEES_MAX = 2; // il en reste au moins 3, plus la régularité

// seuils : valeur à atteindre pour chaque rang (en dessous de D, c'est E).
// sens   : 'haut' = plus c'est grand, mieux c'est ; 'bas' = plus c'est petit, mieux c'est.
// recentes : la valeur vient de plusieurs mesures (moyenne ou meilleure). Sans cette ligne, c'est la dernière mesure.
// min/max : garde-fous contre les fautes de frappe et les records du monde inventés, sans effet sur les rangs.
// progresMax : au-delà de ce gain en 45 jours, l'appli demande de vérifier et prévient les amis.
// preuve : ce qui confirme un rang S (voir logique/fiabilite.js). Sans preuve, les amis voient A.
export const STATS = [
  {
    id: 'detente', nom: 'Détente', unite: 'cm', decimales: 1, sens: 'haut',
    seuils: { D: 35, C: 45, B: 55, A: 65, S: 75 },
    min: 5, max: 110, progresMax: 8, preuve: 'film', // record aux tests NBA, sans élan : 105 cm
    methodes: ['directe', 'toucher', 'tempsDeVol'], filme: true,
    aide: 'Saut sur place, sans élan. C’est la différence entre ta main levée debout et le point touché en sautant.',
  },
  {
    id: 'shoot', nom: 'Adresse au shoot', unite: '%', decimales: 1, sens: 'haut',
    seuils: { D: 25, C: 33, B: 41, A: 49, S: 57 },
    min: 0, max: 100, progresMax: 20, preuve: 'tirs', methodes: ['tirs'],
    recentes: { nombre: 5, calcul: 'moyenne' }, // une mauvaise séance ne fait plus tomber le rang
    aide: 'Tirs dans le jeu, sans les lancers francs. Se remplit tout seul après une séance de shoot d’au moins 20 tirs.',
  },
  {
    id: 'force', nom: 'Force', unite: '× poids', decimales: 2, sens: 'haut',
    seuils: { D: 0.5, C: 0.7, B: 0.9, A: 1.15, S: 1.4 },
    min: 0.1, max: 3, progresMax: 0.25, preuve: 'repeter', methodes: ['serie'],
    recentes: { nombre: 3, calcul: 'meilleure' }, // une semaine légère ne fait pas perdre de force
    aide: 'Développé couché, estimé à partir d’une série normale de 3 à 12 répétitions. Garde 1 ou 2 répétitions de réserve : pas besoin de tester ton max. Se remplit tout seul avec tes séances de muscu.',
  },
  {
    id: 'vitesse', nom: 'Vitesse', unite: 's', decimales: 2, sens: 'bas',
    seuils: { D: 5.5, C: 5, B: 4.6, A: 4.25, S: 3.95 },
    min: 3.4, max: 15, progresMax: 0.5, preuve: 'film', methodes: ['directe'], filme: true,
    aide: 'Sprint sur 28 m, départ arrêté : la longueur d’un terrain de basket officiel.',
  },
  {
    id: 'endurance', nom: 'Endurance', unite: 'km/h', decimales: 1, sens: 'haut',
    seuils: { D: 10, C: 12, B: 14, A: 16, S: 18 },
    min: 5, max: 25, progresMax: 2, preuve: 'gps', methodes: ['directe', 'demiCooper'],
    aide: 'Ta VMA, comme en EPS. Demi-Cooper : la distance courue en 6 minutes.',
  },
  {
    id: 'regularite', nom: 'Régularité', unite: 'j/sem', decimales: 1, sens: 'haut',
    seuils: { D: 1, C: 2, B: 3, A: 4, S: 5 },
    min: 0, max: 7, methodes: [], // calculée toute seule à partir du journal
    aide: 'Jours actifs par semaine, sur tes 4 dernières semaines. La moins bonne ne compte pas, et les semaines de pause non plus. Le rang S est à 5 jours : le repos fait partie de l’entraînement.',
  },
];
// Mesurées à part : elles ont leur rang et leur courbe, mais ne comptent pas dans le rang global.
// Sinon, sauter haut compterait deux fois.
export const STATS_EN_PLUS = [
  {
    id: 'elan', nom: 'Détente avec élan', unite: 'cm', decimales: 1, sens: 'haut',
    // 20 % de plus que la détente sèche : c'est à peu près l'écart des meilleurs aux tests NBA (109 cm contre 91 en 2023).
    seuils: { D: 42, C: 54, B: 66, A: 78, S: 90 },
    min: 5, max: 125, progresMax: 8, preuve: 'film', // record aux tests NBA : 122 cm
    methodes: ['toucher', 'directe'], filme: true,
    aide: 'Saut en mouvement, avec quelques pas d’élan, sur un ou deux pieds. Mesurée à part : elle ne compte pas dans ton rang global.',
  },
];
export const TOUTES_STATS = [...STATS, ...STATS_EN_PLUS];

export const XP = {
  parActivite: 10,         // bonus fixe, puis des XP par minute (voir sports.js)
  minutesMaxComptees: 120, // au-delà, plus d'XP : inutile de s'épuiser
  parMesure: 15,           // une fois par stat et par semaine
  parRangAtteint: 50,      // pour chaque rang gagné sur une stat mesurée
  premierNiveau: 100,      // XP pour passer du niveau 1 au niveau 2
  enPlusParNiveau: 50,     // chaque niveau coûte 50 XP de plus que le précédent
};
