// Ajouter un sport = ajouter une ligne.
// distance : se mesure au GPS (distance et montée). longueur : une distance qu'on note soi-même, sans GPS.
// regularite : compte (ou non) comme un jour actif.
export const SPORTS = [
  { id: 'basket', nom: 'Basket',     xpParMinute: 1,   distance: false, regularite: true },
  { id: 'muscu',  nom: 'Muscu',      xpParMinute: 1,   distance: false, regularite: true },
  { id: 'course', nom: 'Course',     xpParMinute: 1.2, distance: true,  regularite: true },
  { id: 'velo',   nom: 'Vélo',       xpParMinute: 0.8, distance: true,  regularite: true },
  { id: 'rando',  nom: 'Randonnée',  xpParMinute: 0.8, distance: true,  regularite: true },
  { id: 'marche', nom: 'Marche',     xpParMinute: 0.5, distance: true,  regularite: true },
  { id: 'peche',  nom: 'Pêche',      xpParMinute: 0.2, distance: false, regularite: false },
  { id: 'natation', nom: 'Natation', xpParMinute: 1.1, distance: false, longueur: true, regularite: true },
  { id: 'foot',   nom: 'Foot',       xpParMinute: 1,   distance: false, regularite: true },
  { id: 'tennis', nom: 'Tennis',     xpParMinute: 1,   distance: false, regularite: true },
  { id: 'autre',  nom: 'Autre',      xpParMinute: 0.6, distance: false, regularite: true },
];

export const POSTES = ['Meneur', 'Arrière', 'Ailier', 'Ailier fort', 'Pivot'];

export const aDistance = (s) => Boolean(s.distance || s.longueur); // on peut noter des kilomètres
export const sportParId = (id) => SPORTS.find((s) => s.id === id) ?? SPORTS.at(-1);
