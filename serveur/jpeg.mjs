// Vérifie une photo JPEG et la reconstruit morceau par morceau.
// Seul ce qui sert à dessiner l'image est gardé : le lieu, l'appareil, la date et tout ajout caché disparaissent.
const COTE_MAX = 2000;
const GARDES = new Set([0xc0, 0xc2, 0xc4, 0xdb, 0xdd]); // image, tables, intervalles

export function nettoyerJpeg(b) {
  if (b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const morceaux = [b.subarray(0, 2)];
  let i = 2, taille = null, passages = 0;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const type = b[i + 1];
    if (type === 0xff) { i += 1; continue; } // remplissage autorisé
    if (type === 0xd9) break;
    const longueur = b.readUInt16BE(i + 2), fin = i + 2 + longueur;
    if (longueur < 2 || fin > b.length) return null;
    if (type === 0xc0 || type === 0xc2) {
      if (taille || longueur < 11) return null;
      taille = { hauteur: b.readUInt16BE(i + 5), largeur: b.readUInt16BE(i + 7) };
      if (b[i + 4] !== 8 || ![1, 3].includes(b[i + 9]) || taille.hauteur < 8 || taille.largeur < 8 || taille.hauteur > COTE_MAX || taille.largeur > COTE_MAX) return null;
    }
    if (type === 0xda) {
      if (!taille || ++passages > 40) return null;
      let j = fin;
      while (j + 1 < b.length && !(b[j] === 0xff && b[j + 1] !== 0 && !(b[j + 1] >= 0xd0 && b[j + 1] <= 0xd7))) j += 1;
      if (j + 1 >= b.length) return null; // photo coupée
      morceaux.push(b.subarray(i, j));
      i = j;
      continue;
    }
    if (GARDES.has(type)) morceaux.push(b.subarray(i, fin));
    else if (!(type >= 0xe0 && type <= 0xef) && type !== 0xfe) return null; // ni une info cachée ni un commentaire : inconnu, donc refusé
    i = fin;
  }
  if (!passages || i + 1 >= b.length || b[i + 1] !== 0xd9) return null;
  return { image: Buffer.concat([...morceaux, Buffer.from([0xff, 0xd9])]), ...taille };
}
