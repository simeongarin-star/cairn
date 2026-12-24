# Installer Cairn sur un serveur

Cairn est un seul programme Node, sans aucune dépendance npm. Il sert l'appli et les comptes à la même adresse. Les données tiennent dans un fichier SQLite.

Statut : testé sur Windows avec Node 24.15. **L'image Docker et le Raspberry Pi n'ont pas encore été testés.** Relis le code avant de l'exposer : `serveur/` fait environ 700 lignes.

## Ce qu'il faut

- Docker, ou Node **24.22.1 ou plus récent**.
- Une adresse en **HTTPS** réservée à Cairn, par exemple `cairn.exemple.fr`. Pas de sous-dossier.
- Un proxy ou un tunnel qui transmet l'en-tête `Host` d'origine.

## Avec Docker

```sh
cd serveur
cp exemple.env .env && chmod 600 .env   # puis remplis .env
docker compose up -d --build
docker compose logs -f
```

Le port n'est ouvert que sur `127.0.0.1`. Fais pointer ton tunnel ou nginx vers `http://127.0.0.1:8080`.

Si ton proxy tourne dans un conteneur, `127.0.0.1` ne marche pas : mets Cairn et le proxy dans un réseau Docker commun, supprime la partie `ports`, et vise `http://cairn:8080`.

## Réglages importants

| Réglage | Rôle |
| --- | --- |
| `CAIRN_ORIGINE` | Adresse exacte de l'appli. Toute autre adresse est refusée. |
| `CAIRN_INVITATION` | Code demandé à l'inscription. Vide : inscriptions fermées. |
| `CAIRN_ENTETE_IP` | En-tête qui contient la vraie adresse du visiteur. **À remplir derrière un proxy**, sinon tout le monde partage les mêmes limites d'essais. À laisser vide si quelqu'un peut joindre Cairn sans passer par le proxy, car il pourrait alors le falsifier. |
| `CAIRN_VERIFIER_FUITES` | `non` pour ne pas vérifier les mots de passe auprès de Have I Been Pwned (seuls 5 caractères d'une empreinte sont envoyés). |

Avec nginx : `client_max_body_size 5m;`, `proxy_set_header Host $host;`, `proxy_set_header X-Real-IP $remote_addr;`. Avec Cloudflare : pas de règle « Cache Everything » sur `/api/`.

## Au quotidien

```sh
docker compose exec cairn node serveur/gerer.mjs comptes
docker compose exec cairn node serveur/gerer.mjs code-secours PSEUDO
docker compose exec cairn node serveur/gerer.mjs supprimer-compte PSEUDO
docker compose exec cairn node serveur/gerer.mjs supprimer-publication IDENTIFIANT
```

**Sauvegarde** (l'appli peut rester allumée) :

```sh
docker compose exec cairn node serveur/gerer.mjs sauvegarder /donnees/copie.db
docker compose cp cairn:/donnees/copie.db ./cairn-sauvegarde.db
docker compose exec cairn rm /donnees/copie.db
```

Garde la copie ailleurs, chiffrée : elle contient les photos et les pseudos. Pour restaurer, arrête Cairn et remets ce fichier à la place de `/donnees/cairn.db`.

**Mise à jour** : `git pull`, puis `docker compose build --pull && docker compose up -d`. À refaire environ une fois par mois, même sans nouveauté, pour les correctifs de Node.

## Ce qui est protégé, et comment

- Mots de passe : argon2id (32 Mio, 3 passes). Codes de secours et connexions : seule leur empreinte est gardée.
- Connexion : cookie `__Host-`, `HttpOnly`, `Secure`, `SameSite=Strict`, fermée après 30 jours sans visite et 180 jours au plus.
- Une action doit venir de l'appli (`Origin`, `Sec-Fetch-Site`, JSON obligatoire). Chaque publication et chaque photo n'est lisible que par son auteur et ses amis acceptés.
- Photos : reconstruites sans les infos cachées, 4 par publication, 150 Mo par compte.
- Limites d'essais par adresse et par compte. Champs inconnus et chiffres impossibles refusés.

## Limites connues

- Quelqu'un peut inventer une séance crédible : seuls les chiffres impossibles sont refusés.
- Un ami peut faire une capture d'écran. Un trajet coupé cache l'adresse à un pâté de maisons près, pas le quartier.
- Quelqu'un qui connaît un pseudo peut bloquer ses nouvelles connexions pendant une heure en se trompant exprès. Les appareils déjà connectés ne sont pas touchés.
- La personne qui héberge peut lire les publications et les photos : elles ne sont pas chiffrées dans la base.
- Les limites d'essais repartent de zéro au redémarrage.
