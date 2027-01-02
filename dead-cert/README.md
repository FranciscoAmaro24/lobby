# Dead Cert

Horse racing with pretend money. Six horses run 700 metres over five fences, and you bet carrots on them. It is a lobby app
on the website only (kiko-lobby.dev/dead-cert/), and works on a phone. Carrots cannot be bought or cashed in.

## Carrots

Everyone has one purse, for races alone and together, and for sending drinks on the Drinks page (`web/README.md`). The site keeps it, in
`web/src/purses.js`. A race alone is run in the browser, so `purse.js` keeps what it took and paid until the site has it, also without a connection. Each change is
named after its race and counts once. A bet on the next race together that can no longer be paid is taken off.

There used to be two purses. Each person's first contact with the site joins them, and the larger one counts. The saved races (`dead-cert.v1`) still hold
the old number, which no longer changes.

## How it goes

- **Bets:** Win, Top 2, or Funeral (the horse dies on the way). The stake comes back times the price. With nothing left, there are 200
  carrots behind the stables.
- **Cheering:** three times a race, for the horse you have most on. It runs faster for a moment and is careless at the next fence: it
  stumbles more, but never dies more, or a few cheers would make a bet on its funeral pay.
- **The winner jumps, spins, lands and shouts SUIIII**, while the race waits, and then **explodes**, into confetti, carrots, popcorn, ducks or two dozen smaller horses, and whoever is close behind is blown over the line.
- **Death stops the race.** The family gallops out of the stand, there is a funeral, and then the race goes on. About six races in ten have one; three is the most in one race,
  unless Uncle Sam is in it. "Get on with it" cuts it short, and is held against you.
- **Every horse has a faith and a wish** (`rites.js`): Christian, Jewish, Muslim, Buddhist, Shinto or not religious; buried, cremated, or given to science. Each has its own leader, music, words
  and stone, on the track and in the cemetery. Both follow from the name, so nothing is saved, children believe what their parents did, and no race or price depends on it. Jewish and Muslim
  horses are always buried, and a Jewish grave gets stones instead of flowers. Jokes are about the race or the horse, never the faith.
- **Some are known by name:** Mazel Trot wears a kippah. Cristiano Ronaldhoof (CR7) has the hair, and his family shouts SUIIII at every fence he clears. Uncle Sam draws missiles (about one race in seven that he runs), and if one
  kills him, the Department of Defense bombs everyone still running. They share one funeral, the race is over, and nobody wins, unless a ghost is in the race or someone was home already. A ghost runs on during the funerals, so it is nearly home after them. The prices know all this. He is not in career packs.
- **Families** watch from a grandstand on rails that keeps up with the race. They cheer more the better their horse is doing, and sit in black after a funeral.
- **Ads:** as at a football ground, lit boards along the far side show one sponsor at a time, and painted ones stand in front. To add one, add it to `sponsors` or
  `boards` in `words.js`; the companies are made up.
- **It adds up:** gravestones stay on the track (the last eight), in their lane, as something more to jump. The child of a dead
  horse runs in the next race, for revenge. The cemetery lists everyone.

## Together

"Race together" (`#together`) is one racecourse for everyone in the lobby. All see the same card and each other's bets. The race starts
when everyone there is ready, or 30 seconds after the first; a cheer or a flower is seen by all, and a funeral cannot be hurried.
It has its own graves and its own cemetery; your own races stay as they were. The carrots are the same ones.

The site keeps it in `web/src/track.js`: everyone's carrots, bets, prices, and when each race started. It does not send the race. The same horses, seed
and cheers always give the same one, so every page runs it, and so does the site, to pay out. `clock.js` is what they have to agree on, such as how
long a funeral or a SUIIII takes. A page that was away runs on quickly to where the others are. **A change to `race.js`, `horses.js` or `clock.js` reaches pages
only when they are reloaded, so an open page may show another race than the one paid out until then.**

## In 3D

"Visit the stables" goes behind the races: the horses in their stables, their families in the stand, two dozen other fans, the cemetery and
the jars. Stand in front of anyone to read about them; a horse can be stroked and bet on there. The race that runs is the same one, and the
families' stand is a cart that keeps up with it: "Get in the cart" works from anywhere. W A S D or the arrows walk, dragging looks around, E does what the panel offers, Escape goes
back; a phone has a joystick. It is drawn by code alone, with no models or pictures to fetch but people's faces, and nothing of it is loaded before it is opened.

- `walk3d.js`: the visitor, and what is said about whoever they stand in front of. It answers the same calls as `scene.js`, so `app.js` tells both the same.
- `course3d.js`: the place, and where one can walk. `show3d.js`: the race, deaths and funerals. `horse3d.js`: horses, hats and props. `kit3d.js`: what they share.
- `people3d.js`: the people walking around, and the mirror by the entrance, where you can see yourself.
- `wizard.js`: what the wizard by the path says about the next race: half of it sound, from the prices, quirks and gravestones, a quarter wrong and a quarter useless, in no order and without a warning. He never knows the result.
- The controls are Watashiwa's (`watashiwa/input.js`), and so are the figures (`watashiwa/models.js`), with the face each person made in Faces.

