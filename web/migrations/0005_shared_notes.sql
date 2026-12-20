-- One notebook for everyone, so a note's id is unique on its own. user_id is who made it; NULL in updated_by means the same person.
-- Removing a user still removes the notes they made: give those to someone else first (UPDATE notes SET user_id = ...).
CREATE UNIQUE INDEX notes_id ON notes (id);
ALTER TABLE notes ADD COLUMN updated_by TEXT REFERENCES users(id) ON DELETE SET NULL;
