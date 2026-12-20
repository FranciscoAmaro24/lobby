# Notebook

Notes in the lobby, saved as you type. Each note is one Markdown file, so the notes can also be opened,
searched or backed up with any other program.

```sh
python3 server.py              # http://127.0.0.1:8795/, notes in ./notes
python3 -m unittest -v         # tests
```

The lobby runs it with `NOTEBOOK_DIR=~/Documents/Notebook` (see `../lobby/apps.json`).

- **Formatting:** Bold (⌘B), Italic (⌘I), H1 to H3 (⌥⌘1 to ⌥⌘3), Bullets and Image buttons. Typing `- ` or `# ` at the start of a line works too, Tab
  moves a bullet in, and images can be pasted or dropped in. The file holds Markdown; anything the editor does not know is
  left as it is.
- **Comments on words:** put the caret in a word, or select some text in one line, and press Comment, for example to add a
  translation. Hover to read it, click to change or remove it. The file holds it as `{==word==}{>>comment<<}`, which
  CriticMarkup editors know. Comic Sans is kept as a `<font>` tag.
- **Colour and highlight:** for the selection, or for what you type next. The file holds them as `<span style="color: …">`.
- **Links:** web addresses become links by themselves. Click one to open it in the browser.
- **Japanese:** the Japanese button opens a kana keyboard, and romaji typed while it is open becomes kana. It has no kanji; use
  the Japanese keyboard of the computer or phone for those.
- Images are made smaller (1600 pixels at most) and saved in `images` inside the notes folder. Deleting a note keeps them.
- The first line of a note is its title. New notes are named by the time they were made, e.g. `2026-12-20 121952.md`.
- Deleting moves the file to `.trash` inside the notes folder; nothing is removed.
- If a file is changed by another program while it is open here, saving stops and asks which version to keep.
- Keys: ⌘S saves at once, ⌥⌘N makes a new note.
- Only this machine can reach it: it listens on 127.0.0.1, refuses other Host names, and writes need an
  `X-Notebook` header that other websites cannot send.

| File | What it does |
|---|---|
| `server.py` | The server and the note files. Standard library only |
| `test_server.py` | Tests |
| `web/rich.js` | The formatted editor. `rich.test.js` tests how it reads and writes Markdown: `node --test` |
| `web/comments.js` | Comments on words |
| `web/colors.js` | Colour, highlight and rainbow |
| `web/cursors.js` | On the website: other people's cursors |
| `web/room.js` | On the website: who else is here, and their changes as they save |
| `web/links.js` | Finds web addresses. `links.test.js` tests which ones |
| `web/japanese.js` | The kana keyboard. `japanese.test.js` checks it, also against the Kana app's romaji |
| `web/` | The page |
