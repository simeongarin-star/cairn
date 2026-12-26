import { METRIQUES } from '../config/athletes.js';
import { TIRS_MIN } from './mesures.js';
import { compter, troisPoints, moyennesMatchs } from './basket.js';
import { trierRecentes } from './journal.js';
import { sortiePossible } from './humain.js';

const TIRS_RECENTS = 100; // on compare avec ta forme actuelle, pas avec tes débuts

// Mes chiffres, avec les mêmes noms que ceux des athlètes. null = pas assez de données.
export function mesChiffres(activites, stats) {
  const tirs = trierRecentes(activites.filter((a) => a.tirs)).flatMap((a) => [...a.tirs].reverse());
  const pct = (liste) => { const c = compter(liste.slice(0, TIRS_RECENTS)); return c.tentes >= TIRS_MIN ? c.pct : null; };
  const matchs = moyennesMatchs(activites);
  const valeur = (id) => stats.find((s) => s.stat.id === id)?.valeur ?? null;
  const allures = activites.filter((a) => a.sport === 'course' && a.distance >= 1 && a.duree > 0 && sortiePossible(a)).map((a) => a.distance / (a.duree / 60));
  return {
    pct3: pct(troisPoints(tirs)), pctLF: pct(tirs.filter((t) => t.lf)),
    points: matchs?.points ?? null, rebonds: matchs?.rebonds ?? null, passes: matchs?.passes ?? null,
    detente: valeur('elan'), // les détentes des joueurs sont mesurées avec élan
    vitesseSprint: valeur('vitesse') ? (28 / valeur('vitesse')) * 3.6 : null,
    vitesseCourse: allures.length ? Math.max(...allures) : null,
  };
}

export function comparer(chiffres, moi) {
  return Object.keys(METRIQUES).filter((id) => Number.isFinite(chiffres[id])).map((id) => {
    const metrique = METRIQUES[id], cible = chiffres[id], valeur = moi[id];
    if (valeur === null) return { id, metrique, cible, valeur, part: 0, atteint: false, palier: null };
    const atteint = valeur >= cible;
    return { id, metrique, cible, valeur, part: Math.min(1, valeur / cible), atteint, palier: atteint ? null : Math.min(cible, valeur + metrique.pas) };
  });
}

// « Dončić » se trouve aussi en tapant « doncic ».
const simple = (t) => t.normalize('NFD').replace(/[\u0300-\u036f’']/g, '').toLowerCase();
export function filtrerAthletes(liste, { texte = '', genre = '', famille = '' }) {
  const mots = simple(texte).split(/\s+/).filter(Boolean);
  return liste.filter((a) => mots.every((m) => simple(a.nom).includes(m)) && (!genre || a.infos?.includes(genre)) && (!famille || a.styles?.includes(famille) || a.infos?.includes(famille)));
}
