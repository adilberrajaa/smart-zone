# Collaborer sur Smart Zone

> Retour au [README](./README.md).

Bienvenue dans le projet ! Ce guide est là pour qu'une personne qui arrive puisse lancer le projet, comprendre qui fait quoi, tester chaque morceau séparément et proposer des changements sans tout casser.

On n'est pas une grosse équipe et le projet est encore en cours. Donc si quelque chose ne marche pas du premier coup, regarde d'abord la section « Erreurs fréquentes » à la fin : on a déjà galéré sur pas mal de ces trucs.

---

## 1. Ce qu'il te faut

### Obligatoire

- **Git** pour récupérer le code.
- **Docker Engine** et **Docker Compose v2** (la commande `docker compose`, avec un espace).
- Un éditeur de code (VS Code, Zed, ce que tu veux).
- Un navigateur récent.

Pour vérifier que tout est installé :

```bash
git --version
docker --version
docker compose version
```

### Optionnel, mais pratique

- **Python 3.10+** si tu veux lancer le simulateur d'objets sans Docker.
- **Les clients Mosquitto** (`mosquitto_sub`, `mosquitto_pub`) si tu veux tester MQTT depuis ta machine :

```bash
# Debian / Ubuntu
sudo apt install mosquitto-clients

# macOS
brew install mosquitto
```

Pas besoin d'installer Node.js : Node-RED tourne dans son propre conteneur.

### Les ports à laisser libres

| Port | Service |
| :--- | :--- |
| `8080` | Dashboard web |
| `1880` | Node-RED |
| `1883` | Broker MQTT |

Si un de ces ports est déjà utilisé, Docker va râler au démarrage. La solution est plus bas.

---

## 2. Récupérer le projet

### Si tu fais partie de l'équipe

```bash
git clone git@github.com:adilberrajaa/projet-cloud.git
cd projet-cloud
```

### Si tu viens de l'extérieur

Fais d'abord un **fork** du dépôt sur GitHub, puis clone ton fork :

```bash
git clone git@github.com:<ton-pseudo>/projet-cloud.git
cd projet-cloud
git remote add upstream git@github.com:adilberrajaa/projet-cloud.git
```

Comme ça, tu peux travailler sur ton fork et proposer une pull request vers le dépôt principal.

### Créer une branche

On évite de pousser directement sur `main`. Crée une branche avec un nom clair :

```bash
git checkout -b feat/ma-fonctionnalite
# ou
git checkout -b fix/bouton-chauffage
# ou
git checkout -b docs/guide-collaboration
```

---

## 3. Comment le projet est organisé

```
projet-cloud/
├── devices/              # Simulateur Python des objets connectés
│   ├── Dockerfile
│   ├── requirements.txt
│   └── simulation.py
├── mosquitto/
│   └── config/
│       └── mosquitto.conf
├── web/                  # Dashboard (HTML/CSS/JS, servi par nginx)
│   ├── Dockerfile
│   ├── index.html
│   ├── app.js
│   ├── style.css
│   └── styles/
├── data/
│   ├── migrations/
│   │   └── 01__tablecreation.sql
│   └── smartzone.db
├── docs/                 # Plan, vidéo et aperçu GIF
├── docker-compose.yaml
└── README.md
```

Petite précision : le dossier `node-red/` n'existe pas encore dans le dépôt. Docker le crée au premier lancement, mais il sera vide. Les flows sont à recréer ou à importer (voir la partie Node-RED plus bas).

---

## 4. Tout lancer avec Docker

C'est la méthode la plus simple pour voir le projet tourner.

### Variables d'environnement (optionnel)

Par défaut, le service `devices` utilise `MQTT_broker=broker` et `MQTT_PORT=1883`, donc tu n'as rien à configurer pour démarrer.

Si tu veux changer ces valeurs sans toucher au `docker-compose.yaml` :

```bash
cp .env.example .env
```

Puis modifie `.env`. Docker Compose lit automatiquement ce fichier à la racine du projet.

Deux précisions importantes :

- `MQTT_PORT` est le port **à l'intérieur** du réseau Docker. Ce n'est pas le port publié sur ta machine. Si `1883` est déjà pris sur ton host, change le mapping `1883:1883` ou libère le port (voir la section RabbitMQ plus bas), pas cette variable.
- `python devices/simulation.py` ne lit pas `.env` tout seul. En local, il faut exporter les variables ou les passer à la main :

