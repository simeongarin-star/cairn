# 5. Les données

## Où elles sont

| Endroit | Contenu | Fichier |
|---|---|---|
| **IndexedDB `cairn`** (téléphone) | profil, séances, mesures, trajets, spots, planning, terrains | `donnees/base.js` |
| **localStorage** (téléphone) | petits réglages : thème, voix, dernière zone de carte | `plateforme/preferences.js` |
| **Copies `cairn-…`** (téléphone) | l'appli, pour s'ouvrir sans réseau | `app/sw.js` |
| **SQLite** (serveur, facultatif) | comptes, amis, publications, photos publiées, sauvegardes fermées | `serveur/base.mjs` |

Sur PC, tout se voit avec F12 → Application.

## Les listes du téléphone

| Magasin | Un élément, c'est… |
|---|---|
| `profil` | une seule fiche, `id: 'moi'` : pseudo, taille, poids, poste, importance des stats, buts, emploi du temps, réponses au coach, profil du coach (`coach`), objectifs en km par mois (`kmMois`) |
| `mesures` | `{ id, stat, date, valeur, methode, details }` |
| `activites` | une séance (voir plus bas) |
| `seances` | une séance **prévue** : `{ id, date, heure, titre, sport, duree, etapes, exercices, genre }` |
| `trajets` | `{ id, nom, sport, distance, denivele, points, indications }` |
| `spots`, `terrains` | un lieu : `{ id, nom, lat, lon, notes… }` |
| `brouillons` | une séance **en cours**, pour la retrouver si l'appli se ferme |
| `points` | les positions GPS de la sortie en cours |

**Une activité** : `id`, `sport`, `debut` (`2026-12-26T18:30`), `duree` (minutes). Puis, selon le sport :

| Champ | Contenu |
|---|---|
| `distance`, `denivele`, `secondes`, `vitesseMax` | kilomètres, mètres, temps en mouvement, km/h |
| `trace` | des morceaux de points `[latitude, longitude, altitude, secondes]` |
| `tirs` | `{ x, y, ok, lf, r }` : place sur le terrain, réussi, lancer franc, où est parti le raté |
| `match` | points, rebonds, passes, score, minutes |
| `muscu` | `exercices: [{ exo, series: [{ poids, reps }] }]` |
| `peche` | spot, météo, `prises: [{ espece, taille, poids, leurre, heure }]` |
| `effort`, `notes`, `titre`, `photos`, `prevue` | difficulté de 1 à 3, texte, photos, séance du planning liée |

**Jamais enregistrés, toujours recalculés** : XP, niveau, rangs, records, série de semaines, charge.

## Les sauvegardes

- **Fichier** (Réglages) : un texte JSON `{ application: 'cairn', format: 10, donnees }`. Il peut être fermé par un mot de passe (`logique/coffre.js`, AES-GCM). **Mot de passe oublié : rien à faire.**
- **Automatique** : la même chose sans les photos, fermée dans le téléphone puis rangée sur le serveur, qui ne peut pas la lire. Les 3 dernières sont gardées.
- À l'ouverture d'une sauvegarde, tout est vérifié avant de toucher aux données (`logique/sauvegarde.js`). On peut remplacer ou fusionner ; en cas de fusion, la version modifiée en dernier gagne.
- Les anciens formats restent lisibles. Le nom `rang-s` est l'ancien nom de l'appli : ne pas le retirer.

## Ce qui part, et ce qui ne part jamais

| Part chez les amis, si on le choisit | Ne part jamais |
|---|---|
| une séance publiée, ses photos | poids, taille, notes |
| un trajet, **coupé d'environ 600 m au début et à la fin** | spots de pêche, terrains, coéquipiers, adversaire |
| le rang de chaque stat, pas le chiffre | douleurs, maladie, reprise, charge, ressenti |
| une séance proposée | vidéos des tests, photos de poissons à reconnaître |

La liste de ce qui part est écrite à un seul endroit : `logique/partage.js`. Le serveur revérifie dans `serveur/validation.mjs`. **Tout nouveau champ reste privé par défaut**, et doit le rester sauf vraie raison.

## Les sites utilisés

Tous gratuits et sans clé. Le tableau complet, avec ce que chacun reçoit, est dans le [README](../README.md#services-extérieurs-vérifiés-le-24-décembre-2026).

Si l'un ferme :

| Service | Ce qui s'arrête | Remplacer |
|---|---|---|
| OpenStreetMap, OpenTopoMap, IGN | un fond de carte ; les autres continuent | `FONDS` dans `config/cartes.js` |
| BRouter | trajets et boucles | `plateforme/reseau.js`, ou héberger BRouter soi-même (il est libre) |
| Open-Meteo | météo, quel jour sortir, orage | `plateforme/reseau.js` |
| Waymarked Trails | certains circuits | `SENTIERS` dans `config/cartes.js` |
| Géo-IDE, equipements.sports.gouv.fr | catégories de pêche, terrains proposés | `plateforme/reseau.js` |

Sans aucun service ni réseau, il reste : séances, muscu, tirs, stats, coach, planning, nœuds, fiches des poissons, premiers secours, points d'eau et GPS.

## Les licences à respecter

| Quoi | Licence | Obligation |
|---|---|---|
| Fonds de carte | OpenStreetMap (ODbL), OpenTopoMap (CC BY-SA), IGN | garder les noms affichés sur la carte |
| Points d'eau | OpenStreetMap (ODbL) | citer, et partager les données modifiées sous la même licence |
| Relevés de poissons | Licence Ouverte (OFB, Hub'Eau) | citer la source |
| Photos de poissons | CC0 ou CC BY, iNaturalist | **garder l'auteur et la licence sous chaque photo** |
| Leaflet | BSD-2 | garder `vendor/leaflet/LICENSE.txt` |
| Gabarito (police) | OFL | garder `style/polices/OFL.txt` |
| Départ de l'IA des poissons | MobileNetV4 et DINOv2, pris dans timm, Apache 2.0 | citer |
