// La clé de la sauvegarde automatique, gardée par le navigateur dans sa propre petite base. Elle ne peut pas en sortir : même Cairn
// peut seulement s'en servir, jamais la lire. Le mot de passe, lui, n'est gardé nulle part.
const faire = (mode, action) => new Promise((ok, echec) => {
  const o = indexedDB.open('cairn-cle', 1);
  o.onupgradeneeded = () => o.result.createObjectStore('cles');
  o.onerror = () => echec(o.error);
  o.onsuccess = () => {
    const t = o.result.transaction('cles', mode), r = action(t.objectStore('cles'));
    t.oncomplete = () => { o.result.close(); ok(r.result ?? null); };
    t.onerror = t.onabort = () => { o.result.close(); echec(t.error); };
  };
});
export const garderCle = (cle) => faire('readwrite', (m) => m.put(cle, 'sauvegarde'));
export const lireCle = () => faire('readonly', (m) => m.get('sauvegarde'));
export const oublierCle = () => faire('readwrite', (m) => m.delete('sauvegarde'));
