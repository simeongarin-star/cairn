// À remplacer par les plugins Filesystem et Share quand l'appli sera emballée avec Capacitor.

// Renvoie false si l'utilisateur a annulé.
export async function exporterFichier(nom, texte, type = 'application/json') {
  const fichier = new File([texte], nom, { type });
  const tactile = matchMedia('(pointer: coarse)').matches;
  if (tactile && navigator.canShare?.({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier] }); return true; } catch (e) {
      if (e.name === 'AbortError') return false;
      // Partage refusé par le téléphone : on passe au téléchargement classique.
    }
  }
  const url = URL.createObjectURL(fichier);
  const lien = Object.assign(document.createElement('a'), { href: url, download: nom });
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

// Au-delà, ce n'est ni une sortie ni une sauvegarde normale : on refuse avant de lire.
export const tropGros = (fichier, mo) => fichier.size > mo * 1e6;

// Réduit la photo et la redessine, ce qui efface aussi ses infos cachées (lieu, appareil…).
export async function reduirePhoto(fichier, cote = 320) {
  const url = URL.createObjectURL(fichier);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = Math.min(img.naturalWidth, img.naturalHeight);
    const toile = Object.assign(document.createElement('canvas'), { width: cote, height: cote });
    toile.getContext('2d').drawImage(img, (img.naturalWidth - c) / 2, (img.naturalHeight - c) / 2, c, c, 0, 0, cote, cote);
    return toile.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}

// Demande au navigateur de ne pas effacer les données quand la mémoire est pleine.
export const demanderStockageDurable = async () => {
  try { return await navigator.storage?.persist?.() ?? false; } catch { return false; }
};
export const stockageDurable = async () => {
  try { return await navigator.storage?.persisted?.() ?? false; } catch { return false; }
};
