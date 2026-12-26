# Audit de sécurité du 24 décembre 2026

Relecture complète de `serveur/` et de la partie comptes de l'appli, puis attaques réelles sur une copie locale avec de faux comptes. Fait par Claude, qui a aussi écrit le code : **une relecture par quelqu'un d'autre reste nécessaire avant la mise en ligne.**

Bilan : 0 faille critique, 3 hautes, 4 moyennes, 6 basses. Toutes corrigées et retestées. Aucun site n'est inviolable.

| Gravité | Problème | Prouvé par | Correction |
| --- | --- | --- | --- |
| Haute | Une connexion lancée avec l'ancien mot de passe pendant un changement restait ouverte. | attaque | Le mot de passe est revérifié juste avant d'ouvrir la connexion. |
| Haute | Un voleur déjà connecté pouvait écraser le mot de passe pendant que la victime récupérait son compte. | attaque | Le changement est refusé si le mot de passe vérifié n'est plus le bon. |
| Haute | Les stats partagées étaient assez précises pour retrouver les mesures et, avec une charge publiée, le poids à 0,1 kg près. | calcul | Seul le rang de chaque stat est envoyé, et le serveur arrondit aussi. |
| Moyenne | Derrière un proxy qui complète `X-Forwarded-For`, un visiteur pouvait inventer son adresse et contourner les limites d'essais. | attaque | Seule la dernière adresse compte, et elle doit être valide. |
| Moyenne | 100 comptes pouvaient remplir 15 Go de disque. | lecture | Place totale limitée (`CAIRN_PLACE_MO`, 5 Go), 3 000 publications par compte. |
| Moyenne | Se connecter sur le téléphone de quelqu'un d'autre pouvait remplacer ses propres stats partagées par les siennes. | lecture | Les stats ne partent que de l'appareil où le partage a été activé. |
| Moyenne | Node 24.22.1, conseillé avant, a des failles corrigées le 9 décembre 2026. | veille | Node 24.24.0 au minimum, sinon le serveur refuse de démarrer en HTTPS. |
| Basse | Un seul compte pouvait occuper toutes les places d'envoi. | attaque | 2 envois en même temps par compte, 6 au total. |
| Basse | Une connexion fermée pendant un envoi lent pouvait encore publier. | lecture | La connexion est revérifiée après l'envoi. |
| Basse | Pseudos imités avec des lettres phonétiques (« ɑlba »). | attaque | Lettres françaises seulement. |
| Basse | Titres faits de caractères invisibles. | attaque | Refusés. |
| Basse | Une photo pouvait rester affichable une heure après la fin d'une amitié. | lecture | L'accès est revérifié à chaque affichage. |
| Basse | Une sauvegarde pouvait être lisible par les autres comptes de la machine. | lecture | Lisible seulement par la personne qui la fait. Non testé sous Linux. |

Chaque correction du serveur a son test dans `tests/comptes.test.js`, sauf la version de Node et les droits de la sauvegarde. Celle des stats en a un aussi dans `tests/partage.test.js`. Le partage par appareil a été vérifié à la main.

## Deuxième passage, le même jour

Avec une liste de contrôle plus récente (NIST SP 800-63B-4, alertes du 24 décembre 2026). Bilan : 1 moyenne, 5 basses. Toutes corrigées et retestées.

| Gravité | Problème | Prouvé par | Correction |
| --- | --- | --- | --- |
| Moyenne | 21 000 visites depuis de fausses adresses IPv6 effaçaient les compteurs : on pouvait recommencer à deviner un mot de passe (60 essais, puis 40 de plus). | attaque | Compteurs des vrais comptes gardés à part. |
| Basse | Mots de passe de 10 caractères acceptés. | attaque | 15 au minimum, et les suites évidentes ou répétées sont refusées. |
| Basse | Le code d'invitation n'était limité que par adresse. | lecture | 100 erreurs par heure au plus pour tout le monde. |
| Basse | Une attaque bloquée par les limites ne laissait aucune trace. | attaque | Une ligne « limite atteinte » par quart d'heure, sans le pseudo tapé. |
| Basse | Une même adresse écrite autrement (`::ffff:506:708`) avait ses propres limites. | attaque | Toutes les écritures sont ramenées à une seule. |
| Basse | Le petit serveur d'essai du PC plantait sur une adresse mal formée. Il n'est jamais en ligne. | attaque | Erreur gérée, et seul `localhost` est accepté. |

