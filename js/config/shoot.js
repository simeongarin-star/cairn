// LE SHOOT : les bases en dessins, et les séances guidées. Pour en ajouter une, copie un bloc de SEANCES_SHOOT.

// Les bases : [dessin (voir dessins-shoot.js), titre, consigne, à essayer].
export const BASES = [
  ['pieds', 'Les pieds', 'Écarte les pieds comme tes épaules, vers le panier. Celui du côté de ta main de tir est un tout petit peu devant.', 'Regarde tes pieds avant 10 tirs, à 1 m du panier.'],
  ['mains', 'Les mains', 'Tiens le ballon du bout des doigts, bien écartés. L’autre main reste sur le côté : elle guide, elle ne pousse pas.', 'Fais 10 tirs à 1 m avec la main de tir seulement.'],
  ['coude', 'Le coude', 'Garde le coude sous le ballon, bien plié, et pas ouvert sur le côté.', 'Fais-toi filmer de face : le coude, le ballon et le panier sont presque alignés.'],
  ['jambes', 'Les jambes', 'Plie les genoux, puis pousse. La force vient des jambes, et le ballon monte en même temps que toi.', 'Recule d’un pas et garde le même bras : ce sont les jambes qui font la différence.'],
  ['lacher', 'Le lâcher', 'Finis le bras tendu et le poignet cassé, comme pour mettre la main dans le panier. Reste comme ça jusqu’à ce que le ballon touche le cercle.', 'Garde la pose 2 secondes après chaque tir.'],
  ['arc', 'L’arc', 'Tire vers le haut, pas vers l’avant. Un ballon qui tombe d’en haut a plus de place pour rentrer.', 'Cherche le tir qui rentre sans toucher le cercle.'],
  ['geste', 'Tout ensemble', 'Un seul mouvement, sans t’arrêter en route, et le même à chaque tir. C’est ça qui compte le plus.', 'Fais 20 tirs à 2 m, tous pareils. Recule seulement si ça rentre.'],
];
export const SOURCES_SHOOT = [
  ['bons et moins bons tireurs', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8822900/'], ['régularité du lâcher', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8256521/'],
  ['3 000 lancers francs en 10 semaines', 'https://doi.org/10.1080/02640414.2012.736634'], ['varier ses tirs', 'https://doi.org/10.3389/fpsyg.2025.1709103'],
];

