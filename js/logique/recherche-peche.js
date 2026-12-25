// Chercher un spot ou une rivière dans ce que le téléphone a déjà : sans réseau.
export const sansAccent = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').toLowerCase().replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
const VIDES = /^(la|le|les|l|riviere|ruisseau|torrent|fleuve|gave|de|du|des|d)\s+/;
const court = (t) => { let x = sansAccent(t), y; while ((y = x.replace(VIDES, '')) !== x) x = y; return x; };
// 3 : le nom exact, 2 : il commence pareil, 1 : le mot est dedans, 0 : non.
export function ressemble(nom, texte) {
  const a = court(nom), b = court(texte);
  return !b ? 0 : a === b ? 3 : a.startsWith(b) ? 2 : ` ${a}`.includes(` ${b}`) ? 1 : 0;
}
export const spotsTrouves = (spots, texte) => spots.map((s) => [ressemble(s.nom, texte) || (ressemble(s.cours, texte) || ressemble(s.notes, texte) ? 0.5 : 0), s]).filter(([n]) => n).sort((a, b) => b[0] - a[0]).slice(0, 4).map(([, s]) => ({ nom: s.nom, detail: 'Mon spot', spot: s, point: [s.lat, s.lon] }));
// Les rivières où l'État a fait des relevés. Deux rivières du même nom loin l'une de l'autre restent deux résultats.
export function rivieresTrouvees(releves, texte, centre, distance, { nombre = 5, ecart = 60000 } = {}) {
  const groupes = [];
  for (const l of releves) {
    const n = l.cours ? ressemble(l.cours, texte) : 0;
    if (!n) continue;
    const cle = court(l.cours), g = groupes.find((x) => x.cle === cle && x.lieux.some((y) => distance([y.lat, y.lon], [l.lat, l.lon]) < ecart));
    if (g) g.lieux.push(l); else groupes.push({ cle, n, lieux: [l] });
  }
  return groupes.map((g) => { const [metres, lieu] = g.lieux.map((l) => [distance(centre, [l.lat, l.lon]), l]).sort((a, b) => a[0] - b[0])[0], cats = [...new Set(g.lieux.map((l) => l.categorie).filter(Boolean))].sort();
    return { nom: lieu.cours, n: g.n, metres, lieu, point: [lieu.lat, lieu.lon], detail: [cats.length ? cats.map((c) => (c === '1' ? '1re' : '2e')).join(' et ') + ' catégorie' : null, lieu.commune].filter(Boolean).join(' · ') }; })
    .sort((a, b) => b.n - a.n || a.metres - b.metres).slice(0, nombre);
}