```bash
export MQTT_broker=localhost
export MQTT_PORT=1883
python simulation.py
```

### Démarrage

```bash
docker compose up --build
```

Ou en arrière-plan :

```bash
docker compose up --build -d
```

La première fois, Docker construit les images `devices` et `web`, et télécharge Mosquitto et Node-RED. Ça peut prendre quelques minutes.

### Vérifier que les conteneurs tournent

```bash
docker compose ps
```

Tu dois voir quatre services :

| Service Compose | Nom du conteneur | Rôle |
| :--- | :--- | :--- |
| `node-red` | `smartzone_automation` | Logique et API |
| `broker` | `smartzone_broker` | Broker MQTT |
| `devices` | `smartzone_devices` | Objets virtuels |
| `web` | `smartzone_dashboard` | Dashboard |

### Ouvrir les interfaces

- Dashboard : http://localhost:8080
- Node-RED : http://localhost:1880
- Broker MQTT : `localhost:1883`

Au début, le dashboard peut afficher « En attente... » partout. C'est normal si les flows Node-RED ne sont pas encore en place : le simulateur publie bien en MQTT, mais personne ne pousse encore les messages vers le navigateur.

### Voir les logs

```bash
# Tous les services
docker compose logs -f

# Un seul service
docker compose logs -f devices
docker compose logs -f broker
docker compose logs -f node-red
docker compose logs -f web
```

### Tout arrêter

```bash
docker compose down
```

Pas besoin de `-v` ici : on n'utilise pas de volumes nommés. Les données de Node-RED restent dans `./node-red/data`.

### Petit problème de permissions

Sur Linux, Docker peut créer `node-red/data` avec le propriétaire `root`. Si tu n'arrives pas à écrire dedans :

```bash
sudo chown -R "$USER:$USER" node-red
```

---

## 5. Lancer chaque partie séparément

Travailler sur un seul service est souvent plus rapide que de relancer toute la stack. Voici comment faire, dossier par dossier.

### 5.1. Le broker Mosquitto — `mosquitto/`

Le broker est le point central : tout le monde passe par lui.

Son fichier de configuration est `mosquitto/config/mosquitto.conf` :

```conf
listen 1883
allow_anonymous true
```

`allow_anonymous true` veut dire que n'importe qui peut se connecter sans mot de passe. C'est volontaire pour le développement, **pas pour la production**.

Lancer seulement le broker :

```bash
docker compose up broker
```

Tester qu'il répond, dans un autre terminal :

```bash
# S'abonner à tous les topics Smart Zone
docker compose exec broker mosquitto_sub -t 'smartzone/#' -v
```

Publier un message à la main :

```bash
docker compose exec broker mosquitto_pub -t 'smartzone/lumiere/set' -m 'ON'
```

Si le simulateur tourne, tu dois voir la lumière passer à `ON` dans les logs et sur le dashboard.

### 5.2. Les objets virtuels — `devices/`

Le fichier important est `devices/simulation.py`. Il crée six objets :

| Objet | Type | Valeurs possibles |
| :--- | :--- | :--- |
| `temperature` | Capteur | nombre entre `-5` et `35` |
| `porte` | Capteur | `Ouverte` / `Fermée` |
| `mouvement` | Capteur | `Détecté` / `Non détecté` |
| `lumiere` | Actionneur | `ON` / `OFF` |
| `alarme` | Actionneur | `Activé` / `Désactivé` |
| `chauffage` | Actionneur | `ON` / `OFF` |

#### Avec Docker

```bash
docker compose up --build devices
```

Tu dois voir des lignes du genre :

```
[MQTT] Connexion réussie
[PUBLICATION] smartzone/temperature/state : {"device": "temperature", "value": 20.1}
```

#### En local, sans Docker

Il faut d'abord un broker accessible sur `localhost:1883` :

```bash
docker compose up broker
```

Puis, dans un autre terminal :

```bash
cd devices
python3 -m venv .venv
source .venv/bin/activate        # Windows : .venv\Scripts\activate
pip install -r requirements.txt

MQTT_broker=localhost MQTT_PORT=1883 python simulation.py
```

