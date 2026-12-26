// LE CONTENU DE L'ASSISTANT DE PROGRAMME. Tout se change ici.
// Sources lues : méta-analyse JSSM 2024 (sauts + musculation : environ +5 cm, sauts seuls : environ +2 cm),
// étude 2025 sur les ados (2 à 3 séances par semaine, 8 semaines ou plus, 1 à 2 min de repos).
import { etapeCoordination, niveauDe } from '../logique/coordination.js';

export const OBJECTIFS = [
  { id: 'detente', nom: 'Sauter plus haut' },
  { id: 'forme', nom: 'Être en forme' },
  { id: 'endurance', nom: 'Endurance' },
];
export const REGLES = {
  ecartSauts: 2,        // jours entre deux séances de sauts (48 h)
  sautsParSemaine: 2,
  joursMax: 6,          // toujours au moins un jour de repos, club compris
  joursAuDebut: 4,      // jours de sport les 2 premières semaines, club compris (ou un de plus que d'habitude). Puis un de plus toutes les 2 semaines
  sautsAvecClub: 4,     // jours de sauts par semaine en tout, entraînements en club compris
  allegeeToutesLes: 4,  // une semaine plus légère sur 4
  contrebasDes: 7,      // sauts en contrebas : pas avant la semaine 7
  semaines: [8, 10, 12],
};
export const ECHAUFFEMENT = 'Échauffement 10 min : footing léger, talons-fesses, montées de genoux, fentes, petits sauts';
// Les mêmes échauffements, minute par minute, pour la séance guidée : [nom, secondes, conseil].
export const ECHAUFFEMENTS = {
  10: [['Footing léger', 240, 'Tu dois pouvoir parler.'], ['Talons-fesses', 60, 'Petits pas, buste droit.'], ['Montées de genoux', 60, 'Sur l’avant du pied, sans forcer.'],
    ['Fentes en marchant', 120, 'Grand pas, genou arrière près du sol, dos droit.'], ['Petits sauts sur place', 120, 'De plus en plus haut, atterris sans bruit.']],
  6: [['Marche tranquille', 240, 'Sans forcer.'], ['Mouvements lents', 120, 'Bouge seulement ce qui ne fait pas mal.']], // quand une zone fait mal
  5: [['Marche rapide ou petit footing', 120, 'Pour monter en température.'], ['Cercles de bras et d’épaules', 60, 'Vers l’avant, puis vers l’arrière.'], ['Squats sans poids', 60, 'Lentement, talons au sol.'], ['Pompes faciles ou gainage', 60, 'Sur les genoux si besoin : c’est juste pour chauffer.']],
};
// Pour ne pas se lasser : l'exercice de sauts change toutes les 2 semaines, le nombre de sauts non.
const SAUTS = ['Sauts sur place, bras libres', 'Sauts en longueur, réception tenue 2 s', 'Sauts départ arrêté, 2 s en bas', 'Sauts sur une caisse basse, descente en marchant'];
const APPUIS = ['Bonds latéraux et cloche-pied', 'Patineurs, réception tenue 2 s', 'Pas chassés puis saut vertical'];
const RESERVE = 'garde 2 répétitions de réserve';
// Juste après l'échauffement, quand les jambes sont fraîches. Avec un ballon les jours de tirs : aucun saut.
const COORDO = (pour) => (c = {}) => etapeCoordination(pour, { niveau: niveauDe(c.variante), minutes: c.allegee ? 3 : 5, decalage: c.semaine ?? 0 });
const APPUIS_JAMBES = COORDO('detente'), BALLON = COORDO('basket');

// Pas plus de minutes que ce que tes jambes connaissent (voir COURSE dans charge.js).
const courir = (minutes, c) => Math.min(minutes, c.course ?? Infinity);

