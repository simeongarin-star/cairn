# 3. Les bugs

## La méthode

1. **Récupérer les infos.** Dans l'appli : Réglages → « Signaler un bug ». Le message donne la version, le téléphone et les dernières erreurs, avec le fichier et la ligne : `TypeError : … (shoot.js, ligne 42)`.
2. **Vérifier la version** (Réglages, « Mises à jour »). Si elle est plus ancienne que celle de `app/js/config/version.js` sur GitHub, le bug est peut-être déjà corrigé : fermer et rouvrir l'appli.
3. **Le refaire sur le PC** : `npm start` (ou `npm run essai` pour les amis), puis F12. La console montre l'erreur, l'onglet Réseau les demandes ratées. F12 simule aussi la taille d'un téléphone.
4. **Trouver le fichier** : avec la ligne de l'erreur, avec le tableau ci-dessous, ou avec `git grep "le texte affiché"`.
5. **Écrire un test qui échoue**, puis corriger, puis le voir réussir.
6. `npm run preparer`, `npm test`, essayer à la main, publier ([page 4](4-publier.md)).

**Ça marchait avant ?** `git log --oneline -- app/js/ecrans/shoot.js` montre les changements d'un fichier, `git show NUMERO` ce qu'ils contiennent.

## Où chercher

| Ce qui se passe | Cause probable | Où regarder |
|---|---|---|
| Mon changement n'apparaît pas | `npm run preparer` oublié, ou la copie sans réseau | `app/sw.js`. Sur PC : F12 → Application → Service workers → Unregister, puis recharger |
| Page blanche partout | Une erreur au démarrage | Console, `app/js/app.js`, `donnees/base.js` |
| « Cet écran n'a pas pu se charger » | Un fichier manque ou une erreur d'écriture dedans | Le fichier de l'écran, puis `node --check fichier.js` |
| Un lien ramène à l'accueil | L'adresse n'est pas dans `ROUTES`, ou l'écran a renvoyé `null` | `app/js/app.js` |
| Un écran plante avec d'anciennes séances | Une donnée récente qui n'existait pas avant | L'écran : `a.champ?.x ?? valeur` |
| Une sauvegarde est refusée | Une donnée nouvelle, pas acceptée | `logique/sauvegarde.js` : le message dit quelle partie |
| Rang ou XP étonnants | Seuils, importance des stats, stat trop vieille | `config/seuils.js`, `logique/profil.js`, `logique/rangs.js`, `logique/xp.js` |
| Un chiffre est refusé | Hors des limites `min` / `max` | `config/seuils.js`, `logique/fiabilite.js` |
| Kilomètres trop grands ou trop petits | Filtre du GPS | `logique/gps.js` (`PRECISION_MAX`, `VITESSE_MAX`) |
| La sortie s'est arrêtée | Écran éteint : normal | `plateforme/ecran.js`, `donnees/enregistreur.js` |
| La carte est grise | Site de cartes en panne, ou bloqué | Onglet Réseau, `config/cartes.js`, `Content-Security-Policy` dans `app/index.html` |
| Pas de trajet proposé | BRouter en panne ou lieu sans chemin | https://brouter.de, `plateforme/reseau.js`, `logique/trajets.js` |
| Pas de météo | Open-Meteo en panne | `plateforme/reseau.js`, `logique/meteo-sortie.js`, `logique/meteo-peche.js` |
| Voix anglaise, robot, ou absente | Pas de bonne voix française sur le téléphone | Réglages → La voix ; `logique/voix.js`, `plateforme/voix.js` |
| La caméra ne s'ouvre pas | Accord refusé, ou page pas en https | « Vérifier mon téléphone », `plateforme/camera.js` |
| Le poisson n'est pas reconnu | Photo floue, poisson coupé, espèce inconnue | `logique/poissons.js` (niveaux de confiance), `plateforme/ia-poissons.js` |
| La photo de poisson tourne sans fin | L'IA n'a pas été téléchargée | Onglet Réseau : `ia/poissons.bin` doit répondre 200 |
| « Mes amis » n'apparaît pas | L'appli n'est pas servie par `serveur/` | Normal sur GitHub Pages |
| Connexion impossible | Adresse de retour, horloge ou service de comptes | `docker compose logs`, [INSTALLER.md](../serveur/INSTALLER.md), `serveur/sso.mjs` |
| « Trop d'essais » pour tout le monde | `CAIRN_ENTETE_IP` vide derrière un proxy | Fichier `.env` du serveur |
| Une photo n'est pas acceptée par le serveur | Trop grosse, ou limite du proxy | `serveur/jpeg.mjs`, `client_max_body_size` |
| Le programme ou le coach donne une séance bizarre | Règle ou emploi du temps | `logique/programme.js`, `logique/coach.js`, puis `tests/coach.test.js` |
| Un widget Android reste vide | L'appli n'a pas encore été ouverte | `logique/widgets.js`, `java/Widget.java` |
| Dans l'APK, « Prendre une photo » n'ouvre que la galerie | APK avant la 1.5, ou caméra refusée | Réglages d'Android → Cairn → Autorisations, puis `choisir` dans `java/Ecran.java` |
| Sur Android, le site ne propose pas l'APK, seulement le navigateur | `Cairn.apk` n'est pas posée à côté de la base du serveur | [INSTALLER.md](../serveur/INSTALLER.md), « L'APK Android » |
| Le tuto d'installation n'est pas le bon | Téléphone ou navigateur mal reconnu | `logique/installation.js`, `ecrans/installer.js` |
| Le serveur montre encore une ancienne version | `git pull` fait, mais image pas reconstruite | [Page 4](4-publier.md), « Le serveur » |
| L'APK ne se met pas à jour | Signature différente, ou numéro pas augmenté | `java/MiseAJour.java`, `app/apk/version.json` |

