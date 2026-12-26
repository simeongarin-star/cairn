# 2. Le code

## Les dossiers

| Dossier | Rôle | Règle |
|---|---|---|
| `app/js/config/` | **Le contenu et les réglages** : seuils, exercices, textes, joueurs, services | Que des données. C'est ici qu'on change presque tout. |
| `app/js/logique/` | **Les calculs** | Ne connaît ni l'écran ni le téléphone. Un test le vérifie. |
| `app/js/ecrans/` | **Les écrans**, un fichier par sujet | Demande à `logique/`, dessine avec `interface/` |
| `app/js/interface/` | **Les morceaux d'écran** : boutons, courbes, carte, dessins | Réutilisés par plusieurs écrans |
| `app/js/donnees/` | **La mémoire** : base du téléphone, GPS, compte, sauvegarde | Seul endroit qui écrit les données |
| `app/js/plateforme/` | **Ce qui dépend du téléphone** : caméra, voix, réseau, APK | Doit toujours prévoir le cas « ça n'existe pas ici » |
| `app/style/` | Le look. Toutes les couleurs sont dans `variables.css` | Aucune couleur ailleurs. Un test le vérifie. |
| `app/donnees/` | Eau potable et poissons de France, préparés à l'avance | Fabriqués par `outils/` |
| `app/photos/`, `app/ia/` | Photos des poissons, IA des poissons | Fabriqués par `outils/poissons-ia/` |
| `app/js/config/version.js` | Le numéro de version affiché | Le dernier chiffre est augmenté par `npm run preparer` |
| `app/sw.js` | Le mode sans réseau | Les 2 lignes `VERSION` et `FICHIERS` sont écrites par `npm run preparer` |
| `serveur/` | Les comptes et les amis | Voir plus bas |
| `outils/` | Ce qui sert à fabriquer et à tester | N'est jamais envoyé aux téléphones |
| `tests/` | Les tests automatiques | |

La première ligne de presque chaque fichier dit à quoi il sert. Pour chercher : `git grep "un mot affiché à l'écran"` mène au bon fichier.

## Du démarrage à l'écran

1. `app/index.html` charge `plateforme/theme.js` (les couleurs, pour éviter un flash blanc), puis `app.js`.
2. `app.js` ouvre la base du téléphone (`donnees/magasin.js`) et met tout dans l'objet `etat`.
3. L'adresse `#/…` est cherchée dans `ROUTES`. Le fichier de l'écran est chargé, puis sa fonction est appelée.
4. L'écran renvoie un objet, et `montrer()` l'affiche.
5. Quand une donnée change, `magasin.js` prévient `app.js`, qui redessine l'écran.

```
appui → ecrans/ → donnees/magasin.js → base du téléphone
                        ↓ prévient
                     app.js → redessine l'écran avec logique/ + interface/
```

## Un écran, en entier

```js
import { h } from '../interface/dom.js';
import { etat } from '../donnees/magasin.js';

export function ecranExemple({ id, aller, rafraichir }) {
  return {
    titre: 'Exemple',
    retour: '#/accueil',            // la flèche en haut
    contenu: [
      h('section', { class: 'carte' },
        h('h2', {}, 'Bonjour'),
        h('p', {}, `Tu as noté ${etat.activites.length} séances.`),
        h('button', { type: 'button', class: 'bouton', onclick: () => aller('#/sports') }, 'C’est parti')),
    ],
  };
}
```

- `h('balise', { attributs }, …enfants)` crée un élément. Un enfant `null` ou `false` est ignoré.
- `id` : ce qui est entre parenthèses dans l'adresse. `aller(adresse)` change d'écran. `rafraichir()` redessine.
- Renvoyer `null` ramène à l'accueil (élément introuvable).
- Autres champs possibles : `action` (bouton en haut à droite), `sport` (couleur), `sansOnglets`, `plein`, `bandeau`, `scene`.

## Recettes

**Ajouter un écran** : créer `ecrans/exemple.js`, ajouter `[/^#\/exemple$/, 'exemple.ecranExemple', 'profil']` dans `ROUTES`, mettre un lien quelque part, puis `npm run preparer`.

**Ajouter un exercice, un joueur, un sport, un poisson** : une ligne dans `config/exercices.js`, `config/joueurs.js`, `config/sports.js`, `config/poissons.js`. Un sport demande aussi sa couleur dans `style/variables.css`, son icône dans `interface/icones.js` et sa difficulté dans `config/charge.js`. Le grand tableau « Où changer quoi » est dans le [README](../README.md).

