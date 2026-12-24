// GPX : le format que lisent Strava, Garmin, Komoot, Visorando…
import { resumer, versTrace } from './gps.js';

const nettoyer = (t) => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '\'').replace(/&amp;/g, '&').trim();
const echapper = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const POINTS_MAX = 200000;
const attribut = (nom, texte) => Number(texte.match(new RegExp(`\\b${nom}\\s*=\\s*["']([^"']+)`))?.[1] ?? NaN);

// Le fichier est lu une seule fois, du début à la fin : un fichier piégé ne peut pas bloquer l'appli.
export function lireGpx(contenu) {
  if (typeof contenu !== 'string' || !/<(?:\w+:)?gpx\b/i.test(contenu)) return { erreur: 'Ce fichier n’est pas un fichier GPX.' };
  const listes = { trkpt: [], rtept: [] }; // tracés enregistrés, puis itinéraires
  let seg = null, point = null, nombre = 0, dansTrace = false, nomTrace, nomFichier;
  const ranger = () => { if (point && seg && Math.abs(point.lat) <= 90 && Math.abs(point.lon) <= 180 && ++nombre <= POINTS_MAX) seg.points.push(point); point = null; };
  for (const m of contenu.matchAll(/<(\/?)(?:\w+:)?(trkseg|trkpt|trk|rtept|rte|ele|time|name)\b([^<>]*)>/g)) {
    const [tout, ferme, nom, reste] = m, fin = m.index + tout.length;
    if (nom === 'trk' || nom === 'rte') dansTrace = !ferme;
    if (nom === 'trkseg' || nom === 'rte') {
      if (ferme) { if (seg?.points.length > 1) listes[seg.genre].push(seg.points); seg = null; } else seg = { genre: nom === 'rte' ? 'rtept' : 'trkpt', points: [] };
    } else if (nom === seg?.genre) {
      if (ferme) ranger(); else { point = { lat: attribut('lat', reste), lon: attribut('lon', reste) }; if (reste.endsWith('/')) ranger(); }
    } else if (!ferme && point && (nom === 'ele' || nom === 'time')) {
      const suite = contenu.indexOf('<', fin);
      point[nom] ??= contenu.slice(fin, suite < 0 ? fin : suite);
    } else if (!ferme && !point && nom === 'name' && (dansTrace ? nomTrace : nomFichier) === undefined) {
      const suite = contenu.slice(fin, fin + 2000).split(/<\/(?:\w+:)?name>/), lu = suite.length > 1 ? suite[0] : '';
      if (dansTrace) nomTrace = lu; else nomFichier = lu;
    }
  }
  const bruts = listes.trkpt.length ? listes.trkpt : listes.rtept;
  if (!bruts.length) return { erreur: 'Aucun trajet dans ce fichier.' };
  let debut = null;
  const segments = bruts.map((s) => s.map((p) => {
    const ele = parseFloat(p.ele ?? ''), t = Date.parse((p.time ?? '').trim());
    if (Number.isFinite(t)) debut ??= t;
    return [p.lat, p.lon, Number.isFinite(ele) ? ele : null, Number.isFinite(t) ? Math.round((t - debut) / 1000) : null];
  }));
  return { nom: nettoyer(nomTrace ?? nomFichier ?? '').slice(0, 80), segments, debut };
}

export function ecrireGpx(nom, segments, debut = null) {
  const pt = ([lat, lon, alt, s]) => `<trkpt lat="${lat}" lon="${lon}">${Number.isFinite(alt) ? `<ele>${alt}</ele>` : ''}${debut !== null && Number.isFinite(s) ? `<time>${new Date(debut + s * 1000).toISOString()}</time>` : ''}</trkpt>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Cairn" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>${echapper(nom)}</name>\n${segments.map((s) => `<trkseg>\n${s.map(pt).join('\n')}\n</trkseg>`).join('\n')}\n</trk>\n</gpx>\n`;
}
// Un fichier GPX avec des heures devient une sortie du journal.
export function activiteGpx({ segments }, sport) {
  const points = segments.flatMap((s, seg) => s.filter((p) => p[3] !== null).map(([lat, lon, alt, t]) => ({ lat, lon, alt, t: t * 1000, seg })));
  const secondes = segments.reduce((t, s) => { const x = s.filter((p) => p[3] !== null); return t + (x.length > 1 ? x.at(-1)[3] - x[0][3] : 0); }, 0);
  const r = resumer(points);
  return { sport, distance: Math.round(r.distance / 10) / 100, denivele: r.denivele, vitesseMax: Math.round(r.vitesseMax * 10) / 10, secondes, duree: Math.min(1440, Math.max(1, Math.round(secondes / 60))), trace: versTrace(points).filter((s) => s.length > 1) };
}
