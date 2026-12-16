# Smart Zone

**Un dashboard web pour surveiller et piloter des objets connectés… qui n'existent pas vraiment.**

Smart Zone, c'est notre projet de cours autour du cloud et de l'IoT. Au lieu d'acheter des capteurs et des actionneurs, on a tout simulé en Python : une porte, un capteur de mouvement, une température, une lampe, un chauffage et une alarme. Le tout communique en MQTT, passe par Node-RED, et finit dans un petit dashboard qui tourne dans Docker.

C'est un projet d'apprentissage, pas un produit fini. Il y a des morceaux très propres, d'autres encore en chantier, et c'est très bien comme ça.

---

## La démo

<p align="center">
  <img src="./docs/demo-preview.gif" alt="Démo complète de Smart Zone" width="720">
</p>

<p align="center">
  <a href="./docs/projet-cloud.webm"><b>▶ Voir la vidéo complète (1 min 19, WebM)</b></a>
</p>

Le GIF ci-dessus reprend toute la démo (la vidéo n'a pas de son). Si tu préfères la version WebM d'origine, le lien est juste au-dessus. On y voit le démarrage de la stack avec Docker Compose, les flows Node-RED, puis le dashboard en train de recevoir les états des objets et d'envoyer des commandes.

## Le plan

![Plan de l'architecture Smart Zone](./docs/plan.png)

---

## Le scénario

Deux petites situations qui résument l'idée :

**La porte suspecte.** Quand la porte est ouverte, Node-RED active l’alarme. Si je la désactive depuis le dashboard alors que la porte reste ouverte, la prochaine mesure de la porte la réactive.

**Le chauffage.** Il fait 3 °C dans le salon. Je passe le chauffage sur **ON**. La température simulée monte doucement, et le dashboard suit l'évolution en temps réel. Quand il fait bon, je repasse sur **OFF**.

Bref : on voulait un système simple qui relie des objets virtuels à une interface, avec une vraie communication entre les services.

---

## Comment ça communique

```
Capteurs / actionneurs Python
        │
        │  MQTT : smartzone/<objet>/state  et  smartzone/<objet>/set
        ▼
Broker Mosquitto  ◄──────────────►  Node-RED
                                      │  │
                                      │  └──► SQLite (historique)
                                      │
                                      │  REST : POST /api/commandes
                                      │  WebSocket : /ws/smarthome
                                      ▼
                                Dashboard web
```

En pratique :

- les objets Python publient leur état sur MQTT toutes les 5 secondes ;
- Mosquitto sert d'intermédiaire entre les objets et Node-RED ;
- Node-RED reçoit les états, les pousse au dashboard en WebSocket, et transforme les commandes REST en messages MQTT ;
- le dashboard affiche les cartes, les alertes et l'historique ;
- SQLite doit garder une trace des états et des événements (voir la partie « ce qui reste à faire »).

---

## Les morceaux du projet

| Dossier / fichier | Techno | À quoi ça sert | Qui s'en occupe |
| :--- | :--- | :--- | :--- |
| `web/` | HTML, CSS, JavaScript, nginx | Le dashboard : cartes, boutons ON/OFF, alertes et fenêtre d'historique. | Karim |
| `devices/` | Python + `paho-mqtt` | Simule les six objets virtuels et répond aux commandes MQTT. | Adil |
| `mosquitto/` | Eclipse Mosquitto 2 | Le broker MQTT. Pour l'instant, les connexions anonymes sont autorisées (uniquement pour le développement). | Nassim & Adil |
| Node-RED | Node-RED | La logique : MQTT vers WebSocket, API REST, automatisations et écriture en base. | Nassim |
| `data/` | SQLite | Le schéma de la base et le fichier `smartzone.db`. | Amara Mohamed Ali |
| `docker-compose.yaml` | Docker Compose | Lance et relie tous les services sur un même réseau. | Amara Mohamed Ali |
| `docs/` | — | Le plan, la vidéo et l'aperçu GIF. | Toute l'équipe |

---

## Ce qui marche aujourd'hui

- Six objets virtuels : température, porte, mouvement, lumière, alarme et chauffage.
- Publication des états en MQTT avec `retain`, donc un nouveau client reçoit tout de suite la dernière valeur connue.
- Le dashboard se met à jour en temps réel via WebSocket.
- Les cartes « Porte » et « Alarme » passent en rouge quand quelque chose cloche.
- Les boutons de la lampe, du chauffage et de l’alarme envoient chacun une commande REST à l’appareil concerné.
- La fenêtre Historique lit les événements SQLite par groupes de 20.
- Toute la stack se lance avec Docker Compose.

## Lire l’historique SQLite

Dans l’onglet **2. REST API** de Node-RED, suivre le chemin `GET /api/history` → `Validate cursor` → `SQLite: read events` → `History JSON`.

1. Ouvrir [les derniers événements](http://localhost:1880/api/history). Chaque objet JSON correspond à une ligne de la table `events`. Les mesures identiques sont conservées.
2. Relever le dernier `id` renvoyé. Par exemple, si cet identifiant vaut 14000, ouvrir [la page précédente](http://localhost:1880/api/history?before=14000). Le nœud de validation transmet ce nombre dans `msg.params.$before`. La requête préparée sélectionne les lignes dont l’identifiant est strictement inférieur à cette valeur.
3. Dans `web/app.js`, `chargerHistorique()` lit la réponse et ajoute une ligne par événement. Le navigateur affiche les dates UTC en heure locale. Fermer et rouvrir la fenêtre pour relire les dernières mesures.

## Ce qui reste à faire

On préfère le dire clairement, parce qu'un projet de cours sans liste de restes, c'est souvent un projet qui cache la poussière sous le tapis :

- **L'authentification MQTT est désactivée.** `allow_anonymous true`, c'est pratique pour tester, pas pour la production.
- **Les URLs sont en dur sur `localhost`.** Si on ouvre le dashboard depuis une autre machine, il faut adapter `web/app.js`.
- **Il n'y a pas encore de tests automatisés.** On teste à la main, avec les logs et le dashboard.
- **La gestion des erreurs côté front est minimale.** Les erreurs partent surtout dans la console du navigateur.

---

## Lancer le projet

Le plus simple, si Docker est installé :

```bash
git clone git@github.com:adilberrajaa/projet-cloud.git
cd projet-cloud
docker compose up --build
```

Ensuite :

- Dashboard : http://localhost:8080
- Node-RED : http://localhost:1880
- Broker MQTT : `localhost:1883`

Si le port `1883` est déjà occupé (RabbitMQ avec son plugin MQTT, un autre broker…), la stack refusera de démarrer. La marche à suivre est dans la section « Erreurs fréquentes » de [COLLABORATION.md](./COLLABORATION.md).

Pour tout comprendre service par service, lancer les composants séparément, tester MQTT, recréer les flows Node-RED ou contribuer au projet, lis **[COLLABORATION.md](./COLLABORATION.md)**. On y a mis les commandes, les ports, les topics et les erreurs qu'on a déjà rencontrées.

---

## L'équipe

- **Karim** — dashboard et liaison avec Node-RED (WebSocket + REST).
- **Nassim** — flows Node-RED, règles d'automatisation et discussions d'intégration avec Karim et Adil.
- **Adil** — objets virtuels Python et communication MQTT.
- **Amara Mohamed Ali** — Docker, schéma de base de données et plan technique.

Projet réalisé dans le cadre de notre formation. Si tu repères une erreur, une amélioration ou une idée, ouvre une issue ou une pull request : on prend les retours avec plaisir.

---

## Licence

MIT — voir [LICENSE](./LICENSE).

<p align="center">
  <i>Fait avec un peu de café, beaucoup de logs et quelques redémarrages de conteneurs.</i>
</p>
