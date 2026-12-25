// Le planning au format des calendriers (iCalendar) : un fichier que l'iPhone, Android et les ordinateurs savent lire.
import { ajouterJours } from './dates.js';

const texte = (t) => String(t).replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
const serre = (t) => t.replace(/[-:]/g, '');
const fin = (date, heure, duree) => { // les séances tardives peuvent finir le lendemain
  const m = Number(heure.slice(0, 2)) * 60 + Number(heure.slice(3)) + Math.round(duree), deux = (n) => String(n).padStart(2, '0');
  return `${serre(ajouterJours(date, Math.floor(m / 1440)))}T${deux(Math.floor((m % 1440) / 60))}${deux(m % 60)}00`;
};
// Une ligne ne dépasse pas 75 octets : la suite commence par une espace. On ne coupe jamais une lettre accentuée en deux.
function plier(ligne) {
  const morceaux = [''], taille = (t) => new TextEncoder().encode(t).length;
  for (const c of ligne) { if (taille(morceaux.at(-1) + c) > 73) morceaux.push(''); morceaux[morceaux.length - 1] += c; }
  return morceaux.join('\r\n ');
}
// Rappels proposés, en minutes avant la séance. '' : aucun.
export const RAPPELS = [['', 'Aucun'], ['0', 'À l’heure'], ['30', '30 min'], ['60', '1 h']];

// Heures sans fuseau : la séance de 18 h reste à 18 h, même après un changement d'heure.
export function creerCalendrier(seances, { rappel = '30', maintenant = new Date() } = {}) {
  const marque = `${serre(maintenant.toISOString().slice(0, 19))}Z`;
  const lignes = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cairn//Planning//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Cairn'];
  for (const s of seances) {
    lignes.push('BEGIN:VEVENT', `UID:${s.id}@cairn`, `DTSTAMP:${marque}`,
      ...(s.heure ? [`DTSTART:${serre(s.date)}T${serre(s.heure)}00`, `DTEND:${fin(s.date, s.heure, s.duree)}`] : [`DTSTART;VALUE=DATE:${serre(s.date)}`, `DTEND;VALUE=DATE:${serre(ajouterJours(s.date, 1))}`]),
      `SUMMARY:${texte(s.titre)}`, ...(s.etapes?.length ? [`DESCRIPTION:${texte(s.etapes.map((e) => `- ${e}`).join('\n'))}`] : []),
      // Sans heure, on rappelle le matin à 9 h.
      ...(rappel === '' ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${texte(s.titre)}`, `TRIGGER:${s.heure ? `-PT${Number(rappel)}M` : 'PT9H'}`, 'END:VALARM']), 'END:VEVENT');
  }
  return `${[...lignes, 'END:VCALENDAR'].map(plier).join('\r\n')}\r\n`;
}
