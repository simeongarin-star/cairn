// Dans l'APK, le partage et l'enregistrement passent par Android (outils/android/java/Pont.java).
import { android, dansApk, saitFaire } from './android.js';

async function parAndroid(...demande) {
  const attente = new AbortController();
  const fini = new Promise((ok) => addEventListener('cairn-fichier', (e) => ok(e.detail), { once: true, signal: attente.signal }));
  if (!android(...demande)) { attente.abort(); throw new Error('Réinstalle la dernière APK de Cairn.'); }
  const reponse = await fini;
  if (reponse === 'erreur') throw new Error('Android n’a pas pu écrire le fichier.');
  return reponse === 'fait';
}
// Renvoie false si l'utilisateur a annulé.
export async function exporterFichier(nom, texte, type = 'application/json') {
  if (dansApk) return parAndroid('enregistrer', nom, texte, type);
  return await donner(new File([texte], nom, { type })) !== 'annule';
}
// La feuille de partage du téléphone, sinon un téléchargement. Renvoie 'partage', 'annule' ou 'telechargee'.
async function donner(fichier) {
  const tactile = matchMedia('(pointer: coarse)').matches;
  if (tactile && navigator.canShare?.({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier] }); return 'partage'; } catch (e) {
      if (e.name === 'AbortError') return 'annule';
      // Partage refusé par le téléphone : on passe au téléchargement classique.
    }
  }
  const url = URL.createObjectURL(fichier);
  const lien = Object.assign(document.createElement('a'), { href: url, download: fichier.name });
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'telechargee';
}
// Une vieille APK ne connaît pas les images : l'écran propose alors autre chose.
export const imagePossible = () => !dansApk || saitFaire('image');
const enBase64 = (blob) => new Promise((ok, non) => {
  const l = new FileReader();
  l.onload = () => ok(l.result.slice(l.result.indexOf(',') + 1));
  l.onerror = () => non(l.error);
  l.readAsDataURL(blob);
});
export async function partagerImage(nom, blob) {
  if (dansApk) return await parAndroid('image', 'partager', nom, await enBase64(blob)) ? 'partage' : 'annule';
  return donner(new File([blob], nom, { type: blob.type }));
}
export const garderImage = async (nom, blob) => parAndroid('image', 'garder', nom, await enBase64(blob));

export const copierTexte = (texte) => navigator.clipboard.writeText(texte);
// Ouvre le menu de partage du téléphone. S'il n'y en a pas, copie le texte. Renvoie ce qui a été fait.
export async function partagerTexte(texte) {
  if (android('partager', texte)) return 'partage';
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ text: texte }); return 'partage'; } catch (e) { if (e.name === 'AbortError') return 'annule'; }
  }
  await copierTexte(texte);
  return 'copie';
}

// Au-delà, ce n'est ni une sortie ni une sauvegarde normale : on refuse avant de lire.
export const tropGros = (fichier, mo) => fichier.size > mo * 1e6;

// Sur Android, une photo tout juste choisie peut refuser de s’ouvrir une fois : on réessaie avant d’abandonner.
export async function ouvrirImage(url, encore = true) {
  const img = new Image();
  img.src = url;
  try { await img.decode(); return img; } catch (e) { if (!encore) throw e; }
  await new Promise((r) => setTimeout(r, 600));
  return ouvrirImage(url, false);
}

// Réduit la photo et la redessine, ce qui efface aussi ses infos cachées (lieu, appareil…).
export async function reduirePhoto(fichier, cote = 320) {
  const url = URL.createObjectURL(fichier);
  try {
    const img = await ouvrirImage(url);
    const c = Math.min(img.naturalWidth, img.naturalHeight);
    const toile = Object.assign(document.createElement('canvas'), { width: cote, height: cote });
    toile.getContext('2d').drawImage(img, (img.naturalWidth - c) / 2, (img.naturalHeight - c) / 2, c, c, 0, 0, cote, cote);
    return toile.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}

// Photo à publier : entière, 1 280 pixels au plus, assez légère pour le réseau du téléphone. Redessinée, donc sans lieu ni date cachés.
export async function photoAPublier(source, { cote = 1280, octets = 600000 } = {}) {
  const url = typeof source === 'string' ? source : URL.createObjectURL(source);
  try {
    const img = await ouvrirImage(url);
    for (let part = Math.min(1, cote / Math.max(img.naturalWidth, img.naturalHeight)); ; part *= 0.8) {
      const toile = Object.assign(document.createElement('canvas'), { width: Math.max(8, Math.round(img.naturalWidth * part)), height: Math.max(8, Math.round(img.naturalHeight * part)) });
      toile.getContext('2d').drawImage(img, 0, 0, toile.width, toile.height);
      for (const qualite of [0.85, 0.7, 0.55]) {
        const photo = toile.toDataURL('image/jpeg', qualite);
        if (photo.length * 0.75 <= octets) return photo;
      }
    }
  } finally { if (typeof source !== 'string') URL.revokeObjectURL(url); }
}

// Demande au navigateur de ne pas effacer les données quand la mémoire est pleine.
export const demanderStockageDurable = async () => {
  try { return await navigator.storage?.persist?.() ?? false; } catch { return false; }
};
export const stockageDurable = async () => {
  try { return await navigator.storage?.persisted?.() ?? false; } catch { return false; }
};
