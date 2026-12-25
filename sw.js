// Garde une copie de l'appli pour l'ouvrir sans réseau.
// Les deux lignes suivantes sont écrites par « npm run preparer » : ne pas les modifier à la main.
const VERSION = '9a5e7f2f755f';
const FICHIERS = {"./":"","index.html":"","donnees/eau.json":"bf164a0b41","donnees/poissons.json":"748bcdfa93","icones/icone-180.png":"aeded41e05","icones/icone-192.png":"6f36879751","icones/icone-512.png":"b9f2c2fd33","icones/logo.svg":"3c24377921","js/app.js":"f76f7e1be1","js/config/athletes.js":"2a65266a24","js/config/cartes.js":"7e69944ca3","js/config/charge.js":"ee18ea499a","js/config/coach.js":"5253a978e8","js/config/coordination.js":"295b12f906","js/config/exercices.js":"9d0bc8015f","js/config/federations.js":"59716a8e1d","js/config/grande-sortie.js":"b95803039a","js/config/joueurs.js":"e700741cd1","js/config/noeuds.js":"d9aa27a3f0","js/config/peche-locale.js":"f87b892890","js/config/peche.js":"761bc8375d","js/config/programme.js":"2cc680176b","js/config/quand.js":"c10d6e9076","js/config/reprise.js":"2eeb88de6c","js/config/sac.js":"12ceca3a9e","js/config/secours.js":"b21376d5fe","js/config/seuils.js":"75ceac6271","js/config/shoot.js":"cbde119eb8","js/config/social.js":"54b046071b","js/config/souplesse.js":"b8111ebc6b","js/config/sports.js":"94fc2c2751","js/config/temps.js":"0efa3df3a5","js/config/tutos-tests.js":"c0af7d602e","js/donnees/amis.js":"2855ca4038","js/donnees/base.js":"b13c331e63","js/donnees/enregistreur.js":"bce0779cb4","js/donnees/magasin.js":"d4f3985fca","js/donnees/sauvegarde-auto.js":"814bd6ac14","js/ecrans/accueil.js":"b81dd74b09","js/ecrans/activite.js":"59f9c9ff71","js/ecrans/amis.js":"51268cd79a","js/ecrans/aujourdhui.js":"9a274f4a4d","js/ecrans/basket.js":"fa0abed19b","js/ecrans/bilan-image.js":"87fa25039d","js/ecrans/bilan-seance.js":"ccf05ec2a4","js/ecrans/bug.js":"b2ef857fdd","js/ecrans/buts.js":"1fac280ac1","js/ecrans/calendrier.js":"954a3314ca","js/ecrans/carnet.js":"be3f7b21fb","js/ecrans/carte.js":"1f5289bfe8","js/ecrans/charge.js":"0b157b057d","js/ecrans/coach.js":"84ec4f7981","js/ecrans/compte.js":"49de3bc5f2","js/ecrans/consignes.js":"ac181bfc6a","js/ecrans/coordination.js":"be4a534268","js/ecrans/corps.js":"b0258757d3","js/ecrans/couper.js":"de50d1c86b","js/ecrans/eau.js":"23e7ceb250","js/ecrans/favorites.js":"8f824d5c81","js/ecrans/fin-seance.js":"80a2827bae","js/ecrans/gps.js":"a99b0853bf","js/ecrans/grande-sortie.js":"4f110b65de","js/ecrans/guide.js":"5b7d415f49","js/ecrans/installer.js":"dec2d1f320","js/ecrans/journal.js":"61104c7818","js/ecrans/lancer.js":"f2e4d1d6fd","js/ecrans/match.js":"813adc7c79","js/ecrans/materiel.js":"378511b42d","js/ecrans/meteo-sortie.js":"c5193a579a","js/ecrans/modeles.js":"ae55505a39","js/ecrans/muscu.js":"a4c625bde7","js/ecrans/noeuds.js":"174aa5b6c1","js/ecrans/pauses.js":"6d33a74d13","js/ecrans/peche-carte.js":"6b5d9bcf75","js/ecrans/peche-meteo.js":"7b8172cebe","js/ecrans/peche.js":"0898e6a1bf","js/ecrans/photos.js":"dcab4b170e","js/ecrans/planning.js":"a42a26ec69","js/ecrans/point.js":"0a3eca8368","js/ecrans/position.js":"03289f320f","js/ecrans/profil-modifier.js":"09e98f06a1","js/ecrans/profil.js":"37d5288f35","js/ecrans/proposer.js":"4648c7f593","js/ecrans/publier.js":"d6792c2d76","js/ecrans/quand.js":"6e3b95f13d","js/ecrans/records.js":"6513c3d8da","js/ecrans/reglages.js":"f487361f07","js/ecrans/reprise.js":"a73256d0e3","js/ecrans/reussites.js":"0ce187601d","js/ecrans/sac.js":"65aa9a9a70","js/ecrans/sauvegarde-auto.js":"56f2227ac3","js/ecrans/secours.js":"ef3ca407f3","js/ecrans/shoot.js":"775ac1184e","js/ecrans/sortie-prete.js":"2ab94e67d0","js/ecrans/sos.js":"e22b9b7d5f","js/ecrans/souplesse.js":"6a5d4a5fd1","js/ecrans/sports.js":"c98222046a","js/ecrans/spots.js":"b1bb977d80","js/ecrans/stat.js":"72a622d513","js/ecrans/story.js":"fda18f493a","js/ecrans/terrains.js":"ca0697338f","js/ecrans/tests-filmes.js":"b02898b6c8","js/ecrans/tutos-tests.js":"cabcd27e74","js/ecrans/widgets.js":"53c343621b","js/interface/altitude.js":"b26319c9dd","js/interface/bandeau.js":"7e8ff05d8e","js/interface/boutons.js":"83676598a1","js/interface/calendrier.js":"fc0bbddc7e","js/interface/carte.js":"3b2361e36d","js/interface/champs.js":"c3b35a187f","js/interface/cible.js":"b55f7107ff","js/interface/courbe.js":"4c9b583966","js/interface/dessin-trace.js":"a3e48ff9ff","js/interface/dessins-shoot.js":"fdfc7ea3f2","js/interface/dessins-tests.js":"700edd619c","js/interface/dessins-visite.js":"95486303be","js/interface/dom.js":"758e9af306","js/interface/fil.js":"a948be83c2","js/interface/icones.js":"d5fe778795","js/interface/jauge.js":"192af91274","js/interface/lecteur-video.js":"6b68aea22f","js/interface/message.js":"fea03b8c3d","js/interface/panneau.js":"71610f64b0","js/interface/publication.js":"f24f50ec74","js/interface/radar.js":"3e43db1d6c","js/interface/rang.js":"327fa40914","js/interface/recherche.js":"54c7134d42","js/interface/repos.js":"92d51559b5","js/interface/scene.js":"b3ceca33b9","js/interface/seance.js":"8b9014b9b8","js/interface/silhouette.js":"e41acd69b0","js/interface/story.js":"ce265977a2","js/interface/terrain.js":"2b002cb1cf","js/interface/textes.js":"8fb8090033","js/interface/verrou.js":"57917100d7","js/interface/vues.js":"5036471150","js/logique/basket.js":"0a93a522e2","js/logique/buts.js":"88fd7650df","js/logique/calendrier.js":"60b28ce454","js/logique/charge.js":"0604bc48aa","js/logique/circuits.js":"abedee6a73","js/logique/coach.js":"6b56749fff","js/logique/coffre.js":"be94758a1f","js/logique/coordination.js":"a89c4f4d01","js/logique/corps.js":"a5b0b7550d","js/logique/cotes.js":"1b8a0bce7f","js/logique/couper.js":"92d22dbc76","js/logique/dates.js":"a1e8ba4e2e","js/logique/derivees.js":"457e3b4763","js/logique/eau-potable.js":"abdbf26bd5","js/logique/fiabilite.js":"23c12c9479","js/logique/geo.js":"e783165a03","js/logique/gps.js":"54140bddaf","js/logique/gpx.js":"bad6c25fe6","js/logique/grande-sortie.js":"f16b0c7b35","js/logique/guidee.js":"85655a7d87","js/logique/journal.js":"f9b9fd0ba1","js/logique/kilometres.js":"f57f8e9a3a","js/logique/mesures.js":"6296343f7b","js/logique/meteo-peche.js":"2626ca3f3b","js/logique/meteo-sortie.js":"2744d24bc2","js/logique/modeles.js":"06a18bee79","js/logique/morceaux.js":"0a6b33cb0c","js/logique/muscu.js":"e0a42538b0","js/logique/navigation.js":"fdf058dab3","js/logique/noeuds.js":"53885a6d38","js/logique/nombres.js":"d614c3e882","js/logique/parcours.js":"5f1a82315b","js/logique/partage.js":"eae0e15bc2","js/logique/peche.js":"463cb017f9","js/logique/point.js":"4f9b492766","js/logique/profil.js":"c278245448","js/logique/programme.js":"a02f0756c8","js/logique/quand.js":"5fbc330b97","js/logique/rangs.js":"4bc4931d2e","js/logique/recherche-peche.js":"211b37740b","js/logique/records.js":"947d12f70a","js/logique/releves.js":"2b7f1a8c1b","js/logique/reprise.js":"f9afb0e1d2","js/logique/reussites.js":"f8779e56fb","js/logique/sac.js":"98f4644a38","js/logique/sauvegarde.js":"09df407119","js/logique/shoot.js":"2653097379","js/logique/solidite.js":"772a078312","js/logique/sos.js":"92c0fca1d7","js/logique/souplesse.js":"fa875dc82c","js/logique/telephone.js":"5d20da8514","js/logique/terrains.js":"b1b7764e69","js/logique/tests-filmes.js":"6e7877ab54","js/logique/trajets.js":"3dc3e962db","js/logique/tuiles.js":"928afd2593","js/logique/widgets.js":"66cda5eb48","js/logique/xp.js":"8a9162c7fe","js/plateforme/android.js":"8644d8fce9","js/plateforme/camera.js":"cef41f1234","js/plateforme/cartes-gardees.js":"6726f4cffd","js/plateforme/cle.js":"e217588121","js/plateforme/ecran.js":"742b709993","js/plateforme/fichiers.js":"83cd048a4a","js/plateforme/installation.js":"7d63a40d93","js/plateforme/mise-a-jour.js":"ad3a9ed249","js/plateforme/position.js":"00d80291f6","js/plateforme/preferences.js":"4379a156e3","js/plateforme/reseau.js":"624f9fdb49","js/plateforme/serveur.js":"feca319d21","js/plateforme/soucis.js":"dd5d3a1ae6","js/plateforme/theme.js":"92e919e98b","js/plateforme/voix.js":"7ff9b03c36","manifest.webmanifest":"201871a27b","style/carte.css":"eb8bc6214f","style/composants.css":"58a541b43e","style/noeuds.css":"7aa1678d44","style/polices/OFL.txt":"deabf3c814","style/polices/gabarito.woff2":"780dd129f5","style/shoot.css":"fbf5d4a5d0","style/tutos.css":"df80ccc7c3","style/variables.css":"0e3efeb228","vendor/leaflet/LICENSE.txt":"bbc959aaef","vendor/leaflet/leaflet.css":"337bfca5ca","vendor/leaflet/leaflet.js":"db49d009c8"};

