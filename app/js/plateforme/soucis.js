// Les dernières erreurs techniques, gardées en mémoire le temps que l'appli est ouverte. Elles servent seulement à « Signaler un bug ».
const soucis = [];
// On enlève ce qui pourrait venir de tes données : textes entre guillemets, adresses, longs nombres (positions).
export const nettoyer = (t) => String(t).replace(/https?:\/\/[^\s)]+/g, (u) => { try { return new URL(u).pathname.split('/').at(-1) || 'page'; } catch { return 'adresse'; } })
  .replace(/"[^"]*"|“[^”]*”|«[^»]*»|`[^`]*`/g, '…').replace(/'[^']{12,}'/g, '…').replace(/-?\d+[.,]\d{2,}/g, 'n').replace(/\S+@\S+/g, '…').replace(/\s+/g, ' ').trim().slice(0, 160);
export function noterSouci(e) {
  const ou = String(e?.stack ?? '').match(/([\w-]+\.js):(\d+)/), texte = `${nettoyer(`${e?.name ?? 'Erreur'} : ${e?.message ?? e}`)}${ou ? ` (${ou[1]}, ligne ${ou[2]})` : ''}`;
  if (soucis.at(-1) !== texte) soucis.push(texte);
  if (soucis.length > 5) soucis.shift();
}
export const derniersSoucis = () => [...soucis];
if (typeof addEventListener === 'function') {
  addEventListener('error', (e) => { if (e.error) noterSouci(e.error); });
  addEventListener('unhandledrejection', (e) => { if (e.reason instanceof Error) noterSouci(e.reason); });
}
