-- Drinks sent to someone for carrots (src/rounds.js). The carrots themselves are with Dead Cert's racecourse (src/track.js).
-- answer is empty while it waits. price is what was paid, so that a refund is right if the price ever changes.
CREATE TABLE rounds (
  id TEXT PRIMARY KEY,
  from_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL REFERENCES drink_kinds(id),
  price INTEGER NOT NULL,
  sent_at INTEGER NOT NULL,
  answer TEXT CHECK (answer IN ('drank', 'passed', 'back')),
  answered_at INTEGER
) STRICT;
CREATE INDEX rounds_to ON rounds (to_id, answer);
CREATE INDEX rounds_from ON rounds (from_id, answer);
