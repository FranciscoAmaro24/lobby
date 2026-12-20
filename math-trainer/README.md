# Maths trainer

Timed mental arithmetic for trading interviews. Open `index.html`, or use it from the lobby. No install, no network.

- `engine.js` makes questions, wrong options and hints, and checks answers using exact fractions. No DOM.
- `app.js` is the main interface. To add a test, add an entry to `PRESETS`.
- `tables.js` is the times-tables mode (1×1 to 10×10, aiming for a 2-second average). `ui.js` holds shared drawing helpers.
- `node --test` runs the engine's tests.

Keys: 1 to 6 pick an option, Enter submits, S skips, Esc ends.
Scores are kept by whatever you opened it in, so a browser and the lobby have separate histories.
