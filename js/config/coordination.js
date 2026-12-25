// LES EXERCICES DE COORDINATION. Tout se change ici : un exercice par travail et par niveau.
// cotes : on change de côté au milieu. Pas de virgule ni de « : » dans un nom, il est relu dans les étapes d'une séance.
// Étude lue : 10 min d'équilibre, d'appuis et de réceptions à l'échauffement, 36 % de blessures de cheville et de genou en moins chez de jeunes basketteurs (SHRED, université de Calgary).
const JAMBES = ['jambe gauche', 'jambe droite'], MAINS = ['main gauche', 'main droite'];
export const GENRES_COORDINATION = {
  detente: { nom: 'Pour sauter', titre: 'Coordination pour sauter', seance: 'appuis', phrase: 'Rythme, équilibre, appuis et réception : pour bien te servir de ton élan et atterrir proprement.',
    travaux: [['rythme', 'Rythme'], ['equilibre', 'Équilibre'], ['appuis', 'Appuis'], ['elan', 'Élan'], ['reception', 'Réception']] },
  basket: { nom: 'Avec un ballon', titre: 'Coordination au ballon', seance: 'ballon', phrase: 'Les mains, les yeux et les pieds en même temps : pour dribbler sans regarder le ballon.',
    travaux: [['mains', 'Mains'], ['regard', 'Regard'], ['pieds', 'Pieds et ballon'], ['arret', 'Arrêts et pivots'], ['changement', 'Changements']] },
};
export const NIVEAUX = [[1, 'Départ'], [2, 'Moyen'], [3, 'Avancé']];
export const COORDINATION = [
  { pour: 'detente', travail: 'rythme', niveau: 1, nom: 'Corde à deux pieds', conseil: 'Petits sauts sans bruit, ce sont les poignets qui tournent. Pas de corde ? Fais semblant.' },
  { pour: 'detente', travail: 'rythme', niveau: 2, nom: 'Corde un pied puis l’autre', conseil: 'Comme un petit footing sur place. Garde le même rythme jusqu’au bout.' },
  { pour: 'detente', travail: 'rythme', niveau: 3, nom: 'Corde deux lents trois rapides', conseil: 'Deux sauts lents, trois rapides, et tu recommences sans t’arrêter.' },
  { pour: 'detente', travail: 'equilibre', niveau: 1, nom: 'Équilibre sur un pied', cotes: JAMBES, conseil: 'Genou un peu plié, regarde un point au loin. Trop facile ? Bouge les bras.' },
  { pour: 'detente', travail: 'equilibre', niveau: 2, nom: 'Balance sur un pied', cotes: JAMBES, conseil: 'Penche-toi en avant, l’autre jambe part derrière, dos plat. Reviens lentement.' },
  { pour: 'detente', travail: 'equilibre', niveau: 3, nom: 'Étoile sur un pied', cotes: JAMBES, conseil: 'Touche le sol du bout du pied devant, sur le côté puis derrière, sans poser ton poids.' },
  { pour: 'detente', travail: 'appuis', niveau: 1, nom: 'Pas chassés', conseil: 'Bassin bas, les pieds ne se touchent pas. Quelques mètres, puis reviens.' },
  { pour: 'detente', travail: 'appuis', niveau: 2, nom: 'Pas croisés', conseil: 'Un pied passe devant, puis derrière. Les épaules restent droites, le bassin tourne.' },
  { pour: 'detente', travail: 'appuis', niveau: 3, nom: 'Carré rapide au sol', conseil: 'Imagine un carré : avant, droite, arrière, gauche. Pieds légers, change de sens à la moitié.' },
  { pour: 'detente', travail: 'elan', niveau: 1, nom: 'Montées de genoux avec les bras', conseil: 'Bras opposé au genou, grand et droit. Lentement d’abord, puis plus vite.' },
  { pour: 'detente', travail: 'elan', niveau: 2, nom: 'Pas sautés genou haut', conseil: 'Un petit rebond à chaque pas, genou haut, les bras aident à monter.' },
  { pour: 'detente', travail: 'elan', niveau: 3, nom: 'Deux derniers pas', conseil: 'L’avant-dernier pas long et bas, le dernier court et rapide, les bras montent. À la moitié de ta force.' },
  { pour: 'detente', travail: 'reception', niveau: 1, nom: 'Petit saut et statue', conseil: 'Saute un peu, atterris sans bruit et ne bouge plus 2 secondes. Genoux au-dessus des pieds.' },
  { pour: 'detente', travail: 'reception', niveau: 2, nom: 'Petit saut sur un pied et statue', cotes: JAMBES, conseil: 'Tout petit saut vers l’avant, tiens 2 secondes. Le genou ne rentre pas vers l’intérieur.' },
  { pour: 'detente', travail: 'reception', niveau: 3, nom: 'Quart de tour et statue', conseil: 'Saute en tournant d’un quart de tour, atterris sur deux pieds, tiens 2 secondes. Une fois à gauche, une fois à droite.' },

  { pour: 'basket', travail: 'mains', niveau: 1, nom: 'Tours de ballon', conseil: 'Autour de la tête, de la taille, des genoux. Change de sens à la moitié.' },
  { pour: 'basket', travail: 'mains', niveau: 2, nom: 'Huit entre les jambes', conseil: 'Le ballon passe entre les jambes en dessinant un 8, sans toucher le sol.' },
  { pour: 'basket', travail: 'mains', niveau: 3, nom: 'Lâcher et rattraper derrière', conseil: 'Ballon entre les jambes, une main devant et une derrière. Lâche, inverse les mains, rattrape.' },
  { pour: 'basket', travail: 'regard', niveau: 1, nom: 'Dribble en regardant loin', cotes: MAINS, conseil: 'Ballon sous la hanche, bout des doigts. Fixe le cercle, jamais le ballon.' },
  { pour: 'basket', travail: 'regard', niveau: 2, nom: 'Dribble haut puis bas', cotes: MAINS, conseil: 'Trois dribbles à la hanche, trois au genou, la tête reste levée.' },
  { pour: 'basket', travail: 'regard', niveau: 3, nom: 'Dribble et balle de tennis', cotes: MAINS, conseil: 'Tu dribbles d’une main, l’autre lance et rattrape une petite balle.' },
  { pour: 'basket', travail: 'pieds', niveau: 1, nom: 'Dribble en pas chassés', conseil: 'Main la plus loin du défenseur, bassin bas. Change de main à chaque retour.' },
  { pour: 'basket', travail: 'pieds', niveau: 2, nom: 'Dribble sur un pied', cotes: JAMBES, conseil: 'Tiens en équilibre et dribble. Change de main sans poser le pied.' },
  { pour: 'basket', travail: 'pieds', niveau: 3, nom: 'Dribble et carré au sol', conseil: 'Tes pieds font un carré, avant, côté, arrière, et le ballon garde son rythme.' },
  { pour: 'basket', travail: 'arret', niveau: 1, nom: 'Arrêt en deux temps', conseil: 'Deux dribbles, arrêt gauche puis droite, genoux pliés. Une fois sur deux, commence par l’autre pied.' },
  { pour: 'basket', travail: 'arret', niveau: 2, nom: 'Arrêt et pivot', cotes: JAMBES, conseil: 'Arrête-toi, puis tourne autour de cette jambe. Le pied de pivot ne glisse pas.' },
  { pour: 'basket', travail: 'arret', niveau: 3, nom: 'Arrêt pivot et feinte de tir', conseil: 'Arrêt, demi-tour sur un pied, regard vers le cercle, ballon qui monte. Puis repars.' },
  { pour: 'basket', travail: 'changement', niveau: 1, nom: 'Changement de main devant', conseil: 'Ballon bas et rapide d’une main à l’autre, l’épaule suit.' },
  { pour: 'basket', travail: 'changement', niveau: 2, nom: 'Changement entre les jambes', conseil: 'Un pied devant, un ballon qui passe entre. Lentement d’abord.' },
  { pour: 'basket', travail: 'changement', niveau: 3, nom: 'Devant puis entre les jambes', conseil: 'Tu enchaînes les deux changements en marchant, la tête levée.' },
];
