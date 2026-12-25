# Dead Cert

Horse racing with pretend money. Six horses run 700 metres over five fences, and you bet carrots on them. It is a lobby app
on the website only (kiko-lobby.dev/dead-cert/), and works on a phone. Carrots cannot be bought or cashed in.

## How it goes

- **Bets:** Win, Top 2, or Funeral (the horse dies on the way). The stake comes back times the price. With nothing left, there are 200
  carrots behind the stables.
- **Cheering:** three times a race, for the horse you have most on. It runs faster for a moment and is careless at the next fence.
- **The winner explodes**, into confetti, carrots, popcorn, ducks or two dozen smaller horses, and whoever is close behind is blown over the line.
- **Death stops the race.** The family gallops out of the stand, there is a priest, a coffin, a few words and a gravestone,
  and then the race goes on. About six races in ten have a funeral; three is the most in one race. "Get on with it" cuts it short, and is held against you.
- **Families** watch from a grandstand on rails that keeps up with the race. They cheer more the better their horse is doing, and sit in black after a funeral.
- **It adds up:** gravestones stay on the track (the last eight), in their lane, as something more to jump. The child of a dead
  horse runs in the next race, for revenge. The cemetery lists everyone.

## Files

- `horses.js`: names, quirks, families and random numbers from a seed. To add a quirk, add it to `QUIRKS`, and its looks to `draw.js`.
- `race.js`: the race, one thirtieth of a second at a time, and the prices, which come from running the race 600 times with other luck.
- `season.js`: what is saved (`dead-cert.v1`) and what follows from it: the next field, graves, heirs, payouts.
- `words.js`: everything anyone says. `draw.js` draws one thing, `scene.js` the whole course, `sound.js` makes every sound.
- `app.js`: the page.

The first four have no DOM and are tested with `node --test`. The same horses, graves, seed and cheers always give the same race. So a race left half way is
finished from its seed on the next visit, and reloading does not get a stake back. Two devices that disagree keep the later copy whole.
Looking at the cemetery or another tab stops the race, so nobody misses a funeral.

After changing speeds or chances, check that a random bet still returns a bit less than its stake, and one with cheers a bit more.
