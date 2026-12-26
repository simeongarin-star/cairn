// TOUS LES SEUILS DE L'APPLI SONT ICI.
// Change un nombre, recharge l'appli : les rangs se recalculent tout seuls.

export const RANGS = ['E', 'D', 'C', 'B', 'A', 'S'];

// Nombre de stats à remplir avant d'afficher un rang global.
export const STATS_MIN_POUR_RANG_GLOBAL = 3;

// Le poids de chaque stat dans le rang global. Chacun choisit ; la régularité est fixe, car elle donne déjà de l'XP.
export const COEFS = [[2, 'À bosser'], [1, 'Normal'], [0, 'Pas pour moi']]; // 0 : la stat disparaît du profil
export const COEF_REGULARITE = 0.5;
export const PRIORITES_MAX = 2; // sinon il suffirait de tout miser sur ses points forts
// « Pas pour moi » : il en reste toujours au moins 3, plus la régularité (voir laisseesMax dans logique/profil.js).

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
    sports: ['basket'],
    aide: 'Saut sur place, sans élan. C’est la différence entre ta main levée debout et le point touché en sautant.',
  },
  {
    id: 'shoot', nom: 'Adresse au shoot', court: 'Shoot', unite: '%', decimales: 1, sens: 'haut',
    seuils: { D: 25, C: 33, B: 41, A: 49, S: 57 },
    min: 0, max: 100, progresMax: 20, preuve: 'tirs', methodes: ['tirs'], sports: ['basket'],
    recentes: { nombre: 5, calcul: 'moyenne' }, // une mauvaise séance ne fait plus tomber le rang
    aide: 'Tirs dans le jeu, sans les lancers francs. Se remplit tout seul après une séance de shoot d’au moins 20 tirs.',
  },
  {
    id: 'force', nom: 'Force', unite: '× poids', decimales: 2, sens: 'haut',
    seuils: { D: 0.5, C: 0.7, B: 0.9, A: 1.15, S: 1.4 },
    min: 0.1, max: 3, progresMax: 0.25, preuve: 'repeter', methodes: ['serie'], sports: ['muscu'],
    recentes: { nombre: 3, calcul: 'meilleure' }, // une semaine légère ne fait pas perdre de force
    aide: 'Développé couché, estimé à partir d’une série normale de 3 à 12 répétitions. Garde 1 ou 2 répétitions de réserve : pas besoin de tester ton max. Se remplit tout seul avec tes séances de muscu.',
  },
  {
    id: 'vitesse', nom: 'Vitesse', unite: 's', decimales: 2, sens: 'bas',
    seuils: { D: 5.5, C: 5, B: 4.6, A: 4.25, S: 3.95 },
    min: 3.4, max: 15, progresMax: 0.5, preuve: 'film', methodes: ['directe'], filme: true, sports: ['course', 'foot', 'tennis'],
    aide: 'Sprint sur 28 m, départ arrêté : la longueur d’un terrain de basket officiel.',
  },
  {
    id: 'endurance', nom: 'Endurance', unite: 'km/h', decimales: 1, sens: 'haut',
    seuils: { D: 10, C: 12, B: 14, A: 16, S: 18 },
    min: 5, max: 25, progresMax: 2, preuve: 'gps', methodes: ['directe', 'demiCooper'], sports: ['course', 'foot', 'tennis', 'autre'],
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
// Celles des sorties. Elles se remplissent toutes seules avec le journal, sans test (methodes vide).
// Sans basket ni muscu dans tes sports, elles remplacent les tests et font ton rang. Avec, elles sont à part et n'y changent rien.
// sports : à qui on les montre. source : l'activité doit être d'un de ces sports.
const MEILLEURE = { nombre: 10, calcul: 'meilleure' }; // une petite sortie ne fait pas tomber le rang
export const STATS_SORTIES = [
  {
    id: 'sortieVelo', nom: 'Sortie à vélo', court: 'Vélo', unite: 'km', decimales: 1, sens: 'haut',
    seuils: { D: 10, C: 20, B: 35, A: 55, S: 80 },
    min: 0.1, max: 500, preuve: 'trace', methodes: [], recentes: MEILLEURE, sports: ['velo'], champ: 'distance',
    aide: 'Ta plus longue sortie à vélo, parmi les 10 dernières. Augmente petit à petit : le coach t’aide à préparer une grande sortie.',
  },
  {
    id: 'sortieMarche', nom: 'Marche et rando', court: 'Marche', unite: 'km', decimales: 1, sens: 'haut',
    seuils: { D: 4, C: 8, B: 12, A: 17, S: 22 },
    min: 0.1, max: 100, preuve: 'trace', methodes: [], recentes: MEILLEURE, sports: ['marche', 'rando'], champ: 'distance',
    aide: 'Ta plus longue marche ou randonnée, parmi les 10 dernières.',
  },
  {
    id: 'sortieCourse', nom: 'Distance en courant', court: 'Course', unite: 'km', decimales: 1, sens: 'haut',
    seuils: { D: 3, C: 5, B: 8, A: 12, S: 18 },
    min: 0.1, max: 120, preuve: 'trace', methodes: [], recentes: MEILLEURE, sports: ['course'], champ: 'distance',
    aide: 'Ta plus longue course, parmi les 10 dernières. Pas plus de 10 % de plus à chaque fois : tes tendons s’habituent moins vite que ton souffle.',
  },
  {
    id: 'montee', nom: 'Montée', court: 'Montée', unite: 'm', decimales: 0, sens: 'haut',
    seuils: { D: 100, C: 250, B: 500, A: 800, S: 1200 },
    min: 1, max: 9000, preuve: 'trace', methodes: [], recentes: MEILLEURE, sports: ['velo', 'rando', 'marche', 'course'], champ: 'denivele',
    aide: 'Le plus de mètres montés dans une seule sortie, parmi les 10 dernières.',
  },
  {
    id: 'nage', nom: 'Distance nagée', court: 'Nage', unite: 'km', decimales: 2, sens: 'haut',
    seuils: { D: 0.4, C: 0.8, B: 1.2, A: 2, S: 3 },
    min: 0.02, max: 30, preuve: 'repeter', methodes: [], recentes: MEILLEURE, sports: ['natation'], champ: 'distance',
    aide: 'La plus longue distance nagée en une séance, parmi les 10 dernières.',
  },
  {
    id: 'temps', nom: 'Temps actif', court: 'Temps', unite: 'min/sem', decimales: 0, sens: 'haut',
    seuils: { D: 45, C: 90, B: 150, A: 225, S: 300 },
    min: 0, max: 840, methodes: [], sports: ['course', 'velo', 'rando', 'marche', 'natation', 'foot', 'tennis', 'autre'],
    aide: 'Minutes de sport par semaine, sur tes 4 dernières semaines sans la moins bonne. Au-delà de 2 h dans une journée, ça ne compte plus : inutile de s’épuiser. Le repère de l’OMS pour un adulte va de 150 à 300 minutes.',
  },
];
export const SPORTS_A_TESTS = ['basket', 'muscu']; // avec l'un d'eux, le rang vient des six stats du haut
export const TOUTES_STATS = [...STATS, ...STATS_EN_PLUS, ...STATS_SORTIES];

export const nomCourt = (stat) => stat.court ?? stat.nom; // sous une pierre ou au bord du graphique

export const XP = {
  parActivite: 10,         // bonus fixe, puis des XP par minute (voir sports.js)
  minutesMaxComptees: 120, // au-delà, plus d'XP : inutile de s'épuiser
  parMesure: 15,           // une fois par stat et par semaine
  parRangAtteint: 50,      // pour chaque rang gagné sur une stat mesurée
  premierNiveau: 100,      // XP pour passer du niveau 1 au niveau 2
  enPlusParNiveau: 50,     // chaque niveau coûte 50 XP de plus que le précédent
};