Attention au nom de la variable : c'est bien `MQTT_broker` avec un « b » minuscule, comme dans le code. Si tu utilises `MQTT_BROKER`, ça ne marchera pas.

#### Ce que fait le simulateur

- Il se connecte au broker et s'abonne à `smartzone/+/set`.
- Il publie l'état des six objets au démarrage.
- Toutes les 5 secondes, il fait évoluer la température, la porte et le mouvement.
- Quand le chauffage est `ON`, la température monte un peu plus vite.
- La porte change d'état toutes les 20 à 40 secondes.
- Le mouvement est détecté environ 20 % du temps.

Les capteurs ne sont pas commandables : seuls `lumiere`, `alarme` et `chauffage` acceptent des ordres `ON` / `OFF`.

### 5.3. Le dashboard — `web/`

Le dashboard est du HTML/CSS/JavaScript classique. Il n'y a **pas** de React, pas de build, pas de `npm install`. C'est nginx qui sert les fichiers dans le conteneur.

#### Avec Docker

```bash
docker compose up --build web
```

Puis ouvre http://localhost:8080.

#### En local

```bash
cd web
python3 -m http.server 8080
```

Puis ouvre http://localhost:8080.

Le rendu est le même, mais il faut quand même que Node-RED tourne sur `localhost:1880`, parce que `app.js` pointe vers cette adresse en dur :

```js
const socket = new WebSocket('ws://localhost:1880/ws/smarthome');
// ...
fetch('http://localhost:1880/api/commandes', { ... })
```

Si tu ouvres le dashboard depuis une autre machine que celle qui fait tourner Node-RED, remplace `localhost` par l'adresse IP de la machine, par exemple :

```js
const socket = new WebSocket(`ws://${location.hostname}:1880/ws/smarthome`);
```

#### Comment le dashboard fonctionne

- `index.html` contient les cartes et la fenêtre d'historique.
- `app.js` ouvre la connexion WebSocket, met à jour les cartes et envoie les commandes en REST.
- `style.css` importe les fichiers de `styles/` : `layout.css`, `cards.css`, `buttons.css` et `history.css`.

Pour ajouter une carte, il faut toucher trois endroits :

1. le HTML de la carte dans `index.html` ;
2. un `case` dans le `switch` de `socket.onmessage` dans `app.js` ;
3. éventuellement du CSS dans `web/styles/`.

Pour ajouter un bouton de commande, utilise la fonction existante :

```js
envoyerCommandeREST('lumiere', 'ON');
```

**Bug connu :** dans `app.js`, les écouteurs des boutons du chauffage sont imbriqués dans l'écouteur du bouton `OFF` de la lumière. Résultat : les boutons du chauffage ne répondent qu'après avoir cliqué sur `OFF` pour la lumière. C'est à corriger, et c'est une bonne première contribution si tu veux te lancer.

### 5.4. Node-RED — le dossier qui manque encore

Node-RED fait le lien entre MQTT, le dashboard et la base. C'est le morceau le plus « manuel » du projet.

Au premier `docker compose up`, Docker crée `node-red/data`, mais le dossier est vide. Il n'y a donc **aucun flow** au départ. Le dashboard restera muet tant que les flows ne sont pas en place.

#### Ouvrir Node-RED

Va sur http://localhost:1880.

#### Configurer le broker MQTT dans Node-RED

Dans Node-RED, ajoute un nœud `mqtt in` ou `mqtt out`, puis crée une configuration de broker avec :

- **Serveur :** `broker`
- **Port :** `1883`

Utilise bien `broker` et pas `localhost` : Node-RED est dans le même réseau Docker que Mosquitto. `localhost` désignerait le conteneur Node-RED lui-même.

#### Les flows à recréer

La vidéo montre trois onglets principaux. Voici le rôle de chacun.

**1. Télémétrie et base de données**

- Un nœud `mqtt in` sur `smartzone/+/state`, QoS 1.
- Un nœud `json` pour parser le message.
- Un nœud `websocket out` configuré sur le chemin `/ws/smarthome` pour pousser l'état au dashboard.
- Des nœuds SQLite pour mettre à jour `devices` et insérer dans `events`.

**2. API REST**

- Un nœud `http in` en `POST /api/commandes`.
- Une fonction qui vérifie le corps de la requête :

```json
{ "device": "lumiere", "action": "ON" }
```

- Un nœud `mqtt out` vers `smartzone/{{device}}/set`, avec `ON` ou `OFF` en payload.
- Un nœud `http response` pour renvoyer `200` si tout va bien, `400` sinon.

**3. Automatisation**

- Un nœud `mqtt in` sur les états qui nous intéressent.
- Une fonction avec les règles, par exemple : si la température descend sous 5 °C, allumer le chauffage.
- Un nœud `mqtt out` pour envoyer la commande.

Le sous-flow `web` visible dans la vidéo sert à regrouper la partie WebSocket. Tu peux très bien commencer sans lui et tout mettre dans l'onglet principal.

#### Installer le nœud SQLite

Si tu veux écrire dans la base depuis Node-RED :

1. Menu ☰ → **Manage palette** → **Install**.
2. Cherche `node-red-node-sqlite`.
3. Installe-le.

Il faut aussi que Node-RED puisse voir le fichier de base. Ajoute un volume dans `docker-compose.yaml` :

```yaml
node-red:
  image: nodered/node-red
  container_name: smartzone_automation
  volumes:
    - ./node-red/data:/data
    - ./data:/data/db
  # ...
