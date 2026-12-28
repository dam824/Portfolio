# Déployer le portfolio sur un NAS ARM64

## Récupération manuelle de l’image par le propriétaire

**Mode par défaut** — Un push sur une branche de travail ne publie rien. Les PR vers `main` lancent seulement les contrôles. Après un push ou une fusion sur `main`, attendre le succès du job **Publier sur GHCR**. L’image ARM64 testée est alors disponible sous `ghcr.io/dam824/portfolio:latest` et `ghcr.io/dam824/portfolio:<sha-complet>`. Le résumé du job donne aussi son digest exact. Le propriétaire choisit le moment de sa récupération sur le NAS.

Ce mode ne nécessite ni SSH, ni agent, ni secret GitHub supplémentaire. Laisser la variable `NAS_CD_ENABLED` absente. La section sur l’agent est facultative.

**Avant de recréer un conteneur** — Les PDF envoyés depuis le BO, les statistiques et les textes sont dans `/data/cv`. Sans stockage persistant, ils disparaissent à la recréation du conteneur. Sauvegarder d’abord les données de l’ancienne instance et les conserver dans le stockage utilisé par la nouvelle. Un montage vide masque les fichiers déjà présents. Le processus doit pouvoir écrire avec l’UID et le GID 1001. Conserver les fichiers d’environnement séparés, le tunnel HTTP/2 et sa dépendance réseau envers le conteneur du site.

## Option de déploiement automatique

Le NAS ne change automatiquement que si le propriétaire installe et planifie l’agent local **et** active `NAS_CD_ENABLED`. Ne jamais activer le déploiement sans avoir validé l’isolation du réseau et la sauvegarde des données.

## Architecture

```text
PR → tests GitHub hébergés → revue → merge sur main
                                      ↓
                          tests + image Linux ARM64
                                      ↓
                           GHCR (SHA et latest)
                                      ↓
                    demande signée dans GitHub Deployments
                                      ↑ lecture HTTPS sortante
                 agent local fixe → Docker Compose local
                                      ↓
             portfolio + cloudflared dans le même réseau
                                      ↓ HTTP/2 sortant
                    Cloudflare → https://damiendagory.fr
```

