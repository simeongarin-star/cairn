// Reconnaître un poisson dans le téléphone. L'IA (9 Mo) est prise une seule fois, puis gardée : après, ça marche sans réseau.
import { VERSION_IA } from '../config/poissons-ia.js';

const BOITE = `ia-poissons-${VERSION_IA}`;
export const iaPrete = async () => { try { return Boolean(await (await caches.open(BOITE)).match('ia/poissons.bin')); } catch { return false; } };
async function prendre(chemin) {
  const boite = await globalThis.caches?.open(BOITE).catch(() => null), deja = await boite?.match(chemin);
  if (deja) return deja;
  const r = await fetch(`${chemin}?v=${VERSION_IA}`).catch(() => null);
  if (!r?.ok) throw new Error('Il faut du réseau la première fois, pour prendre l’IA.');
  await boite?.put(chemin, r.clone()).catch(() => {});
  return r;
}
let pret = null;
async function ouvrir() {
  for (const nom of await globalThis.caches?.keys().catch(() => []) ?? []) if (nom.startsWith('ia-poissons-') && nom !== BOITE) await caches.delete(nom);
  const plan = await (await prendre('ia/poissons.json')).json(), poids = await (await prendre('ia/poissons.bin')).arrayBuffer();
  if (poids.byteLength !== plan.octets) { await globalThis.caches?.delete(BOITE); throw new Error('L’IA est mal arrivée. Réessaie.'); }
  const ouvrier = new Worker(new URL('./ia-ouvrier.js', import.meta.url), { type: 'module' });
  ouvrier.postMessage({ plan, poids }, [poids]);
  return { plan, ouvrier };
}
// Toute la photo dans un carré gris, réduite en plusieurs fois pour rester nette : comme pendant l'apprentissage.
function pixels(image, taille) {
  let l = image.naturalWidth || image.width, h = image.naturalHeight || image.height, source = image;
  const dessiner = (L, H) => { const c = Object.assign(document.createElement('canvas'), { width: L, height: H }), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(source, 0, 0, L, H); return c; };
  while (Math.max(l, h) > taille * 2) { l = Math.max(1, Math.round(l / 2)); h = Math.max(1, Math.round(h / 2)); source = dessiner(l, h); }
  const c = Object.assign(document.createElement('canvas'), { width: taille, height: taille }), x = c.getContext('2d', { willReadFrequently: true }), k = taille / Math.max(l, h);
  x.imageSmoothingQuality = 'high'; x.fillStyle = 'gray'; x.fillRect(0, 0, taille, taille);
  x.drawImage(source, (taille - l * k) / 2, (taille - h * k) / 2, l * k, h * k);
  const d = x.getImageData(0, 0, taille, taille).data, n = taille * taille, p = new Float32Array(3 * n), miroir = new Float32Array(3 * n);
  for (let i = 0; i < n; i += 1) { const j = i - (i % taille) + taille - 1 - (i % taille); for (let q = 0; q < 3; q += 1) { p[q * n + i] = d[i * 4 + q] / 255; miroir[q * n + j] = p[q * n + i]; } }
  return [p, miroir];
}
// Renvoie [poisson, probabilité], du plus au moins probable. La photo est regardée deux fois, à l'endroit et en miroir.
export async function reconnaitre(image) {
  pret ??= ouvrir().catch((e) => { pret = null; throw e; });
  const { plan, ouvrier } = await pret, somme = new Float32Array(plan.classes.length);
  for (const p of pixels(image, plan.taille)) {
    const scores = await new Promise((bon, rate) => {
      ouvrier.onmessage = ({ data }) => (data.erreur ? rate(new Error('Ce téléphone n’y arrive pas.')) : bon(data.scores));
      ouvrier.onerror = () => rate(new Error('Ce téléphone n’y arrive pas.'));
      ouvrier.postMessage({ pixels: p }, [p.buffer]);
    });
    scores.forEach((s, i) => { somme[i] += s / 2; });
  }
  return plan.classes.map((c, i) => [c, somme[i]]).sort((a, b) => b[1] - a[1]);
}
