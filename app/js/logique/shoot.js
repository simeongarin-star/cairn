// Les séances de shoot guidées, et ce que disent les ratés.
import { SEANCES_SHOOT, SPOTS, RATES } from '../config/shoot.js';
import { TERRAIN, compter, tirsDuJeu } from './basket.js';
import { ajouterJours } from './dates.js';

export const seanceShoot = (id) => SEANCES_SHOOT.find((s) => s.id === id);
export const endroit = ({ spot }) => { const { nom, ...ou } = SPOTS[spot]; return ou; }; // { x, y } ou { lf: true }
export function etapesDe(s, taille = 1) {
  if (s.test) return s.etapes.map((e) => ({ ...e })); // un test garde toujours la même taille
  if (s.un || s.etapes[0].n === 2) return Array.from({ length: Math.round(s.etapes.length * taille) }, (_, i) => ({ ...s.etapes[i % s.etapes.length] }));
  return s.etapes.map((e) => ({ ...e, n: Math.round(e.n * taille), ...(e.but && { but: Math.round(e.but * taille) }) }));
}
export const totalTirs = (etapes) => etapes.reduce((t, e) => t + e.n, 0);
export const minutesTirs = (etapes) => Math.max(5, Math.round((totalTirs(etapes) * 20) / 60 / 5) * 5); // environ 20 s par tir, seul avec son ballon

// Où on en est, seulement d'après les tirs notés : annuler un tir revient tout seul à l'endroit d'avant.
export function avancement(plan, tirs) {
  let k = plan.depart;
  for (const [i, e] of plan.etapes.entries()) {
    let faits = 0, marques = 0, suite = 0;
    const finie = () => faits >= e.n || (e.but && marques >= e.but) || (e.suite && suite >= e.suite);
    while (!finie() && k < tirs.length) { const { ok } = tirs[k]; k += 1; faits += 1; marques += ok ? 1 : 0; suite = ok ? suite + 1 : 0; }
    if (!finie()) return { i, etape: e, faits, marques, suite, reste: e.n - faits, suivante: plan.etapes.slice(i + 1).find((x) => x.n > 0) };
  }
  return { fini: true, i: plan.etapes.length, ...compter(tirs.slice(plan.depart, k)) };
}
// Passer un endroit : il compte les tirs déjà faits, et on va au suivant.
export function passer(plan, tirs) {
  const a = avancement(plan, tirs);
  return a.fini ? plan : { ...plan, etapes: plan.etapes.map((e, i) => (i === a.i ? { spot: e.spot, n: a.faits } : e)) };
}
// Le résultat gardé avec l'activité, seulement si la séance a été faite en entier.
export function planFini(plan, tirs) {
  const a = avancement(plan, tirs), s = seanceShoot(plan.id), prevus = totalTirs(etapesDe(s ?? { etapes: [{ n: 1 }] }, 0.5));
  return s && a.fini && a.tentes >= (s.etapes.some((e) => e.but || e.suite) ? s.etapes.length * 3 : prevus) ? { id: plan.id, marques: a.marques, tentes: a.tentes } : undefined;
}
export const fois = (activites, id) => activites.filter((a) => a.plan?.id === id).sort((a, b) => a.debut.localeCompare(b.debut)).map((a) => ({ date: a.debut.slice(0, 10), ...a.plan, pct: (100 * a.plan.marques) / a.plan.tentes }));

// Beaucoup plus de tirs que d'habitude ? On prévient. Repère prudent de Cairn, pas un seuil prouvé par une étude.
export function tropDeTirs(total, activites, jour) {
  const depuis = ajouterJours(jour, -28), plus = Math.max(0, ...activites.filter((a) => a.tirs && a.debut.slice(0, 10) > depuis).map((a) => a.tirs.length));
  return total > Math.max(50, plus * 1.3) ? { plus } : null;
}

const SENS = Object.keys(RATES);
export const compterRates = (tirs) => { const l = tirs.filter((t) => !t.ok && RATES[t.r]); return { total: l.length, ...Object.fromEntries(SENS.map((s) => [s, l.filter((t) => t.r === s).length])) }; };
export const RATES_MIN = 8; // en dessous, ce serait du hasard
// La piste à essayer. null tant qu'il n'y a pas assez de ratés notés.
export function pisteRates(c) {
  if (c.total < RATES_MIN) return null;
  const part = (s) => c[s] / c.total;
  if (part('court') >= 0.25 && part('long') >= 0.25 && part('court') + part('long') >= 0.6) return { titre: 'Tantôt trop court, tantôt trop long', texte: 'Ta force change d’un tir à l’autre. Rapproche-toi d’un pas et cherche la même poussée de jambes à chaque fois.', base: 6 };
  if (part('court') >= 0.5) return { titre: 'Souvent trop court', texte: 'Pousse plus avec les jambes et finis le bras tendu. En fin de séance, c’est souvent la fatigue : arrête-toi là.', base: 3 };
  if (part('long') >= 0.5) return { titre: 'Souvent trop long', texte: 'Tire plus vers le haut que vers l’avant, et laisse retomber le ballon.', base: 5 };
  for (const [s, nom] of [['gauche', 'à gauche'], ['droite', 'à droite']]) if (part(s) >= 0.5) return { titre: `Souvent ${nom}`, texte: 'Regarde ton coude et ta main qui guide : l’un des deux pousse sur le côté. Vérifie aussi tes pieds.', base: 2 };
  return { titre: 'Un peu partout', texte: 'Pas de défaut qui revient toujours. Continue de varier tes endroits, et garde le même geste.', base: 6 };
}
// Au même endroit, vers où partent les ratés le plus souvent.
export function ratesParPlace(tirs, rayon = 1) {
  const places = [];
  for (const t of tirs.filter((x) => !x.ok && RATES[x.r])) {
    const x = t.lf ? TERRAIN.panier.x : t.x, y = t.lf ? TERRAIN.raquette.longueur : t.y;
    let p = places.find((q) => Math.hypot(q.x - x, q.y - y) <= rayon);
    if (!p) places.push(p = { x, y, tirs: [] });
    p.tirs.push(t);
  }
  return places.map(({ x, y, tirs: l }) => { const c = compterRates(l), fort = SENS.reduce((m, s) => (c[s] > c[m] ? s : m)); return { x, y, total: c.total, sens: c.total > 1 && c[fort] <= c.total / 2 ? null : fort }; });
}
// La réussite des 4 dernières semaines face à avant, dans le jeu ou dans une zone (filtre). null s'il manque des tirs.
export function avantApres(activites, jour, filtre = tirsDuJeu, minimum = 20) {
  const coupe = ajouterJours(jour, -28), [avant, apres] = [false, true].map((r) => compter(filtre(activites.filter((a) => a.tirs && (a.debut.slice(0, 10) > coupe) === r).flatMap((a) => a.tirs))));
  return avant.tentes >= minimum && apres.tentes >= minimum ? { avant, apres } : null;
}