**Changer un seuil ou une couleur** : `config/seuils.js`, `style/variables.css`. Les tests vérifient que les textes restent lisibles.

**Ajouter une donnée à une séance ou au profil** :
1. l'enregistrer avec `enregistrerActivite` ou `enregistrerProfil` ;
2. l'accepter dans `logique/sauvegarde.js`, sinon les sauvegardes seront refusées ;
3. si une ancienne appli ne peut pas la lire, augmenter `FORMAT` ;
4. toujours prévoir qu'elle manque : les anciennes séances ne l'ont pas.

**Ajouter une liste entière (un « magasin »)** : dans `donnees/base.js`, augmenter `VERSION` et ajouter un bloc `if (e.oldVersion < 5)`. **Ne jamais modifier les blocs déjà écrits** : ils transforment les données des gens.

**Appeler un nouveau site** : l'ajouter dans `config/cartes.js` et `plateforme/reseau.js`, **et** dans la ligne `Content-Security-Policy` de `app/index.html`. Sinon le navigateur le bloque.

**Utiliser une nouvelle fonction de l'APK** : l'écrire dans `Pont.java`, l'appeler avec `android('nom', …)`, et vérifier avec `saitFaire('nom')`, car les anciennes APK ne la connaissent pas.

## Le serveur

Un seul programme Node et un fichier SQLite. Pas de framework.

| Fichier | Rôle |
|---|---|
| `serveur.mjs` | Démarre et lit les réglages |
| `application.mjs` | Toutes les adresses `/api/…`, les limites, l'envoi des fichiers de l'appli |
| `base.mjs` | Les tables et toutes les demandes SQL |
| `validation.mjs` | Vérifie tout ce qui arrive. Un champ inconnu est refusé. |
| `sso.mjs`, `oidc.mjs` | Connexion avec un compte partagé |
| `secrets.mjs`, `limites.mjs` | Mots de passe, codes, nombre d'essais |
| `jpeg.mjs` | Reconstruit les photos sans les infos cachées |
| `gerer.mjs` | Les commandes de la personne qui héberge |

| Adresse | Sert à |
|---|---|
| `/api/etat` | savoir si on est connecté |
| `/api/auth/…` | la connexion partagée |
| `/api/moi/…` | son compte, ses appareils, son code ami, ses stats partagées |
| `/api/amis…` | demander, accepter, retirer, bloquer |
| `/api/fil`, `/api/publications…`, `/api/photos/…` | le fil |
| `/api/propositions…` | les séances proposées |
| `/api/sauvegarde…` | la sauvegarde automatique, fermée à clé |

**Pour ajouter une adresse** : une ligne dans le tableau des routes de `application.mjs`, une vérification dans `validation.mjs`, une fonction dans `base.mjs`, et un test avec deux comptes : l'un ne doit jamais voir ce qui est à l'autre.

L'appli sait qu'un serveur existe grâce à `data-comptes`, ajouté à la page par `application.mjs`. Sans lui, « Mes amis » n'apparaît pas.

## L'enveloppe Android

`outils/android/java/` : `Ecran.java` (ouvre l'appli), `Pont.java` (ce que l'appli peut demander au téléphone), `Widget.java` et `Dessin.java` (les widgets), `MiseAJour.java`, `Partage.java` (l'image à partager et la photo prise), `Adresse.java`, `Style.java`. L'APK n'est qu'une fenêtre sur l'appli en ligne : **un bug de l'appli se corrige sans refaire l'APK**.

## L'IA des poissons

`outils/poissons-ia/` : `photos.mjs` (télécharge des photos libres), `professeur.py` puis `apprendre.py` (apprentissage, carte graphique conseillée), `exporter.py` (écrit `app/ia/`), `fiches.py` (les photos des fiches). Dans l'appli : `logique/reseau-neurones.js` fait les calculs, `plateforme/ia-ouvrier.js` les fait à part pour ne pas figer l'écran, et `logique/poissons.js` décide quoi dire selon la confiance.

## Le style du code

- Noms et commentaires en français, simples. Un commentaire dit **pourquoi**, pas quoi.
- Pas de nouvelle bibliothèque si 20 lignes suffisent.
- Textes courts à l'écran : une phrase, pas un paragraphe.
- Fins de ligne LF.
