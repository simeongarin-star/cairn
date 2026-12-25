// « QUEL JOUR SORTIR ? » : comment on note chaque jour, sur 100. Tout se change ici. Ce sont des choix de Cairn.
export const NIVEAUX_JOUR = [{ id: 'super', nom: 'Super', des: 80 }, { id: 'bien', nom: 'Bien', des: 60 }, { id: 'moyen', nom: 'Moyen', des: 35 }, { id: 'evite', nom: 'À éviter', des: 0 }];
export const NOTES = {
  // Ce que chaque alerte enlève : [légère, forte].
  alertes: { orage: [60, 90], pluie: [25, 45], nuit: [15, 60], vent: [20, 50], soleil: [15, 50], froid: [20, 50] },
  confort: { course: [6, 20], velo: [11, 25], rando: [8, 23], peche: [6, 27], marche: [8, 25], basket: [10, 25], autre: [10, 25] }, // température ressentie agréable, °C
  tot: { peche: 6, autre: 8 }, // pas de départ avant cette heure
  bord: 90, milieu: 10, // pêche : minutes autour du lever et du coucher, et ce qu'on enlève en dehors
  loin: 4,      // à partir du 5e jour, la prévision est peu sûre
  longue: 120,  // minutes : sortie qui demande des jambes fraîches
};
