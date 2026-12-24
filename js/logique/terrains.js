// Les terrains de basket : où, quel jour, à quelle heure et avec qui je joue.
import { numeroJour } from './programme.js';

export const parties = (activites, terrain = null) => activites.filter((a) => a.sport === 'basket' && (terrain === null || a.terrain === terrain));
export const NOMS_MAX = 20;
// « Léo, Inès » devient une liste propre, sans doublon.
export function lireNoms(texte) {
  const vus = new Map();
  for (const n of (texte ?? '').split(/[,;\n]/).map((x) => x.replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean)) if (!vus.has(n.toLocaleLowerCase('fr'))) vus.set(n.toLocaleLowerCase('fr'), n);
  return [...vus.values()].slice(0, NOMS_MAX);
}
// Les personnes avec qui je joue, la plus fréquente d'abord.
export function coequipiers(activites) {
  const m = new Map();
  for (const a of activites) for (const nom of a.avec ?? []) { const cle = nom.toLocaleLowerCase('fr'), x = m.get(cle) ?? { nom, nombre: 0 }; x.nombre += 1; m.set(cle, x); }
  return [...m.values()].sort((a, b) => b.nombre - a.nombre || a.nom.localeCompare(b.nom, 'fr'));
}
const HEURES = [['Matin', 0, 12], ['12 h à 14 h', 12, 14], ['14 h à 17 h', 14, 17], ['17 h à 20 h', 17, 20], ['Soir', 20, 24]];
export function habitudes(activites) {
  const jours = Array(7).fill(0), heures = HEURES.map(([nom]) => ({ nom, nombre: 0 }));
  for (const a of activites) {
    jours[numeroJour(a.debut.slice(0, 10))] += 1;
    const h = Number(a.debut.slice(11, 13));
    heures[HEURES.findIndex(([, de, fin]) => h >= de && h < fin)].nombre += 1;
  }
  return { nombre: activites.length, jours, heures, dernier: activites.map((a) => a.debut).sort().at(-1) ?? null };
}
// « Surtout le samedi, 17 h à 20 h ». null tant qu'il n'y a pas 3 séances.
export function resumeHabitudes({ nombre, jours, heures }, noms) {
  if (nombre < 3) return null;
  const j = jours.indexOf(Math.max(...jours)), h = heures.reduce((a, b) => (b.nombre > a.nombre ? b : a));
  return `Surtout le ${noms[j].toLowerCase()}, ${{ Matin: 'le matin', Soir: 'le soir' }[h.nom] ?? `de ${h.nom}`}`;
}
// Le ministère des Sports a une fiche par panier ou demi-terrain : on regroupe celles du même endroit.
const titre = (t) => (t === t.toLocaleUpperCase('fr') ? t.toLocaleLowerCase('fr').replace(/(^|[\s'’(-])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('fr')) : t);
export function regrouperTerrains(fiches) {
  const m = new Map();
  for (const f of fiches) {
    const { lat, lon } = f.equip_coordonnees ?? {};
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const cle = `${lat.toFixed(4)},${lon.toFixed(4)}`, x = m.get(cle) ?? { cle, nom: titre(String(f.inst_nom || f.equip_nom || 'Terrain')).slice(0, 60), ville: String(f.new_name ?? ''), lat, lon, nombre: 0, sol: null, libre: false, eclaire: false, couvert: false };
    x.nombre += 1; x.sol ??= f.equip_sol ? String(f.equip_sol) : null;
    x.libre ||= f.equip_acc_libre === 'true'; x.eclaire ||= f.equip_eclair === 'true'; x.couvert ||= /^(Intérieur|Découvrable|Extérieur couvert)/i.test(f.equip_nature ?? '');
    m.set(cle, x);
  }
  return [...m.values()].sort((a, b) => b.libre - a.libre || a.nom.localeCompare(b.nom, 'fr'));
}
