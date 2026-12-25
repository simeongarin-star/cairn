// Ce qui marche pour toi à la pêche, calculé avec ton carnet. On compte aussi les heures sans rien prendre : dix prises en vingt heures valent moins que cinq en deux.
const pareil = (t) => t.trim().toLocaleLowerCase('fr');
export const TRANCHES = [{ id: 'aube', nom: 'Tôt le matin', de: 5, a: 9 }, { id: 'matin', nom: 'Le matin', de: 9, a: 12 }, { id: 'apres-midi', nom: 'L’après-midi', de: 12, a: 17 }, { id: 'soir', nom: 'Le soir', de: 17, a: 22 }, { id: 'nuit', nom: 'La nuit', de: 22, a: 29 }];
export const MINIMUM = { prises: 5, heures: 2, sorties: 2, sur: 5 }; // sur : à partir de là, on ne parle plus de simple piste

// Les heures passées au bord de l'eau dans chaque tranche, d'après le début et la durée de la sortie.
export function heuresPechees(a) {
  const debut = Number(a.debut.slice(11, 13)) + Number(a.debut.slice(14, 16)) / 60, fin = debut + a.duree / 60;
  return Object.fromEntries(TRANCHES.map((t) => [t.id, [-24, 0, 24].reduce((s, d) => s + Math.max(0, Math.min(fin, t.a + d) - Math.max(debut, t.de + d)), 0)]));
}
const trancheDe = (heure) => { const x = Number(heure.slice(0, 2)); return TRANCHES.find((t) => (x >= t.de && x < t.a) || (x + 24 >= t.de && x + 24 < t.a)).id; };
const plusBelle = (prises) => Math.max(0, ...prises.map((p) => p.taille ?? 0)) || null;

export function ceQuiMarche(activites, { espece = '', spots = [] } = {}) {
  const sorties = activites.filter((a) => a.peche), garde = (p) => !espece || pareil(p.espece) === pareil(espece);
  const prises = sorties.flatMap((a) => a.peche.prises.filter(garde).map((p) => ({ ...p, sortie: a.id })));
  const total = { prises: prises.length, sorties: sorties.length, minutes: sorties.reduce((t, a) => t + a.duree, 0), manque: Math.max(0, MINIMUM.prises - prises.length) };

  const parLeurre = new Map();
  for (const p of prises) if (p.leurre?.trim()) { const cle = pareil(p.leurre), l = parLeurre.get(cle) ?? { nom: p.leurre.trim(), prises: [] }; l.prises.push(p); parLeurre.set(cle, l); }
  const notes = [...parLeurre.values()].reduce((t, l) => t + l.prises.length, 0);
  const leurres = notes < MINIMUM.prises ? [] : [...parLeurre.values()].map((l) => ({ nom: l.nom, nombre: l.prises.length, sorties: new Set(l.prises.map((p) => p.sortie)).size, belle: plusBelle(l.prises), valeur: l.prises.length }));

  const temps = {}, avecHeure = prises.filter((p) => p.heure);
  for (const a of sorties) for (const [id, h] of Object.entries(heuresPechees(a))) temps[id] = (temps[id] ?? 0) + h;
  const heures = avecHeure.length < MINIMUM.prises ? [] : TRANCHES.filter((t) => temps[t.id] >= MINIMUM.heures).map((t) => { const n = avecHeure.filter((p) => trancheDe(p.heure) === t.id).length; return { nom: t.nom, de: t.de, a: t.a % 24, nombre: n, heures: temps[t.id], valeur: n / temps[t.id] }; });

  const parSpot = new Map();
  for (const a of sorties) {
    const spot = spots.find((s) => s.id === a.peche.spot), nom = spot?.nom ?? a.peche.lieu?.trim();
    if (!nom) continue;
    const s = parSpot.get(spot?.id ?? pareil(nom)) ?? { nom, id: spot?.id ?? null, sorties: 0, minutes: 0, prises: [] };
    s.sorties += 1; s.minutes += a.duree; s.prises.push(...a.peche.prises.filter(garde)); parSpot.set(spot?.id ?? pareil(nom), s);
  }
  const lieux = total.manque ? [] : [...parSpot.values()].filter((s) => s.sorties >= MINIMUM.sorties && s.minutes >= 60).map((s) => ({ nom: s.nom, id: s.id, sorties: s.sorties, heures: s.minutes / 60, nombre: s.prises.length, belle: plusBelle(s.prises), valeur: s.prises.length / (s.minutes / 60) }));

  const trier = (l) => l.filter((x) => x.nombre > 0).sort((a, b) => b.valeur - a.valeur || b.nombre - a.nombre || a.nom.localeCompare(b.nom, 'fr'));
  return { ...total, leurres: trier(leurres), heures: trier(heures), spots: trier(lieux) };
}
