# Installer Cairn sur un serveur

Cairn est un seul programme Node, sans aucune dépendance npm. Il sert l'appli et les comptes à la même adresse. Les données tiennent dans un fichier SQLite.

Statut : testé sur Windows avec Node 24.15. **L'image Docker et le Raspberry Pi n'ont pas encore été testés.** Relis le code avant de l'exposer : `serveur/` fait environ 750 lignes.

## Ce qu'il faut

- Docker, ou Node **24.24.0 ou plus récent** (sorti le 9 décembre 2026, il corrige des failles graves). En HTTPS, le serveur refuse de démarrer avec une version plus ancienne.
- Une adresse en **HTTPS** réservée à Cairn, par exemple `cairn.exemple.fr`. Pas de sous-dossier.
- Un proxy ou un tunnel qui transmet l'en-tête `Host` d'origine.

## Vérifie d'abord la machine

- **Linux à jour, puis redémarré.** Une faille de décembre 2026, « Dirty Wrap » (CVE-2026-145930), permet de devenir root et parfois de sortir d'un conteneur. Versions corrigées du noyau : 6.1.195, 6.6.165, 6.12.122, 6.18.68, 7.3.9 ou plus récent. Compare avec `uname -r`. Ta distribution peut avoir corrigé une version plus ancienne : regarde son avis. En attendant, `lsmod | grep '^tls'` ne doit rien afficher.
- **Docker 29.9.3 ou plus récent**, avec runc 1.5.3 (`docker version`, `runc --version`).
- Les autres sites de la machine sont à jour aussi : s'ils sont piratés, Cairn est touché.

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
| `CAIRN_ENTETE_IP` | En-tête qui contient la vraie adresse du visiteur. **À remplir derrière un proxy**, sinon tout le monde partage les mêmes limites d'essais. À laisser vide si quelqu'un peut joindre Cairn sans passer par le proxy, car il pourrait alors le falsifier. Si l'en-tête contient une liste, seule la dernière adresse compte. |
| `CAIRN_PLACE_MO` | Place maximale de la base (5 000 Mo par défaut), pour ne pas remplir le disque. |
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
- Photos : reconstruites sans les infos cachées, 4 par publication, 150 Mo par compte. L'accès est revérifié à chaque affichage.
- Un changement de mot de passe ferme toutes les autres connexions, même celles qui étaient en train de s'ouvrir.
- Stats partagées : seulement le rang de chacune, pas la mesure.
- Dans Docker, Node tourne avec `--permission` : il ne peut lire que l'appli, écrire que la base, et lancer aucun autre programme.
- Mots de passe de 15 caractères ou plus, ni évidents, ni répétés, ni déjà fuités.
- Limites d'essais par adresse et par compte. Les compteurs des comptes sont à part : de fausses adresses ne peuvent pas les effacer. 100 mauvais codes d'invitation par heure au plus, toutes adresses confondues. Champs inconnus et chiffres impossibles refusés.

## Surveiller

```sh
docker compose logs --since 24h | grep -E 'limite atteinte|connexion refusée|erreur|place du serveur'
```

Beaucoup de lignes « limite atteinte » : quelqu'un essaie des mots de passe. En cas de piratage : arrête Cairn sans rien supprimer, garde une copie du volume et des journaux, puis change le code d'invitation.

## Données des gens

Pense-bête, pas un avis juridique. La personne qui héberge est responsable des données : pseudos, photos, trajets publiés. N'invite que des gens que tu connais. En France, avant 15 ans, il faut aussi l'accord d'un parent. En cas de fuite, préviens les personnes, et la CNIL sous 72 h si la loi t'y oblige.

Le détail de ce qui a été attaqué et corrigé est dans `AUDIT.md`.

## Limites connues

- Quelqu'un peut inventer une séance crédible : seuls les chiffres impossibles sont refusés.
- Un ami peut faire une capture d'écran. Un trajet coupé cache l'adresse dans un carré d'environ 400 m, pas le quartier.
- Avec un rang de force et une charge publiée au développé couché, un ami peut estimer un poids à une dizaine de kilos près, pas le connaître.
- Quelqu'un qui connaît un pseudo peut bloquer ses nouvelles connexions pendant une heure en se trompant exprès. Les appareils déjà connectés ne sont pas touchés.
- La personne qui héberge peut lire les publications et les photos : elles ne sont pas chiffrées dans la base.
- Les limites d'essais repartent de zéro au redémarrage.
- Le journal du serveur contient l'adresse IP des connexions refusées.
