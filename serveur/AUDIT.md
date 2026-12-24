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

## Attaqué sans succès

Accès sans compte ou au compte d'un autre, demande d'ami non acceptée, personne bloquée, injection SQL, code caché dans les titres, textes et pseudos, action lancée depuis un autre site, fichiers hors de l'appli, photos piégées (3 000 variantes), JSON piégé de 4 Mo, envois de 500 Mo, connexions très lentes, 60 connexions en même temps, 20 j'aime en même temps, requêtes HTTP ambiguës.

## Pas testé

- Les outils de scan automatiques (gitleaks, trivy, ZAP) : pas installés sur ce PC.
- L'image Docker, le Raspberry Pi, le proxy ou le tunnel réel, un iPhone ou un Android réel.
- Une attaque massive depuis des milliers d'adresses : c'est le rôle du tunnel ou du proxy.

Les limites connues sont à la fin de `INSTALLER.md`.
