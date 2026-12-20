-- Images in notes, as base64 (D1 hands binary back as slow lists of numbers). name is a hash of the content plus its kind.
CREATE TABLE images (
  name TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
