# Smart Zone · Supervision de trois salles

Smart Zone simule la température, l’humidité et le CO₂ dans trois salles d’un campus. Node-RED classe chaque relevé, régule les six actionneurs et enregistre les mesures dans SQLite. Le navigateur affiche la situation en direct et consulte l’historique.

![Tableau de bord des trois salles](docs/salles.png)

## Démonstration locale

Sur un poste de test isolé avec Docker et Docker Compose, depuis la racine du dépôt, exécuter

```sh
docker compose up -d --build
docker compose ps -a
```

Ouvrir [le tableau de bord](http://localhost:8080) et [Node-RED](http://localhost:1880). Le service ponctuel `init-db` doit se terminer avec le code 0. Les quatre autres services restent actifs. Le dossier `data/` doit être accessible en écriture à l’utilisateur 1000 des conteneurs Node-RED et init-db. Les ports 8080, 1880 et 1883 doivent être libres. Le courtier et l’API sont sans authentification, à réserver au réseau de démonstration.

| Salle | Usage | Occupation | Exposition | Valeurs initiales |
|---|---|---|---|---|
| A101 | Cours | 25/30 | Sud | 24 °C · 55 % · 650 ppm |
| B202 | Laboratoire | 12/20 | Nord | 17 °C · 45 % · 600 ppm |
| C303 | Informatique, 20 postes | 20/25 | Ouest | 26 °C · 60 % · 1 250 ppm |

1. Pour rejouer les conditions initiales, ouvrir le tableau puis exécuter `docker compose restart devices`. Cette opération réinitialise les valeurs simulées et conserve l’historique.
2. Observer le chauffage en B202 et la ventilation en C303. Au fil des mesures, les deux équipements doivent s’arrêter une fois leur seuil de retour atteint.
3. Ouvrir **Journal des alertes**, choisir C303 et comparer les transitions du CO₂. Le retour à la normale d’un indicateur laisse les autres alertes actives.
4. Allumer le chauffage en A101. Vérifier que les boutons de B202 et C303 ne suivent pas la commande. La régulation automatique reprend la main à la prochaine mesure si un seuil le demande.
5. Dans **Historique**, utiliser le filtre de salle et la pagination. Les mesures répétées sont conservées. Le journal isole les transitions de niveau.

## Règles pédagogiques

| Indicateur | Normal | Attention | Critique |
|---|---|---|---|
| Température | 18 à 26 °C inclus | [15, 18[ ou ]26, 30] | < 15 ou > 30 °C |
| Humidité | 40 à 60 % inclus | [30, 40[ ou ]60, 70] | < 30 ou > 70 % |
| CO₂ | < 800 ppm | [800, 1 200[ | ≥ 1 200 ppm |

Le niveau de la salle correspond au niveau maximal. Pour limiter les basculements, la ventilation démarre à 1 000 ppm et s’arrête sous 800 ppm. Le chauffage démarre sous 18 °C et s’arrête à partir de 21 °C. Entre ces seuils, l’état courant est conservé. Le modèle accéléré à pas de cinq secondes utilise une occupation fixe par salle. Ces paramètres servent à la démonstration pédagogique.

## Architecture et points d’entrée

- `devices/rooms.json` définit les profils communs. `devices/simulation.py` simule les mesures et confirme les commandes. Relancer la construction et recréer Node-RED après modification des profils.
- Mosquitto relaie 21 sujets MQTT. Chaque salle possède cinq sujets `smartzone/{salle}/{appareil}/state` pour `temperature`, `humidite`, `co2`, `ventilation` et `chauffage`, et deux sujets `smartzone/{salle}/{actionneur}/set` pour ON et OFF.
- `node-red/data/flows.json` relie MQTT, les règles de `campus.js`, SQLite, WebSocket et l’API. Les fonctions utilisent le contexte global défini dans `settings.js`. Un import du seul fichier JSON ne suffit pas.
- Le navigateur envoie `snapshot` sur `/ws/smarthome` à la connexion. Les messages suivants actualisent les cartes. Les boutons reflètent l’état confirmé par le simulateur.
- `data/migrations/02__rooms.sql` et `devices/init_db.py` créent les tables `rooms` et `room_events` dans `data/smartzone.db`. Les anciennes tables `devices` et `events` restent séparées. Les heures UTC sont converties à l’heure locale du navigateur.

### Essayer l’API

```sh
curl 'http://localhost:1880/api/history?room=C303&alerts=1'
curl 'http://localhost:1880/api/history?room=A101&before=150'
curl -X POST http://localhost:1880/api/commandes -H 'Content-Type: application/json' \
  -d '{"room":"A101","device":"ventilation","action":"ON"}'
```

Les filtres sont facultatifs. Utiliser le dernier identifiant reçu comme valeur de `before` pour lire les 20 lignes précédentes.

## Tests et documents

```sh
node tests/campus.test.js
python3 -m unittest discover -s tests
```

- [Cahier des charges des salles](docs/Smart-Zone-Salles.pdf) · [Version Word](docs/Smart-Zone-Salles.docx)
- Le plan, le GIF, la vidéo et le guide COLLABE.md de la première version décrivent l’ancien logement virtuel.

## Équipe

Karim (interface), Nassim (Node-RED), Adil (simulation et MQTT), Amara Mohamed Ali (Docker et données). [Licence MIT](LICENSE).
