CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL,
  datos TEXT NOT NULL,
  actualizado INTEGER NOT NULL,
  borrado INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS items_version ON items (version);
CREATE INDEX IF NOT EXISTS items_tipo ON items (tipo, borrado);

CREATE TABLE IF NOT EXISTS suscripciones (
  endpoint TEXT PRIMARY KEY,
  datos TEXT NOT NULL,
  creada INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS enviados (
  clave TEXT PRIMARY KEY,
  enviado INTEGER NOT NULL
);
