// LA SOUPLESSE ET LE RETOUR AU CALME. Une minute par exercice. Pas de virgule ni de « : » dans un nom, il est relu dans les étapes d'une séance.
// Ce que disent les études lues : s'étirer après l'effort ne change presque rien aux courbatures (méta-analyses de 2021 et 2025),
// et tenir un étirement 60 secondes ou plus juste avant de sauter fait perdre un peu de force (Kay et Blazevich, 2012). D'où : après la séance, jamais juste avant.
const JAMBES = ['jambe gauche', 'jambe droite'], COTES = ['côté gauche', 'côté droit'];
export const ETIREMENTS = [
  { zone: 'chevilles', nom: 'Genou vers le mur', cotes: JAMBES, conseil: 'Pied à plat face au mur, avance le genou pour le toucher. Le talon ne décolle pas.' },
  { zone: 'chevilles', nom: 'Mollet jambe tendue', cotes: JAMBES, conseil: 'Mains au mur, jambe tendue derrière, talon au sol. Avance doucement le bassin.' },
  { zone: 'chevilles', nom: 'Mollet genou plié', cotes: JAMBES, conseil: 'Même position, mais plie le genou de derrière. Tu le sens plus bas, vers le talon.' },
  { zone: 'chevilles', nom: 'Accroupi talons au sol', conseil: 'Descends en te tenant à un meuble, talons au sol, genoux dans l’axe des pieds.' },
  { zone: 'hanches', nom: 'Fente basse', cotes: JAMBES, conseil: 'Genou arrière au sol, serre la fesse, avance le bassin. Ça tire devant la hanche.' },
  { zone: 'hanches', nom: 'Cheville sur le genou', cotes: JAMBES, conseil: 'Sur le dos, pose la cheville sur l’autre genou et ramène la cuisse vers toi.' },
  { zone: 'hanches', nom: 'Papillon', conseil: 'Assis, plantes de pieds collées, dos droit. Laisse tomber les genoux sans appuyer dessus.' },
  { zone: 'hanches', nom: 'Arrière de cuisse', cotes: JAMBES, conseil: 'Talon posé devant toi, jambe presque tendue, penche le buste dos plat.' },
  { zone: 'dos', nom: 'Dos rond puis dos creux', conseil: 'À quatre pattes, arrondis le dos en soufflant, puis creuse-le en inspirant. Lentement.' },
  { zone: 'dos', nom: 'Position de l’enfant', conseil: 'Fesses sur les talons, bras loin devant, front au sol. Respire dans le dos.' },
  { zone: 'dos', nom: 'Genoux sur le côté', cotes: COTES, conseil: 'Sur le dos, genoux pliés, laisse-les descendre d’un côté. Les épaules restent au sol.' },
  { zone: 'dos', nom: 'Ouverture du buste', cotes: COTES, conseil: 'À quatre pattes, une main derrière la tête, tourne le coude vers le plafond.' },
];
export const RESPIRER = { nom: 'Respiration sur le dos', conseil: 'Mains sur le ventre. Inspire 4 secondes par le nez, souffle 6 secondes par la bouche.' };
export const ROUTINES = [
  { id: 'tout', nom: 'Tout', phrase: 'Un peu de chaque : chevilles, hanches et dos.', zones: ['chevilles', 'hanches', 'dos'] },
  { id: 'chevilles', nom: 'Chevilles', phrase: 'Pour descendre plus bas et plier mieux avant un saut.', zones: ['chevilles'] },
  { id: 'hanches', nom: 'Hanches', phrase: 'Pour les cuisses raides après la course, le vélo ou les sauts.', zones: ['hanches'] },
  { id: 'dos', nom: 'Dos', phrase: 'Après la muscu, ou une journée assis.', zones: ['dos'] },
];
