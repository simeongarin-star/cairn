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
