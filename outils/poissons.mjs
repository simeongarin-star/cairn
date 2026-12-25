// Fabrique app/donnees/poissons.json : où les services de l'État (OFB) ont trouvé les poissons que l'on pêche, partout en France.
// À relancer une fois par an : node outils/poissons.mjs (quelques minutes). Source : Hub'Eau, état piscicole, Licence Ouverte.
import { mkdirSync, writeFileSync } from 'node:fs';
import { RELEVES } from '../app/js/config/peche.js';
import { rassembler } from '../app/js/logique/releves.js';

const API = 'https://hubeau.eaufrance.fr/api/v1/etat_piscicole/', MAX = 20000, ANS = 10;
const aujourdhui = new Date().toISOString().slice(0, 10), debut = `${Number(aujourdhui.slice(0, 4)) - ANS}-01-01`;
const attendre = (n) => new Promise((ok) => { setTimeout(ok, n); });
let places = 4, demandes = 0; // quatre demandes à la fois : c'est un service public, on ne le bouscule pas
async function lire(quoi, q) {
  while (!places) await attendre(100);
  places -= 1;
  try {
    for (let essai = 1; ; essai += 1) {
      try {
        const r = await fetch(`${API}${quoi}?${new URLSearchParams({ ...q, size: MAX, format: 'json' })}`, { signal: AbortSignal.timeout(90000) });
        if (!r.ok) throw new Error(`${r.status}`);
        demandes += 1;
        return await r.json();
      } catch (e) { if (essai === 4) throw new Error(`${quoi} ${JSON.stringify(q)} : ${e.message}`); await attendre(2000 * essai); }
    }
  } finally { places += 1; }
}
// Plus de 20 000 lignes : on coupe la période en deux.
async function tout(quoi, q, de = debut, a = aujourdhui) {
  const r = await lire(quoi, { ...q, date_operation_min: de, date_operation_max: a });
  if (r.count <= MAX) return r.data;
  const milieu = new Date((Date.parse(de) + Date.parse(a)) / 2).toISOString().slice(0, 10);
  if (milieu === de) throw new Error(`Trop de lignes le ${de}`);
  const lendemain = new Date(Date.parse(milieu) + 864e5).toISOString().slice(0, 10);
  return (await Promise.all([tout(quoi, q, de, milieu), tout(quoi, q, lendemain, a)])).flat();
}
const [operations, ...parEspece] = await Promise.all([
  tout('operations', { fields: 'code_station,date_operation,latitude,longitude,libelle_entite_hydrographique,libelle_commune,code_departement,code_categorie_piscicole,libelle_qualification_operation' }),
  ...RELEVES.map(async ({ codes }) => { // seulement où et quand : pas la peine de garder chaque poisson
    const vus = new Map();
    for (const x of await tout('observations', { code_alternatif_taxon: codes.join(','), fields: 'code_station,date_operation' })) { const an = Number(x.date_operation.slice(0, 4)); if (an > (vus.get(x.code_station) ?? 0)) vus.set(x.code_station, an); }
    return vus;
  })]);
const lieux = rassembler(operations, parEspece);
if (lieux.length < 3000) throw new Error(`Seulement ${lieux.length} lieux : quelque chose a changé, je ne remplace pas le fichier.`);
mkdirSync(new URL('../app/donnees/', import.meta.url), { recursive: true });
writeFileSync(new URL('../app/donnees/poissons.json', import.meta.url), `{"date":"${aujourdhui}","especes":${JSON.stringify(RELEVES.map((x) => x.id))},"lieux":[\n${lieux.map((x) => JSON.stringify(x)).join(',\n')}\n]}\n`);
console.log(`${lieux.length} lieux, ${demandes} demandes.`, RELEVES.map((x, i) => `${x.nom} ${lieux.filter((l) => l[4] & (1 << i)).length}`).join(', '), '; catégories :', [1, 2, 0].map((c) => `${c} → ${lieux.filter((l) => l[2] === c).length}`).join(', '));
