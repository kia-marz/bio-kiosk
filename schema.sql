-- Emails people chose to give. One row per address per brand.
CREATE TABLE IF NOT EXISTS signups (
  email TEXT NOT NULL,
  brand TEXT NOT NULL,
  name TEXT,
  product TEXT,
  visitor TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (email, brand)
);
-- What happens on the pages. Never what people type.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  at TEXT NOT NULL,
  visitor TEXT,
  session TEXT,
  path TEXT,
  type TEXT NOT NULL,
  ms INTEGER,
  detail TEXT,
  ip TEXT,
  ua TEXT,
  device TEXT,
  country TEXT,
  region TEXT,
  city TEXT,
  network TEXT
);
CREATE INDEX IF NOT EXISTS events_path_type ON events (path, type);
CREATE INDEX IF NOT EXISTS events_at ON events (at);
CREATE INDEX IF NOT EXISTS events_visitor ON events (visitor);
