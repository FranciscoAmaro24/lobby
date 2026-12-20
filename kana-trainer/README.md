# Kana

Learn hiragana and katakana: all 104 of each (46 basic, 25 with dakuten and handakuten, 33 combinations).
Open `index.html` in a browser, or open Kana in the lobby. Progress is kept in the browser's localStorage.

## Modes

- **Read**: a kana is shown and you type its romaji. Hepburn is expected; Kunrei and Nihon-shiki spellings
  (si, ti, tu, hu, zi, zya, ...) are accepted too.
- **Recall**: romaji is shown and you choose the kana from four. Wrong options start with look-alikes (シ and ツ, ぬ and め).
  Two kana that sound the same (じ and ぢ, お and を) are never offered together.
- **Listen**: the system's Japanese voice says a kana and you choose it. On macOS this uses Kyoko. The mode is off
  when there is no Japanese voice.

Each kana is tracked separately per mode and per script. New kana are introduced in chart order, while fewer than four
seen ones are still unknown. A kana is known after three right answers, a median time of 1.5 s or less over its last
five, and no miss in its last two. A miss must be answered before going on and comes back three questions later.

The Chart tab shows each kana's speed. Hovering over a kana, or tabbing to it, shows how many times it has been seen,
right and wrong, its median and best time and when it was last asked. Below the chart, a table lists the same for
every kana seen, sortable by any column. These lifetime counts are kept separately from the last six attempts that
practice uses; for kana practised before the counts existed, they start from those six.

## Files

| File | What it does |
|---|---|
| `kana.js` | The kana, spellings, look-alikes, options and practice rules. No DOM |
| `kana.test.js` | Tests: `node --test` |
| `app.js` | Practice settings, a session, the chart |
| `ui.js` | Drawing helpers, a copy of `../math-trainer/ui.js` (each lobby page is its own origin, so they cannot share a file) |
| `style.css` | Styles, light and dark |
