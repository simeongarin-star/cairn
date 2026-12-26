# Installer Cairn sur un serveur

Cairn est un seul programme Node. Il sert l'appli et les comptes à la même adresse. Les données tiennent dans un fichier SQLite.

Statut : testé sur Windows avec Node 24.15, et sous Alpine Linux avec Node 26.15.1 et 384 Mo de mémoire. **L'image Docker et le Raspberry Pi n'ont pas encore été testés.** Relis le code avant de l'exposer : `serveur/` fait environ 1 100 lignes.

Deux façons de se connecter, au choix :

- **Compte partagé** (`OIDC_ISSUER` rempli, conseillé) : un service de comptes comme Authentik s'occupe des mots de passe. Cairn n'en garde aucun. Utilise `openid-client` et `jose`, 3 paquets npm en tout.
- **Pseudo et mot de passe** (`OIDC_ISSUER` vide) : tout est dans Cairn, sans aucun paquet npm.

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

## Connexion avec un compte partagé

Adresses à déclarer dans le service de comptes, au caractère près :

| Rôle | Adresse |
| --- | --- |
| Retour après connexion | `https://ADRESSE/api/auth/callback` |
| Déconnexion back-channel | `https://ADRESSE/api/auth/backchannel-logout` |
| Retour après déconnexion | `https://ADRESSE/` |
| Signal « compte modifié » | `https://ADRESSE/api/auth/compte-modifie` |

Client confidentiel, `client_secret_post`, PKCE S256, signature RS256, portées `openid email profile`. Le service doit envoyer `preferred_username` et `email_verified`, et `groups` si `GROUPE_ACCES` est rempli.

Vérifie que le serveur joint le service (200 attendu) :

```sh
docker compose exec cairn node -e "fetch(process.env.OIDC_ISSUER + '.well-known/openid-configuration').then((r) => console.log(r.status))"
```

Puis, en navigation privée avec un vrai compte : se connecter, recharger, se déconnecter ici, se déconnecter depuis un autre site relié, changer de pseudo dans le service.

Écarts voulus avec une appli ordinaire :

- **Ni e-mail, ni photo de profil** : Cairn garde seulement l'identifiant et le pseudo. Donc pas de bouton « Changer ma photo » ni de route `actualiser`.
- **Reconnexion sans clic seulement sur un navigateur déjà connecté une fois** : le compte est facultatif, on n'envoie personne vers le service sans raison.
- **`Referrer-Policy: strict-origin-when-cross-origin`** : OpenStreetMap exige de savoir quel site affiche ses cartes. Il voit le nom du site, jamais la page.
- **Pas d'administrateur dans l'appli** : tout se fait avec `gerer.mjs`, sur la machine.

Ne change pas de façon de se connecter après l'ouverture : les comptes d'un mode ne s'ouvrent pas dans l'autre.

## Réglages importants