// Les endroits du terrain, en mètres depuis le coin gauche côté panier.
export const SPOTS = {
  pres: { nom: 'Devant le cercle', x: 7.5, y: 3.1 }, presG: { nom: 'Près, à gauche', x: 6.1, y: 2.5 }, presD: { nom: 'Près, à droite', x: 8.9, y: 2.5 },
  pas: { nom: 'Au milieu de la raquette', x: 7.5, y: 4.3 }, lf: { nom: 'Lancer franc', lf: true },
  fondG: { nom: 'Ligne de fond, à gauche', x: 3.3, y: 2 }, fondD: { nom: 'Ligne de fond, à droite', x: 11.7, y: 2 },
  coudeG: { nom: 'Coin de la raquette, à gauche', x: 4.7, y: 5.9 }, coudeD: { nom: 'Coin de la raquette, à droite', x: 10.3, y: 5.9 }, tete: { nom: 'Face au panier, à 5 m', x: 7.5, y: 6.7 },
  cornerG: { nom: 'Corner gauche', x: 0.55, y: 1.8 }, cornerD: { nom: 'Corner droit', x: 14.45, y: 1.8 },
  aileG: { nom: 'Aile gauche', x: 2.3, y: 6.6 }, aileD: { nom: 'Aile droite', x: 12.7, y: 6.6 }, axe: { nom: 'Face au panier, à 3 points', x: 7.5, y: 8.75 },
};
const partout = (spots, n, plus) => spots.map((s) => ({ spot: s, n, ...plus }));
// n : tirs à cet endroit. but : on change dès que ce nombre est marqué. suite : on change dès qu'il y en a autant d'affilée. un : un seul tir par endroit.
export const NIVEAUX_SHOOT = ['Pour commencer', 'Pour progresser', 'Comme en match'];
export const SEANCES_SHOOT = [
  { id: 'pres-du-panier', niveau: 0, nom: 'Près du panier', pour: 'Régler ton geste sans forcer', consigne: 'Le même geste à chaque tir. Garde le bras en haut après le lâcher.', etapes: [...partout(['pres', 'presG', 'presD'], 10), { spot: 'pas', n: 10 }] },
  { id: 'reculer', niveau: 0, nom: 'Reculer pas à pas', pour: 'Gagner de la distance sans abîmer ton geste', consigne: 'Tu recules dès que tu en as mis 6. Si ça ne rentre plus, reste plus près.', etapes: partout(['pres', 'pas', 'tete', 'axe'], 12, { but: 6 }) },
  { id: 'petit-cercle', niveau: 0, nom: 'Sans toucher le cercle', pour: 'Tirer avec plus d’arc', consigne: 'Cherche le tir qui rentre sans toucher le cercle. S’il rentre en le touchant, note-le quand même marqué.', etapes: partout(['pres', 'presG', 'presD', 'pas', 'lf'], 8) },
  { id: 'cinq-mi', niveau: 1, nom: '5 spots à mi-distance', pour: 'Marquer de partout à 2 points', consigne: 'Va chercher ton ballon, reviens, pose tes pieds, tire.', etapes: partout(['fondG', 'coudeG', 'tete', 'coudeD', 'fondD'], 10) },
  { id: 'cinq-trois', niveau: 1, nom: '5 spots à 3 points', pour: 'Devenir régulier de loin', consigne: 'Pousse avec les jambes. Si tu forces du bras, avance d’un pas.', etapes: partout(['cornerG', 'aileG', 'axe', 'aileD', 'cornerD'], 10) },
  { id: 'jamais-pareil', niveau: 1, nom: 'Jamais deux fois pareil', pour: 'T’adapter, comme dans un vrai match', consigne: 'Un seul tir par endroit, puis tu changes. C’est plus dur, et c’est fait exprès.', un: true,
    etapes: partout(['coudeG', 'aileD', 'pres', 'cornerG', 'tete', 'fondD', 'axe', 'presG', 'coudeD', 'aileG', 'pas', 'cornerD', 'fondG', 'tete', 'aileD', 'presD', 'coudeG', 'axe', 'fondD', 'aileG', 'pres', 'cornerD', 'coudeD', 'pas', 'cornerG', 'tete', 'presG', 'axe', 'fondG', 'coudeD'], 1) },
  { id: 'trois-de-suite', niveau: 1, nom: '3 de suite', pour: 'Rester concentré jusqu’au bout', consigne: 'Tu changes d’endroit dès que tu en mets 3 d’affilée. Sinon, au bout de 10 tirs.', etapes: partout(['presG', 'coudeG', 'tete', 'coudeD', 'presD'], 10, { suite: 3 }) },
  { id: 'tour-du-terrain', niveau: 1, nom: 'Le tour du terrain', pour: 'Trouver tes meilleurs endroits', consigne: 'Même nombre de tirs partout : à la fin, ta carte ne ment pas.', etapes: partout(['cornerG', 'fondG', 'aileG', 'coudeG', 'axe', 'tete', 'coudeD', 'aileD', 'fondD', 'cornerD'], 5) },
  { id: 'lancers-francs', niveau: 2, nom: 'Lancers francs par deux', pour: 'Gagner des points faciles en match', consigne: 'Deux tirs, puis fais le tour de la raquette en marchant. Toujours la même routine avant de tirer.', etapes: partout(Array(10).fill('lf'), 2) },
  { id: 'apres-dribble', niveau: 2, nom: 'Après un dribble', pour: 'Tirer en mouvement', consigne: 'Pars un pas plus loin, un ou deux dribbles, arrête-toi équilibré, tire. Change de côté de dribble à chaque tir.', etapes: partout(['coudeG', 'tete', 'coudeD', 'fondD', 'fondG'], 8) },
  { id: 'recevoir-tirer', niveau: 2, nom: 'Recevoir et tirer', pour: 'Être prêt avant le ballon', consigne: 'Avec quelqu’un qui te fait la passe. Seul, lance-toi le ballon devant et rattrape-le. Genoux pliés avant de recevoir.', etapes: partout(['cornerD', 'aileD', 'tete', 'aileG', 'cornerG'], 8) },
  { id: 'cinquante', niveau: 2, nom: 'Le test des 50', pour: 'Mesurer tes progrès, une fois par mois', consigne: 'Toujours les mêmes endroits, et compte tout. Échauffe-toi avant : ces tirs-là ne comptent pas.', test: true, etapes: partout(['pas', 'coudeG', 'coudeD', 'aileG', 'aileD'], 10) },
];
export const TAILLES = [[0.5, 'Courte'], [1, 'Normale'], [1.5, 'Longue']];
// Où est parti le raté, vu par le tireur.
export const RATES = { long: 'Trop long', gauche: 'À gauche', droite: 'À droite', court: 'Trop court' };
