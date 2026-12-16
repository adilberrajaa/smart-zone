-- Les tables devices et events de la première version restent intactes.
CREATE TABLE IF NOT EXISTS rooms (
  room TEXT PRIMARY KEY, name TEXT NOT NULL, capacity INTEGER NOT NULL,
  occupancy INTEGER NOT NULL, exposure TEXT NOT NULL, computers INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS room_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room TEXT NOT NULL REFERENCES rooms(room),
  device TEXT NOT NULL, value TEXT NOT NULL,
  level TEXT, alert TEXT,
  ts TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS room_history ON room_events(room,id);
CREATE INDEX IF NOT EXISTS room_alerts ON room_events(id) WHERE alert IS NOT NULL;
