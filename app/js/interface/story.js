// L'image à partager : 1 080 × 1 920, dessinée sur le téléphone. Rien n'est envoyé tant que tu ne la partages pas.
import { versMercator } from '../logique/geo.js';

const L = 1080, H = 1920, MARGE = 90;
const PIERRES = ['M158 138C158.300 143.400 155.800 151.100 146.300 154.900C136.700 158.800 115.300 160.700 100.700 161C86.200 161.300 68.600 159.700 58.800 156.600C49 153.400 43 147.300 42 142C41.100 136.700 43.800 128.700 53.300 124.900C62.800 121.100 84.100 119.900 99.300 119.400C114.400 119 134.500 119.100 144.200 122.200C154 125.300 157.600 132.500 158 138Z',
  'M144.900 100.900C144.600 105.400 139.800 111.100 132.800 113.900C125.800 116.600 113 117.800 102.600 117.300C92.200 116.800 77 114.500 70.400 110.800C63.800 107.100 62.400 100 63.100 95.100C63.800 90.300 67.600 84.600 74.600 81.800C81.700 79 95.400 77.700 105.400 78.500C115.300 79.200 127.800 82.700 134.400 86.400C141 90.100 145.200 96.300 144.900 100.900Z',
  'M122.400 59.300C123 63.200 121.600 69.100 117.700 72C113.700 74.900 105 76.300 98.600 77C92.200 77.600 83.700 77.700 79.400 75.700C75.100 73.600 73.200 68.500 72.600 64.600C72.100 60.600 72.300 54.900 76.100 51.900C79.900 48.900 89.100 47.100 95.400 46.600C101.700 46.100 109.600 46.600 114.100 48.700C118.600 50.900 121.800 55.500 122.400 59.300Z'];
