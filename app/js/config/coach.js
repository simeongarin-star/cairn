// LES RÈGLES ET LES CONSEILS DU COACH. Pas d'IA : tout est écrit ici, et se change ici.
export const QUESTIONS = [
  { id: 'douleur', nom: 'As-tu mal quelque part ?', choix: [[0, 'Non'], [1, 'Une gêne'], [2, 'Oui, mal']] },
  { id: 'fatigue', nom: 'Tes jambes ?', choix: [[0, 'Fraîches'], [1, 'Normales'], [2, 'Lourdes']] },
  { id: 'sommeil', nom: 'Ta nuit ?', choix: [[0, 'Bonne'], [1, 'Moyenne'], [2, 'Mauvaise']] },
  { id: 'malade', nom: 'Es-tu malade ?', choix: [[0, 'Non'], [1, 'Rhume'], [2, 'Fièvre']] },
];
// « Où as-tu mal ? » evite : les exercices qui font travailler cette zone. seances : les séances entières à éviter. bas : la zone sert à courir et à sauter.
// De quoi rester prudent, pas un diagnostic. Dans le doute, un exercice est dans la liste.
const SQUATS = ['squat', 'squat-bulgare', 'fentes', 'presse', 'squat-saute'], SOULEVES = ['souleve-de-terre', 'trap-bar', 'souleve-roumain'], POUSSER = ['developpe-couche', 'developpe-halteres', 'developpe-militaire', 'pompes', 'dips'], TIRER = ['rowing', 'tirage', 'tractions'];
const COURIR = ['facile', 'rythme', 'longue', 'balade', 'nage'], SAUTER = ['force', 'dunk', 'appuis', 'ballon'];
export const ZONES_CORPS = [
  { id: 'epaule', nom: 'Épaule', de: 'à l’épaule', cote: 'gauche', evite: [...POUSSER, ...TIRER, 'elevations', 'triceps'], seances: ['shoot', 'dunk', 'ballon', 'nage'] },
  { id: 'dos', nom: 'Dos', de: 'au dos', cote: 'gauche', bas: true, evite: [...SQUATS, ...SOULEVES, 'rowing', 'developpe-militaire', 'hip-thrust', 'abdos', 'releves-jambes', 'dips'], seances: [...COURIR, ...SAUTER, 'velo', 'shoot'] },
  { id: 'hanche', nom: 'Hanche ou aine', de: 'à la hanche', cote: 'gauche', bas: true, evite: [...SQUATS, ...SOULEVES, 'hip-thrust', 'releves-jambes', 'abdos'], seances: [...COURIR, ...SAUTER, 'velo', 'shoot'] },
  { id: 'genou', nom: 'Genou', de: 'au genou', cote: 'gauche', bas: true, evite: [...SQUATS, ...SOULEVES, 'hip-thrust', 'mollets'], seances: [...COURIR, ...SAUTER, 'velo', 'shoot'] },
  { id: 'bras', nom: 'Coude ou poignet', de: 'au bras', cote: 'droite', evite: [...POUSSER, ...TIRER, 'curl', 'triceps', 'souleve-de-terre', 'trap-bar', 'souleve-roumain', 'elevations'], seances: ['shoot', 'dunk', 'ballon', 'appuis', 'nage'] },
  { id: 'cuisse', nom: 'Cuisse', de: 'à la cuisse', cote: 'droite', bas: true, evite: [...SQUATS, ...SOULEVES, 'hip-thrust', 'releves-jambes'], seances: [...COURIR, ...SAUTER, 'velo', 'shoot'] },
  { id: 'mollet', nom: 'Mollet ou tibia', de: 'au mollet', cote: 'droite', bas: true, evite: [...SQUATS, ...SOULEVES, 'mollets'], seances: [...COURIR, ...SAUTER, 'velo', 'shoot'] },
  { id: 'cheville', nom: 'Cheville ou pied', de: 'à la cheville', cote: 'droite', bas: true, evite: [...SQUATS, ...SOULEVES, 'mollets'], seances: [...COURIR, ...SAUTER, 'velo', 'shoot'] },
];
// Ce qui peut prendre la place d'un exercice retiré : le premier qui ne touche aucune zone douloureuse.
export const A_LA_PLACE = {
  salle: [['developpe-couche', 'Développé couché : 2 × 8'], ['tirage', 'Tirage poulie haute : 2 × 10'], ['curl', 'Curl biceps : 2 × 12'], ['presse', 'Presse à cuisses : 2 × 12'], ['hip-thrust', 'Hip thrust : 2 × 12'], ['gainage', 'Gainage : 3 × 30 s'], ['abdos', 'Relevés de buste : 2 × 12'], ['mollets', 'Mollets debout : 2 × 12']],
  maison: [['pompes', 'Pompes : 2 × 10'], ['fentes', 'Fentes : 2 × 8 par jambe'], ['abdos', 'Relevés de buste : 2 × 12'], ['gainage', 'Gainage : 3 × 30 s'], ['releves-jambes', 'Relevés de jambes : 2 × 10'], ['mollets', 'Mollets debout : 2 × 12']],
};
export const ECHAUFFEMENT_DOUX = 'Échauffement 6 min : marche tranquille, puis mouvements lents là où ça ne fait pas mal';
export const URGENCES = 'Mal à la poitrine, malaise, choc à la tête, ou membre déformé : tu arrêtes tout et tu appelles le 15 ou le 112.';
export const LIMITES = {
  joursDeSauts: 4,   // sur 7 jours, matchs et club compris. Choix prudent, pas un chiffre d'étude.
  gene: 3,           // une gêne notée 3 fois en 7 jours : il faut la montrer
  zoneQuiDure: 5,    // la même zone, 5 jours sur 14 : pareil
  gardes: 60,        // réponses gardées
  finDesDebuts: 16,  // séances en 8 semaines : au-delà, « je débute » ne compte plus
};
// ---- CE QUE LE COACH SAIT DE TOI (page #/coach/profil). Ça peut seulement alléger.
export const NIVEAUX = [['debut', 'Je débute'], ['regulier', 'Régulier'], ['habitue', 'Habitué']];
export const AGES = [['mineur', 'Moins de 18 ans'], ['majeur', '18 ans ou plus']];
export const BLESSURES = [['fragile', 'Encore sensible'], ['guerie', 'Guérie']];
// Quoi proposer un jour libre, selon tes sports. Le foot et le tennis se jouent à plusieurs : à la place, un footing facile.
export const SEANCE_DU_SPORT = { basket: 'complet', muscu: 'complet', course: 'facile', foot: 'facile', tennis: 'facile', velo: 'velo', rando: 'balade', marche: 'balade', natation: 'nage' };
// Un geste court par zone, à glisser dans l'échauffement. Pour la cheville, l'équilibre est ce qui est le mieux prouvé contre une nouvelle entorse.
export const PREVENTION = {
  epaule: 'cercles de bras lents, puis tire un élastique vers toi, coudes au corps.',
  dos: 'gainage court, le dos plat. Ramasse une charge avec les jambes.',
  hanche: 'balancements de jambe, doux, d’avant en arrière.',
  genou: 'demi-squats lents, le genou au-dessus du pied, jamais vers l’intérieur.',
  bras: 'rotations de poignet, sans poids.',
  cuisse: 'talons-fesses lents. Accélère petit à petit avant de sprinter.',
  mollet: 'monte sur la pointe des pieds, redescends lentement.',
  cheville: 'équilibre sur un pied, 30 secondes de chaque côté. C’est ce qui évite le plus de nouvelles entorses.',
};
// Ce qui fatigue vraiment les jambes : le coach n'enchaîne pas dessus. Repères prudents, à ajuster ici.
export const JAMBES = {
  basket: 75,                                       // minutes de basket sans match
  seriesMuscu: 5,                                   // séries d'exercices du groupe « Jambes » dans la séance
  sorties: {                                        // à partir de cette durée (min), cette distance (km) ou cette montée (m)
    course: { duree: 60, distance: 10, denivele: 400 }, velo: { duree: 120, distance: 50, denivele: 800 },
    rando: { duree: 180, distance: 15, denivele: 600 }, marche: { duree: 180, distance: 15, denivele: 600 }, foot: { duree: 75 }, tennis: { duree: 90 },
  },
  genres: ['force', 'dunk', 'complet', 'rythme', 'longue'], // séances du programme qui les font beaucoup travailler
};
// Pareil pour les bras, les épaules, les pecs et le dos.
export const HAUT = {
  seriesMuscu: 6,                                   // séries d'exercices du groupe « Haut du corps »
  genres: ['haut'],
};
export const BIEN_SAUTER = [
  'Atterris sans bruit, genoux au-dessus des pieds, jamais vers l’intérieur.',
  'Chaque saut à fond, puis une vraie pause. Enchaîner fatigue sans faire sauter plus haut.',
  'Dès que tu sautes moins haut, c’est fini pour aujourd’hui.',
  'Une douleur au genou ou au tendon : tu arrêtes, même si tu es chaud.',
];
// Un conseil par exercice, montré pendant la séance.
export const GESTES = {
  squat: 'Squat : pieds à plat, dos droit, descends en contrôlant puis remonte vite.',
  'trap-bar': 'Barre hexagonale : dos plat, pousse le sol avec les jambes. Léger et rapide.',
  mollets: 'Mollets : monte tout en haut, 1 seconde, descends lentement.',
  gainage: 'Gainage : fesses serrées, dos plat. Arrête quand le bassin tombe.',
  'squat-bulgare': 'Squat bulgare : pied avant à plat, descends droit, tiens-toi à un mur si tu trembles.',
  fentes: 'Fentes : grand pas, le genou arrière frôle le sol, le buste reste droit.',
  'developpe-couche': 'Développé couché : quelqu’un à côté de toi, omoplates serrées, pieds au sol.',
  rowing: 'Rowing : dos plat, tire les coudes vers l’arrière.',
  tractions: 'Tractions : sans élan, descends jusqu’en bas.',
  pompes: 'Pompes : corps droit, coudes à 45°. Sur les genoux si besoin.',
  dips: 'Dips : chaise calée contre un mur, descends seulement tant que l’épaule ne tire pas.',
  'developpe-halteres': 'Développé haltères : coudes un peu rentrés, descends en contrôlant, les deux haltères à la même hauteur.',
  'developpe-militaire': 'Développé épaules : abdos et fesses serrés, pousse droit au-dessus de la tête sans creuser le dos.',
  tirage: 'Tirage poulie haute : buste droit, tire la barre vers le haut de la poitrine, jamais derrière la nuque.',
  curl: 'Curl biceps : coudes collés au corps, le dos ne bouge pas, redescends lentement.',
  triceps: 'Extension triceps : seuls les avant-bras bougent, coudes fixes, tends les bras sans à-coup.',
  elevations: 'Élévations latérales : léger, bras à peine pliés, monte jusqu’aux épaules et pas plus haut.',
  'souleve-de-terre': 'Soulevé de terre : barre contre les jambes, dos plat du début à la fin. Si le dos s’arrondit, c’est trop lourd.',
  'souleve-roumain': 'Soulevé de terre roumain : genoux à peine pliés, recule les fesses, dos plat. Arrête quand l’arrière des cuisses tire.',
  presse: 'Presse à cuisses : bas du dos collé au siège, genoux dans l’axe des pieds, ne verrouille pas les jambes en haut.',
  'hip-thrust': 'Hip thrust : haut du dos sur le banc, pousse dans les talons, serre les fesses en haut sans cambrer.',
  'squat-saute': 'Squat sauté : descends un peu, saute à fond, atterris sans bruit. Repose-toi vraiment entre les séries.',
  abdos: 'Relevés de buste : enroule le dos doucement, ne tire pas sur la nuque avec les mains.',
  'releves-jambes': 'Relevés de jambes : pas d’élan, garde le bas du dos plaqué. Plie les genoux si ça tire.',
};
