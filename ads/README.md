# Ads

On the website, the first app someone opens each day on a device starts with one ad of up to 30 seconds. It cannot be
skipped, and the time stops while the page is hidden. If an ad cannot be loaded or played, the app opens without it.
Each day shows a random one, but not the same one twice in a row. The Mac launcher shows none.

## For carrots

On the Drinks page and in Dead Cert, people can watch more ads for 100 carrots each, five a day (`AD` and `ADS` in `web/src/purses.js`). These can be stopped, and
then pay nothing. One that offers something pays first. The site pays only if at least 15 seconds went by; it cannot see whether anyone was looking.

## Kinds

- **Animated**: a script such as `doomdipper.js`, drawn with Watashiwa's people and starring a random friend from the
  lobby, not the person watching (in `judo`, everyone can be thrown). It works upright and on its side, and has recorded AI voices, with captions.
- **Video**: any `.mp4` or `.webm` in `videos/`, AI-made or filmed with a phone, wide or tall. Adding the file is all it takes.

## Adding a video

Use only letters, digits, dots and dashes in the name. Only the first 30 seconds are shown. The site cannot serve files
over 25 MB, and the build stops at one; aim for under 8 MB, so it loads on a phone. This makes one that plays everywhere:

    ffmpeg -i clip.mov -t 30 -vf "scale='min(1280,iw)':-2" -c:v libx264 -crf 28 -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart videos/name.mp4

To join clips first, list them in `list.txt` as `file 'one.mp4'`, one a line, and run
`ffmpeg -f concat -safe 0 -i list.txt -c copy clip.mov`.

## Adding an animated one

Copy the shape of `doomdipper.js` (`SECONDS`, `SOUNDS`, `lines`, `create`) and add its name to `SCENES` in `web/src/ads.js`.
Then run `voices.py`, which records its lines (how is at the top of the file); a test fails if a line has changed since. A line
that cannot be loaded is spoken by the device. `kit.js` has what they share: the stage, people from the lobby, boxes, small screens and the starburst. An ad can offer something
afterwards by adding `offer()`, as `prompting.js` does; "No thanks" opens the app.

| Ad | What it is |
|---|---|
| `doomdipper` | A machine for dips and doomscrolling |
| `goldbarren` | The German Minecraft stream where nuggets are made from bars, which are made from nuggets |
| `prompting` | How to prompt like xQc, then the course (`../prompt-course`), which is free and has no other way in. xQc is not shown, and it says so |
| `judo` | Why judo is the best sport. Kiko, found by username, throws the others and is never thrown |
| `kanpai` | The benefits of beer in Japan, and how a sake glass changes your life. Says that it is from 20 there |

## Tests

From `web/`: `node --test tests/ads.test.mjs`, and `node scripts/build.mjs && node tests/browser.mjs <folder> ads` (or `moreads`), which
watches whole ads on a computer and on a phone.
