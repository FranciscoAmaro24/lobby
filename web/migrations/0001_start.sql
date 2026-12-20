-- People who have signed in. The email comes from Cloudflare Access; no passwords are kept.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
) STRICT;

CREATE TABLE faces (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  face TEXT NOT NULL,
  updated INTEGER NOT NULL
) STRICT;

-- One JSON value per app store, e.g. 'kana-trainer.v1'. version goes up by one at each save.
CREATE TABLE progress (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  version INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (user_id, key)
) STRICT;

-- Deleted notes stay, marked, so a mistake can be undone by hand.
CREATE TABLE notes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  body TEXT NOT NULL,
  updated INTEGER NOT NULL,
  deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
) STRICT;