```

Puis utilise `/data/db/smartzone.db` comme chemin de base dans le nœud SQLite.

#### Partager les flows

Quand tes flows fonctionnent, exporte-les :

1. Menu ☰ → **Export**.
2. Sélectionne **all flows**.
3. Télécharge le JSON.
4. Range-le dans `node-red/flows.json` et commit-le.

Comme ça, la prochaine personne n'a plus qu'à faire **Import** au lieu de tout recréer. Ne commit pas `flows_cred.json` : il peut contenir des identifiants.

### 5.5. La base de données — `data/`

Le schéma est dans `data/migrations/01__tablecreation.sql`. Il y a deux tables :

- `devices` : la dernière valeur connue de chaque objet ;
- `events` : l'historique des changements.

Pour regarder ce qu'il y a dans la base :

```bash
sqlite3 data/smartzone.db ".tables"
sqlite3 data/smartzone.db ".schema"
sqlite3 data/smartzone.db "SELECT * FROM devices;"
sqlite3 data/smartzone.db "SELECT * FROM events ORDER BY id DESC LIMIT 10;"
```

Si `sqlite3` n'est pas installé :

```bash
# Debian / Ubuntu
sudo apt install sqlite3

# macOS
brew install sqlite
```

Pour tester le schéma sur une base neuve, sans toucher à `smartzone.db` :

```bash
sqlite3 /tmp/smartzone-test.db < data/migrations/01__tablecreation.sql
sqlite3 /tmp/smartzone-test.db ".tables"
```

`data/smartzone.db` est déjà dans le dépôt. Fais une copie avant de bricoler dessus, ou travaille sur `/tmp`.

À noter : le branchement complet entre Node-RED et SQLite n'est pas encore terminé. Le schéma est là, mais l'écriture automatique reste à finir.

---

## 6. Le flux MQTT en détail

| Topic | Sens | Payload |
| :--- | :--- | :--- |
| `smartzone/temperature/state` | Objet → Node-RED | `{"device":"temperature","value":20.5}` |
| `smartzone/porte/state` | Objet → Node-RED | `{"device":"porte","value":"Fermée"}` |
| `smartzone/mouvement/state` | Objet → Node-RED | `{"device":"mouvement","value":"Non détecté"}` |
| `smartzone/lumiere/state` | Objet → Node-RED | `{"device":"lumiere","value":"ON"}` |
| `smartzone/alarme/state` | Objet → Node-RED | `{"device":"alarme","value":"Désactivé"}` |
| `smartzone/chauffage/state` | Objet → Node-RED | `{"device":"chauffage","value":"OFF"}` |
| `smartzone/<objet>/set` | Dashboard / Node-RED → Objet | `ON` ou `OFF` |

Les états sont publiés avec `retain=True` : quand un nouveau client se connecte, il reçoit tout de suite la dernière valeur connue. Pratique pour le dashboard.

Les commandes acceptent aussi un JSON :

```json
{ "action": "ON" }
```

Mais le plus simple reste d'envoyer directement `ON` ou `OFF`.

---

## 7. Tester rapidement que tout est branché

Un petit scénario de test, dans l'ordre :

```bash
# Terminal 1 : lancer la stack
docker compose up --build

