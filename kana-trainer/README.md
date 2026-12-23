# Kana

Learn hiragana and katakana: all 104 of each (46 basic, 25 with dakuten and handakuten, 33 combinations).
Open `index.html` in a browser, or open Kana in the lobby. Progress is kept in the browser's localStorage.

## Words

Reading practice past single kana: 681 words, phrases, sentences and longer sentences (joined with て, から, けど, ので), all in
kana, the sentences spaced between words. They are in topics, everyday basics first, then home and family, food, travel,
shopping, school and work, time and weather, people and feelings, free time, health, and nature; katakana loanwords are in each.

Type each in romaji; the kana fade as you get through them. A wrong letter does not go in and counts as a mistake. Spaces and
case do not matter, other spellings count (si, tu, syo), ー is the vowel again or -, ん may be n, nn or n' (shown n' before a
vowel, as in sen'en), and は and へ that end a word may be wa and e. Enter shows the romaji. Then, as chosen before starting,
either choose what it means from four, or see the meaning, and Enter goes on. The first time you meet one, its meaning is
shown from the start (and marked among the four), and it does not count in the meanings right first time.

Choose the topics, hiragana, katakana (anything with katakana in it) or both, which kinds, and 5, 10 or 20 at a time. Each
session keeps its kana a minute (leaving out those whose romaji was shown), the share of letters right first time, and which
ones you have finished, in `reading` inside `kana-trainer.v1`, with a chart. It never touches the per-kana progress, so it does
not move the larp meter. Sessions of 10 or more read with 90% or more of letters right first time (and under 400 kana a minute)
count on the larp page's separate Kana speed board: the fastest ranks you, and the average of your last five is shown beside it
(`speed` in `phrases.js`). Japanese only.

To add a word, phrase or sentence, add a line to `phrases.js` under its topic; to add a topic, add a `# id Name` line and its
items, and the page lists it by itself.

## Speak

The Speak tab has 118 everyday words. **Listen** says the word with the system's Japanese voice. On the website, **Speak**
records you until you stop, shows what it sounded like, and **Play mine** plays you back. Words that were not understood
come up more often. Keys: L, Space, M, and Enter for the next word.

It tells you whether the word can be recognised, not how good your accent is. The recogniser is also told six words it may be, one of
which is right, because single words are hard to hear without that; so it is a little lenient. There are only whole words, because
a single kana is too short to recognise. Recordings are not kept. In the Mac lobby the tab only says the words, because
listening needs the website (`window.Lobby.hear`, from `web/pages/lobby.js`).

To add a word, add a line to `words.js` with every way it may be written, since the recogniser prefers kanji.

## Talk

A short spoken conversation in simple Japanese, on the website only. Choose a situation, say something (or type it), and a
language model answers in writing and aloud. Each answer comes with three things you could
say back, with their reading and English; hide them for a challenge. Type English to see how to say it in Japanese.
**See an example** shows a whole conversation, and **Undo my last line** takes back one that was misheard. The reading and the
English of the other person's lines stay hidden until you ask for them.

**Save to the notebook** first shows every line with a box for its translation: write your own, or let the model fill in the
empty ones. The notebook is shared by everyone. Nothing else of a conversation is kept; it is gone when the page closes.

The model can be wrong, and it guesses past your mistakes. To add a situation, with its example, add it to `topics.js`.

## Grammar

Thirteen short lessons, in order, on what holds a sentence together: the order of words, the particles (は said wa, を said
o, へ said e, に, が, の, と, も, で, か, よ and ね), です and ます in the present, past and negative, and これ, それ, あれ, どれ.
Each has examples to tap and hear, with romaji and English, and a small check, not timed and not counted. Japanese only.
The lessons are in `grammar.js`; an example is a list of words, so its romaji comes from Kana's own rules, and every word is
in the word list or a short list of extras checked against JMdict (`grammar.test.js` holds all of it).

## How letters are said

In Speak and Talk, pointing at a letter shows its sound; "Show how every letter is said" puts it above all of them, which also works
on a phone. は, へ and を are shown as wa, e and o where they mark a word. A kanji's sound comes from the reading of its sentence, so
a wrong reading from the model gives a wrong or missing sound. Practice leaves this out, since it would give the answer.

## Modes

- **Read**: a kana is shown and you type its romaji. Hepburn is expected; Kunrei and Nihon-shiki spellings
  (si, ti, tu, hu, zi, zya, ...) are accepted too.
- **Recall**: romaji is shown and you choose the kana from four. Wrong options start with look-alikes (シ and ツ, ぬ and め).
  Two kana that sound the same (じ and ぢ, お and を) are never offered together.
- **Listen**: the system's Japanese voice says a kana and you choose it. On macOS this uses Kyoko. The mode is off
  when there is no Japanese voice.

Each kana is tracked separately per mode and per script. New kana are never held back: the first two come in at once, then
one in every three questions, in chart order, until all the chosen ones have been met. Otherwise a seen one is chosen by three
equal parts: how few times it has been asked, how long since it was last asked (half after an hour), and how slow or recently
missed it is (`balance` and `pickNext` in `kana.js`; Watashiwa's duels still use the older `pick`). A kana is known after three right answers, a median time of 2 s or less over its last
five, and no miss in its last two. A miss must be answered before going on and comes back three questions later.

The Chart tab shows each kana's speed. Hovering over a kana, or tabbing to it, shows how many times it has been seen,
right and wrong, its median and best time and when it was last asked. Below the chart, a table lists the same for
every kana seen, sortable by any column. These lifetime counts are kept separately from the last six attempts that
practice uses; for kana practised before the counts existed, they start from those six.

## Turkish

The button by the title, **Türkçe**, switches to the same game in Turkish, and **日本語** back; the choice is kept on that device, and everyone starts in Japanese. Practice has the 8 vowels
and each of 20 consonants with every vowel, 168 syllables in all. Read asks for the sound in English letters: ç is ch, ş sh, c j,
j zh, ı uh, i ee or i, ö oe or ur, u oo or u, ü ue or ew; so çü is chue. ğ starts no word, so it has no row, but Speak and Talk show
it. Speak has 96 words and Talk the same five situations, in Turkish, without readings, since Turkish is said as it is written.
Talk cannot tell typed Turkish from English, so it has a **How do I say this?** button. Listening needs a Turkish voice (Yelda on macOS).
Turkish progress is kept apart, in `kana-trainer.tr.v1`, and does not count for the larp meter. The switch works in the Mac lobby too,
though Speak and Talk need the website.

## Files

| File | What it does |
|---|---|
| `kana.js` | The kana, spellings, look-alikes, options and practice rules (`build`, for any chart). No DOM |
| `turkish.js` | Turkish: syllables, words, letter sounds and situations; swaps them in when chosen |
| `words.js` | The words for Speak, and the rules for what counts as understood. No DOM |
| `phrases.js` | The words, phrases and sentences of the Words tab, and the rules for typing them in romaji. No DOM |
| `reading.js` | The Words tab |
| `speak.js` | The Speak tab |
| `talk.js`, `topics.js` | The Talk tab, and its situations |
| `letters.js` | How each letter of a text is said |
| `recorder.js` | Records from the microphone and plays it back, for both |
| `kana.test.js`, `words.test.js`, `turkish.test.js`, `phrases.test.js` | Tests: `node --test` |
| `app.js` | Practice settings, a session, the chart |
| `ui.js` | Drawing helpers, a copy of `../math-trainer/ui.js` (each lobby page is its own origin, so they cannot share a file) |
| `style.css` | Styles, light and dark |
