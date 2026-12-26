# Cairn

Appli de sport personnelle et gratuite, avec des rangs de E à S. Sans publicité. Le compte est facultatif : il sert seulement à partager avec ses amis.

**Pour comprendre, réparer ou publier Cairn : [la documentation](docs/README.md).**

## Lancer l'appli sur le PC

Il faut seulement [Node.js](https://nodejs.org), rien d'autre à installer.

```
npm start
```

Puis ouvrir http://localhost:8123.

| Commande | À quoi ça sert |
|---|---|
| `npm start` | lance l'appli sur le PC |
| `npm run essai` | lance l'appli avec les comptes, une base vide et une amie fictive, sur http://localhost:8124 |
| `npm run essai-partage` | pareil, avec la connexion par compte partagé, devant un faux service de comptes |
| `npm test` | vérifie (la première fois : `npm ci --ignore-scripts`) les calculs, les couleurs, le mode hors ligne et la sécurité des comptes |
| `npm run preparer` | à lancer après chaque modification : met à jour la version hors ligne |

## Où changer quoi

| Je veux changer… | Fichier |
|---|---|
| les seuils des rangs et l'XP | `app/js/config/seuils.js` |
| la liste des sports | `app/js/config/sports.js` |
| les exercices de muscu et les temps de repos | `app/js/config/exercices.js` |
| les idoles et leurs chiffres | `app/js/config/joueurs.js` (basket), `app/js/config/athletes.js` (styles, course) |
| les fonds de carte et les sports à trajet | `app/js/config/cartes.js` |
| les séances de l'assistant de programme | `app/js/config/programme.js` |
| les espèces de poissons | `app/js/config/peche.js` |
| les exercices de coordination | `app/js/config/coordination.js` |
| les poissons trouvés partout en France | `node outils/poissons.mjs`, une fois par an, puis `npm run preparer` |
| les règles et les conseils du coach | `app/js/config/coach.js` |
| la charge : points par sport, limites, repos | `app/js/config/charge.js` |
| les tutos des tests (étapes, erreurs) | `app/js/config/tutos-tests.js` (dessins : `app/js/interface/dessins-tests.js`) |
| les bases du shoot et les séances guidées (endroits, nombre de tirs) | `app/js/config/shoot.js` (dessins : `app/js/interface/dessins-shoot.js`) |
| les fiches de premiers secours | `app/js/config/secours.js` |
| les nœuds de pêche et les montages (textes) | `app/js/config/noeuds.js` (dessins : `app/js/logique/noeuds.js`) |
| les fiches des poissons | `app/js/config/poissons.js` ; leurs photos : `outils/poissons-ia/fiches.json` puis `fiches.py` |
| les gestes de muscu en dessins | `app/js/interface/dessins-muscu.js` |
| ce qu'il faut emporter, l'eau et le casse-croûte | `app/js/config/sac.js` |
| le choix du meilleur jour | `app/js/config/quand.js` |
| la préparation d'une grande sortie | `app/js/config/grande-sortie.js` |
| les fontaines et robinets d'eau potable | `node outils/eau.mjs`, une ou deux fois par an, puis `npm run preparer` |
| les seuils de chaleur, de froid, de vent et l’eau | `app/js/config/temps.js` |
| les couleurs (sports, rangs), polices, espacements, arrondis | `app/style/variables.css` |
| les hauts de page colorés des sports | `app/js/interface/bandeau.js` |
| le cairn du profil et la bienvenue | `app/js/interface/scene.js` |
| les dessins de la visite guidée | `app/js/interface/dessins-visite.js` |

## Les choix techniques, simplement

- **PWA** : un site web qui s'installe comme une appli. Pas de magasin d'applis, pas de frais.
- **JavaScript sans framework** (ni React, ni Vue) : ce qui est écrit est exactement ce qui tourne. Rien à compiler, rien à mettre à jour.
- **IndexedDB** : une base de données intégrée au navigateur. Tout reste sur le téléphone.
- **Service worker** (`sw.js`) : garde une copie de l'appli pour l'ouvrir sans réseau.
- **Police Gabarito** (licence OFL, `app/style/polices`) : pour les titres, les chiffres et les boutons. Elle est servie par l'appli, pas par Google. Les textes gardent la police du téléphone.
- **Logique séparée des écrans** : les calculs de `js/logique/` ne connaissent pas l'affichage. On peut les tester seuls et changer tout le look sans les toucher.
- **`js/plateforme/`** : regroupe ce qui dépend du téléphone (fichiers, stockage, GPS, voix, réseau). C'est aussi là que passe le lien avec l'APK (`android.js`).

## Les calculs

- **Force** : max estimé avec la formule d'Epley, `charge × (1 + répétitions ÷ 30)`, divisé par le poids.
- **Endurance** : la VMA. Avec un demi-Cooper, `distance en 6 min ÷ 100`.
- **Détente par temps de vol** : `h = 9,81 × t² ÷ 8`, avec `t` en secondes et `h` en mètres.
- **Shoot et force automatiques** : une séance d'au moins 20 tirs, ou une série de 3 à 12 répétitions au développé couché, met la stat à jour. Supprimer la séance retire aussi la mesure.
- **Zones de tir** : dimensions officielles FIBA (`app/js/logique/basket.js`).
- **Objectif de la semaine** : nombre de jours actifs, de 2 à 5. La série compte les semaines réussies d'affilée.
- **Shoot** : moyenne des 5 dernières séances. **Force** : la meilleure des 3 dernières mesures. Une mauvaise séance ne fait donc pas tomber le rang.
- **Régularité** : jours actifs par semaine sur les 4 dernières semaines, sans la moins bonne. Une semaine en pause (blessure, examens) ne fait pas baisser la note.
- **Rang global** : moyenne des positions sur l'échelle E → S, à partir de 3 stats. Chacun choisit l'importance de ses stats : « À bosser » compte double (2 au maximum), « Pas pour moi » enlève la stat du profil et du rang (2 au maximum). La régularité compte pour la moitié.
- **Valeur d'une stat** : la mesure la plus récente. Le record est affiché à part.
- **Détente avec élan** : mesurée à part, hors du rang global. Ses seuils valent 20 % de plus que ceux de la détente sèche. C’est elle qu’on compare aux joueurs NBA, dont les détentes sont mesurées avec élan.
- **Fausses stats** (`app/js/logique/fiabilite.js`) : un chiffre impossible est refusé, un chiffre étonnant demande un deuxième appui. Les amis voient si chaque stat est « mesurée » (filmée, ou suivie au GPS), « déclarée » ou « à prouver ». Un rang S sans preuve s’affiche A, et le serveur le vérifie aussi. Limite : tout est mesuré sur le téléphone de chacun, donc quelqu’un qui modifie l’appli ou filme quelqu’un d’autre peut encore tricher.
- **Tests filmés** : la vidéo et la caméra sont lues sur le téléphone, ni gardées ni envoyées. Détente par le temps en l'air ou la hauteur touchée, sprint avec un chrono qui voit passer quelqu'un. L'appli peut filmer elle-même, au plus d'images par seconde que le navigateur accepte (souvent 60). L'écran dit la précision et ce qui est estimé.

## Vie privée

Aucune donnée personnelle n'est écrite dans le code. Sans compte, le profil et le journal ne quittent jamais le téléphone. Avec un compte, seul ce que tu publies ou proposes part, pour tes amis acceptés. Les spots de pêche, les notes et le poids ne partent jamais. Le `.gitignore` bloque les sauvegardes et les fichiers GPX. Ne mets jamais une sauvegarde dans le dépôt : elle contient ton profil, tes activités, tes tracés GPS et tes spots. Elle peut être fermée par un mot de passe (`js/logique/coffre.js`, AES-GCM et PBKDF2 du navigateur) ; un mot de passe oublié ne se retrouve pas.

**Sauvegarde automatique** (`js/donnees/sauvegarde-auto.js`), éteinte au départ : tes données sans les photos, fermées sur ton téléphone avant d'être envoyées au serveur des comptes. Le serveur ne reçoit ni le mot de passe ni la clé : il voit seulement la date et la taille. Il garde les 3 dernières.

**Reprise après une blessure** (`js/config/reprise.js`, `js/logique/reprise.js`) : quatre étapes, on avance après deux séances sans douleur ni pendant ni le lendemain. Les réponses restent sur le téléphone et ne vont jamais aux amis. Sources : Haute Autorité de santé (avril 2025) et critères PAASS (2021) ; le nombre de séances est un choix prudent, pas un chiffre d'étude.

**Signaler un bug** (`js/ecrans/bug.js`) : prépare un message avec la version, le type de téléphone et les dernières erreurs techniques, sans texte entre guillemets, adresse ni position. La personne le relit et l'envoie elle-même.

**SOS** (`js/ecrans/sos.js`) : la position reste à l'écran. Elle ne part que si tu l'envoies toi-même. Les fiches « Que faire ? » (`js/ecrans/secours.js`) se lisent sans réseau.

## Carte, GPS et trajets

- **Leaflet** (`app/vendor/leaflet`) dessine la carte. C'est la seule bibliothèque extérieure ; elle est copiée dans l'appli.
- **Une seule carte** passe d'un écran à l'autre (`js/interface/carte.js`).
- **GPS** (`js/donnees/enregistreur.js`) : chaque position est enregistrée tout de suite. Si l'appli se ferme, la sortie reprend à la réouverture. Écran verrouillé, le GPS s'arrête, dans le navigateur comme dans l'APK.
- **Filtres** (`js/logique/gps.js`) : une position à plus de 30 m près, un saut impossible ou un tremblement à l'arrêt sont ignorés.
- **Boucles** : BRouter demande un rayon, pas une longueur. L'appli essaie, corrige, puis retire les culs-de-sac. On choisit la distance et le côté, ou les points par où passer (8 au maximum), et on trie les propositions selon la montée.
- **Erreur de chemin** : après 10 secondes hors du trajet, l'appli demande un nouveau chemin toute seule. Sans réseau, elle réessaie de moins en moins souvent.
- **Temps estimé** : la médiane des 10 dernières sorties. 100 m de montée comptent comme 2 km à vélo et 1 km à pied.

## Services extérieurs, vérifiés le 24 décembre 2026

Tous gratuits et sans clé. Ils sont dans `app/js/config/cartes.js` et `app/js/plateforme/reseau.js`.

| Service | Sert à | Ce qu'il reçoit |
|---|---|---|
| OpenStreetMap, OpenTopoMap, IGN | fonds de carte et satellite | la zone affichée |
| Waymarked Trails, IGN | circuits de rando et de vélo, altitudes | la zone affichée, le tracé du circuit ouvert |
| IGN Géoplateforme | recherche de lieux, d'étangs et de rivières (France) | le texte cherché ; sur la carte de pêche, aussi le milieu de la carte, arrondi à 10 km |
| BRouter | trajets, boucles, nouveau chemin si on se trompe, retour au départ | le départ, les points choisis, l'arrivée ; ta position au moment du nouveau calcul |
| Open-Meteo | météo de pêche, orage, pluie, nuit, chaleur, froid et vent avant une sortie, meilleur jour pour sortir | une position arrondie à 10 km |
| IGN (BD TOPO) | reconnaître la rivière ou le lac, placer les étangs | le point touché, la zone affichée sur la carte de pêche |
| Géo-IDE (État) | catégorie de pêche 1 ou 2 | la zone autour du point |
| equipements.sports.gouv.fr | terrains de basket, sites de pêche | la zone cherchée |

Les poissons trouvés dans les rivières (Hub'Eau, OFB, Licence Ouverte) sont dans l'appli, `app/donnees/poissons.json` : personne ne sait où tu regardes. Pareil pour les points d'eau potable, `app/donnees/eau.json` (© les contributeurs d'OpenStreetMap, licence ODbL).

Reconnaître un poisson en photo se calcule dans le téléphone (`app/ia`, 9 Mo, pris la première fois qu'on s'en sert) : la photo n'est ni gardée ni envoyée. Pour refaire l'apprentissage sur un PC, dans l'ordre : `photos.mjs`, `professeur.py`, `apprendre.py`, `exporter.py`, dans `outils/poissons-ia`. Il part de MobileNetV4 et de DINOv2 (timm, licence Apache 2.0) et de photos libres d'iNaturalist (CC0, CC BY, CC BY-SA). Les photos montrées dans l'appli sont CC0 ou CC BY, avec leur auteur sous chacune.

BRouter et Waymarked Trails sont tenus par des bénévoles, sans limite d'usage publiée : l'appli envoie une demande à la fois et garde les réponses en mémoire. Seule la carte IGN d'un trajet choisi peut être gardée pour le hors-ligne (`js/logique/tuiles.js`, licence ouverte), jamais celle d'OpenStreetMap, qui l'interdit.

## Installer l'appli

- **iPhone** : dans Safari, Partager puis « Sur l'écran d'accueil ». L'appli l'explique elle-même (`#/installer`), et le propose avant le profil : une fois installée, elle ne voit pas les données notées dans Safari.
- **Android** : l'appli l'explique aussi (`#/installer`), dès la première page puis sur l'accueil. Le site public donne `apk/Cairn.apk`. Un serveur avec des comptes donne la sienne, qui connaît son adresse, si elle est posée à côté de la base ([INSTALLER.md](serveur/INSTALLER.md)).
- **Android sans APK** : dans Chrome, « Installer l'application ».
- **Android avec l'APK** : `outils/android` est une petite enveloppe qui ouvre l'appli en ligne. Elle n'ouvre que Cairn (les autres liens vont dans le navigateur), et ne demande que la caméra (tests filmés, et photos à partir de la 1.5), la position et, pour se mettre à jour, le droit d'installer.

- **Widgets Android** (`java/Widget.java`, `java/Dessin.java`) : Démarrer, Ma semaine, Prochaine séance, Mon rang, Ma détente, Pêche. L'appli leur donne ce qu'il faut afficher (`js/logique/widgets.js`), sans nom, poids ni lieu. Ils ne vont jamais sur internet. Couleurs et icônes viennent de l'appli à la fabrication.
- **Changer d'adresse** : `C:\Cairn-Android\adresse.json` dit quelle adresse ouvrir, où sont les pages de connexion, et l'ancienne adresse. Au premier lancement après une mise à jour, l'APK reprend les séances de l'ancienne adresse ; en cas d'échec, rien n'est perdu et on peut réessayer.

### Les mises à jour automatiques

- **L'appli** (iPhone, navigateur, intérieur de l'APK, `js/plateforme/mise-a-jour.js`) : elle cherche à l'ouverture, puis toutes les 30 minutes. La nouvelle version se met en place juste après l'ouverture ou quand on quitte l'appli, jamais pendant une séance ou un formulaire. Sinon, un message propose de le faire.
- **L'APK** (`java/MiseAJour.java`, à partir de la 1.4) : elle lit `apk/version.json` à l'adresse de son serveur, télécharge `apk/Cairn.apk`, et vérifie l'empreinte, le nom et le numéro. Android vérifie la signature et refuse une version plus vieille. La première fois, il demande d'autoriser Cairn à installer ; ensuite, depuis Android 12, ça se fait en quittant l'appli.
- **Publier une nouvelle APK** : augmenter `VERSION` dans `outils/android/fabriquer.mjs`, puis `node outils/android/fabriquer.mjs publier` et `npm run preparer`. Cette APK est publique et ne contient aucune adresse de serveur : chaque téléphone garde la sienne (`java/Adresse.java`). Pour une première installation, donner celle de `C:\Cairn-Android`, pas celle-là.

