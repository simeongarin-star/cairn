// Compose une séance de souplesse, l'écrit en une étape, et la relit pour la séance guidée. Même principe que la coordination.
import { ETIREMENTS, RESPIRER, ROUTINES } from '../config/souplesse.js';

const petit = (t) => t[0].toLocaleLowerCase('fr') + t.slice(1), PAR_NOM = new Map([...ETIREMENTS, RESPIRER].map((e) => [petit(e.nom), e]));
// Une minute par exercice, la dernière pour respirer. On prend un exercice de chaque zone à tour de rôle, puis on refait un tour s'il en manque.
export function exercicesSouplesse(id = 'tout', minutes = 5) {
  const r = ROUTINES.find((x) => x.id === id) ?? ROUTINES[0], zones = r.zones.map((z) => ETIREMENTS.filter((e) => e.zone === z)), melange = zones[0].flatMap((_, i) => zones.map((l) => l[i]));
  const choisis = Array.from({ length: minutes - 1 }, (_, i) => melange[i % melange.length]);
  return [...choisis.sort((a, b) => r.zones.indexOf(a.zone) - r.zones.indexOf(b.zone)), RESPIRER]; // debout d'abord, au sol ensuite
}
export const etapeSouplesse = (id, minutes = 5) => `Souplesse ${minutes} min : ${exercicesSouplesse(id, minutes).map((e) => petit(e.nom)).join(', ')}`;
export const estSouplesse = (t) => /^Souplesse \d+ min : /.test(t);
const TENIR = 50, COTE = 25, CHANGER = 10;
export function momentsSouplesse(t) {
  const partie = 'Souplesse', noms = t.slice(t.indexOf(' : ') + 3).split(', ');
  return noms.flatMap((nom, i) => {
    const e = PAR_NOM.get(nom), base = { genre: 'chrono', titre: e?.nom ?? nom, partie, ...(e && { conseil: e.conseil }) }, changer = { genre: 'repos', titre: 'Change de position', secondes: CHANGER, partie };
    if (i === noms.length - 1) return [{ ...base, secondes: 60 }];
    return e?.cotes ? [...e.cotes.map((c) => ({ ...base, secondes: COTE, detail: c[0].toLocaleUpperCase('fr') + c.slice(1) })), changer] : [{ ...base, secondes: TENIR }, changer];
  });
}
