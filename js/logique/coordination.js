// La coordination : choisir les exercices, les écrire en une étape, les relire pour la séance guidée.
import { COORDINATION, GENRES_COORDINATION } from '../config/coordination.js';

const petit = (t) => t[0].toLocaleLowerCase('fr') + t.slice(1), PAR_NOM = new Map(COORDINATION.map((e) => [petit(e.nom), e]));
export const exercicesCoordination = (pour, niveau = 1) => GENRES_COORDINATION[pour].travaux.map(([travail]) => COORDINATION.find((e) => e.pour === pour && e.travail === travail && e.niveau === niveau));
// Une minute par exercice. Moins de minutes que d'exercices : on en laisse, et pas toujours les mêmes. Plus : on refait un tour.
export function etapeCoordination(pour, { niveau = 1, minutes = 5, decalage = 0 } = {}) {
  const l = exercicesCoordination(pour, niveau), choisis = Array.from({ length: minutes }, (_, i) => l[(i + (minutes < l.length ? decalage : 0)) % l.length]);
  return `Coordination ${minutes} min : ${choisis.map((e) => petit(e.nom)).join(', ')}`;
}
export const estCoordination = (t) => /^Coordination \d+ min : /.test(t);
const EFFORT = 45, SOUFFLE = 15, COTE = 25, SOUFFLE_COURT = 10;
// Relit l'étape : [{ genre, titre, secondes, conseil, partie }], une minute pile par exercice.
export function momentsCoordination(t) {
  return t.slice(t.indexOf(' : ') + 3).split(', ').flatMap((nom) => {
    const e = PAR_NOM.get(nom), partie = 'Coordination', titre = e?.nom ?? nom, chrono = (secondes, cote) => ({ genre: 'chrono', titre, secondes, partie, ...(cote && { detail: cote[0].toLocaleUpperCase('fr') + cote.slice(1) }), ...(e && { conseil: e.conseil }) });
    const souffler = (secondes) => ({ genre: 'repos', titre: 'Souffle', secondes, partie });
    return e?.cotes ? [...e.cotes.map((c) => chrono(COTE, c)), souffler(SOUFFLE_COURT)] : [chrono(EFFORT), souffler(SOUFFLE)];
  });
}
// Le niveau monte avec le programme : 2 semaines au départ, 4 au milieu, puis avancé. variante : une de plus toutes les 2 semaines.
export const niveauDe = (variante = 0) => (variante < 1 ? 1 : variante < 3 ? 2 : 3);

// Les séances déjà au planning, faites avant que la coordination existe. Renvoie [[avant, après], …].
const QUOI = { force: 'detente', dunk: 'detente', shoot: 'basket' };
export function sansCoordination(seances, jour, genreDe, faite) {
  return seances.filter((s) => s.programme && s.date >= jour && QUOI[genreDe(s)] && /^Échauffement/.test(s.etapes?.[0] ?? '') && !s.etapes.some(estCoordination) && !faite(s)).map((s) => {
    const variante = Math.floor(((s.semaine ?? 1) - 1) / 2), etape = etapeCoordination(QUOI[genreDe(s)], { niveau: niveauDe(variante), minutes: s.allegee ? 3 : 5, decalage: s.semaine ?? 0 });
    return [s, { ...s, etapes: [s.etapes[0], etape, ...s.etapes.slice(1)], duree: s.duree + 5 }];
  });
}
