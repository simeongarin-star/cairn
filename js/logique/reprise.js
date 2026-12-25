// Le retour après une blessure. Tout se calcule à partir des séances notées : [{ jour, mal, apres }].
// mal : pendant (0 non, 1 un peu, 2 oui). apres : le lendemain, pareil, absent tant qu'on n'a pas répondu.
import { ETAPES, REUSSIES, REPOS } from '../config/reprise.js';
import { ZONES_CORPS } from '../config/coach.js';
import { ajouterJours } from './dates.js';

export const zoneReprise = (r) => ZONES_CORPS.find((z) => z.id === r?.zone);
export const etapesDe = (r) => ETAPES[zoneReprise(r)?.bas ? 'bas' : 'haut'];
// Où on en est : { etape, reussies, finie, attente, recul, medecin }. Deux séances sans mal font avancer, une vraie douleur fait reculer d'une étape.
export function situer(r) {
  const total = etapesDe(r).length, notes = [...(r.notes ?? [])].sort((a, b) => a.jour.localeCompare(b.jour));
  let etape = 0, reussies = 0, recul = false, medecin = false, genes = 0;
  for (const n of notes) {
    if (etape >= total) break;
    const pire = Math.max(n.mal, n.apres ?? 0);
    recul = false; medecin = false;
    if (pire === 2) { recul = etape > 0; medecin = true; etape = Math.max(0, etape - 1); reussies = 0; genes = 0; } else if (pire === 1) { reussies = 0; genes += 1; medecin = genes >= 3; } else if (n.apres === 0) { genes = 0; reussies += 1; if (reussies >= REUSSIES) { etape += 1; reussies = 0; } }
  }
  const derniere = notes.at(-1), attente = derniere && derniere.apres === undefined && etape < total ? derniere : null;
  return { etape, reussies, finie: etape >= total, attente, recul, medecin, derniere: derniere ?? null };
}
export const enReprise = (r) => Boolean(zoneReprise(r)) && !r.arretee && !situer(r).finie;
// Peut-on faire la séance aujourd'hui ? 'oui', 'demain' (déjà faite), 'repondre' (il manque la réponse du lendemain), 'repos' (vraie douleur il y a peu) ou 'mal' (douleur notée au coach ce matin).
export function etatDuJour(r, forme, jour) {
  const { attente, derniere } = situer(r);
  if (derniere?.jour >= jour) return 'demain';
  if (attente) return 'repondre';
  if (derniere && Math.max(derniere.mal, derniere.apres) === 2 && jour <= ajouterJours(derniere.jour, REPOS)) return 'repos';
  return forme?.douleur > 0 && (!forme.zones?.length || forme.zones.includes(r.zone)) ? 'mal' : 'oui';
}
export function seanceReprise(r) {
  const s = situer(r), e = etapesDe(r)[s.etape];
  if (!e) return null;
  const n = Math.min(s.reussies, e.seances.length - 1);
  return { genre: 'reprise', titre: `Reprise, étape ${s.etape + 1} : ${e.nom.toLowerCase()}`, sport: 'autre', duree: e.duree[n], etapes: e.seances[n], ...(e.sauts && { sauts: true }) };
}
export const noter = (r, note) => ({ ...r, notes: [...(r.notes ?? []).filter((n) => n.jour !== note.jour), note].slice(-60) });
// La zone telle que le coach doit la ménager à cette étape. null : la dernière étape, il n'y a plus rien d'interdit.
export function zoneAMenager(r) {
  const zone = zoneReprise(r), s = situer(r), l = etapesDe(r);
  if (s.etape >= l.length - 1) return null;
  const { seances = [], muscu = false } = l[s.etape].revient ?? {};
  return { ...zone, seances: zone.seances.filter((g) => !seances.includes(g)), evite: muscu ? zone.evite.filter((e) => e === 'squat-saute') : zone.evite };
}
