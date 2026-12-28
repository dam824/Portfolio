# Portfolio de Damien Dagory

Next.js 16, Node 22.13+ et un processus serveur. Utiliser un disque persistant pour les documents, les textes et SQLite.

## Prévisualisation locale

1. Installer les dépendances avec `npm ci`.
2. Créer `.env.local` en utilisant `.env.example`. Choisir un mot de passe réservé au développement pour `CV_ADMIN_PASSWORD` (au moins 24 caractères). Les clés Resend sont uniquement utiles à l’envoi des messages.
3. Démarrer avec `npm run dev -- --hostname 127.0.0.1 --port 3210`.

| URL locale | Fonction |
| --- | --- |
| [Administration](http://127.0.0.1:3210/admin) | Données réelles de cette instance |
| [Démonstration](http://127.0.0.1:3210/admin?demo=1) | Aperçu sans connexion en développement. Statistiques fictives et prévisualisation des textes et PDF sans publication. |
| [Documents](http://127.0.0.1:3210/admin/documents) | Prévisualiser, publier et copier un lien par CV |
| [Site](http://127.0.0.1:3210/admin/site) | Éditer les textes de l’accueil actuel et vérifier le rendu avant publication |
| [Proposition](http://127.0.0.1:3210/proposition) | Refonte indépendante, masquée en production sauf si PREVIEW_REDESIGN=1 |

Pour te connecter au back-office local sans recopier le mot de passe, ouvre Administration et choisis **Connexion via le terminal**. Exécute la commande affichée dans le dossier du projet sous deux minutes. Elle lit la valeur de `.env.local` et autorise uniquement la demande de cet onglet. N’exécute que la commande issue de ton propre onglet. Le raccourci est réservé à `next dev` sur `127.0.0.1:3210`. La production requiert toujours une connexion avec le mot de passe du serveur.

## Fonctionnement

- Les liens à transmettre sont `/cv` (alias `/cv/fullstack`) et `/cv/wordpress`. Le premier garde le PDF existant comme version initiale. WordPress reste indisponible jusqu’au premier envoi. Chaque mise à jour remplace le PDF du profil choisi. Toute personne disposant du lien peut consulter le document.
- Les PDF directs restent accessibles sur `/api/cv/fullstack`, `/CV/Damien.pdf` et `/api/cv/wordpress`. Leur ouverture ne déclenche pas de mesure. Le bouton de prévisualisation dans Documents utilise ces URL directes.
- L’onglet Stats regroupe les consultations par jour de Paris sur 7, 30 ou 90 jours avec comparaison à la période précédente et les 30 dernières ouvertures. Actualisation automatique toutes les 30 secondes lorsque l’onglet est visible.
- Une ouverture correspond à l’affichage de la première page dans un onglet visible. La durée est une estimation plafonnée à 30 minutes. Les mises à jour sont cumulatives toutes les 15 secondes et lors du masquage de l’onglet. Une coupure peut faire perdre les dernières secondes. Une visite prend en compte au maximum un clic sur Télécharger. Les lectures hors ligne, l’identité et le nombre de visiteurs uniques ne sont pas mesurés.
- La mesure requiert JavaScript et respecte DNT et GPC. Un identifiant aléatoire signé est créé pour chaque chargement de la visionneuse. Les consultations enregistrées dans SQLite ne contiennent ni adresse IP, ni nom, ni adresse e-mail. Les entrées de plus de 180 jours sont supprimées lors du prochain accès. Les journaux du proxy et les sauvegardes sont indépendants.
- La session administrateur expire après 30 minutes sans interaction, huit heures au maximum, ou au redémarrage du serveur. L’ancien lien `/admin/cv` redirige vers Documents. L’ancienne authentification par mot de passe transmis à chaque upload est remplacée par une session HTTP.
- Les fichiers du serveur restent dans `CV_DIR` (par défaut `.cv-data` en local, `/data/cv` dans Docker). Prévoir des sauvegardes cohérentes du répertoire, y compris les fichiers SQLite. Le mode de stockage et les sessions en mémoire sont prévus pour une seule instance.

## Vérification et publication de l’image

`npm run lint`, `node --test tests/*.test.mjs`, puis `npm run build`. Le test `tests/smoke-admin.mjs` écrit des données et se lance uniquement contre le conteneur jetable de la CI.

Les PR vérifient le code et l’image ARM64 sur GitHub. Après un push ou une fusion sur `main`, le workflow publie l’image testée sur GHCR avec les tags `latest` et le SHA complet du commit. Un push sur une branche de travail ne publie aucune image.

**Mode manuel par défaut** — Récupérer `ghcr.io/dam824/portfolio:latest` depuis le gestionnaire Docker habituel. Aucun agent à installer ni secret GitHub à ajouter pour ce mode. Avant de recréer le conteneur, conserver le contenu de `/data/cv` et prévoir son stockage persistant pour les PDF, les textes et les statistiques.

[Guide de déploiement sur le NAS](docs/DEPLOYMENT.md) · [Workflow GitHub Actions](.github/workflows/docker.yml)
