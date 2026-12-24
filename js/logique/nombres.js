// Accepte « 12,5 » comme « 12.5 ». Renvoie null si le champ est vide, NaN si c'est illisible.
export function lireNombre(texte) {
  const t = String(texte ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (t === '') return null;
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}
export const nombre = (n, decimales = 0) =>
  n.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: decimales });
export function duree(minutes) {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60), m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}
