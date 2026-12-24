// Demi-terrain FIBA, en mètres. (0, 0) = coin gauche, côté panier.
export const TERRAIN = {
  largeur: 15, profondeur: 11, // on dessine 11 m sur 14 : au-delà, on ne tire presque jamais
  panier: { x: 7.5, y: 1.575 },
  rayon3: 6.75, ecart3: 6.6,   // la ligne à 3 points est droite dans les corners, à 6,60 m de l'axe
  raquette: { largeur: 4.9, longueur: 5.8 },
};
// Hauteur où la partie droite rejoint l'arc de cercle.
export const FIN_CORNER = TERRAIN.panier.y + Math.sqrt(TERRAIN.rayon3 ** 2 - TERRAIN.ecart3 ** 2);

export const ZONES = [
  { id: 'raquette', nom: 'Raquette' }, { id: 'mi', nom: 'Mi-distance' }, { id: 'corner', nom: 'Corner' },
  { id: 'trois', nom: '3 points' }, { id: 'lf', nom: 'Lancers francs' },
];

export function zoneTir(tir) {
  if (tir.lf) return 'lf';
  const dx = Math.abs(tir.x - TERRAIN.panier.x);
  if (tir.y <= FIN_CORNER) { if (dx > TERRAIN.ecart3) return 'corner'; }
  else if (Math.hypot(dx, tir.y - TERRAIN.panier.y) > TERRAIN.rayon3) return 'trois';
  return dx <= TERRAIN.raquette.largeur / 2 && tir.y <= TERRAIN.raquette.longueur ? 'raquette' : 'mi';
}

export function compter(tirs) {
  const marques = tirs.filter((t) => t.ok).length;
  return { marques, tentes: tirs.length, pct: tirs.length ? (100 * marques) / tirs.length : null };
}
export const parZone = (tirs) => ZONES.map((zone) => ({ zone, ...compter(tirs.filter((t) => zoneTir(t) === zone.id)) }));
export const tirsDuJeu = (tirs) => tirs.filter((t) => !t.lf);
export const troisPoints = (tirs) => tirs.filter((t) => ['corner', 'trois'].includes(zoneTir(t)));

// Réunit les tirs pris au même endroit (à moins de `rayon` mètres) pour les afficher ensemble.
export function positions(tirs, rayon) {
  const groupes = [];
  for (const t of tirs) {
    if (t.lf) continue;
    let g = groupes.find((p) => Math.hypot(p.x - t.x, p.y - t.y) <= rayon);
    if (!g) groupes.push(g = { x: t.x, y: t.y, marques: 0, tentes: 0 });
    g.tentes += 1;
    if (t.ok) g.marques += 1;
  }
  return groupes;
}

export function moyennesMatchs(activites) {
  const matchs = activites.filter((a) => a.match);
  if (!matchs.length) return null;
  const moyenne = (f) => matchs.reduce((t, a) => t + f(a), 0) / matchs.length;
  return {
    nombre: matchs.length, duree: moyenne((a) => a.duree),
    points: moyenne((a) => a.match.points), rebonds: moyenne((a) => a.match.rebonds), passes: moyenne((a) => a.match.passes),
  };
}
export function erreursMatch(m) {
  const e = {};
  for (const [c, max] of [['points', 200], ['rebonds', 100], ['passes', 100]]) {
    if (!(Number.isInteger(m[c]) && m[c] >= 0 && m[c] <= max)) e[c] = `Un nombre entier entre 0 et ${max}.`;
  }
  return e;
}
