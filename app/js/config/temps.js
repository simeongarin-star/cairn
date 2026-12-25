// CHALEUR, FROID, VENT ET EAU AVANT UNE SORTIE. Tout se change ici.
// Le ministère des Sports ne donne pas de température limite : ces seuils sont des choix prudents de Cairn.
// Le froid ressenti, lui, suit la formule officielle du refroidissement éolien. Boire : 200 à 300 ml toutes les 30 min, plus souvent s'il fait chaud (sports.gouv.fr).
export const CHALEUR = { attention: 28, forte: 33 };   // température ressentie, °C
export const FROID = { attention: 0, fort: -10 };      // avec le vent, °C
export const VENT = { attention: { velo: 45, autre: 60 }, fort: { velo: 65, autre: 80 } }; // rafales, km/h
export const EAU = { normale: 0.5, chaude: 0.75, tresChaude: 1, seuils: [23, 28], pause: 40, sucree: 2 }; // litres par heure ; pause : en dessous de ces minutes, rien ; sucree : au-delà de ces litres, pas que de l'eau pure
