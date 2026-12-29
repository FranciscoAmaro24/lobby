# Faces

Make a face for each person who uses the lobby. The editor works like a classic game-console avatar maker
(pick a part, then move, space, size and tilt it), with its own original art.

```sh
python3 server.py              # http://127.0.0.1:8800/
python3 -m unittest -v         # server tests
node --test                    # face tests
```

Each user is two files in `~/Library/Application Support/Lobby/Users` (on Linux `~/.local/share/Lobby/Users`; or `FACES_DIR`):
`<id>.json`, the face and its name, and `<id>.png`, a 256 pixel icon. The lobby reads that folder and shows the
icons on its home screen. Deleting moves both files to `.trash` in the same folder.

- Parts: face shape and skin, hair (54 styles, 13 of them in the manner of Avatar: The Last Airbender; flip), eyebrows, eyes, nose, mouth, glasses, beard, mole, blush,
  freckles, and a favourite colour for the shirt and background.
- Keys: ⌘S saves, ⌘Z undoes. Random makes a new face and keeps the name.
- Only this machine can reach the server: it listens on 127.0.0.1, refuses other Host names, and writes need an
  `X-Faces` header that other websites cannot send. It checks that the icon is a PNG and the face is small.

| File | What it does |
|---|---|
| `web/face.js` | The parts, palettes and drawing, as data that becomes SVG. No DOM |
| `web/app.js` | The editor |
| `server.py` | Saves and lists users. Standard library only |
| `face.test.js`, `test_server.py` | Tests |
