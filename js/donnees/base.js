// Petit emballage autour d'IndexedDB (la base de données intégrée au navigateur).
const NOM = 'cairn';
const ANCIEN_NOM = 'rang-s'; // le premier nom de l'appli : ses données sont reprises une seule fois
const VERSION = 4; // +1 à chaque nouveau magasin (trajets, spots…)
export const MAGASINS = ['profil', 'mesures', 'activites', 'trajets', 'spots', 'seances', 'terrains']; // tout ce qui part dans la sauvegarde

let ouverture;
function ouvrir() {
  ouverture ??= new Promise((ok, echec) => {
    const r = indexedDB.open(NOM, VERSION);
    r.onupgradeneeded = (e) => {
      if (e.oldVersion < 1) for (const m of ['profil', 'mesures', 'activites']) r.result.createObjectStore(m, { keyPath: 'id' });
      if (e.oldVersion < 2) r.result.createObjectStore('brouillons', { keyPath: 'id' }); // séances en cours
      if (e.oldVersion < 3) {
        for (const m of ['trajets', 'spots', 'seances']) r.result.createObjectStore(m, { keyPath: 'id' });
        r.result.createObjectStore('points', { autoIncrement: true }); // positions GPS de la sortie en cours
      }
      if (e.oldVersion < 4) r.result.createObjectStore('terrains', { keyPath: 'id' }); // terrains de basket
    };
    r.onsuccess = () => {
      // Si une version plus récente de l'appli s'ouvre ailleurs, on lui laisse la place.
      r.result.onversionchange = () => { r.result.close(); ouverture = undefined; };
      ok(r.result);
    };
    r.onerror = () => { ouverture = undefined; echec(r.error); };
  });
  return ouverture;
}

export async function toutLire(magasin) {
  const db = await ouvrir();
  return new Promise((ok, echec) => {
    const r = db.transaction(magasin).objectStore(magasin).getAll();
    r.onsuccess = () => ok(r.result);
    r.onerror = () => echec(r.error);
  });
}

// Une transaction réussit en entier ou pas du tout : jamais de données à moitié écrites.
export async function ecrire(magasins, action) {
  const db = await ouvrir();
  return new Promise((ok, echec) => {
    const t = db.transaction(magasins, 'readwrite');
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => echec(t.error ?? new Error('Écriture annulée'));
    action((m) => t.objectStore(m));
  });
}

// Positions GPS : chacune est écrite tout de suite, à la suite des autres. Si l'appli se ferme, rien n'est perdu.
export const ajouterPoint = (p) => ecrire(['points'], (m) => m('points').add(p));
export const viderPoints = () => ecrire(['points'], (m) => m('points').clear());

// Vide tout, séances en cours et positions comprises, et supprime l'ancienne base.
export async function toutEffacer() {
  const magasins = [...MAGASINS, 'brouillons', 'points'];
  await ecrire(magasins, (m) => magasins.forEach((n) => m(n).clear()));
  await new Promise((ok) => { const r = indexedDB.deleteDatabase(ANCIEN_NOM); r.onsuccess = r.onerror = r.onblocked = () => ok(); });
}
// Ouvre l'ancienne base sans la créer. null = elle n'a jamais existé sur cet appareil.
const ouvrirAncienne = () => new Promise((ok) => {
  const r = indexedDB.open(ANCIEN_NOM);
  r.onupgradeneeded = () => r.transaction.abort();
  r.onsuccess = () => ok(r.result);
  r.onerror = (e) => { e.preventDefault(); ok(null); };
});
// Copie l'ancienne base dans la nouvelle, seulement si la nouvelle est vide. L'ancienne n'est pas effacée.
export async function reprendreAncienne() {
  const listes = await Promise.all([...MAGASINS, 'brouillons'].map(toutLire));
  if (listes.some((l) => l.length)) return;
  const vieille = await ouvrirAncienne();
  if (!vieille) return;
  try {
    const noms = [...MAGASINS, 'brouillons', 'points'].filter((n) => vieille.objectStoreNames.contains(n));
    if (!noms.length) return;
    const contenu = await Promise.all(noms.map((n) => new Promise((ok, echec) => {
      const r = vieille.transaction(n).objectStore(n).getAll();
      r.onsuccess = () => ok(r.result);
      r.onerror = () => echec(r.error);
    })));
    await ecrire(noms, (m) => noms.forEach((n, i) => contenu[i].forEach((x) => m(n).put(x))));
  } finally { vieille.close(); }
}
