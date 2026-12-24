import { ajouterJours, debutSemaine } from './dates.js';

const pareil = (t) => t.trim().toLocaleLowerCase('fr');
// Records par espèce : la plus grande et la plus lourde.
export function records(activites) {
  const m = new Map();
  for (const a of activites) for (const p of a.peche?.prises ?? []) {
    const r = m.get(pareil(p.espece)) ?? { espece: p.espece, nombre: 0, taille: null, poids: null };
    r.nombre += 1;
    for (const c of ['taille', 'poids']) if (p[c] > 0 && p[c] > (r[c]?.valeur ?? 0)) r[c] = { valeur: p[c], activite: a.id, date: a.debut };
    m.set(pareil(p.espece), r);
  }
  return [...m.values()].sort((a, b) => b.nombre - a.nombre || a.espece.localeCompare(b.espece, 'fr'));
}
export function erreursPrise({ espece, taille, poids }) {
  const e = {}, hors = (v, max) => v !== null && !(v > 0 && v <= max);
  if (!espece?.trim()) e.espece = 'Indique l’espèce.';
  if (hors(taille, 400)) e.taille = 'Entre 1 et 400 cm.';
  if (hors(poids, 300)) e['poids-prise'] = 'Entre 0 et 300 kg.';
  return e;
}

// Le carnet : toutes les prises à plat, la plus récente d'abord. place : son rang dans la sortie.
export const carnet = (activites) => activites.flatMap((a) => (a.peche?.prises ?? []).map((p, place) => ({ ...p, place, sortie: a.id, spot: a.peche.spot, lieu: a.peche.lieu, jour: a.debut.slice(0, 10), quand: `${a.debut.slice(0, 10)}T${p.heure ?? a.debut.slice(11, 16)}` })))
  .sort((a, b) => b.quand.localeCompare(a.quand) || b.place - a.place);
export function trierPrises(prises, espece = '', tri = 'date') {
  const liste = prises.filter((p) => !espece || pareil(p.espece) === pareil(espece));
  return tri === 'date' ? liste : liste.filter((p) => p[tri] > 0).sort((a, b) => b[tri] - a[tri]);
}
export const especesPechees = (prises) => [...new Map(prises.map((p) => [pareil(p.espece), p.espece])).values()].sort((a, b) => a.localeCompare(b, 'fr'));
// Les plus belles d'abord : la taille, puis le poids.
const plusBelle = (a, b) => (b.taille ?? 0) - (a.taille ?? 0) || (b.poids ?? 0) - (a.poids ?? 0);
export function bilanSpot(activites, id) {
  const sorties = activites.filter((a) => a.peche?.spot === id), prises = carnet(sorties);
  return { sorties: sorties.length, prises: prises.length, belles: prises.filter((p) => p.taille || p.poids).sort(plusBelle).slice(0, 3) };
}
// Les heures où ça a mordu, seulement pour les prises dont l'heure a été notée. null = pas assez pour en dire quelque chose.
export function heuresPrises(activites, minimum = 5) {
  const heures = activites.flatMap((a) => (a.peche?.prises ?? []).filter((p) => p.heure).map((p) => Number(p.heure.slice(0, 2))));
  if (heures.length < minimum) return null;
  const tranches = Array.from({ length: 22 }, (_, h) => ({ debut: h, nombre: heures.filter((x) => x >= h && x < h + 3).length }));
  const mieux = tranches.reduce((a, b) => (b.nombre > a.nombre ? b : a));
  return { ...mieux, fin: mieux.debut + 3, total: heures.length, part: Math.round((100 * mieux.nombre) / heures.length) };
}

// Dates nationales. Le préfet peut les changer : l'appli renvoie toujours vers le règlement du département.
const jourDe = (annee, mois, jourSemaine, n) => { // n-ième lundi (0) … dimanche (6) du mois ; n = -1 : le dernier
  const jours = [];
  for (let j = `${annee}-${String(mois).padStart(2, '0')}-01`; Number(j.slice(5, 7)) === mois; j = ajouterJours(j, 1)) if (ajouterJours(debutSemaine(j), jourSemaine) === j) jours.push(j);
  return jours.at(n < 0 ? n : n - 1);
};
export const saisonTruite = (annee) => ({ debut: jourDe(annee, 3, 5, 2), fin: jourDe(annee, 9, 6, 3) });
export const fermetureBrochet = (annee) => ({ debut: ajouterJours(jourDe(annee, 1, 6, -1), 1), fin: ajouterJours(jourDe(annee, 4, 5, -1), -1) });
export function ouverture(categorie, jour) {
  const annee = Number(jour.slice(0, 4)), t = saisonTruite(annee), cetteAnnee = fermetureBrochet(annee);
  const b = jour > cetteAnnee.fin ? fermetureBrochet(annee + 1) : cetteAnnee; // déjà passée : on annonce la prochaine
  const brochet = !(jour >= b.debut && jour <= b.fin);
  if (categorie !== '1') return { ouvert: true, brochet, fermetureBrochet: b };
  return { ouvert: jour >= t.debut && jour <= t.fin, brochet, prochaine: jour > t.fin ? saisonTruite(annee + 1) : t, fermetureBrochet: b };
}

// Ce que l'IGN sait de l'eau touchée sur la carte. null = pas d'eau à cet endroit.
export function lireEau(surfaces, troncons, noms) {
  const s = surfaces[0] ?? troncons[0];
  if (!s) return null;
  const nature = (s.nature ?? '').toLowerCase(), nom = s.cpx_toponyme_de_plan_d_eau || surfaces.map((x) => x.cpx_toponyme_de_plan_d_eau).find(Boolean) || s.cpx_toponyme_de_cours_d_eau || noms.find(Boolean) || null;
  const eau = s.salinite === true ? 'mer' : nature === 'lac' ? 'lac' : /canal|conduit/.test(nature) ? 'canal' : /ecoulement|écoulement/.test(nature) || !surfaces.length ? 'riviere' : 'etang';
  return { nom: nom && nom[0].toLocaleUpperCase('fr') + nom.slice(1), eau, temporaire: s.persistance === 'Intermittent' };
}
// Deux cours d'eau de catégories différentes tout près l'un de l'autre : on ne devine pas.
export function lireCategorie(texte) {
  const vues = new Set([...texte.matchAll(/\bcategorie\s*=\s*'([12])'/gi)].map((m) => m[1]));
  return vues.size === 1 ? [...vues][0] : null;
}

// Inventaires de poissons : du plus souvent trouvé au plus rare. null = aucun inventaire dans le coin.
const ACCENTS = { 'Truite de riviere': 'Truite de rivière', 'Truite arc en ciel': 'Truite arc-en-ciel' };
export function lirePoissons(lignes) {
  const especes = new Map(), annees = lignes.map((x) => x.date_operation?.slice(0, 4)).filter(Boolean).sort();
  for (const { nom_commun_taxon: nom, date_operation: date } of lignes) {
    if (!nom || /ind[ée]termin|[ée]crevisse|hybride/i.test(nom)) continue;
    const propre = ACCENTS[nom] ?? nom;
    especes.set(propre, (especes.get(propre) ?? new Set()).add(date));
  }
  if (!especes.size) return null;
  return { especes: [...especes].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0], 'fr')).map(([n]) => n), de: annees[0], a: annees.at(-1) };
}
