
import os
import time
import json
import random
import threading
import paho.mqtt.client as mqtt

#config mqtt(adresse du broker et le port)
BROKER = os.getenv("MQTT_broker","broker")
PORT = int(os.getenv("MQTT_PORT","1883"))
PREFIX = "smartzone"
INTERVAL = 5
prochain_changement_porte = time.monotonic() + random.uniform(20, 40)

#etats initiaux des objets(stocke les états)
etats = {
    "temperature": 20.0,
    "porte": "Fermée",
    "mouvement": "Non détecté",
    "lumiere": "OFF",
    "alarme": "Désactivé",
    "chauffage": "OFF"
}
verrou = threading.Lock()
connecte = threading.Event()

#publication des etats(envoi en json)
def publier_etat(client,objet,valeur):
    topic =f"{PREFIX}/{objet}/state"
    message =json.dumps({
        "device": objet,
        "value": valeur
    }, ensure_ascii=False)
    client.publish(topic,message,qos=1,retain=True)
    print(f"[PUBLICATION] {topic} : {message}")


#cnx au broker mqtt
def on_connect(client, userdata,flags,reason_code,properties):
    if reason_code==0:
        print("[MQTT] Connexion réussie")
        client.subscribe(f"{PREFIX}/+/set", qos=1)
        with verrou:
            for objet,valeur in etats.items():
                publier_etat(client,objet,valeur)
        connecte.set()
    else:
        print(f"[MQTT] Erreur : {reason_code}")

#detecte la perte de connexion
def on_disconnect(client,userdata,flags,reason_code,properties):
    connecte.clear()
    print("[MQTT] Déconnecté")


#reception des cmd et execution(les cmd on et off)
def on_message(client,userdata,msg):
    objet =msg.topic.split("/")[1]
    try:
        commande =msg.payload.decode("utf-8").strip()
        
        #accepte ON/OFF ou un objet JSON avec action
        if commande.startswith("{"):
            commande =json.loads(commande).get("action", "")
        if not isinstance(commande,str):
            return
        commande =commande.strip().upper()
    except (ValueError, UnicodeError):
        print("[ERREUR] Message invalide")
        return
    if commande not in ["ON", "OFF"]:
        print("[ERREUR] Commande non reconnue")
        return
    if objet not in ["lumiere", "alarme", "chauffage"]:
        return
    print(f"[COMMANDE] {objet} : {commande}")
    with verrou:
        if objet=="alarme":
            etats[objet] = ("Activé" if commande == "ON" else "Désactivé")
        else:
            etats[objet]=commande
        publier_etat(client,objet,etats[objet])


#simulation des capteurs(genere nouvelles mesures)
def simuler_capteurs(client):
    global prochain_changement_porte
    with verrou:

        #capteur de temperature
        if etats["chauffage"] =="ON":
            variation =random.uniform(0.5, 1.5)
        else:
            variation =random.uniform(-0.5, 0.5)
        temperature =etats["temperature"]+variation
        etats["temperature"] = round(max(-5, min(35, temperature)), 1)

        #capteur de porte
        if time.monotonic() >= prochain_changement_porte:
          etats["porte"] = ("Ouverte" if etats["porte"] == "Fermée"else "Fermée")
          prochain_changement_porte = (time.monotonic() + random.uniform(20, 40))

        #capteur de mouvement
        etats["mouvement"] =random.choices(
            ["Détecté","Non détecté"],
            weights=[20, 80]
        )[0]

        #publication des trois capteurs
        for objet in ["temperature", "porte", "mouvement"]:
            publier_etat(client,objet,etats[objet])


#progrm principale(il demare et maintient la simulation)
def main():
    client = mqtt.Client(
        mqtt.CallbackAPIVersion.VERSION2,
        client_id="smartzone_devices"
    )
    client.on_connect = on_connect
    client.on_disconnect = on_disconnect
    client.on_message = on_message
    client.reconnect_delay_set(
        min_delay=1,
        max_delay=30
    )
    print("[SMART ZONE] Démarrage des objets virtuels")
    print(f"[MQTT] Broker : {BROKER}:{PORT}")
    client.connect_async(BROKER, PORT, 60)
    client.loop_start()
    try:
        while True:
            if connecte.wait(timeout=INTERVAL):
                simuler_capteurs(client)
                time.sleep(INTERVAL)
    except KeyboardInterrupt:
        print("[SMART ZONE] Arrêt de la simulation")
    finally:
        client.disconnect()
        client.loop_stop()
if __name__ == "__main__":
    main()
