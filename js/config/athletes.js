import { JOUEURS } from './joueurs.js';

// Ce qu'on sait comparer. pas : taille d'un palier, pour viser une marche et pas la montagne.
export const METRIQUES = {
  pct3: { nom: 'Réussite à 3 points', unite: '%', pas: 3, decimales: 1, comment: 'Note au moins 20 tirs à 3 points.' },
  pctLF: { nom: 'Lancers francs', unite: '%', pas: 3, decimales: 1, comment: 'Note au moins 20 lancers francs.' },
  points: { nom: 'Points par match', unite: 'pts', pas: 2, decimales: 1, comment: 'Ajoute un match.' },
  rebonds: { nom: 'Rebonds par match', unite: 'reb', pas: 1, decimales: 1, comment: 'Ajoute un match.' },
  passes: { nom: 'Passes par match', unite: 'pas', pas: 1, decimales: 1, comment: 'Ajoute un match.' },
  detente: { nom: 'Détente avec élan', unite: 'cm', pas: 3, decimales: 1, comment: 'Mesure ta détente avec élan dans ton profil.' },
  vitesseSprint: { nom: 'Vitesse moyenne en sprint', unite: 'km/h', pas: 0.5, decimales: 1, comment: 'Mesure ta vitesse sur 28 m dans ton profil.' },
  vitesseCourse: { nom: 'Vitesse moyenne en course', unite: 'km/h', pas: 0.5, decimales: 1, comment: 'Ajoute une course d’au moins 1 km avec sa distance.' },
};

// Les façons de jouer. exemple et idee : ce que l'appli propose, pas une citation des joueurs.
export const STYLES = [
  { id: 'shoot', nom: 'Shooteurs', exemple: 'Garder toujours le même geste, même fatigué.', idee: '5 positions à 3 points, 10 tirs chacune, puis 20 lancers francs.' },
  { id: 'dunk', nom: 'Dunkeurs', exemple: 'L’explosivité, et des réceptions souples.', idee: '4 × 5 squats sautés, bien reposé, en soignant la réception.' },
  { id: 'meneur', nom: 'Meneurs', exemple: 'Lever la tête et faire jouer les autres.', idee: '10 minutes de dribble main faible, puis 5 × 10 passes en mouvement.' },
  { id: 'interieur', nom: 'Intérieurs', exemple: 'Se placer avant les autres et finir près du cercle.', idee: '3 × 8 prises de rebond avec remontée immédiate au panier.' },
  { id: 'defense', nom: 'Défenseurs', exemple: 'Rester bas et devant son joueur.', idee: '6 × 30 s de déplacements défensifs, 30 s de repos entre chaque.' },
  { id: 'complet', nom: 'Complets', exemple: 'Marquer, passer, prendre des rebonds.', idee: 'En match, vise une passe et un rebond de plus que d’habitude.' },
];
const LIGUES = { femme: 'WNBA', homme: 'NBA', aba: 'ABA et NBA' };
function joueur([id, nom, styles, infos, matchs, points, rebonds, passes, pctLF, pct3]) {
  const s = styles.split(' '), i = infos.split(' '), { exemple, idee } = STYLES.find((x) => x.id === s[0]);
  return { id, nom, sport: 'Basket', styles: s, infos: i, source: i.includes('wiki') ? 'wikipedia.org' : 'espn.com',
    quoi: `${LIGUES[i.includes('aba') ? 'aba' : i[0]]}, ${matchs.toLocaleString('fr-FR')} matchs, moyennes en carrière`,
    chiffres: { points, rebonds, passes, pctLF, ...(pct3 && { pct3 }) }, exemple, idee };
}
// Détentes avec élan, mesurées aux tests officiels d'avant la draft NBA. Celle de Carter ou de Jordan n'a jamais été mesurée officiellement : on n'invente pas.
const sauteur = ([id, nom, detente, annee, pays]) => ({ id, nom, sport: 'Basket', styles: ['detente'], infos: ['homme', pays].filter(Boolean), source: annee === 2021 ? 'topendsports.com' : 'fansided.com',
  quoi: `Détente avec élan, mesurée aux tests NBA de ${annee}`, chiffres: { detente }, exemple: STYLES[1].exemple, idee: STYLES[1].idee });

export const ATHLETES = [
  ...JOUEURS.map(joueur),
  ...[['keon-johnson', 'Keon Johnson', 121.9, 2021], ['hamidou-diallo', 'Hamidou Diallo', 113, 2017], ['jericho-sims', 'Jericho Sims', 113, 2021],
    ['pat-connaughton', 'Pat Connaughton', 111.8, 2015], ['shane-larkin', 'Shane Larkin', 111.8, 2013], ['yves-pons', 'Yves Pons', 108, 2021, 'france'], ['scottie-barnes', 'Scottie Barnes', 100.3, 2021]].map(sauteur),
  { id: 'gressier', nom: 'Jimmy Gressier', sport: 'Course', styles: ['course'], infos: ['homme', 'actuel', 'france'], quoi: '5 km sur route en 12 min 51 s (Lille, avril 2026)', source: 'worldathletics.org',
    chiffres: { vitesseCourse: 23.3 },
    exemple: 'Finir plus vite qu’on a commencé.', idee: '30 minutes faciles, dont les 5 dernières un peu plus rapides.' },
  { id: 'kipyegon', nom: 'Faith Kipyegon', sport: 'Course', styles: ['course'], infos: ['femme', 'actuel'], quoi: '1 500 m en 3 min 48 s 68 (juillet 2025)', source: 'worldathletics.org',
    chiffres: { vitesseCourse: 23.6 },
    exemple: 'Tenir une allure rapide et régulière.', idee: '6 × 400 m à la même allure, 1 min 30 de repos.' },
  { id: 'sawe', nom: 'Sabastian Sawe', sport: 'Course', styles: ['course'], infos: ['homme', 'actuel'], quoi: 'Marathon en 1 h 59 min 30 s (Londres, avril 2026)', source: 'worldathletics.org',
    chiffres: { vitesseCourse: 21.2 },
    exemple: 'L’endurance, construite sur la durée.', idee: 'Une sortie longue assez lente pour pouvoir parler.' },
  { id: 'bolt', nom: 'Usain Bolt', sport: 'Course', styles: ['course'], infos: ['homme', 'legende'], quoi: '100 m en 9 s 58 (Berlin, 2009)', source: 'worldathletics.org, guinnessworldrecords.com',
    chiffres: { vitesseSprint: 37.6 },
    exemple: 'La vitesse pure.', idee: '6 sprints de 30 m, 2 à 3 minutes de repos entre chaque.' },
];

// Les filtres de l'écran « Mes idoles ».
export const GENRES = [['', 'Tous'], ['homme', 'Hommes'], ['femme', 'Femmes']];
export const FAMILLES = [...STYLES.map((s) => [s.id, s.nom]), ['france', 'France'], ['actuel', 'Actuels'], ['legende', 'Légendes'], ['detente', 'Détente mesurée'], ['course', 'Course à pied']];
