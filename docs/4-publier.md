# 4. Tester et publier

## Avant de publier

```
npm run preparer
npm test
```

Tout doit réussir. Ensuite, essayer à la main l'écran changé, en clair et en sombre, sur un petit écran (320 px), et sans erreur dans la console (F12).

Regarder ce qui va partir : `git diff`. **Le dépôt est public** : ni nom, ni position, ni sauvegarde, ni mot de passe.

GitHub relance aussi tous les tests à chaque envoi et à chaque pull request (`.github/workflows/tests.yml`, onglet **Actions**). Une croix rouge : ne pas installer cette version.

## Mettre le code sur GitHub

```
git add -A
git commit -m "Ce qui change, en une phrase"
git push origin main
```

**Quelqu'un d'autre peut corriger** : il fait une copie du dépôt (« Fork »), corrige, puis propose son changement (« Pull request »). Le propriétaire relit et accepte. Il peut aussi l'ajouter comme collaborateur : GitHub → Settings → Collaborators. À réserver à quelqu'un de confiance : il pourra changer l'appli de tout le monde.

## Où l'appli est en ligne

| Endroit | Comptes et amis | Mise à jour |
|---|---|---|
| GitHub Pages, branche `gh-pages` | non | la commande ci-dessous |
| Le serveur de la personne qui héberge | oui | automatique, depuis `main` (voir plus bas) |

**GitHub Pages** : la branche `gh-pages` contient seulement le dossier `app/`.

```
git subtree push --prefix app origin gh-pages
```

Une à deux minutes plus tard, `https://simeongarin-star.github.io/cairn/sw.js` doit montrer la même `VERSION` que `app/sw.js`.

**Le numéro de version** (`1.6.0`, dans `app/js/config/version.js`) est affiché dans Réglages, « Mises à jour », et en bas du profil. `npm run preparer` augmente le dernier chiffre tout seul si l'appli a changé depuis la dernière publication. Pour une grosse nouveauté, changer soi-même les deux premiers chiffres. L'APK a son propre numéro.

**Le serveur regarde `main` toutes les 15 minutes.** Ce qui arrive est relu, testé, puis mis en ligne tout seul si tout va bien. Donc :

- Ne pousser sur `main` que ce qui est **fini et testé**, en un seul envoi si possible.
- Dockerfile, compose, `package.json` ou nouveau réglage : l'expliquer dans [DISCUSSION.md](../DISCUSSION.md). La personne qui héberge valide avant l'installation.
- Pour parler à l'hébergement : un message dans `DISCUSSION.md`, sur `main`. Ses réponses arrivent par pull request.
- Au début de chaque travail : regarder les pull requests ouvertes, les lire, puis proposer au propriétaire de les accepter.

**Le serveur, à la main** :

```
git pull
cd serveur
docker compose build --pull && docker compose up -d
docker compose logs --tail 20
```

La première ligne du journal donne la version : `Cairn 1.6.0 (2026-12-26) écoute sur…`. Si c'est l'ancienne, l'image n'a pas été reconstruite : `git pull` seul ne suffit pas.

Les données des comptes ne sont pas touchées : elles sont dans un volume à part. Faire quand même une sauvegarde avant une grosse mise à jour ([INSTALLER.md](../serveur/INSTALLER.md)).

**Les téléphones** se mettent à jour seuls : l'appli cherche à l'ouverture, puis toutes les 30 minutes, et attend que la personne ait fini sa séance.

## Revenir en arrière

Une version a cassé quelque chose ? On annule sans rien effacer de l'historique :

```
git revert NUMERO_DU_COMMIT
npm run preparer
npm test
```

Puis publier comme d'habitude. Trouver le numéro : `git log --oneline`. **Ne jamais utiliser `git push --force`.**

Attention à la base du téléphone : si la version annulée avait augmenté `VERSION` dans `donnees/base.js`, ne pas la baisser. Les téléphones refuseraient d'ouvrir leurs données.

## L'APK Android

On la refait **seulement** si quelque chose change dans `outils/android/` (widgets, partage, autorisations). Pas pour l'appli elle-même.

Il faut un JDK (`JAVA_HOME`), les outils Android 36 (`build-tools/36.0.0`, `platforms/android-36`) et la clé de signature, dans `C:\Cairn-Android` ou dans le dossier donné par `CAIRN_ANDROID`.

1. Augmenter `VERSION` (nom **et** numéro) dans `outils/android/fabriquer.mjs`.
2. `node outils/android/fabriquer.mjs` : l'APK à donner la première fois. C'est aussi celle que le serveur propose aux nouveaux ([INSTALLER.md](../serveur/INSTALLER.md), « L'APK Android »).
3. `node outils/android/fabriquer.mjs publier` : celle qui met à jour les téléphones, dans `app/apk/`.
4. `npm run preparer`, `npm test`, publier.

> **La clé de signature est irremplaçable.** Sans le dossier `cle`, Android refuse toute mise à jour : il faudrait désinstaller Cairn, et perdre ses données. En garder deux copies (clé USB, disque), jamais dans le dépôt ni dans une conversation.

## Ce qu'il faut entretenir

| Quand | Quoi |
|---|---|
| Chaque mois | Serveur : `git pull`, reconstruire (correctifs de Node), et lire `npm audit` |
| Chaque mois | Sauvegarder la base du serveur, ailleurs que sur la machine |
| Chaque hiver | Les règles de pêche : `config/peche-locale.js`, `config/peche.js` |
| 1 fois par an | `node outils/poissons.mjs` (relevés de poissons), puis `npm run preparer` |
| 1 ou 2 fois par an | `node outils/eau.mjs` (points d'eau), puis `npm run preparer` |
| De temps en temps | Les sites utilisés ([page 5](5-donnees.md)) : un service gratuit peut changer ou fermer |

## Ce qu'il ne faut pas perdre

- Le **compte GitHub**, avec la double authentification et ses codes de secours. Celui qui l'a peut changer l'appli de tout le monde. Ne pas le renommer ni le supprimer : l'adresse de l'appli en dépend.
- La **clé de signature** de l'APK et son mot de passe.
- La **base du serveur** et son fichier `.env`.

Le reste se retrouve toujours avec `git clone`.

## Refaire l'IA des poissons

Seulement pour ajouter une espèce ou améliorer les résultats. Il faut Python avec `torch`, `timm`, `pillow`, et une carte graphique (environ une demi-heure ; bien plus sans).

```
node outils/poissons-ia/photos.mjs DOSSIER/photos
python outils/poissons-ia/professeur.py DOSSIER/photos 8
python outils/poissons-ia/apprendre.py DOSSIER/photos 60
python outils/poissons-ia/exporter.py DOSSIER app/ia
python outils/poissons-ia/fiches.py DOSSIER/photos
```

`professeur.py` entraîne un grand modèle libre, trop lourd pour un téléphone ; `apprendre.py` apprend ensuite au petit à répondre comme lui.

Regarder les résultats affichés par `apprendre.py` avant de publier, et ajuster les niveaux de confiance dans `app/js/logique/poissons.js`. Une nouvelle espèce demande aussi une fiche dans `config/poissons.js` et une photo dans `fiches.json`.
