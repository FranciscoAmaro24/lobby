# Robaki Bobaki

Timed mental arithmetic for trading interviews. Open `index.html`, or use it from the lobby. No install, no network.

- `engine.js` makes questions, wrong options and hints, and checks answers using exact fractions. No DOM.
- `app.js` is the main interface. To add a test, add an entry to `PRESETS`.
- `tables.js` is the times-tables mode (1×1 to 10×10, aiming for a 2-second average). `ui.js` holds shared drawing helpers.
- `scene.js` draws the 3D robot, blocks and turning 4D cubes (tesseracts) behind the page, in plain WebGL. The robot reacts to answers, but in tests that
  hide results until the end it only gets `next`, so it cannot give them away.
  Each wrong answer makes the robot suffer more, in five steps (the last is a tea kettle), and each right one heals a step.
- `fight.js` holds the rules of UFC mode: health, damage, rounds and the score. No DOM.
- `node --test` runs the engine's tests.

Keys: 1 to 6 pick an option, Enter submits, S skips, Esc ends.
Scores are kept by whatever you opened it in, so a browser and the lobby have separate histories.