Risque accepté : après 21 000 visites, quelqu'un peut savoir si un pseudo existe, car le compteur d'un vrai compte reste bloqué. Connaître un pseudo ne donne aucun accès.

Vu et laissé tel quel : une clé JSON en double est acceptée, car un seul programme lit la demande.

## Troisième passage, le même jour : l'APK, le site en ligne et l'iPhone

Bilan : 0 critique, 0 haute, 0 moyenne, 4 basses. Toutes corrigées et retestées. Attaques faites sur deux faux téléphones Android 16 (dont un identique à ceux du commerce), dans Chrome et dans WebKit, le moteur de Safari, et sur une copie locale du serveur.

| Gravité | Problème | Prouvé par | Correction |
| --- | --- | --- | --- |
| Basse | Une sauvegarde abîmée pouvait bloquer l'écran d'une stat. | attaque | Les détails illisibles sont ignorés. |
| Basse | Avant Android 11, une appli piégée pouvait se glisser à la place de Cairn dans les applis récentes. | lecture | `taskAffinity` vide dans l'APK 1.1. |
| Basse | Sur un faux wifi, la connexion était bien refusée, mais l'écran restait vide. | attaque | Message clair, sans bouton « continuer quand même ». |
| Basse | Les autres comptes du PC pouvaient modifier les outils qui fabriquent l'APK. | lecture | Dossier réservé à son propriétaire. |

Attaqué sans succès : 11 liens piégés, page et script venus d'ailleurs, envoi de données ailleurs, lecture des fichiers du téléphone, ordres d'une autre appli, faux certificat, porte de debug, sauvegarde et fichiers GPX piégés, fausses réponses des services de carte et de météo, Cairn affichée dans un autre site, secrets et infos perso dans tout l'historique Git.

Limites acceptées :
- **Le compte GitHub est la clé de tout** : qui le contrôle peut changer l'appli de tout le monde. Il faut la double authentification, et ne jamais renommer ni supprimer le compte : quelqu'un d'autre pourrait reprendre l'adresse que l'APK ouvre.
- Un autre site publié sous la même adresse `github.io` pourrait lire les données de Cairn dans le navigateur.
- Les données ne sont pas chiffrées par l'appli : c'est le verrouillage du téléphone qui les protège.

## Quatrième passage, le 25 décembre 2026 : la connexion par compte partagé

Mots de passe remplacés par OpenID Connect, d'après une appli modèle écrite pour ce type de service. 21 tests d'attaque dans `tests/connexion.test.js`, contre un **faux** service de comptes. **Pas encore testé avec le vrai service.**

| Gravité | Problème | Prouvé par | Correction |
| --- | --- | --- | --- |
| Moyenne | Service de comptes en panne : l'ouverture de l'appli pouvait mener à une page d'erreur, une fois par jour. | test | On vérifie que le service répond avant d'y envoyer quelqu'un sans clic. |
| Basse | La reconnexion et la relecture des droits ne partaient jamais dans l'appli installée : le navigateur change `Sec-Fetch-Dest` en `empty` quand la page passe par le service worker. | essai dans Chrome | Accepté seulement avec `Sec-Fetch-Site: same-origin`, et le service worker ne transmet que les vraies pages. |
| Basse | Un pseudo égal à l'adresse e-mail aurait montré l'adresse aux amis. | lecture | Tout ce qui suit @ est retiré. |

Attaqué sans succès : page de retour piégée (14 formes), retour volé, rejoué ou trop vieux, 6 faux jetons d'identité, service trafiqué, e-mail non vérifié, 12 faux jetons de déconnexion et un vrai rejoué après redémarrage, signal sans le bon secret, bascule vers un autre compte, cookie en double, action lancée depuis un site voisin, e-mail ou jeton laissé dans la base ou le journal.

## Cinquième passage, le 25 décembre 2026 : réponses, propositions, sauvegardes, mises à jour

Nouvelles routes : `publications/:id/reponse`, `propositions`, `sauvegarde`. Tests dans `tests/social.test.js` et `tests/projet.test.js`.

