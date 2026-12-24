// Ce qu'on sait comparer. pas : taille d'un palier, pour viser une marche et pas la montagne.
export const METRIQUES = {
  pct3: { nom: 'Réussite à 3 points', unite: '%', pas: 3, decimales: 1, comment: 'Note au moins 20 tirs à 3 points.' },
  pctLF: { nom: 'Lancers francs', unite: '%', pas: 3, decimales: 1, comment: 'Note au moins 20 lancers francs.' },
  points: { nom: 'Points par match', unite: 'pts', pas: 2, decimales: 1, comment: 'Ajoute un match.' },
  rebonds: { nom: 'Rebonds par match', unite: 'reb', pas: 1, decimales: 1, comment: 'Ajoute un match.' },
  passes: { nom: 'Passes par match', unite: 'pas', pas: 1, decimales: 1, comment: 'Ajoute un match.' },
  detente: { nom: 'Détente', unite: 'cm', pas: 3, decimales: 1, comment: 'Mesure ta détente dans ton profil.' },
  vitesseSprint: { nom: 'Vitesse moyenne en sprint', unite: 'km/h', pas: 0.5, decimales: 1, comment: 'Mesure ta vitesse sur 28 m dans ton profil.' },
  vitesseCourse: { nom: 'Vitesse moyenne en course', unite: 'km/h', pas: 0.5, decimales: 1, comment: 'Ajoute une course d’au moins 1 km avec sa distance.' },
};

const SAISON = 'Saison NBA 2025-26';
// Chiffres vérifiés le 24 décembre 2026. idee : une séance proposée par l'appli, pas une citation de l'athlète.
export const ATHLETES = [
  { id: 'curry', nom: 'Stephen Curry', sport: 'Basket', quoi: `${SAISON}, 43 matchs`, source: 'landofbasketball.com',
    chiffres: { pct3: 39.3, pctLF: 92.3, points: 26.6, rebonds: 3.6, passes: 4.7 },
    exemple: 'Son adresse de loin et sur la ligne.', idee: '5 positions à 3 points, 10 tirs chacune, puis 20 lancers francs.' },
  { id: 'wembanyama', nom: 'Victor Wembanyama', sport: 'Basket', quoi: `${SAISON}, 64 matchs`, source: 'statmuse.com, landofbasketball.com',
    chiffres: { pct3: 34.9, pctLF: 82.7, points: 25, rebonds: 11.5, passes: 3.1 },
    exemple: 'Son rebond, et un grand qui sait aussi tirer.', idee: '3 × 8 prises de rebond avec remontée immédiate au panier.' },
  { id: 'lebron', nom: 'LeBron James', sport: 'Basket', quoi: `${SAISON}, 60 matchs`, source: 'realgm.com',
    chiffres: { pct3: 31.7, pctLF: 73.7, points: 20.9, rebonds: 6.1, passes: 7.2 },
    exemple: 'Un jeu complet : marquer, passer, prendre des rebonds.', idee: 'En match, vise une passe de plus que d’habitude.' },
  { id: 'keon-johnson', nom: 'Keon Johnson', sport: 'Basket', quoi: 'Record de détente des tests NBA (Draft Combine 2021), avec élan', source: 'nba.com',
    chiffres: { detente: 121.9 },
    exemple: 'Son explosivité.', idee: '4 × 5 squats sautés, bien reposé, en soignant la réception.' },
  { id: 'gressier', nom: 'Jimmy Gressier', sport: 'Course', quoi: '5 km sur route en 12 min 51 s (Lille, avril 2026)', source: 'worldathletics.org',
    chiffres: { vitesseCourse: 23.3 },
    exemple: 'Finir plus vite qu’on a commencé.', idee: '30 minutes faciles, dont les 5 dernières un peu plus rapides.' },
  { id: 'kipyegon', nom: 'Faith Kipyegon', sport: 'Course', quoi: '1 500 m en 3 min 48 s 68 (juillet 2025)', source: 'worldathletics.org',
    chiffres: { vitesseCourse: 23.6 },
    exemple: 'Tenir une allure rapide et régulière.', idee: '6 × 400 m à la même allure, 1 min 30 de repos.' },
  { id: 'sawe', nom: 'Sabastian Sawe', sport: 'Course', quoi: 'Marathon en 1 h 59 min 30 s (Londres, avril 2026)', source: 'worldathletics.org',
    chiffres: { vitesseCourse: 21.2 },
    exemple: 'L’endurance, construite sur la durée.', idee: 'Une sortie longue assez lente pour pouvoir parler.' },
  { id: 'bolt', nom: 'Usain Bolt', sport: 'Course', quoi: '100 m en 9 s 58 (Berlin, 2009)', source: 'worldathletics.org, guinnessworldrecords.com',
    chiffres: { vitesseSprint: 37.6 },
    exemple: 'La vitesse pure.', idee: '6 sprints de 30 m, 2 à 3 minutes de repos entre chaque.' },
];
