-- The kinds of drinks, which everyone can change. A removed kind still counts for whoever drank it.
CREATE TABLE drink_kinds (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  icon TEXT NOT NULL,
  points REAL NOT NULL,
  created_at INTEGER NOT NULL,
  removed INTEGER NOT NULL DEFAULT 0
) STRICT;
INSERT INTO drink_kinds (id, name, icon, points, created_at) VALUES
  ('beer', 'Beer', 'beer', 1, 1), ('sake', 'Glass of sake', 'sake', 1, 2), ('shot', 'Shot', 'shot', 1, 3), ('cocktail', 'Cocktail', 'martini', 1, 4);

-- How many of each kind someone had in a night. A night goes from noon to noon in Japan (src/drinks.js), counted in days since 1970.
CREATE TABLE drinks (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  night INTEGER NOT NULL,
  kind TEXT NOT NULL REFERENCES drink_kinds(id),
  count INTEGER NOT NULL CHECK (count > 0),
  PRIMARY KEY (user_id, night, kind)
) STRICT;
