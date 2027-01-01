# Lobby and its apps

A Mac launcher for my side projects, and the small apps written for it.

| Folder | What it is |
|---|---|
| `lobby/` | The launcher, a SwiftUI app. Shows each app inside one window or in its own |
| `math-trainer/` | Timed mental arithmetic for trading interviews, and times tables |
| `kana-trainer/` | Hiragana and katakana: read, recall and listen |
| `kanji-trainer/` | The kanji of JLPT N5 and N4: meaning, reading, recall and listen |
| `divide-170/` | Divides the number you type by 170 |
| `notebook/` | Notes, saved as Markdown files |
| `faces/` | Avatar maker for the lobby's users |
| `ads/` | The 30-second ads before the first app of the day on the website, and more of them for carrots |
| `dead-cert/` | Horse racing with pretend money: the winner explodes, and the dead get a funeral on the spot. On the website only |
| `horse-court/` | Neigh, Your Honour: horses argue in court, with OBJECTION! and carrots for winning. On the website only |
| `prompt-course/` | Megaprompt: six lessons in prompting. On the website only |
| `web/` | The website, kiko-lobby.dev: these apps with accounts, on Cloudflare |

Each folder has its own README with how to run and test it.

The lobby also opens apps that live in other repositories, next to this one in the same parent folder
(`../chinese-learning-app`, `../emea-etf-diversifier`, `../IssueDesk`). Two of them,
IssueDesk and the ETF app, are compiled into the lobby through the symbolic links in `lobby/Linked` and
`lobby/Sources/*/App`, so building the lobby needs those folders checked out beside this one.
