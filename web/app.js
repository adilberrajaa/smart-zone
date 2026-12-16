// 1. GESTION DE LA FENÊTRE MODALE (HISTORIQUE)
// Gère l'ouverture et la fermeture de la fenêtre pop-up affichant l'historique.
const modal = document.getElementById('history-modal');
const btnOpenHistory = document.getElementById('btn-open-history');
const btnCloseHistory = document.getElementById('btn-close-history');

btnOpenHistory.addEventListener('click', () => {
  modal.style.display = 'block';
  chargerHistorique();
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
  socket.send('snapshot');
  console.log('Connecté à Node-RED via WebSocket');
};

socket.onerror = (error) => {
  console.error('Erreur WebSocket :', error);
};
// 3. HISTORIQUE SQLITE — chaque page reprend avant le dernier ID affiché.
const historyBody = document.getElementById('history-body');
const historyStatus = document.getElementById('history-status');
const olderButton = document.getElementById('history-older');
const appareils = {
  porte: "Porte d’entrée", alarme: 'Alarme', temperature: 'Température',
  lumiere: 'Éclairage Salon', mouvement: 'Mouvement', chauffage: 'Chauffage'
};
let historyRequest;
let dernierId;
olderButton.addEventListener('click', () => chargerHistorique(dernierId));

async function chargerHistorique(before) {
  historyRequest?.abort();
  const request = new AbortController();
  historyRequest = request;
  if (!before) {
    historyBody.replaceChildren();
    historyBody.closest('.modal-body').scrollTop = 0;
  }
  olderButton.hidden = true;
  historyStatus.textContent = 'Chargement…';
  try {
    const url = new URL('http://localhost:1880/api/history');
    if (before) url.searchParams.set('before', before);
    const response = await fetch(url, { signal: request.signal });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const events = await response.json();
    if (request.signal.aborted) return;
    for (const event of events) {
      const row = historyBody.insertRow();
      row.insertCell().textContent = new Date(event.ts).toLocaleString('fr-FR');
      row.insertCell().textContent = appareils[event.device] ?? event.device;
      row.insertCell().textContent = event.device === 'temperature' ? event.value + ' °C' : event.value;
      dernierId = event.id;
    }
    olderButton.hidden = events.length < 20;
    historyStatus.textContent = events.length ? '' : before ? 'Fin de l’historique.' : 'Aucun événement.';
  } catch (error) {
    if (request.signal.aborted) return;
    historyStatus.textContent = 'Historique indisponible. Réessayez dans un instant.';
    olderButton.hidden = !before;
  }
}
// 4. RÉCEPTION ET MISE À JOUR DES ÉTATS (TEMPS RÉEL)
// Traite les messages JSON reçus de Node-RED (capteurs Python), met à jour
// l'interface, déclenche les alertes visuelles.
socket.onmessage = (event) => {
  const data = JSON.parse(event.data);
  const now = new Date().toLocaleTimeString();
  // savoir quelle objet virtuel et utilisé pour l'alerte
  switch (data.device) {
    case "temperature":
      document.getElementById('temp-value').innerText = data.value + ' °C';
      document.getElementById('temp-time').innerText = 'Mis à jour : ' + now;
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
      break;
    case "lumiere":
      const etatTexte = data.value === 'ON' ? 'ALLUMÉ' : 'ÉTEINT';
      document.getElementById('light-state').innerText = etatTexte;
      document.getElementById('light-time').innerText = 'Mis à jour : ' + now;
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
      break;
    case "chauffage":
      const heaterTexte = data.value === 'ON' ? 'ALLUMÉ' : 'ÉTEINT';
      document.getElementById('heater-state').innerText = heaterTexte;
      document.getElementById('heater-time').innerText = 'Mis à jour : ' + now;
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

    if (!response.ok) {
      console.error('Erreur serveur REST :', response.status);
    }
  } catch (error) {
    console.error('Impossible de joindre l\'API REST :', error);
  }
}
// 6. ÉCOUTEURS D'ÉVÉNEMENTS SUR LES BOUTONS D'ACTION
// Associe les clics sur ON et OFF à l'appel de l'API REST.
for (const [card, device] of Object.entries({
  light: 'lumiere',
  heater: 'chauffage',
  alarm: 'alarme'
})) {
  for (const button of document.querySelectorAll(`#card-${card} button[data-cmd]`)) {
    button.addEventListener('click', () => envoyerCommandeREST(device, button.dataset.cmd));
  }
}
