# Documentation de Cairn

Pour comprendre, réparer et faire évoluer Cairn **sans l'aide de personne**, ni d'une IA. Tout ce qui suit a été écrit à partir du code du 26 décembre 2026.

| Je veux… | Page |
|---|---|
| savoir ce que fait chaque écran et comment sont calculés les chiffres | [1. L'appli](1-appli.md) |
| comprendre le code, ajouter un écran, un exercice, un joueur | [2. Le code](2-code.md) |
| **réparer un bug** | [3. Les bugs](3-bugs.md) |
| tester, mettre en ligne, refaire l'APK, mettre à jour le serveur | [4. Tester et publier](4-publier.md) |
| savoir quelles données existent, où elles sont et ce qui part sur internet | [5. Les données](5-donnees.md) |
| installer le serveur des comptes | [serveur/INSTALLER.md](../serveur/INSTALLER.md) |
| lire ce qui a été attaqué et corrigé | [serveur/AUDIT.md](../serveur/AUDIT.md) |

> **En cours d'arrivée.** Quatre nouveautés décrites ici ne sont pas encore dans le code en ligne : les poissons en photo, les gestes de muscu en dessins, « Vérifier mon téléphone » et le choix de la voix. Elles arrivent avec la prochaine mise à jour, et ce message disparaîtra.

## Cairn en une minute

- **Une appli web** qui s'installe sur le téléphone. Pas de magasin d'applis, pas d'abonnement, pas de clé payante.
- **Le code écrit est le code qui tourne** : du JavaScript simple, sans React ni compilation. On change un fichier, on recharge la page.
- **Tout reste dans le téléphone.** Le serveur ne sert qu'aux comptes et aux amis, et il est facultatif.
- **Trois morceaux** : l'appli ([app/](../app)), le serveur des comptes ([serveur/](../serveur)), l'enveloppe Android ([outils/android/](../outils/android)).

## Démarrer en 3 minutes

Il faut [Node.js](https://nodejs.org) 24.24 ou plus récent, et [Git](https://git-scm.com).

```
git clone https://github.com/simeongarin-star/cairn.git
cd cairn
npm ci --ignore-scripts
npm start
```

Ouvre http://localhost:8123. Pour essayer les comptes et les amis avec de fausses données : `npm run essai`, puis http://localhost:8124.

## Les cinq règles à ne jamais casser

1. **Après chaque changement dans `app/` : `npm run preparer`, puis `npm test`.** Sinon les téléphones gardent l'ancienne version.
2. **Aucune donnée personnelle dans le dépôt** : il est public. Pas de sauvegarde, de GPX, de vraie position, de vrai nom.
3. **Aucun secret dans le dépôt** : ni fichier `.env`, ni clé de signature de l'APK.
4. **Ne jamais écrire du texte avec `innerHTML`.** Toujours avec la fonction `h(…)` : c'est elle qui empêche une note piégée d'exécuter du code.
5. **Le coach ne fait qu'alléger.** Une règle du coach n'ajoute jamais d'effort : il y va de la santé des gens.

## Travailler avec une autre IA, gratuite ou non

Donne-lui l'adresse du dépôt et cette documentation, puis un seul problème à la fois. Une demande qui marche bien :

> Lis docs/2-code.md et docs/3-bugs.md. Voici le bug : [ce que j'ai fait, ce que j'attendais, ce qui s'est passé]. Trouve la cause avant de changer quoi que ce soit, fais le plus petit changement possible, ajoute un test qui échoue sans la correction, puis donne-moi le résultat de `npm test`.

Ne lui donne jamais un mot de passe, une clé ou une sauvegarde. Relis ce qu'elle change avant de publier.