Attaqué sans succès : répondre, voir ou venir sans être ami, après un retrait ou un blocage ; lire, remplacer ou effacer la sauvegarde d'un autre ; envoyer une sauvegarde en clair, trop grosse, ou qui en écrase une plus récente ; mots inventés à la place des réponses prêtes.

Mise à jour de l'APK, essayée sur un faux téléphone Android 16 : empreinte fausse, autre appli, numéro menteur, version plus vieille, APK signée avec une autre clé. Tout est refusé et l'appli reste en place.

À savoir : une sauvegarde est aussi solide que son mot de passe. Celui qui a la base peut essayer des mots de passe chez lui, à 600 000 calculs par essai. C'est pour ça que l'appli demande 12 caractères au moins.

## Sixième passage, le 25 décembre 2026 : tout le projet, avec les ajouts du jour

Bilan : 0 critique, 0 haute, 2 moyennes, 1 basse. Toutes corrigées et retestées (`tests/abus.test.js`, qui échoue sur l'ancien code).

| Gravité | Problème | Prouvé par | Correction |
| --- | --- | --- | --- |
| Moyenne | Un compte invité pouvait faire tomber le serveur : 84 demandes de sauvegarde jamais lues remplissaient les 384 Mo du conteneur. | attaque sous Linux : serveur tué en 3 s | 100 Mo de réponses en route au plus, 40 par compte. Coupure après une minute sans rien lire, ou 5 minutes en tout. Même attaque après : debout, 276 Mo au plus fort. |
| Moyenne | La sauvegarde automatique acceptait « 123456789012 » ou « motdepasse12 ». Celui qui volerait la base l'ouvrirait vite. | essai | Même règle que pour les comptes (`app/js/logique/solidite.js`). Vaut aussi pour les fichiers de sauvegarde. |
| Basse | Quelqu'un bloqué par `gerer.mjs bloquer` ne pouvait plus entrer, mais ses amis voyaient encore ses publications, photos et propositions. | attaque | Plus rien de lui n'est montré pendant le blocage. Tout revient si on le débloque. |

Attaqué sans succès : 163 essais d'accès (toutes les nouvelles routes, 6 méthodes, sans compte et avec le compte d'un inconnu ou d'un ami), 19 chemins déguisés, demandes venues d'un autre site, faux coffres et propositions piégées, JSON de 2 millions de niveaux, 20 envois en même temps, script caché dans un lieu, réponses qui en diraient trop.

Relu : tout le serveur, la sauvegarde, le SOS, les mises à jour, le code Android. Bibliothèques : 0 faille connue (`npm audit`). Aucun secret trouvé dans l'historique Git avec une recherche par motifs.

Limites acceptées :
- Les mises à jour sont automatiques : une version piégée mise en ligne arriverait vite chez tout le monde. L'APK reste protégée par sa clé de signature, l'appli web dépend du compte GitHub et du serveur.
- Un compte invité peut encore occuper les places d'envoi ou de lecture un court moment. Les autres voient « le serveur est occupé ».

## Attaqué sans succès

Accès sans compte ou au compte d'un autre, demande d'ami non acceptée, personne bloquée, injection SQL, code caché dans les titres, textes et pseudos, action lancée depuis un autre site, fichiers hors de l'appli, photos piégées (3 000 variantes), JSON piégé de 4 Mo, envois de 500 Mo, connexions très lentes, 60 connexions en même temps, 20 j'aime en même temps, requêtes HTTP ambiguës.

## Pas testé

- Les outils de scan automatiques (gitleaks, trivy, ZAP) : pas installés sur ce PC.
- Le vrai service de comptes, et la connexion dans Safari ou dans l'appli installée sur un iPhone.
- L'image Docker elle-même et le Raspberry Pi (le serveur a tourné sous Alpine Linux x86, Node 26.15.1, avec 384 Mo et un compte sans droits, mais pas dans Docker), le proxy ou le tunnel réel, un iPhone ou un Android réel (seulement des simulations).
- La mise à jour de l'APK et l'appareil photo (1.5) sur un vrai téléphone, et sur Android 8 à 15. Sur un faux Android 16, une autre appli ne peut ni lire ni remplacer la photo.
- Une attaque massive depuis des milliers d'adresses : c'est le rôle du tunnel ou du proxy.

Les limites connues sont à la fin de `INSTALLER.md`.