Fabriquer l'APK à donner : `node outils/android/fabriquer.mjs`, avec les outils Android et la clé de signature dans `C:\Cairn-Android`. **La clé ne va jamais dans le dépôt.** Sans elle, impossible de mettre à jour une APK déjà installée : garde une copie du dossier `cle`.

## Comptes et amis

- **« Mes amis » (en haut de l'accueil) n'apparaît que si l'appli est servie par `serveur/`.** Sur un simple hébergement de fichiers, l'appli reste sans compte.
- **Publier** : séance, sortie ou prise de pêche, avec 4 photos au plus. Les amis peuvent aimer et choisir une réponse toute prête (`app/js/config/social.js`). Pas de messages libres.
- **Proposer une séance** : sport, jour, heure, et un lieu seulement si on l'écrit. Les amis répondent oui ou non. Elle s'efface après.
- **Trajet** : caché, sauf si on choisit de le montrer. Le début et la fin sont alors coupés d'environ 600 m (`app/js/logique/partage.js`).
- **Stats** : les amis voient les rangs et le graphique, jamais les mesures exactes. Désactivé au départ, et tenu à jour seulement depuis l'appareil où on l'a activé.
- **Modifier** : le titre et le texte d'une publication se changent, et le trajet peut être retiré.
- **Appareils connectés** : la liste est dans « Mon compte », avec un bouton pour déconnecter les autres.
- **Connexion** : avec un compte partagé entre plusieurs sites (OpenID Connect, `serveur/sso.mjs` et `serveur/oidc.mjs`), ou avec un pseudo et un mot de passe. Celui qui héberge choisit. Avec un compte partagé, Cairn garde l'identifiant et le pseudo, jamais l'e-mail.
- **Le serveur** : Node, avec sa base SQLite intégrée. Seule la connexion partagée utilise des bibliothèques (`openid-client`, `jose`). Installation dans `serveur/INSTALLER.md`.

Essai sur le PC : `npm run essai`, code d'invitation `ESSAI-CAIRN`, code de l'amie fictive `AAAAA BBBBB`. La base repart de zéro à chaque lancement.

## L'assistant de programme

Des règles écrites dans `app/js/config/programme.js`, sans intelligence artificielle ni service payant : 48 h entre deux séances de sauts, un jour de repos au moins, une semaine légère sur 4, pas de sauts en contrebas avant la semaine 7, aucun saut en cas de douleur.

Une séance ratée depuis moins de 7 jours peut être déplacée, seulement sur un jour qui respecte ces règles. Sinon, l'appli conseille de la laisser. Une séance se coche avec l'activité lancée depuis le planning, ou avec une activité du même genre le même jour (un match ne coche pas une séance de sauts).

**Coach du jour** (`app/js/logique/coach.js`) : quatre questions (douleur, jambes, nuit, maladie), puis il garde, allège ou remplace la séance, ou demande du repos. Il regarde aussi la charge (`app/js/logique/charge.js`) : le temps multiplié par la difficulté, comparé aux 4 semaines d'avant. Il ne rajoute jamais d'effort. `tests/coach.test.js` simule des saisons au hasard (`DEPART=1000 SAISONS=2000 node --test tests/coach.test.js` pour en faire plus). Ce sont des règles prudentes, pas un avis médical. Il compte les matchs et le club comme des jours de sauts. Les réponses restent sur le téléphone.

## Sécurité

Audit du 24 décembre 2026, avant la mise en ligne.

- La page n'exécute que ses propres scripts et ne parle qu'aux services du tableau ci-dessus (ligne `Content-Security-Policy` de `app/index.html`).
- Leaflet 1.9.4 lit le texte des étiquettes comme du HTML (CVE-2025-69993, pas encore de version stable corrigée). L'appli lui donne donc un élément, jamais du texte brut.
- Les fichiers importés sont limités en taille et vérifiés avant d'être enregistrés.
- `.gitignore` refuse tout, sauf une courte liste : rien de personnel ne part dans le dépôt par erreur.
- Tous les sites `github.io` d'un même compte partagent leur mémoire. N'y publie pas le code de quelqu'un d'autre.
- Chaque faille corrigée a son test dans `tests/securite.test.js`.
- Comptes : les attaques testées sont dans `tests/comptes.test.js` et `tests/connexion.test.js`, les protections et les limites connues dans `serveur/INSTALLER.md`, le rapport d'audit dans `serveur/AUDIT.md`.
