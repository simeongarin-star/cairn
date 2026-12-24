// Parle au serveur des comptes, s'il y en a un. Il est toujours à la même adresse que l'appli.
export const comptesPossibles = () => document.documentElement.dataset.comptes === 'oui'; // écrit dans la page par serveur/

export class ErreurServeur extends Error {
  constructor(message, code = 0, champ = null) { super(message); this.name = 'ErreurServeur'; this.code = code; this.champ = champ; }
}
export async function demander(methode, chemin, corps) {
  let r;
  try {
    r = await fetch(`api/${chemin}`, { method: methode, credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(corps?.photos ? 60000 : 15000),
      ...(methode !== 'GET' && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps ?? {}) }) });
  } catch { throw new ErreurServeur('Le serveur ne répond pas. Vérifie ta connexion et réessaie.'); }
  const reponse = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErreurServeur(reponse.erreur ?? 'Le serveur a eu un problème. Réessaie.', r.status, reponse.champ);
  return reponse;
}
export const adressePhoto = (id) => `api/photos/${encodeURIComponent(id)}`;
