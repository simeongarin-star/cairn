# 1. L'appli

Cinq onglets : **Accueil**, **Carte**, **Démarrer**, **Suivi**, **Profil**. Les adresses `#/…` sont celles à taper après l'adresse de l'appli ; les écrans sont dans `app/js/ecrans/`.

## Accueil

| Écran | Adresse | Fichier | Ce qu'il fait |
|---|---|---|---|
| Bienvenue | (sans profil) | `accueil.js` | Crée le profil. Le poste au basket est facultatif. |
| Aujourd'hui | `#/accueil` | `aujourdhui.js` | La séance du jour, la semaine, le but, le rang |
| Mes amis | `#/amis` | `amis.js` | Le fil des amis. Visible seulement s'il y a un serveur de comptes |
| Proposer une séance | `#/proposer` | `proposer.js` | « Basket samedi, qui vient ? » |
| Compte | `#/compte` | `compte.js` | Se connecter, appareils, supprimer le compte |

## Carte et sorties

| Écran | Adresse | Fichier | Ce qu'il fait |
|---|---|---|---|
| Carte | `#/carte` | `carte.js` | Créer un trajet ou une boucle, circuits, recherche, fonds de carte |
| Sortie | `#/gps` | `gps.js` | Enregistre la sortie, guide, annonce à la voix |
| Quel jour sortir | `#/quand` | `quand.js` | Compare les 7 jours à venir |
| Grande sortie | `#/grande-sortie` | `grande-sortie.js` | Place les sorties qui préparent une longue distance |
| Couper | `#/couper/…` | `couper.js` | Retire le début ou la fin d'un trajet |

## Démarrer : les sports

| Écran | Adresse | Fichier | Ce qu'il fait |
|---|---|---|---|
| Basket | `#/basket` | `basket.js` | Matchs, réussite par zone |
| Séance de tirs | `#/shoot` | `shoot.js` | Un appui par tir, séances guidées, bases en dessins |
| Terrains | `#/basket/terrains` | `terrains.js` | Où je joue, quand et avec qui |
| Muscu | `#/muscu` | `muscu.js` | Séances, séries, repos, progrès |
| Les bons gestes | `#/muscu/gestes` | `gestes.js` | Le bon geste et l'erreur, en dessins |
| Coordination, souplesse | `#/coordination`, `#/souplesse` | `coordination.js`, `souplesse.js` | Séances guidées |
| Pêche | `#/peche` | `peche.js` | Sorties et prises |
| Quel poisson ? | `#/peche/poissons` | `poissons.js` | Reconnaître une prise en photo ou par ce qu'on voit |
| Carte de pêche | `#/peche/carte` | `peche-carte.js` | Catégories 1 et 2, étangs, poissons recensés |
| Règles, météo, nœuds | `#/peche/regles`, `#/peche/meteo`, `#/peche/noeuds` | `spots.js`, `peche-meteo.js`, `noeuds.js` | |
| SOS et premiers secours | `#/sos` | `sos.js`, `secours.js` | Marche sans réseau |

## Suivi et profil

| Écran | Adresse | Fichier | Ce qu'il fait |
|---|---|---|---|
| Journal | `#/journal` | `journal.js` | Toutes les séances |
| Planning | `#/planning` | `planning.js` | Semaine, programme, emploi du temps, calendrier |
| Coach | `#/coach` | `coach.js` | Quatre questions, un conseil pour aujourd'hui |
| Ce que le coach sait de toi | `#/coach/profil` | `coach-profil.js` | Sports, niveau, âge, anciennes blessures |
| Reprise | `#/reprise` | `reprise.js` | Revenir après une blessure |
| Profil | `#/profil` | `profil.js` | Rang, radar, stats, idoles |
| Une stat | `#/stat/detente` | `stat.js` | Courbe, but, ajouter une mesure |
| Tests filmés | `#/test/detente` | `tests-filmes.js` | Détente et sprint avec la caméra |
| Records, corps, test des 6 semaines | `#/records`, `#/corps`, `#/point` | `records.js`, `corps.js`, `point.js` | |
| Réglages | `#/reglages` | `reglages.js` | Thème, voix, sauvegarde, tout effacer |
| Vérifier mon téléphone | `#/telephone` | `telephone.js` | Essaie pour de vrai le GPS, la caméra, la voix… |
| Signaler un bug | `#/bug` | `bug.js` | Prépare un message à envoyer soi-même |

La liste complète des adresses est dans `ROUTES`, en haut de [app/js/app.js](../app/js/app.js).

## Les rangs et l'XP

Six rangs : **E, D, C, B, A, S**. Tous les seuils sont dans [app/js/config/seuils.js](../app/js/config/seuils.js).

