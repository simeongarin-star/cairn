// La position, écrite comme les secours la demandent : des degrés avec des décimales, 5 chiffres (environ 1 mètre).
const nombreFixe = (v) => v.toFixed(5);
export const lirePosition = ({ lat, lon }) => [`${nombreFixe(lat).replace('.', ',')} ${lat >= 0 ? 'Nord' : 'Sud'}`.replace('-', ''), `${nombreFixe(lon).replace('.', ',')} ${lon >= 0 ? 'Est' : 'Ouest'}`.replace('-', '')];
export function ageDe(t, maintenant) {
  const s = Math.max(0, Math.round((maintenant - t) / 1000));
  return s < 20 ? 'à l’instant' : s < 120 ? `il y a ${s} secondes` : `il y a ${Math.round(s / 60)} minutes`;
}
export function texteSos(p) {
  const d = new Date(p.t), heure = `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`, ici = `${nombreFixe(p.lat)},${nombreFixe(p.lon)}`;
  return `J’ai besoin d’aide. Je suis ici : ${ici.replace(',', ', ')} (à ${Math.max(1, Math.round(p.precision))} m près, à ${heure}).\nhttps://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ici)}`;
}
