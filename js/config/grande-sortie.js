// PRÉPARER UNE GRANDE SORTIE. Tout se change ici.
// Course : une sortie de plus de 10 % plus longue que la plus longue des 30 derniers jours va avec plus de blessures (British Journal of Sports Medicine, 2025).
// Vélo, rando et marche : pas d'étude aussi précise. 15 % par semaine est la limite haute souvent donnée par les entraîneurs, et le corps y est moins secoué.
// La course s'arrête à 15 km : c'est la distance maximale de la Fédération d'athlétisme avant 18 ans, et Cairn ne demande pas ton âge.
export const GRANDE = {
  velo: { nom: 'à vélo', depart: 15, plus: 1.15, part: 0.75, min: 20, max: 150, pas: 5, cible: 60 },
  rando: { nom: 'de rando', depart: 6, plus: 1.15, part: 0.75, min: 8, max: 35, pas: 1, cible: 20 },
  marche: { nom: 'de marche', depart: 5, plus: 1.15, part: 0.75, min: 6, max: 40, pas: 1, cible: 15 },
  course: { nom: 'de course', depart: 3, plus: 1.1, part: 0.91, min: 4, max: 15, pas: 1, cible: 10 },
}; // depart : première sortie quand on n'a rien fait depuis 6 semaines. part : la plus longue sortie d'avant doit faire au moins cette part de la grande. km partout
export const RYTHME = { recentes: 42, legereToutesLes: 4, legere: 0.7, veille: 0.5, semainesMax: 40 }; // recentes : jours ; veille : la semaine d'avant la grande sortie
// Ce que la sortie de la semaine peut remplacer dans ton programme, dans l'ordre. Jamais une séance de sauts ou de jambes.
export const REMPLACE = ['longue', 'velo', 'facile', 'rythme'];
