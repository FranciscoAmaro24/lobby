-- What people ask to be built (src/requests.js). state: waiting, building, checking, ask (an owner has to agree), live, failed, declined, undone.
-- undoes: this one takes back another. sha is the change on main, which is what an undo takes back.
CREATE TABLE requests (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users (id) ON DELETE SET NULL,
  text TEXT NOT NULL,
  undoes TEXT REFERENCES requests (id),
  state TEXT NOT NULL DEFAULT 'waiting',
  note TEXT NOT NULL DEFAULT '',
  pr INTEGER,
  sha TEXT,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
);
CREATE INDEX requests_by_time ON requests (created);
-- Who may ask, besides owners. It counts only while they have a password.
CREATE TABLE request_people (user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE);
