# The lobby on the web

https://kiko-lobby.dev: the home page, Robaki Bobaki, Kana, Kanji, Divide by 170, Notebook, Faces, Watashiwa, Dead Cert, Neigh, Your Honour, Photos, Bingo and Drinks, with an account for each person.
It runs as one Cloudflare Worker with a D1 database (SQLite), both named `kiko-lobby`, a private R2 bucket for
photos, `kiko-lobby-photos`, and a Durable Object (`src/room.js`) that knows who has the notebook open. The apps are taken from the
folders beside this one when the site is built, so a change to an app reaches the site at the next deploy.

```sh
npm install                    # once: the Claude SDK, the only dependency
npm test                       # builds, then runs the tests
node tests/browser.mjs         # the whole site in headless Chrome or Chromium (CHROME=<path> if it is not found)
                               # or its parts at the same time: node tests/browser.mjs <folder> pages, and watashiwa, phone, races, yard, court, ads, moreads, offline
npm run dev                    # http://127.0.0.1:8810/ with a temporary database: sign in as kiko, ann or ben, without a password
npm run deploy                 # tests, then puts it online (needs: npx wrangler login)
```

All of this works on Linux and on a Mac.

## Not on Windows

A browser on Windows gets 🖕 and nothing else, for every page and request (`src/windows.js`). It goes by what the browser says it is. The build and the two Python servers do
the same when started on Windows. Phones, Linux and Macs get in.

## Accounts

People join with an invite link and choose a username, then make a face. To sign in, they choose their name from a list.

**A password is optional. Without one, anyone who opens the site can choose that name, and change
things as them.** Set one on the home page. The list of names and faces is public either way.

- **Invites:** an owner makes a link on the home page under "People and invites". It lets up to 10 people join, for 7 days.
- **Forgotten passwords:** an owner who has a password makes a reset link there too. It works once, for a day.
- **Deleting someone:** an owner who has a password can do it there. Their account, face and progress go for good. Notes they
  started pass to that owner, and photos stay without a name. Owners cannot be deleted.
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
| `notes` | The notebook, shared: everyone can read, change and delete every note. Deleted ones are only marked (`deleted_at`), so they can be recovered by hand |
| `images` | Images in notes, up to 1 MB each. They stay when a note is deleted |
| `bingo` | The group's 25 boxes, whether each is checked, and by whom |
| `own_bingo` | Each person's own 25 boxes. Deleted with their account |
| `drink_kinds` | The kinds of drinks, their icon and points. A removed one is only marked |
| `drinks` | How many of each kind each person had in each night. Deleted with their account |
| `rounds` | Drinks sent for carrots: from whom, to whom, and whether they drank it. Deleted with either account |
| `requests`, `request_people` | What was asked for and how it went, and who may ask besides owners |
| `photos` | Who added each photo, its caption and size. The files are in R2. Deleting a photo removes it for good |

The trainers still save in the browser first. `pages/lobby.js` copies that to the account, and `pages/merge.js` joins the
two when devices disagree. Resetting progress while another device has unsent changes can bring the old progress back.

Change the tables with a new file in `migrations/`, then `npx wrangler d1 migrations apply kiko-lobby --remote`.

## Photos

`/photos/` is one wall for everyone. The browser makes each photo smaller (2400 pixels at most), which also removes the
place it was taken. Uploads stop at 8 GB in total, below the 10 GB that R2 stores for free. Apple has no supported way for
a website to read an iCloud library, so photos are chosen by hand; on an iPhone the picker shows the iCloud library.

## Bingo

`/bingo/` has the group's board, which everyone signed in sees and checks together, and "My bingo", which only its owner can read
or change. Owners of the lobby change what the group's boxes say; a changed box stays checked. Someone's own board is copied from the group's the
first time they open it, and is separate after that. An open page asks for the board again when it is returned to, not on a timer.

## Drinks

At `/drinks/` everyone counts their own drinks and sees the leaderboard, for tonight (noon to noon in Japan) or all time. Everyone can
change the kinds of drinks and their points; points are worked out when asked for, so a change counts for earlier drinks too. Each person's face
gets drunker (`pages/drinks/drunk.js`) with their points tonight, whatever the tab, and passes out above 12. The icons are in `pages/drinks/icons.js`.

### Carrots

