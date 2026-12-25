// QUOI EMPORTER. Tout se change ici : les textes, et à partir de combien de minutes.
// Boire : de l'eau suffit sous une heure ; au-delà, un peu de sucre et de sel (Vidal, l'Équilibre alimentaire du sportif). Les durées pour manger sont des repères simples de Cairn, pas un régime.
export const REPAS = { encas: 60, casseCroute: 90, repas: 180 }; // minutes de sortie
export const BOISSON = { titre: 'Boisson maison pour 1 L', texte: '1 L d’eau, 2 cuillères à soupe de sucre ou de miel, un quart de cuillère à café de sel, et le jus d’une orange.', source: 'https://www.vidal.fr/sante/nutrition/equilibre-alimentaire-sportif/besoins-eau-sportifs/que-boire.html' };
export const MANGER = {
  encas: ['Un petit en-cas', 'Une banane, une compote ou une barre, au cas où tu as un coup de mou.'],
  casseCroute: ['Un casse-croûte', 'Une banane, des fruits secs, un morceau de pain. Mange un peu après 45 min, puis toutes les 45 min, sans attendre d’avoir faim.'],
  repas: ['De quoi vraiment manger', 'Un sandwich et deux ou trois en-cas. Un peu toutes les 45 min, et une vraie pause au milieu, à l’ombre ou au chaud.'],
};
// des : à partir de ces minutes. si : seulement quand la météo l'annonce (genre d'alerte).
export const AFFAIRES = {
  velo: [
    { nom: 'Casque', detail: 'Bien serré : deux doigts sous la sangle.' },
    { nom: 'De quoi réparer', detail: 'Une chambre à air, des démonte-pneus et une petite pompe.', des: 45 },
  ],
  course: [{ nom: 'Tes chaussures de course', detail: 'Pas une paire neuve pour une longue sortie.', des: 60 }],
  rando: [
    { nom: 'Bonnes chaussures', detail: 'Déjà portées, avec des chaussettes qui montent.' },
    { nom: 'Une couche chaude', detail: 'En haut, il fait plus froid et ça souffle.', des: 90 },
    { nom: 'Petite trousse', detail: 'Pansements, bande, couverture de survie.', des: 120 },
  ],
  marche: [{ nom: 'Bonnes chaussures', detail: 'Celles que tu connais déjà.', des: 60 }],
};
export const POUR_TOUS = [
  { nom: 'Téléphone bien chargé', detail: 'Le GPS consomme : pars à plus de 80 %.', des: 45 },
  { nom: 'Prévenir quelqu’un', detail: 'Dis où tu vas et à quelle heure tu rentres.', des: 90 },
  { nom: 'Batterie de secours', detail: 'Au-delà de 3 h de GPS, un téléphone peut lâcher.', des: 180 },
  { nom: 'Veste de pluie', detail: 'Il peut pleuvoir pendant ta sortie.', si: 'pluie' },
  { nom: 'Lampe et gilet clair', detail: 'Il fera nuit : être vu compte autant que voir.', si: 'nuit' },
  { nom: 'Casquette et crème solaire', detail: 'Remets de la crème toutes les 2 h.', si: 'soleil' },
  { nom: 'Gants et bonnet', detail: 'Avec le vent, les doigts lâchent en premier.', si: 'froid' },
];
