"""Initialisation idempotente avant le démarrage de Node-RED."""
import sqlite3
from pathlib import Path
from simulation import PROFILES

with sqlite3.connect("/db/smartzone.db", timeout=15) as db:
    db.executescript(Path("/db/migrations/02__rooms.sql").read_text())
    for room, profile in PROFILES.items():
        db.execute("""
            INSERT INTO rooms VALUES (:room,:name,:capacity,:occupancy,:exposure,:computers)
            ON CONFLICT(room) DO UPDATE SET name=excluded.name, capacity=excluded.capacity,
              occupancy=excluded.occupancy, exposure=excluded.exposure, computers=excluded.computers
        """, dict(profile, room=room))
