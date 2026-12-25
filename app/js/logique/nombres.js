// Accepte « 12,5 » comme « 12.5 ». Renvoie null si le champ est vide, NaN si c'est illisible.
export function lireNombre(texte) {
  const t = String(texte ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (t === '') return null;
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}
export const nombre = (n, decimales = 0) =>
  n.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: decimales });
// En course on parle en minutes par kilomètre, ailleurs en km/h.
export function allure(kmh) {
  if (!(kmh >= 2)) return '–'; // plus de 30 min au kilomètre : à l'arrêt
  const s = Math.round(3600 / kmh);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}\u00a0/km`;
}
export const vitesse = (kmh, sport) => (sport === 'course' ? allure(kmh) : `${nombre(kmh, 1)}\u00a0km/h`);
export function duree(minutes) {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60), m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}
