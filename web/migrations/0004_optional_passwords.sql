-- An empty salt and hash mean "no password": the person is picked from the list on the sign-in page.
-- kiko was made with a random one that fits nothing, plus a reset link. If that link is still unused, no password was chosen.
UPDATE users SET salt = '', hash = '' WHERE username = 'kiko' AND id IN (SELECT user_id FROM links WHERE kind = 'reset');
DELETE FROM links WHERE kind = 'reset' AND user_id IN (SELECT id FROM users WHERE hash = '');