Carrots are pretend money: they start at 1,000, and are won and lost in Dead Cert. On the Drinks page, 250 of them send someone a drink, whatever kind it is. They see it there and
on the home page. "I drank it" counts it among their drinks tonight; "Pass" gives the carrots back to the sender, who can also take back a drink that is not answered yet. At most three wait for
one person. More carrots come from ads (`ads/README.md`), from cases won in Neigh, Your Honour (`horse-court/README.md`) or from a friend. The price is in `src/rounds.js`. The purses are not in the database but with Dead Cert's
racecourse (`src/purses.js`, `src/track.js`), which does one thing at a time. Races alone are run in the browser, so like the larp meter this can be fooled.
Harry was given 4,000 carrots, once, and has ∞ cucumbers, which do nothing (`harry` in `src/purses.js`).

## Requests

At `/requests/` people ask for changes in words, and get them without anyone at a computer: Claude builds it on GitHub, it is tested, and it goes online. Each can be
undone from the same page. Owners choose there who may ask. It takes a password, since anyone can choose the name of someone without one. There is no limit to how many a day; they are built one at a time.

1. The site keeps the list (`requests` in the database) and starts `.github/workflows/requests.yml`, which fetches the oldest one. Nothing else can be built: an issue or a comment on GitHub starts nothing.
2. `build`: Claude changes the code and mends what the tests find, twice at most. It uses at most what would cost $8 with an API key (`DOLLARS` and `MENDING` in the workflow).
3. `check`: the tests again, on a fresh computer. Dead Cert's two 3D parts (`yard`, `toys`) are not among them: they need a graphics card, so look at 3D changes yourself. Nothing Claude wrote ever runs where there is a key to the site, the repository or Cloudflare; the only key near it is its own.
4. `ship`: the change, as a patch, is held against `.github/requests/rules.mjs`. Apps and ordinary pages are merged and put online. **Sign-in, the server, the database, the build and anything that runs on a Mac wait as a pull request**: merging it puts it online, closing it
   turns it down. Changes to `.github/` are refused. If the deploy fails, main is put back.

The rules are about what a change touches, not whether it is wise. Someone who may ask can change what everyone sees and what the pages do in everyone's name, so let in only people you trust.
While the repository is public, so are the text of each request and the code made for it.

**What it runs on:** a Claude subscription, an API key, or both. A subscription is meant for the person who has it, not for running other people's requests, so it builds only what
its owner asks for, and uses up the same limits as their own work. With an API key everyone who is let in can ask, and that is paid for by use.

To switch it on, once: `bash web/scripts/requests-on.sh`. It says what it needs. The subscription's token lasts a year.
Cloudflare's Bot Fight Mode has to be off for the domain (Security, Settings): it takes the job on GitHub for a bot, and on the free plan it has no exceptions.
If the job cannot be started, what waits says why. To switch it off: `npx wrangler secret delete GITHUB_TOKEN` in `web/`, or disable the Requests workflow on GitHub.

## The cookie pop-up

The home page asks once per device whether to accept cookies (`pages/cookies.js`). Both buttons only close it: the one cookie is the one that keeps people signed in, and the pop-up says so.

## How much it downloads

A first visit fetches about 830 kB, and after that only the files that have changed. The build says how much, and stops above 900 kB. The ads'
voices (0.9 MB) are kept one by one as they are first heard, and Dead Cert's 3D is drawn by code, 75 kB of it, with nothing else to fetch. `LATER` in `build.mjs`
is for whatever else is large and seldom used.

## Without a connection

After one visit while signed in, the whole site opens without a connection, on a computer or a phone, at the same address. The home page says when
it is ready ("Kept on this device"). `offline/sw.js` is a service worker: the build gives it a list of every page and file with a
hash of each, so after a deploy a browser fetches only what changed. With a connection, pages still come from the site.

- **Reading:** notes, bingo, drinks, the larp meter and photos show what was read last. The last 300 pictures looked at are kept.
- **Changes that wait** (`offline/outbox.js`): notes, bingo boxes, drinks and your face. They are sent in order when there is a connection and one of
  the lobby's pages is open. A drink counts for the evening it was had, up to two weeks later. If someone changed the same note meanwhile, theirs stays and yours becomes a
  second note.
