// Garde une copie de l'appli pour l'ouvrir sans réseau.
// Les deux lignes suivantes sont écrites par « npm run preparer » : ne pas les modifier à la main.
const VERSION = '1ca12b34ae98';
const FICHIERS = ["./","donnees/poissons.json","icones/icone-180.png","icones/icone-192.png","icones/icone-512.png","icones/logo.svg","index.html","js/app.js","js/config/athletes.js","js/config/cartes.js","js/config/coach.js","js/config/coordination.js","js/config/exercices.js","js/config/federations.js","js/config/joueurs.js","js/config/peche-locale.js","js/config/peche.js","js/config/programme.js","js/config/seuils.js","js/config/social.js","js/config/sports.js","js/donnees/amis.js","js/donnees/base.js","js/donnees/enregistreur.js","js/donnees/magasin.js","js/donnees/sauvegarde-auto.js","js/ecrans/accueil.js","js/ecrans/activite.js","js/ecrans/amis.js","js/ecrans/aujourdhui.js","js/ecrans/basket.js","js/ecrans/bilan-image.js","js/ecrans/bilan-seance.js","js/ecrans/buts.js","js/ecrans/calendrier.js","js/ecrans/carnet.js","js/ecrans/carte.js","js/ecrans/coach.js","js/ecrans/compte.js","js/ecrans/consignes.js","js/ecrans/coordination.js","js/ecrans/corps.js","js/ecrans/couper.js","js/ecrans/favorites.js","js/ecrans/fin-seance.js","js/ecrans/gps.js","js/ecrans/guide.js","js/ecrans/installer.js","js/ecrans/journal.js","js/ecrans/lancer.js","js/ecrans/match.js","js/ecrans/materiel.js","js/ecrans/modeles.js","js/ecrans/muscu.js","js/ecrans/pauses.js","js/ecrans/peche-carte.js","js/ecrans/peche-meteo.js","js/ecrans/peche.js","js/ecrans/photos.js","js/ecrans/planning.js","js/ecrans/point.js","js/ecrans/position.js","js/ecrans/profil-modifier.js","js/ecrans/profil.js","js/ecrans/proposer.js","js/ecrans/publier.js","js/ecrans/records.js","js/ecrans/reglages.js","js/ecrans/sauvegarde-auto.js","js/ecrans/sos.js","js/ecrans/sports.js","js/ecrans/spots.js","js/ecrans/stat.js","js/ecrans/story.js","js/ecrans/terrains.js","js/ecrans/tests-filmes.js","js/ecrans/widgets.js","js/interface/altitude.js","js/interface/bandeau.js","js/interface/boutons.js","js/interface/calendrier.js","js/interface/carte.js","js/interface/champs.js","js/interface/courbe.js","js/interface/dessin-trace.js","js/interface/dessins-visite.js","js/interface/dom.js","js/interface/icones.js","js/interface/jauge.js","js/interface/lecteur-video.js","js/interface/message.js","js/interface/panneau.js","js/interface/publication.js","js/interface/radar.js","js/interface/rang.js","js/interface/recherche.js","js/interface/repos.js","js/interface/scene.js","js/interface/seance.js","js/interface/silhouette.js","js/interface/story.js","js/interface/terrain.js","js/interface/textes.js","js/interface/verrou.js","js/interface/vues.js","js/logique/basket.js","js/logique/buts.js","js/logique/calendrier.js","js/logique/circuits.js","js/logique/coach.js","js/logique/coffre.js","js/logique/coordination.js","js/logique/corps.js","js/logique/couper.js","js/logique/dates.js","js/logique/derivees.js","js/logique/fiabilite.js","js/logique/geo.js","js/logique/gps.js","js/logique/gpx.js","js/logique/guidee.js","js/logique/journal.js","js/logique/kilometres.js","js/logique/mesures.js","js/logique/meteo-peche.js","js/logique/modeles.js","js/logique/morceaux.js","js/logique/muscu.js","js/logique/navigation.js","js/logique/nombres.js","js/logique/parcours.js","js/logique/partage.js","js/logique/peche.js","js/logique/point.js","js/logique/profil.js","js/logique/programme.js","js/logique/rangs.js","js/logique/records.js","js/logique/releves.js","js/logique/sauvegarde.js","js/logique/solidite.js","js/logique/sos.js","js/logique/terrains.js","js/logique/tests-filmes.js","js/logique/trajets.js","js/logique/tuiles.js","js/logique/widgets.js","js/logique/xp.js","js/plateforme/android.js","js/plateforme/camera.js","js/plateforme/cartes-gardees.js","js/plateforme/cle.js","js/plateforme/ecran.js","js/plateforme/fichiers.js","js/plateforme/installation.js","js/plateforme/mise-a-jour.js","js/plateforme/position.js","js/plateforme/preferences.js","js/plateforme/reseau.js","js/plateforme/serveur.js","js/plateforme/theme.js","js/plateforme/voix.js","manifest.webmanifest","style/carte.css","style/composants.css","style/polices/OFL.txt","style/polices/gabarito.woff2","style/variables.css","vendor/leaflet/LICENSE.txt","vendor/leaflet/leaflet.css","vendor/leaflet/leaflet.js"];

const CACHE = `cairn-${VERSION}`;
self.addEventListener('install', (e) => e.waitUntil(
  caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const nom of await caches.keys()) if (/^(cairn|rang-s)-/.test(nom) && nom !== CACHE) await caches.delete(nom);
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => { if (e.data === 'activer') self.skipWaiting(); });
// Avec un compte partagé, le serveur a parfois besoin de vérifier la connexion à l'ouverture : on lui demande, 2 secondes au plus.
// La page, elle, vient toujours de la copie : l'appli s'ouvre donc aussi sans réseau.
async function verifierCompte(demande, page) {
  if (!(await page.clone().text()).includes('data-comptes="partage"')) return null;
  const r = await Promise.race([fetch(demande).catch(() => null), new Promise((ok) => { setTimeout(ok, 2000); })]);
  return r?.type === 'opaqueredirect' ? r : null;
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.url.startsWith(new URL('api/', self.registration.scope).href)) return; // comptes et photos des amis : jamais gardés ici
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cle = e.request.mode === 'navigate' ? './' : e.request;
    const copie = await cache.match(cle, { ignoreSearch: true });
    return (copie && e.request.destination === 'document' && await verifierCompte(e.request, copie)) || copie || fetch(e.request);
  })());
});
