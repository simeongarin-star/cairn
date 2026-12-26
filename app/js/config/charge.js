// LA CHARGE : combien tu demandes à ton corps. Une séance = ses minutes × la difficulté ressentie (sur 10), la méthode la plus utilisée dans le sport.
// Ce que disent les études, honnêtement :
// - à la course, une sortie de plus de 10 % plus longue que la plus longue des 30 derniers jours va avec plus de blessures (5 205 coureurs, British Journal of Sports Medicine, 2025) ;
// - comparer une semaine aux précédentes ne prédit pas bien les blessures. Les pédiatres américains conseillent quand même d'augmenter de 10 à 20 % à la fois, avec au moins un jour de repos par semaine (AAP, 2024) ;
// - chez les jeunes, faire plus d'heures de sport par semaine que son âge va avec deux fois plus de blessures d'usure sérieuses (Jayanthi, 2015).
// Les autres chiffres sont des choix prudents de Cairn. Tout se change ici.
export const EFFORTS = [[1, 'Facile'], [2, 'Normal'], [3, 'Dur']];
export const POINTS = { 1: 3, 2: 5, 3: 8 }; // par minute
// Quand la difficulté n'est pas notée.
export const PAR_SPORT = { basket: 6, muscu: 5, course: 6, velo: 4, rando: 4, marche: 2, peche: 0, natation: 5, foot: 7, tennis: 6, autre: 4 };
export const PAR_GENRE = { force: 6, dunk: 6, haut: 4, complet: 5, facile: 4, velo: 3, balade: 2, nage: 4, rythme: 7, longue: 5, appuis: 3, ballon: 3, shoot: 3, reprise: 3, souplesse: 0 };
export const MATCH = { points: 8, minutes: 40, chauffe: 100 }; // minutes : au moins, sans temps de jeu noté. chauffe : les points de l'échauffement, à ajouter au temps de jeu
export const CLUB = { points: 6, minutes: 90 };   // minutes : si l'horaire manque
export const ALLEGEE = 0.7;
export const BORNES = {
  plancher: 900,      // une petite semaine normale (3 h à effort moyen) : en dessous, on ne compare pas
  enPlusDuClub: 400,
  attention: 1.3,     // au-delà de 1,3 fois l'habitude, la séance est allégée
  trop: 1.5,          // au-delà de 1,5 fois, repos
  jourActif: 90,      // un jour compte comme un jour de sport
  grosJour: 400,      // un match, ou plus d'une heure dure
  dejaFait: 150,      // assez pour aujourd'hui
  douce: 200,         // une séance douce ne dépasse pas ça
  daffilee: 6,        // jours de sport de suite, puis repos
  heures: 14,         // par semaine. Le repère des études est l'âge ; Cairn ne le demande pas et reste prudent
  arret: 14,          // jours sans sport : on repart en douceur
  arretLong: 21,      // et sans sauts
  nuits: 3,           // mauvaises nuits en 7 jours
  fievre: 8,          // jours sans forcer après une fièvre (Club des cardiologues du sport)
};
export const COURSE = { depart: 20, plus: 1.1, jours: 30 }; // minutes quand on n'a pas couru depuis un mois
