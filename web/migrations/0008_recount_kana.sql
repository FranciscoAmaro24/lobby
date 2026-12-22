-- A kana now counts as known at 2 seconds or less (it was 1.5), so every larp score is worked out again when next read.
UPDATE progress SET score = NULL;
