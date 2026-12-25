import { nombre, duree } from '../logique/nombres.js';
import { compter, resultatMatch } from '../logique/basket.js';
import { sportParId } from '../config/sports.js';
const jourUTC = (jour) => new Date(`${jour.slice(0, 10)}T00:00:00Z`);
const format = (options) => { const f = new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' }); return (jour) => f.format(jourUTC(jour)); };
const majuscule = (t) => t[0].toUpperCase() + t.slice(1);
const long = format({ weekday: 'long', day: 'numeric', month: 'long' });
const mois = format({ month: 'long', year: 'numeric' });
const court = format({ day: 'numeric', month: 'short' });
const moisSeul = format({ month: 'long' });
export const nomMois = (jour) => majuscule(moisSeul(jour));
export const dateCourte = format({ day: 'numeric', month: 'short', year: 'numeric' });
export const dateLongue = (jour) => majuscule(long(jour)).replace(/ 1 /, ' 1er ');
export const jourCourt = (jour) => court(jour);
export const nomPeriode = (type, { debut, fin }) => (type === 'annee' ? debut.slice(0, 4) : type === 'mois' ? majuscule(mois(debut)) : `${court(debut)} – ${court(fin)}`);
export const resumeActivite = (a) => [duree(a.duree), a.distance ? `${nombre(a.distance, 2)}\u00a0km` : null, a.denivele ? `${nombre(a.denivele)}\u00a0m\u00a0D+` : null,
  a.match && resultatMatch(a.match) && `${resultatMatch(a.match)} ${a.match.nous} à ${a.match.eux}`,
  a.match && `${a.match.points} pts, ${a.match.rebonds} reb, ${a.match.passes} pas`,
  a.tirs && `${compter(a.tirs).marques} sur ${a.tirs.length} tirs`,
  a.peche && (a.peche.prises.length ? pluriel(a.peche.prises.length, 'prise') : 'Aucune prise'),
  a.muscu && pluriel(a.muscu.exercices.length, 'exercice')].filter(Boolean).join(' · ');
export const pluriel = (n, mot) => `${nombre(n)} ${mot}${n >= 2 ? 's' : ''}`;
export const nomActivite = (a) => a.titre || sportParId(a.sport).nom + (a.match ? ' : match' : a.tirs ? ' : shoot' : '');
