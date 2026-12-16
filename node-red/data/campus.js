// Règles pédagogiques. Le fichier des profils est monté par Docker Compose.
const rooms = require(process.env.ROOM_PROFILES || '../../devices/rooms.json');
const sensors = ['temperature', 'humidite', 'co2'];
const actuators = ['ventilation', 'chauffage'];
const levels = ['normal', 'attention', 'critique'];

function severity(device, v) {
    switch (device) {
        case 'temperature': return v < 15 || v > 30 ? 2 : v < 18 || v > 26 ? 1 : 0;
        case 'humidite': return v < 30 || v > 70 ? 2 : v < 40 || v > 60 ? 1 : 0;
        case 'co2': return v >= 1200 ? 2 : v >= 800 ? 1 : 0;
    }
}

function valid({room, device, value}, topic) {
    if (!Object.hasOwn(rooms, room) || topic !== `smartzone/${room}/${device}/state`) return false;
    if (actuators.includes(device)) return ['ON', 'OFF'].includes(value);
    return sensors.includes(device) && Number.isFinite(value);
}

function command(room, device, action) {
    if (!Object.hasOwn(rooms, room) || !actuators.includes(device) || !['ON','OFF'].includes(action)) return null;
    return {topic: `smartzone/${room}/${device}/set`, payload: action};
}

// Ne réévaluer que le régulateur associé à la mesure reçue.
function regulate({room, device, value}, state) {
    let target, action;
    if (device === 'co2') {
        target = 'ventilation';
        action = value >= 1000 ? 'ON' : value < 800 ? 'OFF' : null;
    } else if (device === 'temperature') {
        target = 'chauffage';
        action = value < 18 ? 'ON' : value >= 21 ? 'OFF' : null;
    }
    if (action && state[target] && state[target] !== action) return command(room, target, action);
    return null;
}

function update(event, previous) {
    const {room, device, value} = event;
    const profile = rooms[room];
    const state = {...previous?.state, [device]:value};
    const metrics = sensors.filter(k => k in state);
    const status = Object.fromEntries(metrics.map(k => [k, levels[severity(k,state[k])]]));
    const highest = Math.max(...metrics.map(k => severity(k,state[k])));
    const level = highest > 0 || metrics.length === sensors.length ? levels[highest] : 'attente';
    const old = previous?.status[device] || 'normal';
    const alert = status[device] && status[device] !== old
        ? (status[device] === 'normal' ? 'Retour à la normale' : status[device]) : null;
    const snapshot = {room, profile, state, status, level, ts: new Date().toISOString()};
    return {snapshot, alert};
}
module.exports = {rooms, valid, command, regulate, update, severity};