| Stat | D | C | B | A | S | Valeur retenue |
|---|---|---|---|---|---|---|
| Détente (cm) | 35 | 45 | 55 | 65 | 75 | dernière mesure |
| Shoot (%) | 25 | 33 | 41 | 49 | 57 | moyenne des 5 dernières séances |
| Force (× ton poids) | 0,5 | 0,7 | 0,9 | 1,15 | 1,4 | meilleure des 3 dernières |
| Vitesse, 28 m (s) | 5,5 | 5 | 4,6 | 4,25 | 3,95 | dernière mesure |
| Endurance, VMA (km/h) | 10 | 12 | 14 | 16 | 18 | dernière mesure |
| Régularité (jours par semaine) | 1 | 2 | 3 | 4 | 5 | 4 dernières semaines, sans la moins bonne |

Quelqu'un qui ne fait ni basket, ni muscu a d'autres stats, prises dans son journal :

| Stat | D | C | B | A | S |
|---|---|---|---|---|---|
| Sortie à vélo (km) | 10 | 20 | 35 | 55 | 80 |
| Marche et rando (km) | 4 | 8 | 12 | 17 | 22 |
| Sortie en course (km) | 3 | 5 | 8 | 12 | 18 |
| Montée (m) | 100 | 250 | 500 | 800 | 1200 |
| Distance nagée (km) | 0,4 | 0,8 | 1,2 | 2 | 3 |
| Temps actif (min par semaine) | 45 | 90 | 150 | 225 | 300 |


- **Rang global** : à partir de 3 stats. C'est la moyenne des positions. « À bosser » compte double, « Pas pour moi » retire la stat, la régularité compte pour la moitié.
- **Les sports choisis décident des stats** (`statsPour`, dans [logique/profil.js](../app/js/logique/profil.js)). Avec du basket ou de la muscu, le rang reste celui des six premières ; les sorties sont montrées à part.
- **Vitesses impossibles** ([config/humain.js](../app/js/config/humain.js)) : l'appli demande de vérifier. Gardée quand même, la séance ne fait ni record, ni rang. Le serveur a les mêmes limites.
- **XP** : jamais enregistrée, toujours recalculée à partir du journal. Une séance supprimée retire donc son XP.
- **Rang S** : affiché A aux amis tant qu'il n'y a pas de preuve (test filmé, GPS, 100 tirs notés, ou refait un autre jour).

## Le coach et le programme

Aucune IA : seulement des règles écrites, lisibles et testées.

- **Programme** ([config/programme.js](../app/js/config/programme.js)) : 48 h entre deux séances de sauts, un jour de repos au moins, une semaine légère sur quatre, pas de sauts en contrebas avant la semaine 7.
- **Coach du jour** ([logique/coach.js](../app/js/logique/coach.js)) : douleur, jambes, nuit, maladie. Il garde, allège, remplace ou arrête la séance.
- **Profil du coach** ([logique/profil-coach.js](../app/js/logique/profil-coach.js)) : pas de sauts sur une cheville encore sensible, des séances allégées pour un débutant, une balade au lieu de tirs au panier pour un cycliste. **Il ne peut qu'alléger** : là où tout le monde se repose, il ne remet jamais de séance. Rien ne part sur le serveur.
- **Charge** ([config/charge.js](../app/js/config/charge.js)) : minutes × difficulté. Au-delà de 1,3 fois l'habitude, il allège ; au-delà de 1,5 fois, il demande du repos.

Ce sont des règles prudentes, **pas un avis médical**.

## Reconnaître un poisson

Un petit réseau de neurones (9 Mo) tourne **dans le téléphone**. Ni ordinateur allumé, ni serveur d'IA : la photo ne part nulle part. Il est pris au premier usage, puis marche sans réseau. Il connaît 24 espèces et dit quand il n'est pas sûr. Note obtenue sur 1 745 photos de personnes jamais vues à l'entraînement : le bon poisson est premier 70 fois sur 100, et dans les trois premiers 85 fois sur 100. Quand l'appli écrit « C'est sûrement » (une photo sur deux), elle a raison 95 fois sur 100. Les plus durs : vandoise, barbeau, silure, tanche et les deux truites. **Il peut se tromper** : avant de garder un poisson, on vérifie avec la fiche et les règles du lieu.

## Ce que Cairn ne sait pas faire, et pourquoi

| Limite | Raison |
|---|---|
| Le GPS s'arrête quand l'écran s'éteint | Un site web n'a pas le droit de continuer. L'écran « de poche » le garde allumé. |
| Pas de vrai widget sur iPhone, ni de vibration | Apple ne le permet pas aux applis web. |
| Pas de notification | Cairn passe par le calendrier du téléphone. |
| Le navigateur et l'appli installée n'ont pas les mêmes données | iPhone les sépare, et l'APK Android aussi. Il faut installer d'abord, ou passer par une sauvegarde. |
| On peut encore tricher sur ses stats | Tout est mesuré sur le téléphone de chacun. Cairn montre l'origine de chaque chiffre. |
| Les règles de pêche locales : Puy-de-Dôme seulement | Les autres départements ont un lien vers leur fédération. |
