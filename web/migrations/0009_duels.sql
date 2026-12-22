-- Watashiwa's duels between players, for the leaderboard. A person removed takes their duels with them.
CREATE TABLE duels (
  id INTEGER PRIMARY KEY,
  winner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  loser_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  why TEXT NOT NULL,
  at INTEGER NOT NULL
) STRICT;
CREATE INDEX duels_winner ON duels (winner_id);
CREATE INDEX duels_loser ON duels (loser_id);