# Terminal 2 : regarder ce qui circule en MQTT
docker compose exec broker mosquitto_sub -t 'smartzone/#' -v
```

Puis :

1. Ouvre http://localhost:8080.
2. Ouvre http://localhost:1880 et vérifie que les flows sont déployés.
3. Dans le terminal MQTT, tu dois voir les messages `state` arriver toutes les 5 secondes.
4. Clique sur `ON` pour la lumière dans le dashboard.
5. Tu dois voir un message sur `smartzone/lumiere/set`, puis un nouveau `smartzone/lumiere/state` avec `ON`.

Si les messages MQTT passent mais que le dashboard ne bouge pas, le problème est entre Node-RED et le navigateur (WebSocket, flow, chemin). Si le dashboard bouge mais que la lumière ne change pas, le problème est entre Node-RED et le simulateur (topic, payload, broker).

---

## 8. Workflow Git de l'équipe

On reste simple, mais on évite le chaos.

### Avant de commencer à travailler

```bash
git checkout main
git pull origin main
git checkout -b feat/ma-fonctionnalite
```

### Pendant le travail

Fais des commits petits et lisibles. Par exemple :

```bash
git add web/app.js
git commit -m "fix(web): sort les écouteurs du chauffage du bouton lumière"
```

Quelques préfixes qu'on utilise :

- `feat:` nouvelle fonctionnalité ;
- `fix:` correction de bug ;
- `docs:` documentation ;
- `refactor:` réorganisation sans changement de comportement ;
- `chore:` Docker, dépendances, outillage.

### Avant de pousser

```bash
git status
git diff
docker compose config
```

Relis tes changements. Vérifie que tu n'as pas ajouté un fichier bizarre ou un mot de passe.

### Pull request

1. Pousse ta branche :

```bash
git push -u origin feat/ma-fonctionnalite
```

2. Ouvre une pull request vers `main` sur GitHub.
3. Explique **ce que tu as changé**, **pourquoi**, et **comment tu as testé**.
4. Ajoute une capture d'écran si tu as touché au dashboard.
5. Demande une relecture à quelqu'un de l'équipe.

On merge après au moins une relecture. Si la PR est petite et claire, ça va vite.

### À ne pas commit

- `.env` et les secrets ;
- `node_modules/`, `.venv/`, `__pycache__/` ;
- `node-red/data/` en entier (exporte seulement `flows.json`) ;
- les bases de test créées à la volée ;
- les fichiers de config personnels de ton éditeur.

Le dépôt n'a pas encore de `.gitignore`. Si tu en ajoutes un, c'est une bonne contribution.

---

## 9. Erreurs fréquentes

### `services.devices.environement false schema`

Tu as une ancienne version du `docker-compose.yaml` avec une faute de frappe (`environement` au lieu de `environment`). Récupère la dernière version :

```bash
git pull origin main
```

### `failed to solve: failed to read dockerfile` ou erreur avec `image: ./devices`

Le compose utilisait `image:` au lieu de `build:`. C'est corrigé sur `main`. Même solution : `git pull origin main`.

### `Bind for 0.0.0.0:8080 failed: port is already allocated`

Un autre programme utilise le port. Trouve-le :

```bash
sudo lsof -i :8080
sudo lsof -i :1880
sudo lsof -i :1883
```

Soit tu arrêtes l'autre programme, soit tu changes le port côté gauche dans `docker-compose.yaml` (par exemple `8081:80`).

### `Bind for 0.0.0.0:1883 failed: port is already allocated`

Le port MQTT est déjà pris. Sur la machine qui a servi à écrire ce guide, c'était **RabbitMQ** : il tourne avec le plugin MQTT, et ce plugin écoute justement sur `1883`.

Pour vérifier :

```bash
ss -ltnp | grep 1883
ps -eo user,pid,comm | grep -i rabbit
cat /etc/rabbitmq/enabled_plugins
systemctl status rabbitmq --no-pager
```

Si tu vois `rabbitmq_mqtt`, c'est bien lui.

Trois solutions, selon ce que tu veux garder :

**1. Tu n'utilises pas RabbitMQ pour autre chose**

```bash
sudo systemctl disable --now rabbitmq
```

**2. Tu utilises RabbitMQ, mais pas son MQTT**

```bash
sudo rabbitmq-plugins disable rabbitmq_mqtt
sudo systemctl restart rabbitmq
```

RabbitMQ continue de tourner pour AMQP (`5672`) et l'interface web (`15672`), mais libère `1883`.

**3. Tu gardes RabbitMQ tel quel**

Change seulement le port côté hôte dans `docker-compose.yaml` :

```yaml
broker:
  image: eclipse-mosquitto:2
  ports:
    - "1884:1883"
