-- Restores owner access for 'fra' after the original owner account was locked out.
-- Runs once on deploy. A no-op in tests and local dev, where the users table starts empty.
UPDATE users SET owner = 1 WHERE username = 'fra';
