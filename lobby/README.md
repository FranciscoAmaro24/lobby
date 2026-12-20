# Lobby

One Mac window for the apps in this folder. Each opens inside the lobby or in its own window.

```sh
./scripts/bundle.sh --install      # build and copy to /Applications
./scripts/test.sh                  # tests
/Applications/Lobby.app/Contents/MacOS/Lobby --check   # try every app without opening a window
```

Keys: ⌘1 to ⌘9 open an app, ⌘0 returns to the lobby, ⌘R reloads.
From a terminal: `open -a Lobby --args --open notebook` (add `--window` for its own window).

## Users

The home screen shows the people made in the Faces app (`../faces`). Clicking one makes them the current user;
the lobby remembers it. Users are read from `~/Library/Application Support/Lobby/Users` (`LOBBY_USERS_DIR`
overrides it, for tests). Apps do not use the current user yet.

## Adding an app

Add an entry to `apps.json`, then press ⇧⌘R in the lobby. No rebuild is needed. Folders are relative to this one.

| Field | Meaning |
|---|---|
| `id`, `name`, `folder` | Required. `id` uses a-z, 0-9 and hyphens; saved page data belongs to it, so do not rename it |
| `summary`, `symbol` | Description, and an SF Symbol shown when there is no app icon |
| `bundle` | The `.app` to open for "its own window". Without one, the lobby makes a window |
| `embed` | How to show it inside the lobby (below). Leave out for an app that can only run separately |
| `exclusive` | `true` if the two versions write the same files and must not run together |

`embed` is one of:

- `{"type": "page", "file": "index.html"}` for static files.
- `{"type": "server", "command": ["venv/bin/python", "..."], "port": 9000}` for a local web server. It must listen on
  127.0.0.1. It starts when opened and stops when you press Stop or quit. Optional: `environment`, `path`, and
  `session` (arguments that make the program print a sign-in token, and the localStorage key to keep it in).
- `{"type": "view", "name": "etf"}` for a SwiftUI app compiled into the lobby.

macOS cannot show another app's window inside this one, so SwiftUI apps are compiled in: link the sources under
`Sources/<Name>Embed/App`, add a small `Embed.swift` and a target in `Package.swift`, and name it in
`LobbyModel.screen`. **After changing IssueDesk or the ETF app, run `bundle.sh --install` again** to update the embedded copy.

Commands in `apps.json` run with your permissions, so only add programs you trust.
Server logs are in `~/Library/Logs/Lobby/`.
