-- Scores for boards beside an app's own larp meter, such as Kana speed (src/larp.js): JSON, { board: { best, average } }.
-- NULL means not worked out yet; it is filled in when the board is next read, so sessions saved before this count too.
-- After changing how one is counted, add a migration with: UPDATE progress SET extra = NULL;
ALTER TABLE progress ADD COLUMN extra TEXT;
