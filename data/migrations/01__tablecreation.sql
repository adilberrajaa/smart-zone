CREATE TABLE devices(
device TEXT PRIMARY KEY,
  value TEXT ,
  updated_at TEXT -- sqlite peut transformer le string on ISO (càd en temp de ce form YY-mm-dd)
);

CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device TEXT,
  value TEXT,
  ts TEXT
)
