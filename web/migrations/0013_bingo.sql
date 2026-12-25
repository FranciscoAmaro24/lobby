-- The group's bingo: 25 boxes, place 0 to 24, row by row. A box is checked when checked_at is set; checked_by is who did it.
CREATE TABLE bingo (
  place INTEGER PRIMARY KEY CHECK (place BETWEEN 0 AND 24),
  text TEXT NOT NULL,
  checked_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  checked_at INTEGER
) STRICT;
INSERT INTO bingo (place, text) VALUES
  (0, 'infinite sake'), (1, 'police encounter'), (2, 'ramen 3 days in a row'), (3, 'prostitute/ yakuza scam attempt'), (4, 'everyone drinks for 3+ days in a row'),
  (5, 'someone gets asked for a picture'), (6, 'no konbini visits in a day'), (7, 'collective nudity'), (8, 'massive bill'), (9, 'schizo encounter'),
  (10, 'fall for clear tourist trap'), (11, 'animal cafe'), (12, 'We lose a soldier'), (13, 'karaoke bar'), (14, 'smoking indoors'),
  (15, 'japanese person offended'), (16, 'scammed by gacha machine'), (17, 'outdoor blackout'), (18, 'drinks with locals'), (19, 'clanker interaction'),
  (20, 'hookup'), (21, 'asian racism'), (22, 'Overpriced western item'), (23, 'Last train'), (24, 'passed out salaryman');

-- Each person's own bingo, copied from the group's the first time they open it (src/bingo.js).
CREATE TABLE own_bingo (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  place INTEGER NOT NULL CHECK (place BETWEEN 0 AND 24),
  text TEXT NOT NULL,
  checked_at INTEGER,
  PRIMARY KEY (user_id, place)
) STRICT;
