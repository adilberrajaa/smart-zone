const $ = selector => document.querySelector(selector);
const api = `http://${location.hostname}:1880/api`;
const labels = {temperature:'Température', humidite:'Humidité', co2:'CO₂', chauffage:'Chauffage', ventilation:'Ventilation'};
const units = {temperature:'°C', humidite:'%', co2:'ppm'};
const levels = {normal:'Normal', attention:'Attention', critique:'Critique', attente:'En attente'};
const rooms = new Map();
const cards = new Map();
const time = ts => new Date(ts).toLocaleTimeString('fr-FR');
function format(device, value) {
  if (value == null) return '—';
  return units[device] ? Number(value).toLocaleString('fr-FR') + ' ' + units[device] : value;
}

function element(tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

function badge(level, prefix = '') {
  const el = element('span', prefix + levels[level], 'status-badge');
  el.dataset.level = level;
  return el;
}

async function command(room, device, action, button) {
  button.disabled = true;
  $('#feedback').textContent = '';
  try {
    const res = await fetch(api + '/commandes', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({room,device,action})
    });
    if (!res.ok) throw new Error(res.status);
    // Seul le retour MQTT de la salle confirme l'état des boutons.
  } catch {
    $('#feedback').textContent = `Échec de la commande · ${room} · ${labels[device]}`;
  } finally {
    button.disabled = false;
  }
}

function createRoom(room, profile) {
  const section = $('#room').content.firstElementChild.cloneNode(true);
  section.id = room;
  section.querySelector('h2 span').textContent = `${room} — ${profile.name}`;
  section.querySelector('h2 small').textContent =
    `${profile.occupancy} / ${profile.capacity} places occupées · Exposition ${profile.exposure}`;

  for (const device of ['temperature','humidite','co2','level','ventilation','chauffage']) {
    const card = $('#card').content.firstElementChild.cloneNode(true);
    card.dataset.device = device;
    card.querySelector('h3').textContent = labels[device] || 'État de la salle';
    const body = card.querySelector('.card-body');
    if (device in units) {
      body.append(element('p','—','value'));
    } else if (device !== 'level') {
      const state = element('p','État réel : ');
      state.append(element('strong','—'));
      body.append(state);
      for (const action of ['ON','OFF']) {
        const button = element('button',action,'btn-action');
        button.dataset.action = action;
        button.setAttribute('aria-label', `${room} ${labels[device]} ${action}`);
        button.onclick = () => command(room,device,action,button);
        body.append(button);
      }
    }
    section.querySelector('.cards-grid').append(card);
  }
  cards.set(room,section);
  const link = element('a',room,'btn-header');
  link.href = '#' + room;
  link.append(badge('attente'));
  $('#summary').append(link);
  const ids = Array.from(cards.keys()).sort();
  $('#rooms').replaceChildren(...ids.map(id => cards.get(id)));
  for (const id of ids) $('#summary').append($(`a[href="#${id}"]`));
  $('#filter').add(new Option(room,room));
  return section;
}

function render(data) {
  const {room,profile,state,status,level,ts} = data;
  rooms.set(room,data);
  const section = cards.get(room) || createRoom(room,profile);
  $(`a[href="#${room}"] .status-badge`).replaceWith(badge(level));
  for (const card of section.querySelectorAll('.card')) {
    const key = card.dataset.device;
    const severity = key === 'level' ? level : status[key];
    card.classList.toggle('alert', severity === 'critique');
    card.classList.toggle('warning', severity === 'attention');
    card.classList.toggle('active', key === 'level' && level === 'normal');
    card.querySelector('small').textContent = 'Mis à jour : ' + time(ts);
    if (key === 'level') {
      card.querySelector('.card-body').replaceChildren(badge(level));
    } else if (key in units) {
      card.querySelector('.value').textContent = format(key,state[key]);
      const footer = card.querySelector('.card-footer');
      footer.querySelector('.status-badge')?.remove();
      if (severity) footer.append(badge(severity));
    } else {
      card.querySelector('strong').textContent = state[key] || '—';
      for (const button of card.querySelectorAll('.btn-action')) {
        button.setAttribute('aria-pressed', state[key] === button.dataset.action);
      }
    }
  }
  renderAlerts();
}

function renderAlerts() {
  const events = [];
  for (const {room,level,status,state} of rooms.values()) {
    for (const [key, severity] of Object.entries(status)) {
      if (severity === 'normal') continue;
      const row = element('div','','event');
      row.append(badge(severity),element('b',room),element('span',labels[key]),
        element('strong',format(key,state[key])));
      events.push(row);
    }
  }
  $('#alerts').replaceChildren(...(events.length ? events : [element('p','Aucune alerte active.')]));
}

function connect() {
  const socket = new WebSocket(`ws://${location.hostname}:1880/ws/smarthome`);
  const indicator = $('#connection');
  let timeout;
  function check() {
    clearTimeout(timeout);
    timeout = setTimeout(() => socket.close(), 16000);
  }
  socket.onopen = () => { socket.send('snapshot'); check(); };
  socket.onmessage = event => {
    check();
    indicator.className = '';
    indicator.textContent = '● En direct';
    render(JSON.parse(event.data));
  };
  socket.onclose = () => {
    clearTimeout(timeout);
    indicator.className = 'off';
    indicator.textContent = 'Hors ligne · Reconnexion…';
    setTimeout(connect,2500);
  };
}
connect();

// Pagination par identifiant, indépendante des mesures reçues entre deux pages.
const dialog = $('dialog');
const filter = $('#filter');
const alerts = $('#only-alerts');
const older = $('#older');
let request, lastId;
async function historyPage(before) {
  request?.abort();
  const controller = new AbortController();
  request = controller;
  const url = new URL(api + '/history');
  if (filter.value) url.searchParams.set('room',filter.value);
  if (alerts.checked) url.searchParams.set('alerts','1');
  if (before) url.searchParams.set('before',before);
  else {
    $('#rows').replaceChildren();
    dialog.querySelector('.modal-body').scrollTop = 0;
  }
  older.hidden = true;
  $('#message').textContent = 'Chargement…';
  try {
    const res = await fetch(url,{signal:controller.signal});
    if (!res.ok) throw new Error(res.status);
    const entries = await res.json();
    if (controller.signal.aborted) return;
    for (const event of entries) {
      const row = $('#rows').insertRow();
      const description = event.alert === 'Retour à la normale' ? event.alert : levels[event.level] || 'État confirmé';
      for (const v of [new Date(event.ts).toLocaleString('fr-FR'),event.room,labels[event.device],
        format(event.device,event.value),description]) row.insertCell().textContent = v;
      lastId = event.id;
    }
    older.hidden = entries.length < 20;
    $('#message').textContent = entries.length ? '' : before ? 'Fin de l’historique.' : 'Aucun événement.';
  } catch {
    if (controller.signal.aborted) return;
    $('#message').textContent = 'Historique indisponible. Veuillez réessayer.';
    older.hidden = !before;
  }
}
function openHistory(onlyAlerts) {
  filter.value = '';
  alerts.checked = onlyAlerts;
  dialog.showModal();
  historyPage();
}
$('#history').onclick = () => openHistory(false);
$('#alert-log').onclick = () => openHistory(true);
$('#close').onclick = () => dialog.close();
filter.onchange = alerts.onchange = $('#refresh').onclick = () => historyPage();
older.onclick = () => historyPage(lastId);
