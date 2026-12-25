import { lireNombre } from './nombres.js';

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

// Une valeur par séance ; une séance trop courte attend la suivante, pour ne jamais juger sur trois tirs. seances : de la plus ancienne à la plus récente.
export function progresTirs(seances, zone = 'jeu', minimum = 10) {
  const points = [];
  let lot = [];
  for (const a of seances) {
    lot = [...lot, ...(a.tirs ?? []).filter((t) => (zone === 'jeu' ? !t.lf : zoneTir(t) === zone))];
    if (lot.length < minimum) continue;
    points.push({ date: a.debut.slice(0, 10), valeur: compter(lot).pct, tentes: lot.length });
    lot = [];
  }
  return points;
}

export const PANIERS = [['deux', 'Tirs à 2 points'], ['trois', 'Tirs à 3 points'], ['lf', 'Lancers francs']];
const VALEURS = { deux: 2, trois: 3, lf: 1 }, estNote = (x) => x !== null && x !== undefined;
export const pointsDesTirs = (m) => PANIERS.reduce((t, [c]) => t + VALEURS[c] * (m[c]?.[0] ?? 0), 0);
// Lit la feuille remplie : { points, rebonds, passes } et seulement ce qui a été rempli en plus.
export function lireMatch(v) {
  const m = { points: lireNombre(v.points), rebonds: lireNombre(v.rebonds), passes: lireNombre(v.passes) };
  for (const c of ['nous', 'eux', 'interceptions', 'contres', 'minutes']) if (estNote(lireNombre(v[c]))) m[c] = lireNombre(v[c]);
  for (const [c] of PANIERS) { const p = [lireNombre(v[`${c}-ok`]), lireNombre(v[`${c}-total`])]; if (p.some(estNote)) m[c] = p; }
  if (v.adversaire?.trim()) m.adversaire = v.adversaire.trim();
  if (m.points === null && PANIERS.some(([c]) => m[c])) m.points = pointsDesTirs(m);
  return m;
}
// Points pour 10 minutes passées sur le terrain. null si on ne sait pas, ou si c'est trop court pour vouloir dire quelque chose.
export const pourDix = (m) => (m.minutes >= 4 ? (10 * m.points) / m.minutes : null);
export const resultatMatch = (m) => (estNote(m.nous) && estNote(m.eux) ? (m.nous > m.eux ? 'Gagné' : m.nous < m.eux ? 'Perdu' : 'Égalité') : null);
function tempsDeJeu(matchs) {
  const l = matchs.filter((a) => a.match.minutes > 0), minutes = l.reduce((t, a) => t + a.match.minutes, 0);
  return { minutes: l.length ? minutes / l.length : null, dix: minutes >= 10 ? (10 * l.reduce((t, a) => t + a.match.points, 0)) / minutes : null };
}
export function moyennesMatchs(activites) {
  const matchs = activites.filter((a) => a.match);
  if (!matchs.length) return null;
  const moyenne = (f) => matchs.reduce((t, a) => t + f(a), 0) / matchs.length;
  return {
    nombre: matchs.length, duree: moyenne((a) => a.duree), ...tempsDeJeu(matchs),
    points: moyenne((a) => a.match.points), rebonds: moyenne((a) => a.match.rebonds), passes: moyenne((a) => a.match.passes),
    ...Object.fromEntries(['interceptions', 'contres'].map((c) => { const l = matchs.filter((a) => estNote(a.match[c])); return [c, l.length ? l.reduce((t, a) => t + a.match[c], 0) / l.length : null]; })),
    paniers: PANIERS.map(([c, nom]) => { const l = matchs.filter((a) => a.match[c]), marques = l.reduce((t, a) => t + a.match[c][0], 0), tentes = l.reduce((t, a) => t + a.match[c][1], 0); return { nom, marques, tentes, pct: tentes ? (100 * marques) / tentes : null }; }).filter((p) => p.tentes),
    resultats: ['Gagné', 'Perdu', 'Égalité'].map((r) => matchs.filter((a) => resultatMatch(a.match) === r).length),
  };
}
export function erreursMatch(m, duree = Infinity) {
  const e = {};
  if (estNote(m.minutes) && !(Number.isInteger(m.minutes) && m.minutes >= 0 && m.minutes <= 80)) e.minutes = 'Un nombre entier entre 0 et 80.';
  else if (m.minutes > duree) e.minutes = 'Plus long que le match lui-même.';
  for (const [c, max] of [['points', 200], ['rebonds', 100], ['passes', 100]]) {
    if (!(Number.isInteger(m[c]) && m[c] >= 0 && m[c] <= max)) e[c] = `Un nombre entier entre 0 et ${max}.`;
  }
  for (const [c, max] of [['nous', 300], ['eux', 300], ['interceptions', 50], ['contres', 50]]) if (estNote(m[c]) && !(Number.isInteger(m[c]) && m[c] >= 0 && m[c] <= max)) e[c] = `Un nombre entier entre 0 et ${max}.`;
  if (!e.nous && !e.eux && estNote(m.nous) !== estNote(m.eux)) e[estNote(m.nous) ? 'eux' : 'nous'] = 'Note les deux scores, ou aucun.';
  for (const [c] of PANIERS) {
    if (!m[c]) continue;
    const [ok, total] = m[c], bon = (x) => Number.isInteger(x) && x >= 0 && x <= 200;
    if (!bon(ok)) e[`${c}-ok`] = 'Un nombre entier.'; else if (!bon(total)) e[`${c}-total`] = 'Un nombre entier.'; else if (ok > total) e[`${c}-ok`] = 'Plus de tirs marqués que tentés.';
  }
  if (!Object.keys(e).length) { // des points impossibles avec les tirs notes : une faute de frappe
    const des = pointsDesTirs(m), tous = PANIERS.every(([c]) => m[c]);
    if (tous ? des !== m.points : des > m.points) e.points = `Avec tes tirs, ça fait ${tous ? '' : 'au moins '}${des} points.`;
    else if (estNote(m.nous) && m.points > m.nous) e.nous = 'Ton équipe a au moins tes points.';
  }
  return e;
}
