# Kanji

The 247 kanji of JLPT N5 (103) and N4 (144), practised the way Kana practises kana. Open `index.html` in a browser, or open
Kanji in the lobby. Progress is kept in the browser's localStorage (`kanji-trainer.v1`), and on the website in the account.

JLPT has published no kanji list since 2010; this follows the lists in common use. The kanji are in themed rows of up to ten
(Numbers, Days, People, ...), chosen with check boxes as Kana's rows are.

## Modes

- **Meaning**: a kanji is shown and you type its meaning in English. Any listed meaning counts, with or without "to"
  (to eat, eat).
- **Reading**: a kanji is shown and you type a reading in romaji, on or kun (サン san, やま yama). Kun readings are typed
  with their okurigana (たべる taberu). Kunrei and Nihon-shiki spellings (syoku, tu) are accepted too.
- **Recall**: the meanings are shown and you choose the kanji from four. Look-alikes come first (待 持 特 時), and two kanji
  that share a meaning (言 and 語, both "word") are never offered together.
- **Listen**: the Japanese voice says a word with the kanji in it, shown with a gap (□曜日), and you choose the kanji.
  Two kanji that share a reading (校 and 高, both コウ) are never offered together. The mode is off without a Japanese voice.

Typed answers go on by themselves once they can only be right; otherwise press Enter. Unlike Kana, a wrong letter does
not count as a miss until Enter, since English meanings have many spellings. Enter on an empty box shows the answer.

The rest is Kana's: each kanji is tracked separately per mode; new ones come in in list order, the first two at once and
then one in every three questions, and seen ones are chosen by how few times and how long ago they were asked and how slow they are; a miss must be answered before going on and comes back three questions later. A kanji is known after three
right answers, no miss in its last two, and a median over its last five of 4 s or less when typing, 3 s when choosing.

## Larp meter

Kanji has its own board on the site's `/larp/` page: the kanji known in any mode, of 247 (`web/src/larp.js`).

## Files

| File | What it does |
|---|---|
| `kanji.js` | The kanji (meanings, readings, a word for each), romaji, look-alikes, options and practice rules. No DOM |
| `kanji.test.js` | Tests: `node --test` |
| `app.js` | Practice settings, a session, the chart |
| `ui.js` | Drawing helpers, a copy of `../kana-trainer/ui.js` (each lobby page is its own origin, so they cannot share a file) |
| `style.css` | Styles, light and dark |

To add a kanji, add a line to `kanji.js` under its row: kanji, meanings, on readings, kun readings, and a word that has it.