- **Practice** is saved in the browser as always, and `pages/lobby.js` joins it with the account's copy.
- **Needs a connection:** speaking and talking in Kana (the lobby's AI listens), playing together, adding photos, kinds of drinks, sending drinks and other uses of carrots outside a race alone, accounts, and `/more/`.

Signing out removes what was kept of the account; changes not sent yet stay for when that person signs in again. An iPhone may clear a site
not opened for a week, unless it is on the home screen. The home-screen app keeps its own copy, so open it once with a connection.

To try it: `npm run dev`, open the page, stop the server, reload.

## Staying inside the free plan

The limit that matters is 100,000 requests a day to the worker (D1: 5 million rows read and 100,000 written a day; R2: a million
writes a month). Every page, file and save is a request, because the worker checks the sign-in first. So browsers keep scripts
and styles for a week (`build.mjs` puts a hash in their address), practice is sent at most every 15 seconds (a lot of it less often, about 1 kB a second at most), and an open
notebook has one live connection instead of asking for changes. If that fails, it asks every 15 to 60 seconds, and stops after 5
minutes without anyone there.

Kana's Speak and Talk tabs use Cloudflare's models (`src/speech.js`, `src/talk.js`; both take `lang` `ja` or `tr`, see `kana-trainer/README.md`), which have their own free allowance: 10,000 units a day, by
the listed prices about 200 minutes of sound, or roughly 400 exchanges in Talk. On the free plan it then refuses until midnight UTC, and the page says so; it
cannot cost money unless the account is moved to the paid plan. Recordings are at most 16 seconds and are not stored.
Cloudflare retires models now and then: `src/talk.js` has a second one, and the log (`npx wrangler tail`) says when the first fails.

Talk can use Claude Haiku instead, which costs money (roughly a dollar for a few thousand exchanges). It does so when the worker has
a key: `npx wrangler secret put ANTHROPIC_API_KEY`, and `npx wrangler secret delete ANTHROPIC_API_KEY` to go back. If Claude fails, for
example because the credit is used up, the free models answer. Give the key its own workspace with a spend limit in the Claude Console,
and leave auto-reload off, since everyone in the lobby uses it.

## Larp meter

`/larp/` (where a higher place gets more beside its name, up to a dragon for first, and which pretends to have a virus until cured with the button or Esc) ranks everyone by how far they are in an app, and the app's own bar shows your place. Each app can have its own
meter, and its own board on the page; so far Kana has one, the kana known in any mode, of 208, and Kanji another, the kanji known in any mode, of 247.
Kana also has a second board, Kana speed: the fastest session in its Words tab of at least 10 read with 90% of letters right first
time (over 400 kana a minute is not counted), with the average of the last five beside it; it has no total, so the bar is against
whoever is first. Boards like it are listed in `EXTRA` in `src/larp.js` and kept in `progress.extra`. Everyone signed in can see names, faces and these
numbers. The numbers come from each person's browser, so it can be fooled.

## Bringing progress from the Mac lobby

`python3 scripts/export.py` writes `~/lobby-export.json`. Open the site's home page and choose it under "Bring progress
and notes from the Mac lobby". The Mac lobby and the site do not sync after that.

## Adding an app

Add it to `src/apps.js`. If it keeps progress in `localStorage`, list the keys there and add a rule to `pages/merge.js`.
For a larp meter, give it a `score` there and a rule in `src/larp.js`.
Two apps may keep the same key: Watashiwa writes Kana's `kana-trainer.v1`, so its duels count as Kana practice.
Pages load only plain scripts from this site. A library from npm is bundled into one by `scripts/build.mjs`, as Three.js
is into `/vendor/three.js` for Watashiwa.

## On a phone

Each app's own stylesheet handles narrow screens; `pages/lobby.css` and `pages/home.css` make things larger for fingers and hide
keyboard hints. The notebook shows the list or one note there. The phone part of `tests/browser.mjs` (on its own: `node tests/browser.mjs <folder for pictures> phone`) opens every page at 375 × 667
and fails if something runs off the side, is too small to tap, or would make an iPhone zoom in.

## Deploying

`.github/workflows/site.yml` runs the tests on every pull request and on `main`, and after a merge into `main` applies new
migrations and deploys, if the tests passed. Whatever is merged goes live, so read a pull request before merging it, and run
`node tests/browser.mjs` first: it needs Chrome and a few minutes, so the pipeline leaves it out.
It needs two repository secrets, set once:

- `CLOUDFLARE_API_TOKEN`: a token made at dash.cloudflare.com → My Profile → API Tokens, from the "Edit Cloudflare Workers"
  template, with Account → D1 → Edit added. Set it with `gh secret set CLOUDFLARE_API_TOKEN` (it asks for the value).
- `CLOUDFLARE_ACCOUNT_ID`: the account's id, from `npx wrangler whoami`.

Deploying from the Mac (`npx wrangler deploy` in `web/`) still works.
