// type 'charge' : on note le poids soulevé, le progrès = max estimé.
// type 'corps'  : au poids du corps, le progrès = nombre de répétitions.
// type 'temps'  : on tient une position, le progrès = nombre de secondes.
export const EXERCICES = [
  { id: 'developpe-couche', nom: 'Développé couché', groupe: 'Haut du corps', type: 'charge' },
  { id: 'developpe-halteres', nom: 'Développé haltères', groupe: 'Haut du corps', type: 'charge' },
  { id: 'developpe-militaire', nom: 'Développé épaules', groupe: 'Haut du corps', type: 'charge' },
  { id: 'rowing', nom: 'Rowing barre', groupe: 'Haut du corps', type: 'charge' },
  { id: 'tirage', nom: 'Tirage poulie haute', groupe: 'Haut du corps', type: 'charge' },
  { id: 'curl', nom: 'Curl biceps', groupe: 'Haut du corps', type: 'charge' },
  { id: 'triceps', nom: 'Extension triceps', groupe: 'Haut du corps', type: 'charge' },
  { id: 'elevations', nom: 'Élévations latérales', groupe: 'Haut du corps', type: 'charge' },
  { id: 'pompes', nom: 'Pompes', groupe: 'Haut du corps', type: 'corps' },
  { id: 'tractions', nom: 'Tractions', groupe: 'Haut du corps', type: 'corps' },
  { id: 'dips', nom: 'Dips', groupe: 'Haut du corps', type: 'corps' },
  { id: 'squat', nom: 'Squat', groupe: 'Jambes', type: 'charge' },
  { id: 'souleve-de-terre', nom: 'Soulevé de terre', groupe: 'Jambes', type: 'charge' },
  { id: 'trap-bar', nom: 'Soulevé barre hexagonale', groupe: 'Jambes', type: 'charge' },
  { id: 'souleve-roumain', nom: 'Soulevé de terre roumain', groupe: 'Jambes', type: 'charge' },
  { id: 'presse', nom: 'Presse à cuisses', groupe: 'Jambes', type: 'charge' },
  { id: 'hip-thrust', nom: 'Hip thrust', groupe: 'Jambes', type: 'charge' },
  { id: 'mollets', nom: 'Mollets debout', groupe: 'Jambes', type: 'charge' },
  { id: 'fentes', nom: 'Fentes', groupe: 'Jambes', type: 'corps' },
  { id: 'squat-bulgare', nom: 'Squat bulgare', groupe: 'Jambes', type: 'corps' },
  { id: 'squat-saute', nom: 'Squat sauté', groupe: 'Jambes', type: 'corps' },
  { id: 'abdos', nom: 'Relevés de buste', groupe: 'Tronc', type: 'corps' },
  { id: 'gainage', nom: 'Gainage', groupe: 'Tronc', type: 'temps' },
  { id: 'releves-jambes', nom: 'Relevés de jambes', groupe: 'Tronc', type: 'corps' },
];
export const EXERCICE_FORCE = 'developpe-couche'; // celui qui donne le rang de force
export const REPOS = [60, 90, 120, 180]; // secondes proposées