const CACHE = `cairn-${VERSION}`;
// Une mise à jour ne reprend sur internet que les fichiers qui ont changé. Les autres viennent de la copie d'avant.
const LISTE = './empreintes-gardees';
async function empreinte(fichier, reponse) {
  let octets = await reponse.arrayBuffer();
  if (!/\.(png|woff2)$/.test(fichier)) octets = new TextEncoder().encode(new TextDecoder('utf-8', { ignoreBOM: true }).decode(octets).replaceAll('\r\n', '\n'));
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', octets))].slice(0, 5).map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function telecharger(adresse) {
  const r = await fetch(new Request(adresse, { cache: 'reload' }));
  if (!r.ok) throw new Error(`${adresse} : ${r.status}`); // un fichier manque : on garde l'ancienne version, et on réessaiera
  return r;
}
async function installer() {
  const copie = await caches.open(CACHE), avant = [], sures = {};
  for (const nom of await caches.keys()) {
    if (!nom.startsWith('cairn-') || nom === CACHE) continue;
    const c = await caches.open(nom), liste = await (await c.match(LISTE))?.json().catch(() => null);
    if (liste) avant.push([c, liste]);
  }
  await Promise.all(Object.entries(FICHIERS).map(async ([f, attendue]) => {
    for (const [c, liste] of attendue ? avant : []) {
      const deja = liste[f] === attendue && await c.match(f);
      if (deja && await empreinte(f, deja.clone()) === attendue) { sures[f] = attendue; await copie.put(f, deja); return; }
    }
    let r = await telecharger(f);
    // Juste après une publication, l'hébergeur peut encore donner l'ancien fichier : on le redemande une fois.
    let bon = attendue && await empreinte(f, r.clone()) === attendue;
    if (attendue && !bon) { r = await telecharger(`${f}?v=${attendue}`); bon = await empreinte(f, r.clone()) === attendue; }
    if (bon) sures[f] = attendue; // sinon il sera repris à la prochaine mise à jour
    await copie.put(f, r);
  }));
  await copie.put(LISTE, new Response(JSON.stringify(sures), { headers: { 'Content-Type': 'application/json' } }));
}
self.addEventListener('install', (e) => e.waitUntil(installer()));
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
