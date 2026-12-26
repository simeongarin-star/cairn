// Lit « quel téléphone, quel navigateur » dans la carte de visite que le navigateur donne à tous les sites.
export function lireTelephone(ua, { ecranTactile = false } = {}) {
  const v = (motif) => ua.match(motif)?.[1]?.replace(/_/g, '.');
  const iphone = /iPhone|iPod/.test(ua), ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && ecranTactile), android = v(/Android ([\d.]+)/);
  const modele = android && v(/Android [\d.]+; ([^;)]+?)(?: Build\/[^;)]*)?(?:; wv)?\)/);
  const systeme = iphone ? `iPhone, iOS ${v(/OS ([\d_]+) like/) ?? '?'}` : ipad ? 'iPad' : android ? `Android ${android}${modele && modele !== 'K' ? `, ${modele}` : ''}` : /Windows/.test(ua) ? 'Ordinateur, Windows' : /Macintosh/.test(ua) ? 'Ordinateur, Mac' : 'Autre appareil';
  const navigateur = v(/EdgA?\/(\d+)/) ? `Edge ${v(/EdgA?\/(\d+)/)}` : v(/SamsungBrowser\/(\d+)/) ? `Samsung Internet ${v(/SamsungBrowser\/(\d+)/)}` : v(/Firefox\/(\d+)/) ? `Firefox ${v(/Firefox\/(\d+)/)}` : v(/(?:Chrome|CriOS)\/(\d+)/) ? `Chrome ${v(/(?:Chrome|CriOS)\/(\d+)/)}` : v(/Version\/([\d.]+)/) ? `Safari ${v(/Version\/([\d.]+)/)}` : 'autre';
  return { systeme, navigateur };
}
// Le message à envoyer. texte : ce que la personne a écrit ; le reste ne parle que de l'appareil.
export const messageBug = ({ texte, ecran, infos, soucis }) => [
  'Bug dans Cairn', '', texte.trim() || '(décris le problème ici)', '', ...(ecran ? [`Écran : ${ecran}`] : []), ...infos.map(([nom, v]) => `${nom} : ${v}`), ...(soucis.length ? ['Erreurs :', ...soucis.map((s) => `- ${s}`)] : ['Erreurs : aucune notée']),
].join('\n');
// La vérification du téléphone, en une ligne pour le message : seulement « ça marche » ou non, jamais une position ni une mesure.
const MOTS = { ok: 'ok', limite: 'moyen', non: 'non' };
export const resumeVerif = (r) => Object.values(r).filter((x) => MOTS[x.etat]).map((x) => `${x.nom} ${MOTS[x.etat]}`).join(', ');