```

Les services Docker continuent de parler à `broker:1883` entre eux. Par contre, si tu lances le simulateur Python en local, il faudra utiliser `MQTT_PORT=1884`, et les clients MQTT du host aussi.

Dans tous les cas, vérifie ensuite :

```bash
ss -ltnp | grep 1883
docker compose up -d broker
```

### Node-RED s'ouvre mais il n'y a aucun flow

C'est normal : les flows ne sont pas encore versionnés. Recrée-les ou importe un `flows.json` exporté (voir la partie Node-RED).

### Le dashboard affiche « En attente... » partout

Trois causes possibles, dans l'ordre :

1. Node-RED ne tourne pas ;
2. les flows ne sont pas déployés ;
3. le chemin WebSocket n'est pas `/ws/smarthome`.

Vérifie les logs :

```bash
docker compose logs -f node-red
```

Et la console du navigateur (F12 → Console).

### `WebSocket connection to 'ws://localhost:1880/ws/smarthome' failed`

- Node-RED est peut-être arrêté.
- Le flow WebSocket n'écoute peut-être pas sur le bon chemin.
- Si tu ouvres le dashboard depuis une autre machine, `localhost` ne pointe pas vers le serveur. Remplace-le par l'adresse IP de la machine.

### Le simulateur n'arrive pas à se connecter à MQTT

S'il tourne dans Docker, il doit utiliser `MQTT_broker=broker`. S'il tourne en local, il doit utiliser `MQTT_broker=localhost`. Vérifie aussi que le broker est bien lancé :

```bash
docker compose ps broker
docker compose logs broker
```

### `Permission denied` sur `node-red/data`

```bash
sudo chown -R "$USER:$USER" node-red
```

### Les boutons du chauffage ne font rien

Bug connu dans `app.js` : les écouteurs sont imbriqués dans le clic sur `OFF` de la lumière. Clique d'abord sur `OFF` pour la lumière, ou corrige le code. La correction consiste à remettre les deux `addEventListener` du chauffage au même niveau que ceux de la lumière.

### Le conteneur web affiche la page par défaut de nginx

Le build n'a peut-être pas copié les bons fichiers. Reconstruis :

```bash
docker compose build --no-cache web
docker compose up web
```

---

## 10. Checklist avant de proposer une PR

- [ ] `docker compose config` passe sans erreur.
- [ ] J'ai lancé la stack et le dashboard s'ouvre.
- [ ] J'ai testé le changement à la main (ou j'explique pourquoi je n'ai pas pu).
- [ ] Je n'ai pas commit de secret, de `.env` ou de fichier généré.
- [ ] J'ai mis à jour la doc si le comportement change (`README.md` ou ce fichier).
- [ ] Ma PR explique ce que j'ai fait, pourquoi, et comment tester.
- [ ] J'ai ajouté une capture d'écran si j'ai touché à l'interface.

---

## 11. Besoin d'aide ?

Ouvre une issue sur GitHub avec :

- ton système (Linux, macOS, Windows + WSL) ;
- la commande que tu as lancée ;
- le message d'erreur complet ;
- les logs utiles (`docker compose logs <service>`) ;
- une capture d'écran si c'est visuel.

Et sinon, demande directement à l'équipe : Karim, Nassim, Adil ou Amara. On est tous passés par là.

Bon courage, et bienvenue dans Smart Zone.
