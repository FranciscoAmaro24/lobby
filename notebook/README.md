# Notebook

Notes in the lobby, saved as you type. Each note is one Markdown file, so the notes can also be opened,
searched or backed up with any other program.

```sh
python3 server.py              # http://127.0.0.1:8795/, notes in ./notes
python3 -m unittest -v         # tests
```

The lobby runs it with `NOTEBOOK_DIR=~/Documents/Notebook` (see `../lobby/apps.json`).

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
| `web/` | The page |