Le [workflow](../.github/workflows/docker.yml) conserve GHCR et cible directement un [runner ARM64 hébergé par GitHub](https://docs.github.com/en/actions/reference/runners/github-hosted-runners). L’agent Python local utilise la bibliothèque standard et les commandes Docker du NAS. Il consulte le dernier [déploiement GitHub](https://docs.github.com/en/rest/deployments/deployments) toutes les 150 secondes, sans jeton. Le dépôt et l’image doivent rester lisibles publiquement. Une indisponibilité de GitHub avant bascule laisse le site en place.

| Option | Conséquence pour cette installation |
| --- | --- |
| Runner Actions sur le NAS | Un workflow pourrait y exécuter des commandes. Risque trop large pour un NAS partagé. |
| SSH via Tailscale | Possible sans redirection de port, mais ajoute une identité réseau et un accès distant à gérer pour le runner. |
| Mise à jour périodique de latest | Le tag seul n’identifie pas la version validée et ne garantit pas la recréation du tunnel. |
| Agent local retenu | Connexions sortantes uniquement. Aucune clé de connexion au NAS dans GitHub. Code et modèle Compose installés manuellement, indépendants de l’image. |

Le [tunnel Cloudflare](https://developers.cloudflare.com/tunnel/get-started/) conserve son jeton local, le protocole HTTP/2 et son origine actuelle. Le port 3000 reste lié uniquement à l’adresse LAN relevée sur le conteneur. Aucune redirection sur la box, aucune modification du DNS, de Cloudflare, du pare-feu, de l’administration du NAS ou d’autres projets.

## Sécurité à valider avant installation

- L’accès à [Docker local](https://docs.docker.com/engine/security/) équivaut potentiellement à root. Seul l’agent installé localement l’utilise. Aucun montage du socket dans une application, aucune API Docker TCP et aucun runner sur le NAS. Relire le paquet avant de l’exécuter avec sudo. Conserver son dossier hors de tout partage accessible en écriture. Ne jamais synchroniser ce dossier par git pull.
- L’application tourne avec l’UID et le GID 1001, sans capacités Linux ni élévation de privilèges, avec limites de ressources et racine en lecture seule. Seul le dossier dédié à `/data/cv` est persistant et modifiable. L’image du tunnel reste celle installée localement. Les deux fichiers d’environnement d’origine sont référencés séparément. Vérifier qu’ils ne contiennent que les secrets du service concerné.
- **Risque résiduel** — Une image compromise peut lire les données et les secrets du portfolio, et joindre les services accessibles depuis son réseau. Le réseau partagé avec le tunnel a besoin de sorties Internet. Les restrictions Docker seules ne garantissent pas le blocage des accès au LAN, à l’hôte, à UGOS ou aux autres applications. Avant activation, vérifier l’existence d’une isolation réseau qui refuse ces accès, y compris via la passerelle Docker et IPv6. Si elle manque, laisser la CD désactivée. Préférer une VM ou un hôte dédié sur un segment isolé avec sorties limitées aux services requis. Une modification réseau du NAS demande une validation distincte. Ne pas exposer Docker, SSH ou UGOS.
- Protéger `main` par PR et contrôle obligatoire **Tests et image ARM64**, bloquer les push directs et forcés. Examiner en particulier les changements de workflow, de dépendances, de Dockerfile et de l’agent. Restreindre l’environnement GitHub **production** à `main`. Les [actions sont épinglées par SHA](https://docs.github.com/en/actions/reference/security/secure-use). Une clé de signature compromise reste dangereuse, d’où les contrôles de branche, les empreintes exactes et l’isolation du réseau.
- Conserver une sauvegarde cohérente hors du projet avant la migration. Ne pas utiliser l’interface de redéploiement du projet d’origine en parallèle. Le Compose d’origine avec `latest` ne connaît pas le nouveau stockage.
- Les journaux du workflow et de l’agent excluent les secrets. Ne jamais publier les sorties brutes de Docker inspect, Compose config, des variables d’environnement ou des logs applicatifs.

## Ce qui est testé et publié

1. **GitHub Actions, PR et main** — Node 22, `npm ci`, audit npm à partir du niveau high, ESLint, tests Node et Python, validation du Compose avec fichiers vides, puis `npm run build` dans le Dockerfile Next.js standalone. Ce projet JavaScript ne dispose pas de configuration TypeScript. Le test démarre un conteneur jetable sans clé Resend. Il vérifie santé, version, utilisateur, routes, connexion, refus d’accès, écriture de PDF, textes, statistiques et persistance après redémarrage.
2. **GitHub Actions, push sur main uniquement** — Le job de publication charge l’archive de l’image testée, conservée un jour. Il vérifie la tête de branche et publie `ghcr.io/dam824/portfolio:<sha-complet>` et `:latest` avec le même digest. Le workflow refuse de réaffecter un SHA à une image différente. Le droit d’écriture sur le registre doit rester restreint, car un tag reste modifiable par un autre administrateur. Le NAS tire uniquement `ghcr.io/dam824/portfolio@sha256:…`.
3. **GitHub Actions, après activation** — Le job production signe la révision, le digest, l’identifiant du run, sa tentative et l’heure avec une clé Ed25519 dédiée. Il crée une demande dans le canal `portfolio-nas` et attend jusqu’à 15 minutes. Permissions minimales par job, aucun secret NAS. Les PR ont seulement accès en lecture au code. Les publications et déploiements sur main sont sérialisés. Un push dépassé peut être ignoré au profit du plus récent.
4. **NAS** — L’agent vérifie la signature avec la clé publique, l’âge maximal de dix minutes, la date d’installation, la progression des tentatives et la tête de main. Un verrou exclut les exécutions concurrentes. Après téléchargement, il vérifie architecture, révision OCI et absence de volumes déclarés dans l’image, puis contrôle à nouveau la demande. Les commandes et les chemins proviennent du paquet local.
5. **NAS** — En raison de [la dépendance réseau de Compose](https://docs.docker.com/compose/how-tos/startup-order/), l’agent retire d’abord le conteneur du tunnel, recrée le site, puis recrée le tunnel. Une brève interruption est attendue. Il contrôle l’identifiant du nouveau réseau partagé, les deux images et processus, le healthcheck Docker et les réponses publiques de `/`, `/cv` et `/api/version`. La réponse de version doit contenir le SHA et l’identifiant de déploiement attendus. La version d’origine sans cet endpoint est contrôlée par sa santé locale et l’accueil.
6. **NAS et GitHub** — En cas d’échec local pendant la bascule ou les vérifications, l’agent tente de remettre l’image précédente avec son tunnel. Un journal transactionnel permet la reprise après interruption. GitHub demande trois vérifications publiques consécutives à 20 secondes d’intervalle. Une panne visible uniquement depuis GitHub fait échouer le job et appelle un diagnostic. GitHub ne dispose d’aucun accès pour forcer un rollback distant.

## 1. Inspection initiale sans changement de production

**NAS, terminal local ou SSH temporaire depuis le LAN** — Relever le dossier réel. Ne pas supposer que le dossier proposé dans UGOS contient le fichier Compose.

```sh
docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' portfolio
docker inspect -f '{{index .Config.Labels "com.docker.compose.project.config_files"}}' portfolio
docker inspect -f '{{range .Mounts}}{{println .Type .Destination}}{{end}}' portfolio
docker compose version
/usr/bin/python3 --version
ssh -V
command -v systemctl
```

Prérequis de ce paquet pour le NAS Linux ARM64, Python système 3.9 ou supérieur, Docker local sur le socket standard, plugin Compose v2 récent ou v5, OpenSSH avec `ssh-keygen -Y verify`, horloge synchronisée et HTTPS sortant vers GitHub, GHCR et le domaine public. Vérifier que `/opt` est persistant, que le système de fichiers accepte UID 1001 et SQLite, que l’espace est suffisant pour les images et les données, et que la gestion de services choisie est supportée après redémarrage et mise à jour d’UGOS.

Le paquet vise exactement les deux services `portfolio` et `cloudflared` fournis. En présence de volumes, d’un répertoire CV personnalisé, d’un projet différent ou de données ailleurs que dans `/data/cv`, arrêter ici. Inventorier et conserver le montage exact, son mode et ses permissions dans une adaptation revue du modèle et du contrôle de migration. Ne pas supprimer le volume pour contourner ce contrôle.

## 2. Secrets et paquet

**Mac, à la racine du dépôt revu** — Créer une clé réservée à la signature. Garder la clé privée sur le Mac dans un emplacement protégé, en dehors du dépôt. Ne jamais ajouter cette clé à authorized_keys. La commande de copie place le secret dans le presse-papiers sans l’imprimer.

```sh
umask 077
mkdir -p "$HOME/.portfolio-cd"
ssh-keygen -t ed25519 -N '' -C portfolio-releases -f "$HOME/.portfolio-cd/signer"
pbcopy < "$HOME/.portfolio-cd/signer"
```

**GitHub, Settings → Environments → production** — Autoriser seulement la branche `main`. Ajouter le secret d’environnement `NAS_RELEASE_SIGNING_KEY` avec tout le texte de la clé privée. Aucun mot de passe, jeton du tunnel, fichier env, adresse du NAS ou accès SSH à fournir à GitHub. Le jeton GitHub du workflow est automatique. Le canal `portfolio-nas` contient des métadonnées publiques signées.

**Mac** — Vider ensuite le presse-papiers. Utiliser le paquet fourni ou le reconstruire depuis le commit vérifié avec ces commandes.

```sh
printf '' | pbcopy
git archive --format=tar.gz -o "$HOME/.portfolio-cd/portfolio-nas.tar.gz" HEAD -- \
  deploy/agent.py deploy/release.py deploy/runtime.py deploy/compose.yaml deploy/install.sh \
  deploy/portfolio-cd.service deploy/portfolio-cd.timer docs/DEPLOYMENT.md
shasum -a 256 "$HOME/.portfolio-cd/portfolio-nas.tar.gz"
```

**Mac, backoffice** — Lancer `npm run admin:hash` dans le projet pour générer une empreinte scrypt d’un mot de passe unique de 24 caractères ou plus, saisi sans affichage. Conserver le mot de passe dans le gestionnaire de mots de passe. Ne pas copier le hash dans le formulaire de connexion.

**NAS, éditeur sécurisé** — Dans le fichier existant `app/.env.local`, ajouter la ligne `CV_ADMIN_PASSWORD_HASH=…` obtenue et `ADMIN_ORIGINS=https://damiendagory.fr,https://www.damiendagory.fr`. L’empreinte est prioritaire. Retirer l’ancien secret brut après validation de la migration, en conservant une sauvegarde privée si l’ancienne image doit servir. Préserver les autres variables et ne pas changer `cloudflare.env`. La session du BO impose HTTPS, cookie HttpOnly et Secure, contrôle d’origine, expiration après 30 minutes d’inactivité ou 8 heures au total. Le mode démo et l’approbation par terminal sont limités au développement. Protection complémentaire facultative via [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/) pour `/admin` et `/admin/*` sur chaque nom public. Tester tous les alias avant d’en dépendre. Les CV et leurs API publiques doivent rester accessibles aux recruteurs.

## 3. Installation locale après validation

**Mac → NAS via UGOS** — Transférer uniquement l’archive et `signer.pub` dans un dossier de transfert privé. La clé privée ne quitte jamais le Mac vers le NAS.

**NAS, dans ce dossier** — Comparer la somme avec celle du Mac avant extraction. Examiner les fichiers extraits. Le contrôle `check` lit les métadonnées des deux services sans changer Docker.

```sh
sha256sum portfolio-nas.tar.gz
tar -xzf portfolio-nas.tar.gz
sudo /usr/bin/python3 -EsB deploy/agent.py check
```

**NAS, après validation du risque Docker et de l’isolation** — Remplacer le chemin par celui confirmé ci-dessus. L’installation copie les fichiers dans `/opt/portfolio-cd` protégé, crée deux alias locaux pour les images en cours et enregistre l’état initial. Elle ne démarre aucun service et ne recrée aucun conteneur.

```sh
sudo sh deploy/install.sh "/chemin/confirme/du/projet" "$PWD/signer.pub"
sudo /usr/bin/python3 -EsB /opt/portfolio-cd/agent.py status
```

**NAS, activation volontaire avec systemd uniquement si pris en charge** — Vérifier que la variable GitHub reste absente. La commande suivante autorise durablement le contrôle local de Docker. En l’absence de systemd compatible, employer à la place une tâche planifiée locale persistante avec les mêmes droits exécutant `/usr/bin/python3 -EsB /opt/portfolio-cd/agent.py poll` toutes les trois minutes. Choisir un seul planificateur. Désactiver SSH après la configuration.

```sh
sudo install -m 0644 /opt/portfolio-cd/portfolio-cd.service /etc/systemd/system/
sudo install -m 0644 /opt/portfolio-cd/portfolio-cd.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now portfolio-cd.timer
sudo systemctl list-timers portfolio-cd.timer
```

**GitHub, Settings → Secrets and variables → Actions → Variables du dépôt** — Définir `NAS_CD_ENABLED` à `true` seulement quand l’agent est prêt. Ce paramètre doit être une variable de dépôt, pas un secret ou une variable d’environnement du job. Le prochain push validé sur main déclenchera le premier déploiement. L’activation seule ne rejoue pas un ancien commit.

## 4. Première mise en ligne et routine

**NAS** — Lors de la première bascule, l’agent arrête le tunnel et l’application avant de copier les données existantes dans `/opt/portfolio-cd/data`. Seuls les deux PDF, le texte JSON et les fichiers SQLite attendus sont acceptés, sans liens, avec limites de taille. En cas d’échec de copie il relance les originaux. Les versions suivantes conservent le même dossier. Sauvegarder ce dossier de manière cohérente avec SQLite ainsi que les deux fichiers d’environnement et l’état local. Un rollback d’image ne restaure pas le contenu du disque. Maintenir les formats compatibles avec la version précédente.

**Mac, navigateur** — Créer une branche, pousser, ouvrir une PR, contrôler le résultat puis fusionner après revue. Suivre Actions et le déploiement GitHub. Vérifier le domaine, la connexion au BO et les deux liens CV déjà publiés. Le CV WordPress sera disponible après son premier upload dans Documents. Un changement de CV ou de texte via le BO ne nécessite aucun déploiement.

**Mac, terminal** — Vérifications HTTP sans authentification.

```sh
curl -fsS https://damiendagory.fr/api/version
curl -fsS -o /dev/null -w '%{http_code}\n' https://damiendagory.fr/
curl -fsS -o /dev/null -w '%{http_code}\n' https://damiendagory.fr/cv
```

## 5. Retour arrière et diagnostic

**GitHub** — Supprimer `NAS_CD_ENABLED` pour empêcher les prochaines demandes. Une demande déjà signée reste valable dix minutes. Suspendre aussi le planificateur local en cas d’incident et laisser finir une bascule déjà en cours.

**NAS, systemd** — Vérifier l’état et le journal. Si le service est actif, attendre sa fin. Pour une tâche planifiée UGOS, la suspendre à la place du timer.

```sh
sudo systemctl disable --now portfolio-cd.timer
sudo systemctl status portfolio-cd.service
sudo journalctl -u portfolio-cd.service -n 60 --no-pager
sudo /usr/bin/python3 -EsB /opt/portfolio-cd/agent.py status
docker inspect -f '{{.Name}} {{.State.Running}} {{.Image}}' portfolio portfolio-cloudflared
docker inspect -f '{{.State.Health.Status}}' portfolio
docker inspect -f '{{.HostConfig.NetworkMode}}' portfolio-cloudflared
```

**NAS, retour manuel à la version précédente après une bascule réussie** — L’agent conserve l’image précédente localement, utilise le même stockage et recrée le tunnel. Ne pas purger les images hors usage sans avoir vérifié cet historique.

```sh
sudo /usr/bin/python3 -EsB /opt/portfolio-cd/agent.py rollback
```

**NAS, reprise uniquement si pending est bloqué** — Après correction de la cause, relancer la restauration de la dernière image validée. Un verrou actif empêche une deuxième intervention. Ne jamais éditer le fichier d’état à la main.

```sh
sudo /usr/bin/python3 -EsB /opt/portfolio-cd/agent.py recover
```

| Symptôme | Vérification locale |
| --- | --- |
| Publication seule | Vérifier la variable de dépôt, les protections de production et le statut des jobs. Relancer seulement le job de déploiement échoué si le SHA est toujours en tête, ou passer par une nouvelle PR. |
| Demande sans effet | Vérifier l’horloge, le timer, le réseau sortant, les limites de l’API publique, la correspondance des clés et l’état local. Une demande trop ancienne, déjà consommée ou dépassée est ignorée. |
| Erreur Docker ou Compose | Contrôler la présence du plugin système, les images locales, l’espace, les droits UID 1001, le port LAN, les deux noms de services, l’état de santé et les chemins des fichiers. |
| HTTP 502 ou ancienne version | Vérifier le namespace partagé, la connectivité HTTP/2 sortante, la configuration d’origine du tunnel et l’absence de cache forcé sur les routes dynamiques. Un incident Cloudflare peut affecter les deux versions. |
| Accès BO refusé | Vérifier HTTPS, le domaine autorisé, la présence du hash dans le bon fichier, l’état de la limitation de débit et l’utilisation du mot de passe d’origine. Un redémarrage invalide les sessions. |

**Maintenance NAS et GitHub** — Pour changer de clé, suspendre les deux côtés, remplacer le secret et la clé publique locale, vérifier leur correspondance puis réactiver. Pour mettre à jour le modèle, l’agent ou l’image du tunnel, prévoir une revue et une intervention locale distinctes. Ne jamais remplacer en bloc le dossier d’installation contenant les données et l’état. Le paquet n’effectue aucune mise à jour automatique de son propre code.