| Réglage | Rôle |
| --- | --- |
| `CAIRN_ORIGINE` | Adresse exacte de l'appli. Toute autre adresse est refusée. |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | Le service de comptes. |
| `SIGNAL_SECRET` | Secret du signal « compte modifié », 32 caractères ou plus. Vide : signal refusé. |
| `GROUPE_ACCES` | Groupe obligatoire. Vide : tout compte du service peut entrer. |
| `PROXY_IPS` | Machines qui ont le droit de joindre Cairn. Inutile si le port reste sur `127.0.0.1`. Sinon, remplis-le : le journal « machine refusée » donne l'adresse vue par Cairn. Derrière Docker, ce peut être la passerelle `172.x.x.1`, la même pour tout le monde : le filtre ne filtre alors plus rien. |
| `CAIRN_CONTACT` | À qui écrire pour ses données. Affiché dans l'appli. |
| `CAIRN_INVITATION` | Mode mot de passe : code demandé à l'inscription. Vide : inscriptions fermées. |
| `CAIRN_ENTETE_IP` | En-tête qui contient la vraie adresse du visiteur. **À remplir derrière un proxy**, sinon tout le monde partage les mêmes limites d'essais. À laisser vide si quelqu'un peut joindre Cairn sans passer par le proxy, car il pourrait alors le falsifier. Si l'en-tête contient une liste, seule la dernière adresse compte. |
| `CAIRN_PLACE_MO` | Place maximale de la base (5 000 Mo par défaut), pour ne pas remplir le disque. |
| `CAIRN_VERIFIER_FUITES` | `non` pour ne pas vérifier les mots de passe auprès de Have I Been Pwned (seuls 5 caractères d'une empreinte sont envoyés). |

Avec nginx : `client_max_body_size 7m;` (6 Mo pour une sauvegarde fermée), `proxy_set_header Host $host;`, `proxy_set_header X-Real-IP $remote_addr;`. Avec Cloudflare : pas de règle « Cache Everything » sur `/api/`.

## Au quotidien

```sh
docker compose exec cairn node serveur/gerer.mjs comptes
docker compose exec cairn node serveur/gerer.mjs bloquer PSEUDO        # dehors tout de suite et plus rien de lui n’est montré, sans rien effacer
docker compose exec cairn node serveur/gerer.mjs debloquer PSEUDO
docker compose exec cairn node serveur/gerer.mjs code-secours PSEUDO   # mode mot de passe seulement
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

**L'APK Android** : pour que le site propose de l'installer, pose à côté de la base l'APK faite pour ton adresse (le propriétaire de l'appli te la donne ; elle n'est pas dans le dépôt).

```sh
docker compose exec -T cairn sh -c 'cat > /donnees/Cairn.apk' < Cairn-1.5.apk
docker compose restart cairn
```

Une seule fois : les APK installées se mettent ensuite à jour seules. Sans ce fichier, le site explique l'installation par le navigateur. Pour vérifier : `/apk/Cairn-installer.apk` doit télécharger un fichier.

**Mise à jour** : `git pull`, puis `docker compose build --pull && docker compose up -d`. Les nouvelles tables se créent toutes seules au démarrage, sans toucher aux anciennes. L'appli et l'APK des gens se mettent ensuite à jour seules. À refaire environ une fois par mois, même sans nouveauté, pour les correctifs de Node. Regarde aussi `npm audit`.

## Ce qui est protégé, et comment

Avec un compte partagé :

- Code + PKCE S256 + `state` + `nonce`, valables 10 minutes et une seule fois. Jeton vérifié : signature RS256, émetteur, destinataire, date, nonce. Le profil doit parler de la même personne.
- Compte retrouvé par son identifiant, jamais par l'e-mail ou le pseudo. E-mail vérifié obligatoire. Aucun jeton n'est gardé.
- Cookies `__Host-`, `HttpOnly`, `Secure`, `SameSite=Lax`. Session de 14 jours au plus, nouvelle à chaque connexion, seule son empreinte est dans la base.
- Se déconnecter ferme tous les appareils. Une déconnexion faite ailleurs aussi, avec un jeton signé qui ne sert qu'une fois, même après un redémarrage.
- Page de retour limitée à l'appli. Service en panne : l'appli s'ouvre quand même.

Dans les deux cas, ou avec un mot de passe :

- Mots de passe : argon2id (32 Mio, 3 passes). Codes de secours et connexions : seule leur empreinte est gardée.
- Connexion par mot de passe : cookie `__Host-`, `HttpOnly`, `Secure`, `SameSite=Strict`, fermée après 30 jours sans visite et 180 jours au plus.
- Une action doit venir de l'appli (`Origin`, `Sec-Fetch-Site`, JSON obligatoire). Chaque publication et chaque photo n'est lisible que par son auteur et ses amis acceptés.
- Photos : reconstruites sans les infos cachées, 4 par publication, 150 Mo par compte. L'accès est revérifié à chaque affichage.
- Sauvegardes automatiques : fermées sur le téléphone avant l'envoi (AES-256-GCM, clé tirée d'un mot de passe que le serveur ne reçoit jamais). 3 par compte, 6 Mo au plus chacune, soit 18 Mo. Une sauvegarde en clair est refusée.
- Réponses et propositions : visibles seulement entre amis acceptés, mots choisis dans une liste fixe.
- Un changement de mot de passe ferme toutes les autres connexions, même celles qui étaient en train de s'ouvrir.
- Stats partagées : seulement le rang de chacune, pas la mesure.
- Dans Docker, Node tourne avec `--permission` : il ne peut lire que l'appli, écrire que la base, et lancer aucun autre programme.
- Mots de passe de 15 caractères ou plus, ni évidents, ni répétés, ni déjà fuités.
- Limites d'essais par adresse et par compte. Les compteurs des comptes sont à part : de fausses adresses ne peuvent pas les effacer. 100 mauvais codes d'invitation par heure au plus, toutes adresses confondues. Champs inconnus et chiffres impossibles refusés.

## Surveiller

```sh
docker compose logs --since 24h | grep -E 'limite atteinte|refusé|impossible|injoignable|erreur|place du serveur'
```

Beaucoup de lignes « limite atteinte » : quelqu'un essaie des mots de passe. En cas de piratage : arrête Cairn sans rien supprimer, garde une copie du volume et des journaux, puis change le code d'invitation.

## Données des gens

Pense-bête, pas un avis juridique. La personne qui héberge est responsable des données : pseudos, photos, trajets publiés. N'invite que des gens que tu connais. En France, avant 15 ans, il faut aussi l'accord d'un parent. En cas de fuite, préviens les personnes, et la CNIL sous 72 h si la loi t'y oblige.

Le détail de ce qui a été attaqué et corrigé est dans `AUDIT.md`.

## Limites connues

- Quelqu'un peut inventer une séance crédible : seuls les chiffres impossibles sont refusés.
- Un ami peut faire une capture d'écran. Un trajet coupé cache l'adresse dans un carré d'environ 400 m, pas le quartier.
- Avec un rang de force et une charge publiée au développé couché, un ami peut estimer un poids à une dizaine de kilos près, pas le connaître.
- Compte partagé : un droit retiré ou un pseudo changé est pris en compte à la prochaine ouverture de l'appli, pas sur un écran déjà ouvert. Pour couper quelqu'un tout de suite : `gerer.mjs bloquer`.
- Mode mot de passe : quelqu'un qui connaît un pseudo peut bloquer ses nouvelles connexions pendant une heure en se trompant exprès. Les appareils déjà connectés ne sont pas touchés.
- La personne qui héberge peut lire les publications et les photos : elles ne sont pas chiffrées dans la base.
- Les limites d'essais repartent de zéro au redémarrage.
- Le journal du serveur contient l'adresse IP des connexions refusées.
