// Un but avec une date : « 60 cm de détente le 15 juin ». { id, stat, valeur, date, cree, depart }
import { jourVersNombre, jourValide } from './dates.js';
import { calculerProfil } from './profil.js';

export const butPossible = (stat) => stat.methodes.length > 0; // pas la régularité : elle a déjà son objectif par semaine
const mieux = (stat, a, b) => (stat.sens === 'bas' ? a <= b : a >= b);

export function erreursBut(stat, { valeur, date }, actuelle, jour) {
  const e = {};
  if (!(valeur >= stat.min && valeur <= stat.max)) e['but-valeur'] = `Entre ${String(stat.min).replace('.', ',')} et ${String(stat.max).replace('.', ',')} ${stat.unite}.`;
  else if (actuelle !== null && mieux(stat, actuelle, valeur)) e['but-valeur'] = 'Tu y es déjà : vise un peu mieux.';
  if (!jourValide(date) || date <= jour) e['but-date'] = 'Choisis une date à venir.';
  else if (jourVersNombre(date) - jourVersNombre(jour) > 730) e['but-date'] = 'Deux ans au maximum.';
  return e;
}
// progresMax (seuils.js) est déjà le gain étonnant en 45 jours : le demander plus vite, c'est courir à la déception ou à la blessure.
export function tropRapide(stat, { valeur, date }, actuelle, jour) {
  if (actuelle === null || !stat.progresMax) return false;
  return Math.abs(valeur - actuelle) > stat.progresMax * Math.max(1, (jourVersNombre(date) - jourVersNombre(jour)) / 45);
}
// etat : 'atteint', 'fini' (date passée), 'avance', 'bon', 'retard' ou 'attente' (rien de mesuré).
export function lireBut(but, stat, actuelle, jour) {
  const reste = jourVersNombre(but.date) - jourVersNombre(jour), total = Math.max(1, jourVersNombre(but.date) - jourVersNombre(but.cree));
  if (actuelle === null) return { reste, part: 0, etat: reste < 0 ? 'fini' : 'attente', ecart: null };
  const depart = but.depart ?? actuelle, chemin = but.valeur - depart, part = chemin ? Math.min(1, Math.max(0, (actuelle - depart) / chemin)) : 0;
  const ecart = Math.abs(but.valeur - actuelle);
  if (mieux(stat, actuelle, but.valeur)) return { reste, part: 1, etat: 'atteint', ecart: 0 };
  if (reste < 0) return { reste, part, etat: 'fini', ecart };
  const temps = 1 - reste / total;
  return { reste, part, etat: part >= temps + 0.15 ? 'avance' : part >= temps - 0.15 ? 'bon' : 'retard', ecart };
}
// Tous les buts du profil avec leur stat : d'abord ceux qui finissent le plus tôt.
export function butsEnCours(donnees, jour) {
  const buts = donnees.profil?.buts ?? [];
  if (!buts.length) return [];
  const c = calculerProfil(donnees, jour), stats = [...c.stats, ...c.plus];
  return buts.map((but) => { const s = stats.find((x) => x.stat.id === but.stat); return { but, stat: s.stat, valeur: s.valeur, ...lireBut(but, s.stat, s.valeur, jour) }; }).sort((a, b) => a.but.date.localeCompare(b.but.date));
}
