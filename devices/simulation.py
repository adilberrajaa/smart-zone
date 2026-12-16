"""Simulation accélérée. Un pas de calcul toutes les cinq secondes."""
import json
import os
from pathlib import Path
import random
import threading
import time

INTERVAL = 5
PROFILES = json.loads(Path(__file__).with_name("rooms.json").read_text())
SENSORS = ("temperature", "humidite", "co2")
ACTUATORS = ("ventilation", "chauffage")
states = {room: dict(ventilation="OFF", chauffage="OFF",
                     **{k: profile[k] for k in SENSORS})
          for room, profile in PROFILES.items()}
connected = threading.Event()
lock = threading.Lock()


def advance(profile, state):
    density = profile["occupancy"] / profile["capacity"]
    solar = {"Sud": 4, "Nord": -3, "Ouest": 2}[profile["exposure"]]
    vent = state["ventilation"] == "ON"
    heat = state["chauffage"] == "ON"
    # Relaxation vers une température dépendant de la salle et des appareils.
    target = 18 + solar + density * 3 + profile["computers"] * 0.25 - 2 * vent
    t = state["temperature"]
    state["temperature"] = round(t + (target - t) * 0.09 + heat * 0.95 + random.uniform(-0.15, 0.15), 1)
    rh = state["humidite"]
    target_rh = 43 + density * 23 - vent * 16 - heat * 7
    state["humidite"] = round(rh + (target_rh - rh) * 0.16 + random.uniform(-0.6, 0.6), 1)
    co2 = state["co2"]
    loss = (co2 - 420) * (0.34 if vent else 0.02)
    state["co2"] = max(420, round(co2 + density * 80 - loss + random.randint(-5, 5)))


def publish(client, room, device):
    payload = json.dumps({"room": room, "device": device, "value": states[room][device]})
    client.publish(f"smartzone/{room}/{device}/state", payload, qos=1, retain=True)


def on_connect(client, userdata, flags, reason_code, properties):
    if reason_code != 0:
        print("Connexion refusée", reason_code)
        return
    client.subscribe("smartzone/+/+/set", qos=1)
    with lock:
        for room in states:
            for device in ACTUATORS + SENSORS:
                publish(client, room, device)
    connected.set()


def on_message(client, userdata, msg):
    _, room, device, _ = msg.topic.split("/")
    if room not in states or device not in ACTUATORS or msg.payload not in (b"ON", b"OFF"):
        return
    with lock:
        states[room][device] = msg.payload.decode()
        publish(client, room, device)
        print(room, device, states[room][device])


def main():
    import paho.mqtt.client as mqtt
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="smartzone_devices")
    client.on_connect = on_connect
    client.on_message = on_message
    client.on_disconnect = lambda *_: connected.clear()
    client.connect_async(os.getenv("MQTT_broker", "broker"), int(os.getenv("MQTT_PORT", "1883")), 60)
    client.loop_start()
    try:
        while connected.wait():
            time.sleep(INTERVAL)
            with lock:
                if not connected.is_set():
                    continue
                for room, state in states.items():
                    advance(PROFILES[room], state)
                    for device in SENSORS:
                        publish(client, room, device)
    finally:
        client.disconnect()
        client.loop_stop()


if __name__ == "__main__":
    main()
