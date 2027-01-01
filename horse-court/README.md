# Neigh, Your Honour

A courtroom game in the style of Ace Attorney, with horses, and only the arguing: nothing to investigate, since the court record is there
from the start and the rest is handed over during the trial. It is a lobby app on the website only (kiko-lobby.dev/horse-court/), and works on a phone, where the trial fills
the screen, upright or on its side: the room takes the height that the words and the buttons leave, and its sides are left out (`courtroom.js`).

## How it goes

You are Felix Bridle, for the defence, against Baron von Neigh. Five cases, each opening when the one before it is won. A witness makes four
statements, and you go back and forth between them:

- **HOLD IT!** presses the witness about a statement. It costs nothing, and a statement may change after it.
- **OBJECTION!** shows evidence against a statement. The right one breaks the testimony. A wrong one costs one of five horseshoes, and after two
  in the same testimony Felix thinks of a hint. With none left the case is lost, and can be tried again from the same testimony.

## Carrots

A case won pays 150 carrots, and 20 for each horseshoe left if it was not lost on the way: at most 250, the price of a drink. Winning an old case again pays 50, once a
day. The numbers are in `docket.js`. They go into the lobby's one purse, through Dead Cert's `purse.js`, also without a connection; each payment is named
after its case, so two devices that win the same one are paid once. As with races alone, the browser says what was won, so this can be fooled.

Cases won are kept in the account as `horse-court.v1`.

## Files

| File | What it does |
|---|---|
| `cases.js` | Who is in it and everything they say. How to write a case is at the top |
| `trial.js` | One trial, step by step, without a screen |
| `docket.js` | What is saved, and what a case pays |
| `courtroom.js` | The drawing. Heads, hats and carrots are Dead Cert's (`../dead-cert/draw.js`) |
| `sound.js` | Babble, shouts, the gavel and the music, all made on the spot |
| `app.js` | The page |

Test: `node --test horse-court/*.test.js`. They play every case to the end, and check that each lie can be shown to be one with what is in the record by then.
In a browser: `node tests/browser.mjs <folder> court`, from `web/`.
