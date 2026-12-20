-- How far each store is, for the larp meter (src/larp.js). NULL means not worked out yet; it is filled in when next read.
-- After changing how a score is counted, add a migration with: UPDATE progress SET score = NULL;
ALTER TABLE progress ADD COLUMN score INTEGER;