At the shared course everyone who walks around sees the others there, also in the cart; "Walk with others" goes there from a race alone. The site
passes on where they are (five times a second at most, nothing while they stand still) only to those who are in 3D, and keeps none of it.

A new quirk or hat needs its looks in `horse3d.js` as well as in `draw.js`.

## Levels

A race that ends in a profit, alone or together, gives XP: more for a bigger profit and for longer odds, next to nothing for a bet of a few carrots. Every level
gives something (`rewardFor` in `levels.js`): carrots, a pack of horses, a prize, a title; 10, 20, 30 and so on give more. The badge in the header opens the whole list.
Kept as `dead-cert.levels.v1`, with a count of XP for each device, so that two devices' copies add up. A reward is written down as claimed before it is paid.

## Career

"Career" is a stable of your own: horses as cards in five rarities, out of packs. A squad of three runs against three of a rival stable, over the same course and with the same
`race.js`, and gets points for places (9, 6, 4, 3, 2, 1; the dead get none). Six races make a season; 10 points go up a division, fewer than 4 go down, from 8 to 1.

- **Packs** cost carrots, or come from levels and good seasons. The page shows the chances before one is bought, and a test holds them against 20,000 packs. Carrots cannot be bought, so neither can packs.
- **A horse that dies** is at the vet for the next two races. The winner explodes as usual, and is put back together overnight. Loan horses fill empty places, so nobody is ever stuck.
- **Two or three from the same stud** run a little better.
- **What is in a pack** follows from its id and the player, so two devices that open the same one get the same horses. In `dead-cert.career.v1`, 0 is a pack that was opened or a horse that was sold; it stays gone when copies are joined (`web/pages/merge.js`).
- A race left half way is finished from its seed and paid once, as with bets. Like other progress the career is what the page says it is.

`stable.js` holds the rules, without a DOM; `career.js` is the page. Changing how `race.js` runs changes the balance: `stable.test.js` checks that equal squads win about half.

## Prizes

A race with 50 carrots or more on it that ends in a profit gives one thing you do not have yet (`prizes.js`): something for your hand, head, face, back or
clothes, or a thing to put down. The longer the odds of the bet that came in, the rarer. The first is always a tool. They are kept in the account as
`dead-cert.prizes.v1`; two devices' prizes are joined. Like other progress it is what the page says it is: prizes are worth no carrots.

In 3D, `Things` (Q) opens the bag. A click or a tap uses what is in your hand on what is under the pointer, and so does F; `Use` does it straight ahead; 1 to 8 change it; G or the right button leaves what the
beam holds hanging in the air. Things can be stacked, stood on, tied to balloons and blown up, and people can be knocked over for a moment, though not in the
cart and not twice in a row. Nothing gets onto the track, and the race does not notice.

- `bag.js`: winning, keeping and wearing them. `gear3d.js`: how they look.
- `toys.js`: how things fly, bounce, stack and burst, without a screen, and which messages about them make sense.
- `toys3d.js`: the tools, and telling the others. Every page moves things for itself; whoever touched one last says how it left and where it came to rest. The site
  passes that on (`track.js`), with a limit for each person, and keeps none of it: your things leave with you.

## Files

- `horses.js`: names, quirks, families and random numbers from a seed. To add a quirk, add it to `QUIRKS`, and its looks to `draw.js`.
- `rites.js`: faiths, wishes, and horses known by name. To add a faith, add it to `FAITHS` and `MEMBERS`, its words to `rites` in `words.js`, and its vessel and stone to `draw.js`, `horse3d.js` and `style.css`.
- `race.js`: the race, one thirtieth of a second at a time, and the prices, which come from running the race 600 times with other luck.
- `season.js`: what is saved (`dead-cert.v1`) and what follows from it: the next field, graves, heirs, payouts.
- `purse.js`: your carrots, and what the site has not heard of yet.
- `words.js`: everything anyone says. `draw.js` draws one thing, `scene.js` the whole course, `sound.js` makes every sound.
- `clock.js`: when things happen in a race run together. `together.js`: the connection to the others.
- `levels.js`: XP and rewards. `levelup.js`: the badge, the page, and what the results say. `stable.js` and `career.js`: the career.
- `app.js`: the page.

`horses.js`, `rites.js`, `race.js`, `season.js`, `purse.js`, `words.js`, `clock.js`, `levels.js` and `stable.js` have no DOM and are tested with `node --test`. The same horses, graves, seed and cheers always give the same race. So a race left half way is
finished from its seed on the next visit, and reloading does not get a stake back. Two devices that disagree keep the later copy whole.
Looking at the cemetery or another tab stops the race, so nobody misses a funeral.

After changing speeds or chances, check that a random bet still returns a bit less than its stake, and one with cheers a bit more, but never one on a funeral (`rites.test.js`).
