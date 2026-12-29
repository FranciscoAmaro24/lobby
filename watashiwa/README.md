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
- **Areas:** village (basic hiragana), forest (all hiragana), caves (katakana), castle (words, and a boss), and past
  the castle's keep the volcano (every kana, a dragon, and rivers of lava crossed by bridges). Beating enough in an area
  opens the gate to the next. After a fight, what was asked stays on screen, with answers and meanings, until Continue.
- **Phones:** the square bottom left walks, dragging elsewhere turns, Jump and the pause button are on screen; the duel
  box sits at the top, clear of the keyboard.
- **Together** (live.js, and the site's play.js): everyone signed in and playing sees everyone else, by name, on the
  ride they picked (only one their own save has open). Walking into another player starts a race, judged by the site:
  a kana and four readings, the first right answer hits for 25, a wrong one is out for that question, four hits win.
  It is fair to whoever has met fewer kana: the questions come from those they have met, and they see each one 1.5 s
  first. Leaving in the middle loses; three questions nobody answers call it off. Answers count as Kana practice.
  The results make the leaderboard, the inventory's Duels page.
- **Jump:** Space, a notch of the mouse wheel, or a controller's bottom button, while walking about. High in the air you
  meet nobody.
- **In the air** you keep going, and facing, the way you were going: a jump to the side stays to the side, and a jump from
  standing goes whichever way is held. The keys move you in the air too: a tap bends the jump, holding on takes it to the
  side or back, without gaining speed.
- **Forward in the air** goes where you look: hold W and turn the view, and the jump turns with it, at the same speed.
- **Bunnyhop:** the rest of the movement follows Counter-Strike's rules (move.js). Hold Space, or scroll as you land, to jump again at once
  and keep your speed. In the air, hold A or D and turn the view the same way: your character turns with it, and you
  gain speed, hop after hop, up to twice the ride's speed. The ground slows you to the ride's speed only from 0.1 s after landing.
- **Lock view to mouse** (pause menu, off at first): moving the mouse turns the view, without dragging. Esc gives the
  pointer back and pauses; a duel and the inventory give it back without the pause. Browsers may refuse to lock again
  until a click, so when the lock is missing a hint says to click; that, or a click on the island, locks again.
- **Rides** (rides.js, models.js): walking, drippy shoes, rollers, skateboard, pogo stick, mobility scooter, bike and car,
  unlocked by enemies beaten in all areas together (0, 0, 2, 5, 8, 12, 17, 24), each faster than walking, the car twice.
  Picked in the inventory (I, Tab, or the button in the corner), which also lists every kana and word found (found.js).
- **Loot** (loot.js): four of five enemies beaten drop something to wear, and a boss always does. Common 35%, uncommon 28%,
  rare 20%, epic 12%, legendary 5%; a boss's drop is one step rarer. What you own never drops again: once an area has nothing
  left of a rarity, a rarer thing drops instead, and an area with nothing left says so. There are auras, hats, glasses, suits, capes, beards,
  ride effects (they trail behind you as you move, on foot too) and weapons, most from one area, some from anywhere. The
  summary after the fight says what dropped. The inventory's Wardrobe puts one thing on per slot, and shows what is not
  found yet as a shadow, with where it drops. It is all for looks: nothing worn changes a duel. Fights with players drop
  nothing. The others see what you wear, read by the site from your own save; after a change, within about 17 seconds.

## What is kept

- `kana-trainer.v1`: Kana's own progress. Every answer is written the way Kana's Practice writes it (duel.js), after
  reading it again, so Kana open in another tab keeps its answers too. Castle words go to the words Speak keeps.
- `watashiwa.v1`: where you stood, how many you beat in each area, and whether sounds are on, whether the view is locked to the mouse, the ride, and what was found (by count) and is worn (save.js). Both are kept
  in the account by the lobby; two devices are joined by `web/pages/merge.js`.

## Files

| File | What it does |
| --- | --- |
| `areas.js` | The areas, what each asks, their enemies (health, hit, seconds), and when the next opens |
| `duel.js` | The duel rules, recording answers into Kana's progress; no page, so node tests it |
| `save.js` | Reading Watashiwa's save, dropping anything odd |
| `input.js` | Keyboard, controllers and the on-screen joystick |
| `faces.js` | A face as a small pixelated picture for the front of a head |
| `move.js` | Walking, jumping and air strafing; no page, so node tests it |
| `models.js` | Every character from boxes: each kind of enemy, and people, whose head shape and hair follow their face |
| `world.js` | The island in Three.js, drawn at a third of the resolution; walking, enemies, gates, the camera |
| `ui.js` | The duel screen, sounds and the Japanese voice |
| `rides.js` | The rides, and which are open after how many enemies |
| `loot.js` | What enemies drop: every thing to wear, its rarity and area, and the roll; no page, so node tests it |
| `found.js` | Every kana and word found so far, from Kana's progress, for the inventory |
| `inventory.js` | The inventory: rides (you on each, spinning), the wardrobe, what is found, and the duel leaderboard |
| `live.js` | The connection to the other players: where everyone is, and the race fights |
| `app.js` | Joins them, with the title and pause screens, and the fights with players |

Three.js comes from npm and is bundled into `/vendor/three.js` by `web/scripts/build.mjs`.

## Tests

`node --test watashiwa/*.test.js` for the rules; in `web/`, `node tests/browser.mjs <folder> watashiwa` plays it in
headless Chrome (walking, a duel won and one lost, every model, the gates), and the phone part checks the note.
