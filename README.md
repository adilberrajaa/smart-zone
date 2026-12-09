#     Smart Zone

## Overview:
Consiste à faire une modélisation simple entre une dashboard web personalisser du client, et des objets virtuelle est son status.
## Scenario:
Je suis dans une **Café** entrein de travailler, mais je trouve que meme après mon absence, la porte de mon appartement est devenu status:ouverte, ce dernier explique que j'ai un burgulur, ou je doit mettre le service sonnaires en execution.
ou par example la temperature est vraiment froids, donc je mis le switch pour que si la temp est inférieure de 5, mis l'objet de chauffeur on execution de dégrées (temp + 20);

## Fonctionne:
![Notre Plan](./docs/plan.png)

## Roles: 
Karim - Frontend Architect pour le dashboard et la connectivité avec node-red via REST API.
Nassim - Organiseur des switch et fonction logic dans node red. (disussion end to end avec Karim et Adil)
Adil - Créateur des objets vivant valable a faire l'action.
Amara Mohamed Ali - Docker Builder, Database Schema ,finalizeur du plan technique.
## TechStack:
| Couche / Layer | Technologie | Rôle dans Smart Zone | Responsable |
| :--- | :--- | :--- | :--- |
| **Frontend (Dashboard)** | React (Vite+ framework) | Interface utilisateur, affichage des états en temps réel, historique et envoi des commandes via REST API. | **Karim** |
| **Orchestration & Logique** | Node-RED | Exposition des endpoints REST API, règles d'automatisation (scénarios Absence/Présence, chauffage, alarme) et sauvegarde en base. | **Nassim** |
| **Communication IoT** | Eclipse Mosquitto (MQTT) | Broker central assurant le transport des messages (topics `/state` et `/set`) entre les objets et Node-RED. | **Nassim & Adil** |
| **Objets Virtuels (IoT)** | Python (`paho-mqtt`) | Simulation des capteurs (porte, température, mouvement) et des actionneurs (lampe, chauffage, alarme/sonnerie). | **Adil** |
| **Base de Données** | SQLite *(ou PostgreSQL)* | Stockage persistant des états des équipements, de l'historique des commandes et du journal des événements. | **Amara Mohamed Ali** |
| **Conteneurisation** | Docker & Docker Compose | Déploiement, mise en réseau et exécution isolée de tous les services sur une seule machine. | **Amara Mohamed Ali** |

<p align="center">
  <i>Développé avec ❤️ pour un service dégital intélligent disponible à votre espace.</i>
</p>
