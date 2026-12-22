# Watashiwa

Walk a pixelated 3D island as your own face from Faces, and duel what lives there. Every attack is a Kana answer, and
every answer counts in Kana exactly as an answer in Kana's Practice does, so it shows in Kana's chart and moves the
larp meter. It is a lobby app on the website only (kiko-lobby.dev/watashiwa/), made for a computer; a phone gets a note.

## Playing

- **Walk:** W A S D or the arrows; Q and E or dragging the mouse turn the camera. Any controller the browser sees (a
  Joy-Con, for one) walks with its stick, turns with its right stick, and answers choices with its face buttons. The
  square in the bottom left is a joystick to drag.
- **Duel:** walk into an enemy. Its sign says how it asks: あ type the sound, a choose the kana, ♪ hear it and choose
  (without a Japanese voice it shows the romaji instead), 語 type a word in romaji. Choices also take 1 to 4.
- Quick right answers hit harder; a wrong answer, or running out of time, and the enemy hits you. A new kana is shown
  with its answer and has no time limit; after a miss the answer must be given to go on.
- Win and the enemy goes (it comes back later elsewhere); lose and you wake in the village. Esc pauses.
- **Areas:** village (basic hiragana), forest (all hiragana), caves (katakana), castle (words, and a boss). Beating
  enough in an area opens the gate to the next.
- **Jump:** Space, or a controller's bottom button, while walking about. In the air you meet nobody. Jump again within
  0.15 s of landing to bunnyhop: each hop in a row adds 15% speed, up to 1.6 times.
- **Rides** (rides.js, models.js): walking, drippy shoes, rollers, skateboard, pogo stick, mobility scooter, bike and car,
  unlocked by enemies beaten in all areas together (0, 0, 2, 5, 8, 12, 17, 24), each faster than walking, the car twice.
  Picked in the pause menu.

## What is kept

- `kana-trainer.v1`: Kana's own progress. Every answer is written the way Kana's Practice writes it (duel.js), after
  reading it again, so Kana open in another tab keeps its answers too. Castle words go to the words Speak keeps.
- `watashiwa.v1`: where you stood, how many you beat in each area, and whether sounds are on, and the ride (save.js). Both are kept
  in the account by the lobby; two devices are joined by `web/pages/merge.js`.

## Files

| File | What it does |
| --- | --- |
| `areas.js` | The areas, what each asks, their enemies (health, hit, seconds), and when the next opens |
| `duel.js` | The duel rules, recording answers into Kana's progress; no page, so node tests it |
| `save.js` | Reading Watashiwa's save, dropping anything odd |
| `input.js` | Keyboard, controllers and the on-screen joystick |
| `faces.js` | A face as a small pixelated picture for the front of a head |
| `models.js` | Every character from boxes: each kind of enemy, and people, whose head shape and hair follow their face |
| `world.js` | The island in Three.js, drawn at a third of the resolution; walking, enemies, gates, the camera |
| `ui.js` | The duel screen, sounds and the Japanese voice |
| `app.js` | Joins them, with the title and pause screens |

Three.js comes from npm and is bundled into `/vendor/three.js` by `web/scripts/build.mjs`.

## Tests

`node --test watashiwa/*.test.js` for the rules; in `web/`, `node tests/browser.mjs <folder> watashiwa` plays it in
headless Chrome (walking, a duel won and one lost, every model, the gates), and the phone part checks the note.
