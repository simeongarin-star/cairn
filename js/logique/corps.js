// Taille et poids au fil du temps. Un relevé par jour : [{ date, taille, poids }], du plus ancien au plus récent.
import { jourLocal } from './dates.js';

export const GRANDI = 2; // cm : au-delà, l'allonge mesurée avant n'est plus bonne
const trier = (l) => [...l].sort((a, b) => a.date.localeCompare(b.date));
const propre = ({ date, taille, poids }) => ({ date, ...(taille && { taille }), ...(poids && { poids }) });

export function erreursCorps({ taille, poids }) {
  const e = {};
  if (taille !== null && !(taille >= 100 && taille <= 250)) e.taille = 'Entre une taille entre 100 et 250 cm.';
  if (poids !== null && !(poids >= 25 && poids <= 250)) e.poids = 'Entre un poids entre 25 et 250 kg.';
  return e;
}
export const enCm = (taille) => (taille !== null && taille < 3 ? Math.round(taille * 100) : taille); // « 1,80 » et « 180 » vont tous les deux

// Ce qu'il faut enregistrer dans le profil quand la taille ou le poids changent.
export function noterCorps(profil, { taille, poids }, jour = jourLocal()) {
  const p = profil ?? {}, champs = { taille, poids };
  if (p.allonge && !p.allongeTaille && p.taille) champs.allongeTaille = p.taille; // l'allonge a été mesurée quand tu faisais cette taille
  if (taille === (p.taille ?? null) && poids === (p.poids ?? null)) return champs;
  let corps = p.corps ?? [];
  // La toute première fois, on garde aussi l'ancienne valeur, à la date où elle a été écrite.
  if (!corps.length && (p.taille || p.poids) && p.modifieLe && jourLocal(new Date(p.modifieLe)) < jour) corps = [propre({ date: jourLocal(new Date(p.modifieLe)), taille: p.taille, poids: p.poids })];
  if (taille || poids) corps = trier([...corps.filter((c) => c.date !== jour), propre({ date: jour, taille, poids })]);
  return { ...champs, corps };
}
export const serieCorps = (corps, cle) => trier(corps ?? []).filter((c) => c[cle]).map((c) => ({ date: c.date, valeur: c[cle] }));
// Combien de cm pris depuis la mesure de l'allonge : 0 tant qu'elle reste bonne.
export const allongeVieille = (p) => { const cm = p?.allonge && p.allongeTaille && p.taille ? p.taille - p.allongeTaille : 0; return cm >= GRANDI ? cm : 0; };
