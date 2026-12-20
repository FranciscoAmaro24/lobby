# The lobby on the web

https://kiko-lobby.dev: the home page, Maths trainer, Kana, Notebook and Faces, with an account for each person.
It runs as one Cloudflare Worker with a D1 database (SQLite), both named `kiko-lobby`. The apps are taken from the
folders beside this one when the site is built, so a change to an app reaches the site at the next deploy.

```sh
npm test                       # builds, then runs the tests; nothing to install
node tests/browser.mjs         # the whole site in headless Chrome
npm run dev                    # http://127.0.0.1:8810/ with a temporary database
npm run deploy                 # tests, then puts it online (needs: npx wrangler login)
```

## Accounts

People join with an invite link and choose a username, then make a face. To sign in, they choose their name from a list.

**A password is optional. Without one, anyone who opens the site can choose that name, read their notes and change
things.** Set one on the home page. The list of names and faces is public either way.

- **Invites:** an owner makes a link on the home page under "People and invites". It lets up to 10 people join, for 7 days.
- **Forgotten passwords:** an owner who has a password makes a reset link there too. It works once, for a day.
- **First owner, or an owner who is locked out:** `node scripts/link.mjs invite --owner` (works once), or
  `node scripts/link.mjs reset <username>`.

The browser turns the password into a key with 600,000 rounds of PBKDF2, so the password itself is never sent, and the
free plan's 10 ms per request is enough. The server salts and hashes that key. Sessions last 90 days in an HttpOnly
cookie; the database keeps only hashes of session and link codes. Sign-in attempts are limited to 20 per network and
50 per username every 15 minutes. Changing `pages/password.js` makes existing passwords stop working. People can change their username and
password on the home page.

## What is stored

| Table | What it holds |
|---|---|
| `users` | Username, password hash, and whether they are an owner |
| `sessions`, `links`, `attempts` | Who is signed in, open invites and resets, and recent sign-in attempts |
| `faces` | One face per person |
| `progress` | One JSON value per trainer store, with a version number |
| `notes` | Notes. Deleted ones are only marked (`deleted_at`), so they can be recovered by hand |

The trainers still save in the browser first. `pages/lobby.js` copies that to the account, and `pages/merge.js` joins the
two when devices disagree. Resetting progress while another device has unsent changes can bring the old progress back.

Change the tables with a new file in `migrations/`, then `npx wrangler d1 migrations apply kiko-lobby --remote`.

## Larp meter

`/larp/` ranks everyone by how far they are in an app, and the app's own bar shows your place. Each app can have its own
meter; so far only Kana has one: the kana known in any mode, of 208. Everyone signed in can see names, faces and these
numbers, never notes. The numbers come from each person's browser, so it can be fooled.

## Bringing progress from the Mac lobby

`python3 scripts/export.py` writes `~/lobby-export.json`. Open the site's home page and choose it under "Bring progress
and notes from the Mac lobby". The Mac lobby and the site do not sync after that.

## Adding an app

Add it to `src/apps.js`. If it keeps progress in `localStorage`, list the keys there and add a rule to `pages/merge.js`.
For a larp meter, give it a `score` there and a rule in `src/larp.js`.
