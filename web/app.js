// 1. GESTION DE LA FENÊTRE MODALE (HISTORIQUE)
// Gère l'ouverture et la fermeture de la fenêtre pop-up affichant l'historique.
const modal = document.getElementById('history-modal');
const btnOpenHistory = document.getElementById('btn-open-history');
const btnCloseHistory = document.getElementById('btn-close-history');

btnOpenHistory.addEventListener('click', () => {
  modal.style.display = 'block';
});

btnCloseHistory.addEventListener('click', () => {
  modal.style.display = 'none';
});
// Ferme la fenêtre si l'utilisateur clique en dehors du contenu
window.addEventListener('click', (event) => {
  if (event.target === modal) {
    modal.style.display = 'none';
  }
});
// 2. CONNEXION WEBSOCKET EN TEMPS RÉEL
// Établit une communication bidirectionnelle permanente avec Node-RED.
const socket = new WebSocket('ws://localhost:1880/ws/smarthome');

socket.onopen = () => {
  console.log('Connecté à Node-RED via WebSocket');
  ajouterHistorique('Système', 'Connecté au serveur temps réel');
};

socket.onerror = (error) => {
  console.error('Erreur WebSocket :', error);
};
// 3. ENREGISTREMENT DANS L'HISTORIQUE
// Ajoute dynamiquement chaque événement dans le tableau (limite à 20 lignes).
function ajouterHistorique(appareil, etat) {
  const tbody = document.getElementById('history-body');
  const row = document.createElement('tr');
  const now = new Date().toLocaleTimeString();

  row.innerHTML = `
        <td>${now}</td>
        <td><strong>${appareil}</strong></td>
        <td>${etat}</td>
    `;

  tbody.insertBefore(row, tbody.firstChild);

  if (tbody.children.length > 20) {
    tbody.removeChild(tbody.lastChild);
  }
}
// 4. RÉCEPTION ET MISE À JOUR DES ÉTATS (TEMPS RÉEL)
// Traite les messages JSON reçus de Node-RED (capteurs Python), met à jour
// l'interface, déclenche les alertes visuelles et alimente l'historique.
socket.onmessage = (event) => {
  const data = JSON.parse(event.data);
  const now = new Date().toLocaleTimeString();
  // savoir quelle objet virtuel et utilisé pour l'alerte
  switch (data.device) {
    case "temperature":
      document.getElementById('temp-value').innerText = data.value + ' °C';
      document.getElementById('temp-time').innerText = 'Mis à jour : ' + now;
      ajouterHistorique('Température', data.value + ' °C');
      break;
    case "porte":
      const doorBadge = document.getElementById('door-status');
      const doorCard = document.getElementById('card-door');
      doorBadge.innerText = data.value;
      document.getElementById('door-time').innerText = 'Mis à jour : ' + now;
      if (data.value === 'Ouverte') {
        doorBadge.classList.add('alert');
        doorCard.classList.add('alert');
      } else {
        doorBadge.classList.remove('alert');
        doorCard.classList.remove('alert');
      }
      ajouterHistorique('Porte d\'entrée', data.value);
      break;
    case "alarme":
      const alarmBadge = document.getElementById('alarm-status');
      const alarmCard = document.getElementById('card-alarm');
      alarmBadge.innerText = data.value;
      document.getElementById('alarm-time').innerText = 'Mis à jour : ' + now;

      if (data.value.includes('Activé')) {
        alarmBadge.classList.add('alert');
        alarmCard.classList.add('alert');
      } else {
        alarmBadge.classList.remove('alert');
        alarmCard.classList.remove('alert');
      }
      ajouterHistorique('Système d\'alarme', data.value);
      break;
    case "lumiere":
      const etatTexte = data.value === 'ON' ? 'ALLUMÉ' : 'ÉTEINT';
      document.getElementById('light-state').innerText = etatTexte;
      ajouterHistorique('Éclairage Salon', etatTexte);
      break;
    case "mouvement":
      const motionBadge = document.getElementById('motion-status');
      const motionCard = document.getElementById('card-motion');
      motionBadge.innerText = data.value;
      document.getElementById('motion-time').innerText = 'Mis à jour : ' + now;
      if (data.value === 'Détecté') {
        motionBadge.classList.add('alert');
        motionCard.classList.add('alert');
      } else {
        motionBadge.classList.remove('alert');
        motionCard.classList.remove('alert');
      }
      ajouterHistorique('Mouvement', data.value);
      break;
    case "chauffage":
      const heaterTexte = data.value === 'ON' ? 'ALLUMÉ' : 'ÉTEINT';
      document.getElementById('heater-state').innerText = heaterTexte;
      document.getElementById('heater-time').innerText = 'Mis à jour : ' + now;
      ajouterHistorique('Chauffage', heaterTexte);
      break;
  }
};
// 5. ENVOI DES COMMANDES VIA API REST (HTTP POST)
// Transmet les actions de contrôle à Node-RED via une requête fetch.
async function envoyerCommandeREST(device, action) {
  try {
    const response = await fetch('http://localhost:1880/api/commandes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ device: device, action: action })
    });

    if (response.ok) {
      ajouterHistorique('Commande REST', `${device} : ${action}`);
    } else {
      console.error('Erreur serveur REST :', response.status);
    }
  } catch (error) {
    console.error('Impossible de joindre l\'API REST :', error);
  }
}
// 6. ÉCOUTEURS D'ÉVÉNEMENTS SUR LES BOUTONS D'ACTION
// Associe les clics sur ON et OFF à l'appel de l'API REST.
document.getElementById('btn-light-on').addEventListener('click', () => {
  envoyerCommandeREST('lumiere', 'ON');
});
document.getElementById('btn-light-off').addEventListener('click', () => {
  envoyerCommandeREST('lumiere', 'OFF');
  document.getElementById('btn-chauffage-on').addEventListener('click', () => {
  envoyerCommandeREST('chauffage', 'ON');
});
document.getElementById('btn-chauffage-off').addEventListener('click', () => {
  envoyerCommandeREST('chauffage', 'OFF');
});
});
document.getElementById('btn-alarm-on').addEventListener('click', () => {
  envoyerCommandeREST('alarme', 'ON');
});
document.getElementById('btn-alarm-off').addEventListener('click', () => {
  envoyerCommandeREST('alarme', 'OFF');
});
document.getElementById('btn-heater-on').addEventListener('click', () => {
  envoyerCommandeREST('chauffage', 'ON');
});
document.getElementById('btn-heater-off').addEventListener('click', () => {
  envoyerCommandeREST('chauffage', 'OFF');
});