## Quand un test échoue

| Message | Quoi faire |
|---|---|
| « sw.js est à jour » | `npm run preparer` |
| « le look reste dans variables.css » | Une couleur écrite ailleurs : la mettre dans `variables.css` |
| « la logique ne dépend pas de l'écran » | Un fichier de `logique/` ou `config/` utilise `document`, `window`… (même dans un commentaire) |
| « contraste des textes… » | Couleur trop pâle : la foncer |
| Un lien vers un écran inconnu | Ajouter l'adresse dans `ROUTES`, ou corriger le lien |
| Un test du coach | **Ne jamais assouplir le test.** C'est la règle qui est fausse. |
| Un test de sécurité, de comptes ou de connexion | **Ne pas publier** tant qu'il échoue |

Lancer un seul fichier : `node --test tests/coach.test.js`. Un seul test : `node --test --test-name-pattern="sw.js"`.

## Les pièges déjà rencontrés

- **iPhone** : Safari et l'appli installée ont chacun leurs données. Quelqu'un qui « a tout perdu » a souvent ouvert l'autre.
- **iPhone** : la voix et la vidéo ne démarrent qu'après un appui.
- **Heures** : les jours sont des textes `2026-12-26` en heure locale. Ne pas utiliser `toISOString()` pour un jour : à minuit, il donne la veille.
- **Fins de ligne** : Windows écrit CRLF, Linux LF. `preparer.mjs` et `sw.js` ignorent la différence ; garder les deux d'accord.
- **Fichiers binaires** : un nouveau type (comme `.webp`) doit être ajouté dans `outils/preparer.mjs`, `app/sw.js`, `outils/serveur.mjs` et `serveur/application.mjs`.
- **Formulaire effacé** : enregistrer redessine l'écran. Utiliser `{ silencieux: true }` pendant une saisie.
- **`localhost:8124` garde l'ancien fichier** : relancer `npm run essai`.
- **Leaflet lit du HTML dans ses étiquettes** : lui donner un élément fait avec `h(…)`, jamais du texte tapé par quelqu'un.

## Pas encore vérifié pour de vrai

À essayer en premier si quelqu'un signale un souci. Tout a été testé dans un navigateur ou un faux téléphone, mais pas forcément sur un vrai.

- Les tests filmés (détente, sprint) : la précision dépend des images par seconde du téléphone.
- La reconnaissance des poissons sur un téléphone ancien : elle peut prendre plusieurs secondes.
- « Vérifier mon téléphone » et le choix de la voix sur un vrai iPhone.
- Les widgets, l'appareil photo et la mise à jour de l'APK sur beaucoup de marques différentes.
- Une longue sortie GPS (plus de 3 h) avec peu de batterie.

## Une faille de sécurité

Ne pas la décrire dans une « issue » publique. La signaler en privé (GitHub → Security → Report a vulnerability, si c'est activé, sinon directement au propriétaire du dépôt). Corriger, ajouter un test dans `tests/securite.test.js`, publier, puis noter la correction dans [AUDIT.md](../serveur/AUDIT.md).