const CRETES = [ // trois rangées de montagnes : [part de blanc ou de noir, points]
  [0.34, [[0, 1330], [150, 1190], [260, 1270], [430, 1080], [600, 1250], [730, 1150], [900, 1290], [1080, 1120]]],
  [0.12, [[0, 1440], [190, 1330], [330, 1420], [560, 1260], [760, 1430], [930, 1330], [1080, 1420]]],
  [-0.32, [[0, 1560], [240, 1500], [480, 1580], [760, 1530], [1080, 1600]]],
];
const lireHex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const ecrireHex = (l) => `#${l.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const vers = (c, part) => ecrireHex(lireHex(c).map((v) => (part > 0 ? v + (255 - v) * part : v * (1 + part)))); // part > 0 : plus clair
const voiler = (c, force) => ecrireHex([...lireHex(c), force * 255]);

const chargerImage = async (src) => { const img = new Image(); img.src = src; await img.decode(); return img; };
// p : { couleur, titre, date, chiffres: [[nom, valeur]], trace: [[lat, lon]…] ou null, photo, barres: [[nom, part, valeur]] }
export async function dessinerStory(toile, p) {
  toile.width = L; toile.height = H;
  const c = toile.getContext('2d'), look = getComputedStyle(document.documentElement), lire = (v) => look.getPropertyValue(v).trim();
  const police = lire('--police-titre') || 'sans-serif', encre = lire('--sur-poche'), noir = lire('--poche');
  const [photo] = await Promise.all([p.photo ? chargerImage(p.photo) : null, document.fonts.load(`800 100px ${police}`).catch(() => {})]);
  const police800 = (taille, gras = 800) => { c.font = `${gras} ${taille}px ${police}`; };
  // Écrit sans jamais dépasser : la taille baisse jusqu'à ce que ça tienne.
  const ecrire = (texte, x, y, taille, { gras, largeur = L - 2 * MARGE } = {}) => { for (police800(taille, gras); c.measureText(texte).width > largeur && taille > 20;) police800(taille -= 4, gras); c.fillText(texte, x, y); return taille; };

  if (photo) {
    const e = Math.max(L / photo.naturalWidth, H / photo.naturalHeight), l = photo.naturalWidth * e, h = photo.naturalHeight * e;
    c.drawImage(photo, (L - l) / 2, (H - h) / 2, l, h);
    const voile = c.createLinearGradient(0, 0, 0, H);
    for (const [ou, force] of [[0, 0.62], [0.55, 0.42], [0.72, 0.1], [0.82, 0.25], [1, 0.7]]) voile.addColorStop(ou, voiler(noir, force));
    c.fillStyle = voile; c.fillRect(0, 0, L, H);
  } else {
    const ciel = c.createLinearGradient(0, 0, 0, 1350);
    ciel.addColorStop(0, vers(p.couleur, -0.3)); ciel.addColorStop(0.6, p.couleur); ciel.addColorStop(1, vers(p.couleur, 0.5));
    c.fillStyle = ciel; c.fillRect(0, 0, L, H);
    for (const [part, points] of CRETES) {
      c.fillStyle = vers(p.couleur, part);
      c.beginPath(); c.moveTo(0, H); for (const [x, y] of points) c.lineTo(x, y); c.lineTo(L, H); c.fill();
    }
  }
  const pierres = (x, y, taille) => { c.save(); c.translate(x, y); c.scale(taille / 200, taille / 200); c.fillStyle = encre; for (const d of PIERRES) c.fill(new Path2D(d)); c.restore(); };

  c.fillStyle = c.strokeStyle = encre; c.textBaseline = 'alphabetic';
  c.globalAlpha = 0.85; ecrire(p.date, MARGE, 300, 42, { gras: 600 }); c.globalAlpha = 1;
  police800(92);
  const lignes = [''];
  for (const mot of p.titre.split(/\s+/)) { const essai = `${lignes.at(-1)} ${mot}`.trim(); if (lignes.at(-1) && c.measureText(essai).width > L - 2 * MARGE && lignes.length < 2) lignes.push(mot); else lignes[lignes.length - 1] = essai; }
  let y = 300;
  for (const t of lignes) { y += 104; ecrire(t, MARGE, y, 92); }
  const [grand, ...petits] = p.chiffres;
  y += 250; ecrire(grand[1], MARGE - 6, y, 240);
  y += 84; c.globalAlpha = 0.85; ecrire(grand[0], MARGE, y, 46, { gras: 600 }); c.globalAlpha = 1;
  const colonne = (L - 2 * MARGE) / Math.max(2, petits.length);
  petits.forEach(([nom, valeur], i) => { const x = MARGE + i * colonne; ecrire(valeur, x, y + 130, 84, { largeur: colonne - 24 }); c.globalAlpha = 0.85; ecrire(nom, x, y + 184, 40, { gras: 600, largeur: colonne - 24 }); c.globalAlpha = 1; });

  if (p.trace) dessinerTrace(c, p.trace, { x: MARGE, y: Math.max(1080, y + 240), l: 620, h: 1560 - Math.max(1080, y + 240) });
  if (p.barres) dessinerBarres(c, p.barres, { y: y + 300, ecrire, encre, noir });
  // Le cairn, posé en bas à droite. La signature reste au-dessus de la zone des boutons d'Instagram.
  if (photo) pierres(MARGE - 24, 1560, 130); else pierres(690, 1330, 380);
  ecrire('Cairn', photo ? MARGE + 110 : MARGE, 1660, 76);
}
// Le temps passé dans chaque sport, à gauche du cairn.
function dessinerBarres(c, barres, { y, ecrire, encre, noir }) {
  const large = 560;
  c.fillStyle = noir; c.globalAlpha = 0.3; c.beginPath(); c.roundRect(MARGE - 32, y - 68, large + 64, barres.length * 104 + 32, 36); c.fill(); c.globalAlpha = 1; c.fillStyle = encre;
  barres.forEach(([nom, part, valeur], i) => {
    const h = y + i * 104;
    ecrire(nom, MARGE, h, 38, { gras: 600, largeur: 330 });
    c.textAlign = 'right'; ecrire(valeur, MARGE + large, h, 38, { largeur: 200 }); c.textAlign = 'left';
    c.globalAlpha = 0.25; c.beginPath(); c.roundRect(MARGE, h + 18, large, 18, 9); c.fill(); c.globalAlpha = 1;
    c.fillStyle = encre; c.beginPath(); c.roundRect(MARGE, h + 18, Math.max(18, large * part), 18, 9); c.fill();
  });
}
// Seulement la forme : ni carte, ni nom, ni échelle.
function dessinerTrace(c, trace, { x, y, l, h }) {
  const segs = trace.map((s) => s.map(versMercator)), tous = segs.flat();
  const min = [0, 1].map((k) => tous.reduce((m, p) => Math.min(m, p[k]), Infinity)), max = [0, 1].map((k) => tous.reduce((m, p) => Math.max(m, p[k]), -Infinity));
  const e = Math.min(l / Math.max(1, max[0] - min[0]), h / Math.max(1, max[1] - min[1]));
  c.lineWidth = 12; c.lineJoin = c.lineCap = 'round';
  for (const s of segs) { c.beginPath(); s.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](x + (p[0] - min[0]) * e, y + (max[1] - p[1]) * e)); c.stroke(); }
}
export const versImage = (toile) => new Promise((ok, ko) => toile.toBlob((b) => (b ? ok(b) : ko(new Error('L’image n’a pas pu être créée.'))), 'image/jpeg', 0.92));
