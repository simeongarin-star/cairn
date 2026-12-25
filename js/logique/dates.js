// Les jours sont des textes « 2026-01-31 », en heure locale : faciles à trier et à comparer.
const deux = (n) => String(n).padStart(2, '0');

export const jourLocal = (d = new Date()) =>
  `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
export const dateHeureLocale = (d = new Date()) =>
  `${jourLocal(d)}T${deux(d.getHours())}:${deux(d.getMinutes())}`;

// On calcule en UTC pour que le changement d'heure ne décale jamais un jour.
export const jourVersNombre = (jour) => {
  return Date.UTC(Number(jour.slice(0, 4)), Number(jour.slice(5, 7)) - 1, Number(jour.slice(8, 10))) / 86400000;
};
const dejaVus = new Map(); // écrire une date est lent, et on demande toujours les mêmes
export const nombreVersJour = (n) => {
  let jour = dejaVus.get(n);
  if (!jour) { jour = new Date(n * 86400000).toISOString().slice(0, 10); if (dejaVus.size > 2000) dejaVus.clear(); dejaVus.set(n, jour); }
  return jour;
};
export const ajouterJours = (jour, n) => nombreVersJour(jourVersNombre(jour) + n);

export const jourValide = (jour) =>
  typeof jour === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(jour) &&
  !Number.isNaN(jourVersNombre(jour)) && nombreVersJour(jourVersNombre(jour)) === jour;
export const dateHeureValide = (t) =>
  typeof t === 'string' && /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(t) && jourValide(t.slice(0, 10));

export function debutSemaine(jour) { // lundi
  const n = jourVersNombre(jour);
  return nombreVersJour(n - ((((n + 3) % 7) + 7) % 7)); // le 1er janvier 1970 était un jeudi
}

// decalage : 0 = période actuelle, -1 = la précédente…
export function periode(type, jour, decalage = 0) {
  if (type === 'semaine') {
    const debut = ajouterJours(debutSemaine(jour), 7 * decalage);
    return { debut, fin: ajouterJours(debut, 6) };
  }
  const [a, m] = jour.split('-').map(Number);
  if (type === 'annee') return { debut: `${a + decalage}-01-01`, fin: `${a + decalage}-12-31` };
  const iso = (d) => d.toISOString().slice(0, 10);
  return {
    debut: iso(new Date(Date.UTC(a, m - 1 + decalage, 1))),
    fin: iso(new Date(Date.UTC(a, m + decalage, 0))),
  };
}
