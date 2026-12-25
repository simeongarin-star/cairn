// REVENIR APRÈS UNE BLESSURE. Quatre étapes, dans l'ordre. Tout se change ici.
// Lu pour l'entorse de cheville : on avance selon ce qu'on sait refaire, pas selon une date (Haute Autorité de santé, avril 2025),
// et on regarde la douleur pendant l'effort et dans les 24 heures (critères d'experts PAASS, 2021). Étendu par prudence aux autres zones.
// Le nombre de séances, lui, est un choix prudent de Cairn, pas un chiffre d'étude.
export const REUSSIES = 2; // séances sans mal, ni pendant ni le lendemain, avant de passer à la suite
export const REPOS = 2;    // jours sans séance de reprise après une vraie douleur

export const SIGNES = [
  'Tu ne peux pas faire 4 pas dessus sans boiter fort',
  'C’est déformé, très gonflé ou engourdi',
  'Ça lâche, ou ça se bloque',
  'La douleur te réveille la nuit, ou augmente de jour en jour',
  'C’est arrivé sur un choc à la tête',
];
export const PENDANT = [[0, 'Non'], [1, 'Un peu'], [2, 'Oui, mal']];
export const LENDEMAIN = [[0, 'Non'], [1, 'Un peu'], [2, 'Oui']];

const JOUER = { id: 'jouer', nom: 'Jouer', verbe: 'rejouer', but: 'Ton sport, sans contact d’abord. Le match vient après.', duree: [30, 50],
  seances: [['Échauffement 5 min', '20 min de ton sport, doucement et sans contact', '5 min de marche pour finir'], ['Échauffement 5 min', '40 min de ton sport, normalement mais sans match', '5 min de marche pour finir']] };
// seances : la première, puis celle d'après une réussite. revient : ce que le coach peut de nouveau proposer à cette étape (jambes ou exercices).
export const ETAPES = {
  bas: [
    { id: 'marcher', nom: 'Marcher', verbe: 'marcher', but: 'Marcher sans boiter, tenir sur un pied.', duree: [25, 35],
      seances: [['15 min de marche tranquille', 'Équilibre sur un pied : 2 × 20 s par jambe', 'Montées sur pointes : 2 × 8'], ['25 min de marche d’un bon pas', 'Équilibre sur un pied : 3 × 30 s par jambe', 'Montées sur pointes : 3 × 10']] },
    { id: 'courir', nom: 'Courir', verbe: 'courir', but: 'Trottiner tout droit, sur du plat.', duree: [25, 30], revient: { seances: ['velo', 'shoot'] },
      seances: [['5 min de marche d’un bon pas', '6 fois : 1 min en trottinant, 1 min en marchant', '5 min de marche pour finir'], ['5 min de marche d’un bon pas', '5 fois : 2 min en trottinant, 1 min en marchant', '5 min de marche pour finir']] },
    { id: 'sauter', nom: 'Sauter', verbe: 'sauter', but: 'De petits sauts, puis atterrir sans bruit.', duree: [20, 25], sauts: true, revient: { seances: ['velo', 'shoot', 'facile'], muscu: true },
      seances: [['Échauffement 5 min', 'Petits sauts sur deux pieds : 3 × 5', 'Petit saut et statue : 3 × 4', '5 min de marche pour finir'], ['Échauffement 5 min', 'Petits sauts sur un pied : 3 × 4 par jambe', 'Pas chassés et demi-tours : 3 × 6', 'Sauts à la moitié de ta force : 3 × 4', '5 min de marche pour finir']] },
    JOUER,
  ],
  haut: [
    { id: 'bouger', nom: 'Bouger', verbe: 'bouger', but: 'Tous les gestes de la journée, sans charge.', duree: [15, 15],
      seances: [['5 min de marche tranquille', 'Grands cercles avec les bras : 2 × 8', 'Mains derrière la tête puis dans le dos : 2 × 8'], ['5 min de marche tranquille', 'Grands cercles avec les bras : 3 × 12', 'Mains derrière la tête puis dans le dos : 3 × 12']] },
    { id: 'porter', nom: 'Pousser', verbe: 'pousser', but: 'Remettre de la force, avec ton poids seulement.', duree: [20, 20],
      seances: [['5 min de marche tranquille', 'Pompes debout contre un mur : 3 × 8', 'Gainage sur les coudes : 3 × 15 s'], ['5 min de marche tranquille', 'Pompes sur les genoux : 3 × 6', 'Gainage sur les coudes : 3 × 25 s']] },
    { id: 'lancer', nom: 'Lancer', verbe: 'lancer', but: 'Des passes et des tirs de près.', duree: [15, 15], revient: { muscu: true },
      seances: [['Échauffement 5 min', 'Passes contre un mur : 3 × 10', 'Tirs tout près du panier : 2 × 10'], ['Échauffement 5 min', 'Passes fortes contre un mur : 3 × 10', 'Tirs à mi-distance : 3 × 10']] },
    JOUER,
  ],
};
