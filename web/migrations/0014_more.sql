-- keeper: who decides who may open /more/ (src/more.js). A user, not a name, so renaming changes nothing.
-- Only with a password: without one, anyone could sign in as them.
ALTER TABLE users ADD COLUMN keeper INTEGER NOT NULL DEFAULT 0;
UPDATE users SET keeper = 1 WHERE username = 'fra' AND hash <> '';
CREATE TABLE more_people (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE
) STRICT;
-- One row: what everyone with access counts, and since when.
CREATE TABLE more (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  title TEXT NOT NULL,
  start INTEGER
) STRICT;
INSERT INTO more (id, title, start) VALUES (1, '', NULL);
