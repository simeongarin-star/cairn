import { ajouterJours, debutSemaine, jourLocal } from './dates.js';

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
  const court = nom?.replace(/^(?:rivi[èe]re|fleuve) (?=l[ae] |les |l['’])/i, ''); // « Rivière la Dore » : la Dore
  const eau = s.salinite === true ? 'mer' : nature === 'lac' ? 'lac' : /canal|conduit/.test(nature) ? 'canal' : /ecoulement|écoulement/.test(nature) || !surfaces.length ? 'riviere' : 'etang';
  return { nom: court ? court[0].toLocaleUpperCase('fr') + court.slice(1) : null, eau, temporaire: s.persistance === 'Intermittent' };
}
// Deux cours d'eau de catégories différentes tout près l'un de l'autre : on ne devine pas.
export function lireCategorie(texte) {
  const vues = new Set([...texte.matchAll(/\bcat(?:egorie|_pisci)\s*=\s*'([12])'/gi)].map((m) => m[1]));
  return vues.size === 1 ? [...vues][0] : null;
}

// Le matériel permis ce jour-là. verdict : 'oui', 'non' ou 'presque'. Règles nationales : Code de l'environnement, articles R436-23 et R436-32 à R436-35.
export function materiel(categorie, jour) {
  const o = ouverture(categorie, jour);
  if (categorie === '1') return { ferme: !o.ouvert, reprise: o.prochaine.debut, lignes: 1, liste: [
    ['Cuillère et autres leurres', 'oui', 'Tant que la truite est ouverte.'],
    ['Mouche artificielle', 'oui', '3 mouches au plus sur la ligne.'],
    ['Ver, maïs, pâte', 'oui', ''],
    ['Vif ou poisson mort', 'presque', 'Jamais une espèce protégée ou qui a une taille minimale, comme la truite.'],
    ['Asticots', 'non', 'Interdits en 1re catégorie, sauf dans certains lacs.'],
    ['Œufs de poisson', 'non', 'Interdits partout.'],
  ] };
  const fin = o.brochet ? null : o.fermetureBrochet.fin;
  return { ferme: false, reprise: null, brochet: fin, lignes: 4, liste: [
    ['Cuillère et autres leurres', fin ? 'non' : 'oui', fin ? 'Le brochet est fermé : tout leurre qui peut en prendre un est interdit.' : 'Le brochet est ouvert.'],
    ['Vif ou poisson mort', fin ? 'non' : 'presque', fin ? 'Interdit tant que le brochet est fermé.' : 'Jamais une espèce protégée ou qui a une taille minimale, comme le brochet.'],
    ['Mouche artificielle', fin ? 'presque' : 'oui', fin ? 'Petites mouches seulement : un gros streamer peut prendre un brochet.' : '3 mouches au plus par ligne.'],
    ['Ver, maïs, pâte', 'oui', ''],
    ['Asticots', 'oui', ''],
    ['Œufs de poisson', 'non', 'Interdits partout.'],
  ] };
}

// « Rivière la Dore » et « la Dore » sont la même rivière.
const simple = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase();
export const cleCours = (nom) => simple(nom ?? '').replace(/\([^)]*\)/g, ' ').replace(/\b[ld]'/g, ' ').replace(/\b(riviere|fleuve|ruisseau|torrent|le|la|les|de|du|des)\b/g, ' ').replace(/\s+/g, ' ').trim();
// L'arrêté change chaque 1er janvier : après, on prévient au lieu de faire comme si de rien n'était.
export const reglesPerimees = (locales, jour) => Number(jour.slice(0, 4)) > locales.annee;
// Les tailles sont écrites en français dans peche-locale.js (« Sandre : 50 cm en 2e catégorie ») : on relit la phrase, pour n'avoir qu'un endroit à mettre à jour.
const lireTaille = (t) => ({ nom: simple(t.split(' : ')[0]), cm: [...t.matchAll(/(\d+) cm/g)].map((x) => Number(x[1])), categorie: t.match(/en ([12])(?:re|e) catégorie/)?.[1] ?? null });
// La taille légale de cette espèce : { min, max, categorie }. max > min : ça dépend de l'endroit exact. categorie : la règle ne vaut que là, et on ne sait pas si on y est.
export function tailleLegale(locales, espece, { categorie = null, cours = null } = {}) {
  const e = simple(espece ?? '').trim();
  if (!e) return null;
  if (/^truite/.test(e)) {
    const ici = locales.truiteIci[cleCours(cours)], phrases = ici ? [ici] : categorie && cours ? [locales.truite[categorie]] : [...Object.values(locales.truite), ...Object.values(locales.truiteIci)];
    const cm = phrases.flatMap((t) => lireTaille(t).cm);
    return { min: Math.min(...cm), max: Math.max(...cm), categorie: null };
  }
  const t = locales.tailles.map(lireTaille).find((x) => x.nom === e || x.nom.startsWith(`${e} `));
  if (!t || (t.categorie && categorie && t.categorie !== categorie)) return null;
  return { min: Math.min(...t.cm), max: Math.max(...t.cm), categorie: categorie ? null : t.categorie };
}
// Ce qu'on dit au bord de l'eau. null = rien à signaler. sur : false quand il reste un doute.
export function avisTaille(locales, { espece, taille }, ou = {}, jour = jourLocal()) {
  if (!locales || !(taille > 0) || ou.eau === 'mer') return null;
  const l = tailleLegale(locales, espece, ou);
  if (!l || taille >= l.max) return null;
  const doute = [reglesPerimees(locales, jour) && `Cette règle date de ${locales.annee} : vérifie qu’elle n’a pas changé.`, ou.eau === 'etang' && 'Dans un étang, c’est le panneau du lieu qui décide.'].filter(Boolean).join(' ');
  const texte = taille >= l.min ? `Attention : la taille minimale va de ${l.min} à ${l.max} cm selon la rivière. Vérifie avant de le garder.`
    : `Trop petit : remets-le à l’eau. Il faut au moins ${l.min} cm${l.max > l.min ? `, et jusqu’à ${l.max} selon la rivière` : ''}${l.categorie ? ` en ${l.categorie === '1' ? '1re' : '2e'} catégorie` : ''}.`;
  return [texte, doute].filter(Boolean).join(' ');
}
// Où tu en es de la limite du jour. prises : toutes celles du jour ; seules celles que tu gardes comptent.
const estUn = (nom, espece) => { const n = simple(nom).trim(); return n === espece || n.startsWith(`${espece} `); };
export function limitesDuJour(limites, prises) {
  const gardees = prises.filter((p) => p.gardee === true);
  return limites.map((l) => { const siennes = gardees.filter((p) => l.especes.some((e) => estUn(p.espece, e))); return { ...l, gardes: siennes.length, dont: { ...l.dont, gardes: siennes.filter((p) => estUn(p.espece, l.dont.espece)).length } }; });
}
// Avant de garder un poisson de plus : null, ou pourquoi il faut le relâcher.
export function avisLimite(limites, prises, espece) {
  const l = limitesDuJour(limites, prises).find((x) => x.especes.some((e) => estUn(espece ?? '', e)));
  if (!l) return null;
  if (l.gardes >= l.max) return `Limite du jour atteinte (${l.nom.toLowerCase()} : ${l.max}). Il faut le remettre à l’eau.`;
  return estUn(espece, l.dont.espece) && l.dont.gardes >= l.dont.max ? `Limite du jour atteinte (${l.dont.nom} : ${l.dont.max}). Il faut le remettre à l’eau.` : null;
}
// Les nouveautés déjà annoncées pour la saison qui vient : dès le 1er décembre d'avant, tant que l'arrêté n'est pas recopié en entier.
export function annonceIci(locales, noms, jour) {
  const a = locales?.annonce;
  if (!a || jour < `${a.annee - 1}-12-01` || jour > `${a.annee}-12-31` || locales.annee >= a.annee) return null;
  const points = a.points.filter(([motif]) => new RegExp(motif).test(noms)).map(([, t]) => t);
  return points.length ? { annee: a.annee, site: a.site, points } : null;
}
// Ce que le département ajoute aux règles nationales, pour l'eau touchée. null = rien de recopié pour ce département.
export function reglesIci(locales, { nom, categorie, eau }, site = null, jour = jourLocal()) {
  if (!locales) return null;
  const cle = cleCours(nom), courante = eau === 'riviere' || eau === 'canal' || eau === 'lac', noms = simple([nom, site?.nom, site?.ville].filter(Boolean).join(' '));
  const ici = courante && cle ? locales.cours.filter(([c]) => c === cle) : [];
  const truite = (courante && locales.truiteIci[cle]) || (categorie && locales.truite[categorie]);
  const lac = eau === 'riviere' ? null : locales.etangs.find(([motif]) => new RegExp(motif).test(noms));
  return { annee: locales.annee, perimees: reglesPerimees(locales, jour), nom: locales.nom, site: locales.site, quotas: locales.quotas, tailles: [truite, ...locales.tailles].filter(Boolean),
    aSavoir: ici.filter(([, g]) => g === 'bon').map(([, , ou, quoi]) => [ou, quoi]), sansTuer: ici.filter(([, g]) => g === 'sans-tuer').map(([, , ou, quoi]) => [ou, quoi]), reserves: ici.filter(([, g]) => g === 'reserve').map(([, , ou]) => [ou]),
    annonce: annonceIci(locales, noms, jour), etang: lac?.[1] ?? null, categorieEtang: lac?.[2] ?? null };
}

// Les étangs, lacs et rives recensés comme sites de pêche. Les noms tout faits (« Site de pêche ») ne disent rien : on prend l'autre.
const VIDE = /^(les? |la |l')?(sites?|zone|plans? d'eau|lieu|base nautique|parcours|(aire|base) de loisirs|site mixte|etangs?|lac)( (de|du) (peche|plan d'eau|loisirs?))?$/;
const beau = (brut) => { const t = brut.replace(/\bEtang/g, 'Étang'); return t === t.toUpperCase() ? t.toLocaleLowerCase('fr').replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('fr')).replace(/ (De|Du|Des|La|Le|Les|Et|D’|D'|L')(?=[\s\p{L}])/gu, (x) => x.toLowerCase()) : t[0].toLocaleUpperCase('fr') + t.slice(1); };
export function lireSites(fiches) {
  const m = new Map();
  for (const f of fiches) {
    const { lat, lon } = f.equip_coordonnees ?? {};
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const ville = String(f.new_name ?? ''), noms = [f.equip_nom, f.inst_nom].filter(Boolean).map((x) => String(x).trim()).filter((x) => x && !VIDE.test(simple(x)));
    const cle = `${lat.toFixed(4)},${lon.toFixed(4)}`, types = [f.aps_name].flat().join(' ');
    if (!m.has(cle)) m.set(cle, { cle, nom: beau(noms[0] ?? `Site de pêche${ville && ` (${ville})`}`).slice(0, 60), ville, lat, lon, libre: f.equip_acc_libre === 'true', lancer: /mouche et au lancer/i.test(types) });
  }
  return [...m.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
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