// c : { series (2 ou 3), contrebas, allegee, variante, course }. course : les minutes de course à ne pas dépasser. nombre : le total de sauts, affiché par le coach.
export const SEANCES = {
  force: { titre: 'Sauts et force', sport: 'muscu', duree: 65, sauts: true, nombre: (c) => c.series * 5,
    salle: (c) => ({ exercices: ['squat', 'trap-bar', 'mollets', 'gainage'], etapes: [ECHAUFFEMENT, APPUIS_JAMBES(c), `${SAUTS[(c.variante ?? 0) % SAUTS.length]} : ${c.series} × 5, 2 min de repos`, `Squat : ${c.series} × 6, ${RESERVE}`,
      `Soulevé barre hexagonale léger et rapide : ${c.series} × 4`, `Mollets : ${c.series} × 12`, 'Gainage : 3 × 30 s'] }),
    maison: (c) => ({ exercices: ['squat-bulgare', 'fentes', 'gainage'], etapes: [ECHAUFFEMENT, APPUIS_JAMBES(c), `${SAUTS[(c.variante ?? 0) % SAUTS.length]} : ${c.series} × 5, 2 min de repos`, `Squat bulgare : ${c.series} × 8 par jambe, ${RESERVE}`,
      `Fentes : ${c.series} × 8 par jambe`, `Montées sur pointes, une jambe : ${c.series} × 12`, 'Gainage : 3 × 30 s'] }) },
  dunk: { titre: 'Sauts avec élan', sport: 'basket', duree: 55, sauts: true, nombre: (c) => c.series * 5 + (c.allegee ? 5 : 8),
    toujours: (c) => ({ etapes: [ECHAUFFEMENT, APPUIS_JAMBES(c), c.contrebas ? 'Sauts en contrebas, caisse de 30 cm maximum : 3 × 4, réception souple' : `${APPUIS[(c.variante ?? 0) % APPUIS.length]} : ${c.series} × 5`,
      `Dunks ou touches de planche avec élan : ${c.allegee ? 5 : 8} essais, 2 min de repos entre chaque`, 'Tirs tranquilles : 15 min', 'Arrête dès que tu sautes moins haut'] }) },
  haut: { titre: 'Haut du corps', sport: 'muscu', duree: 50,
    salle: (c) => ({ exercices: ['developpe-couche', 'rowing', 'tractions', 'gainage'], etapes: ['Échauffement 5 min', `Développé couché : ${c.series} × 8, ${RESERVE}`, `Rowing : ${c.series} × 10`, `Tractions ou tirage : ${c.series} × 8`, 'Gainage : 3 × 30 s'] }),
    maison: (c) => ({ exercices: ['pompes', 'dips', 'gainage'], etapes: ['Échauffement 5 min', `Pompes : ${c.series} × 10, ${RESERVE}`, `Dips sur chaise stable : ${c.series} × 8`, `Gainage face et côtés : ${c.series} × 30 s`] }) },
  complet: { titre: 'Tout le corps', sport: 'muscu', duree: 55,
    salle: (c) => ({ exercices: ['squat', 'developpe-couche', 'rowing', 'gainage'], etapes: [ECHAUFFEMENT, `Squat : ${c.series} × 8, ${RESERVE}`, `Développé couché : ${c.series} × 8`, `Rowing : ${c.series} × 10`, 'Gainage : 3 × 30 s'] }),
    maison: (c) => ({ exercices: ['fentes', 'pompes', 'gainage'], etapes: [ECHAUFFEMENT, `Fentes : ${c.series} × 10 par jambe`, `Pompes : ${c.series} × 10, ${RESERVE}`, 'Gainage : 3 × 30 s'] }) },
  facile: { titre: 'Endurance facile', sport: 'course', duree: 35, toujours: (c) => { const n = courir(c.allegee ? 20 : 30, c); return { duree: n + 5, etapes: [`${n} min à une allure où tu peux parler`, '5 min de marche pour finir'] }; } },
  balade: { titre: 'Balade tranquille', sport: 'marche', duree: 40, toujours: (c) => { const n = c.allegee ? 25 : 40; return { duree: n, etapes: [`${n} min de marche, à une allure où tu peux parler`] }; } },
  nage: { titre: 'Nage tranquille', sport: 'natation', duree: 40, toujours: (c) => { const n = c.allegee ? 20 : 30; return { duree: n + 10, etapes: ['5 min doucement pour chauffer', `${n} min à ton rythme, avec une pause au bord dès que tu en as besoin`, '5 min très lentement pour finir'] }; } },
  velo: { titre: 'Vélo tranquille', sport: 'velo', duree: 45, toujours: (c) => ({ etapes: [`${c.allegee ? 30 : 45} min à une allure où tu peux parler`] }) },
  rythme: { titre: 'Course par morceaux', sport: 'course', duree: 40, toujours: (c) => { const n = Math.max(3, Math.min(c.allegee ? 5 : 8, Math.floor((courir(99, c) - 15) / 2))); return { duree: 15 + 2 * n, etapes: ['10 min de footing facile', `${n} fois : 1 min vite, 1 min en trottinant`, '5 min de retour au calme'] }; } },
  longue: { titre: 'Sortie longue', sport: 'course', duree: 55, toujours: (c) => { const n = courir(c.allegee ? 35 : 50, c); return { duree: n + 5, etapes: [`${n} min lentement, marche si besoin`] }; } },
  appuis: { titre: 'Coordination pour sauter', sport: 'basket', duree: 15, toujours: (c) => ({ etapes: ['Échauffement 5 min', APPUIS_JAMBES(c)] }) },
  ballon: { titre: 'Coordination au ballon', sport: 'basket', duree: 15, toujours: (c) => ({ etapes: ['Échauffement 5 min', BALLON(c)] }) },
  shoot: { titre: 'Tirs tranquilles', sport: 'basket', duree: 45, toujours: (c) => ({ etapes: ['Échauffement 5 min', BALLON(c), '5 spots, 10 tirs par spot', '20 lancers francs', 'Sans sauts maximum'] }) },
};
// L'ordre dans lequel les autres jours se remplissent.
export const SUITES = {
  detente: { reste: ['haut', 'shoot', 'facile', 'haut'], garder: ['force', 'dunk', 'complet', 'haut', 'facile', 'shoot', 'velo'] },
  forme: { reste: ['complet', 'facile', 'haut', 'shoot', 'complet', 'velo'], garder: ['complet', 'facile', 'haut', 'velo', 'shoot'] },
  endurance: { reste: ['facile', 'rythme', 'complet', 'longue', 'velo', 'haut'], garder: ['facile', 'longue', 'rythme', 'complet', 'velo', 'haut'] },
}; // garder : ce qui reste en premier quand il y a trop de jours au début
