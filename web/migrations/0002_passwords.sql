-- Accounts with a username and password, in place of Cloudflare Access. Made while no one had an account yet.
DROP TABLE users;
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  hash TEXT NOT NULL,                  -- HMAC of the key the browser derives from the password (see src/auth.js)
  owner INTEGER NOT NULL DEFAULT 0,    -- owners can invite people and reset passwords
  created_at INTEGER NOT NULL
) STRICT;

-- Only hashes of the codes are kept in these two, so reading the database does not let anyone in.
CREATE TABLE sessions (
  hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE links (
  hash TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('invite', 'reset')),
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,  -- whose password a reset link changes
  owner INTEGER NOT NULL DEFAULT 0,                      -- whether an invite makes an owner
  uses_left INTEGER NOT NULL,
  expires INTEGER NOT NULL
) STRICT;

-- Password attempts, per username and per network address (hashed).
CREATE TABLE attempts (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires INTEGER NOT NULL
) STRICT;
