// Avant une sortie : orage, pluie ou nuit pendant le trajet ? À partir des prévisions d'Open-Meteo, heure par heure, à l'heure du lieu.
const H = 3600000, lire = (t) => { const [a, m, j, h, min] = t.split(/[-T:]/).map(Number); return Date.UTC(a, m - 1, j, h, min); };
const deux = (n) => String(n).padStart(2, '0');
export const heureDite = (t) => { const d = new Date(t); return `${d.getUTCHours()} h${d.getUTCMinutes() ? ` ${deux(d.getUTCMinutes())}` : ''}`; };
const APRES = 2; // heures de marge après le retour prévu, pour un orage

export function lireMeteoSortie({ hourly: x, daily: j, utc_offset_seconds: decalage = 0 }) {
  return { decalage: decalage * 1000, heures: x.time.map((t, i) => ({ t: lire(t), code: x.weather_code[i] ?? 0, pluie: x.precipitation[i] ?? 0, risque: x.precipitation_probability?.[i] ?? 100, air: x.temperature_2m[i] ?? null })), jours: j.time.map((_, i) => ({ lever: lire(j.sunrise[i]), coucher: lire(j.sunset[i]) })) };
}
// maintenant : en millisecondes, l'heure du téléphone. Renvoie { alertes: [{ genre, fort, titre, conseil }], retour, resume }.
export function previsionSortie(meteo, minutes, maintenant = Date.now()) {
  const debut = maintenant + meteo.decalage, fin = debut + minutes * 60000, alertes = [];
  // La pluie et le code d'une heure résument l'heure qui se termine : l'heure « 16 h » parle de 15 h à 16 h.
  const pendant = (marge = 0) => meteo.heures.filter((h) => h.t > debut && h.t - H < fin + marge * H);
  const orage = pendant(APRES).find((h) => h.code >= 95);
  if (orage) {
    const t = Math.max(orage.t - H, debut), avant = t < fin;
    alertes.push({ genre: 'orage', fort: true, titre: t === debut ? 'Orage possible maintenant' : `Orage possible vers ${heureDite(t)}${avant ? '' : ', juste après ton retour'}`, conseil: avant ? 'Reporte ou raccourcis. Un orage arrive souvent plus tôt que prévu : pas de crête, pas d’arbre isolé, pas d’eau.' : 'Garde de la marge : il arrive souvent plus tôt que prévu.' });
  }
  const pluies = pendant().filter((h) => h.pluie >= 0.3 && h.risque >= 40);
  if (pluies.length) {
    const t = Math.max(pluies[0].t - H, debut), forte = pluies.some((h) => h.pluie >= 4);
    alertes.push({ genre: 'pluie', fort: forte, titre: `${forte ? 'Grosse pluie' : 'Pluie'} ${t === debut ? 'dès le départ' : `vers ${heureDite(t)}`}`, conseil: forte ? 'Ça glisse, et tu te refroidis vite. Prends de quoi rester au sec.' : 'Prends une veste.' });
  }
  const jour = meteo.jours.find((j) => debut >= j.lever && debut < j.coucher), prochain = meteo.jours.find((j) => j.lever > debut);
  if (!jour) alertes.push({ genre: 'nuit', fort: true, titre: `Il fait nuit${prochain ? ` jusqu’à ${heureDite(prochain.lever)}` : ''}`, conseil: 'Lampe devant, feu rouge derrière, gilet clair, et préviens quelqu’un.' });
  else if (fin > jour.coucher) alertes.push({ genre: 'nuit', fort: true, titre: `Il fera nuit avant ton retour : le soleil se couche à ${heureDite(jour.coucher)}`, conseil: 'Pars plus tôt ou plus court. Sinon, prends une lampe et un gilet clair.' });
  else if (jour.coucher - fin < H / 2) alertes.push({ genre: 'nuit', fort: false, titre: `Le soleil se couche à ${heureDite(jour.coucher)}, juste après ton retour`, conseil: 'Prends une lampe, au cas où.' });
  const airs = pendant().map((h) => h.air).filter((a) => a !== null), bas = Math.round(Math.min(...airs)), haut = Math.round(Math.max(...airs));
  return { alertes, retour: heureDite(fin), resume: airs.length ? (bas === haut ? `${bas} °C` : `${bas} à ${haut} °C`) : null };
}
