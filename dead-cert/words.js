/* Everything anyone says: the commentator, the families, the priest and the gravestones. Horses.fill puts the horse in. No DOM. */
(root => {
  'use strict';
  const WORDS = {
    off: ['And they\'re off, for reasons known only to them.', 'They\'re away. Somebody left the gate open.', 'Six horses, one winner, no lawyers. They\'re off!'],
    quiet: ['{name} leads. The others have been told.', '{name} in front, looking smug about it.', 'It\'s {name}, running like {he} left the oven on.', '{name} ahead, and {he} knows we\'re watching.', 'Still {name}. The family is unbearable.'],
    mood: {
      butterfly: ['{name} has seen a butterfly.', '{name} slows down to appreciate the view.', '{name} has stopped to read a sign.'],
      phone: ['{name} is taking a call. It sounds important.', '{name} is texting an ex. Don\'t do it, {name}.'],
      wrong: ['{name} is going the wrong way!', '{name} forgot something at the start and is going back.'],
      zoomies: ['{name} has the zoomies!', '{name} remembers {he} is a horse, and goes!', '{name} heard a carrot bag open.'],
      beans: ['{name} is powered by beans!', 'A loud one from {name}. Straight past the field!'],
      rocket: ['{name}\'s rocket is lit! This was a terrible idea!'],
    },
    trip: ['{name} clips the fence!', '{name} meets the fence face first, and apologises to it.', '{name} jumps, but not enough.'],
    tripStone: ['{name} trips over a gravestone. Awful.', '{name} kicks a gravestone. There will be a letter.'],
    home: ['{name} is home, number {place}.', '{name} comes in number {place} and asks where the winner is.'],
    thrown: ['{name} is blown over the line!'],
    /** After "{name} is dead." */
    death: {
      fence: '{name} did not clear the fence.', stone: '{name} tripped over a gravestone, and will need one.', piano: 'A piano has fallen on {name}. Nobody ordered a piano.',
      lightning: '{name} was struck by lightning.', meteor: 'A small meteor has found {name}.', ufo: '{name} was taken by a flying saucer. They say it counts.', hole: '{name} fell down a hole that was not there yesterday.',
    },
    how: { fence: 'a fence', stone: 'someone else\'s gravestone', piano: 'a piano', lightning: 'lightning', meteor: 'a small meteor', ufo: 'a flying saucer', hole: 'a hole' },
    explode: {
      confetti: '{name} WINS, and explodes into confetti!', carrots: '{name} WINS, and explodes into carrots!', ponies: '{name} WINS, and explodes into two dozen smaller horses!',
      popcorn: '{name} WINS, and explodes into popcorn! It\'s buttered!', ducks: '{name} WINS, and explodes into ducks! We have no notes!',
    },
    into: { confetti: 'confetti', carrots: 'carrots', ponies: 'smaller horses', popcorn: 'popcorn', ducks: 'ducks' },
    again: ['And we\'re racing again. Try to look like you didn\'t enjoy the sandwiches.', 'Hats back on. They\'re off again.', 'That was lovely. Anyway!'],

    /** From the stand. */
    cheer: {
      any: ['RUN!', 'GO ON, {name}!', 'LEGS! USE THE LEGS!', 'THAT\'S MY {child}!', 'WE SOLD THE HOUSE!', 'KNEES UP!', 'I CAN\'T LOOK', 'DID YOU EAT?'],
      child: ['GO {parent}!', 'IS {parent} WINNING?', 'I NEED A WEE', 'FASTER, {parent}!'],
      accountant: ['THIS IS TAX DEDUCTIBLE!', 'THINK OF THE MARGINS!'],
      grandad: ['WE RAN BAREFOOT!', 'WHO\'S WINNING THE WAR?'],
      gran: ['MIND YOUR HIPS!', 'PUT A VEST ON!'],
      cousin: ['I\'M IN THE WILL, RIGHT?', 'WHOOO!'],
      lead: ['{he} GETS IT FROM ME!', 'WE\'RE RICH!', 'YES! YES! YES!', 'THAT\'S OUR {name}!'],
      last: ['IT\'S THE TAKING PART', '{he}\'S SAVING ENERGY', 'OTHER WAY? NO? OK', 'WE STILL LOVE YOU'],
      trip: ['OOH', 'UP YOU GET!', 'WALK IT OFF!', 'MY BABY!'],
      won: ['WE\'RE SO PROUD!', 'WHAT A WAY TO GO!', 'GET A JAR!'],
      loud: ['WE HAVE A MEGAPHONE!', 'COME OOOON!', '{name}! {name}! {name}!', 'THEY PAID TO SEE THIS!'],
      sad: ['*sniff*', '{he} HATED THIS SPORT', 'WHO DO WE CHEER FOR NOW?', 'GO... NUMBER SOMETHING'],
    },

    // ---------- funerals ----------
    priest: ['We are gathered here quickly, because there is a race on.', 'Dearly beloved, and also number {other}.', 'We commit {name} to the turf. The turf started it.', 'Let us bow our heads. Mind the traffic.'],
    eulogy: {
      wife: ['"{He} was a good husband. {He} always came home, except today."', '"{He} said {he} would be back in a minute. {He} was always an optimist."'],
      husband: ['"I told {him} to call in sick."', '"We met at a fence. It wasn\'t this fence. I am suing this fence."'],
    },
    second: ['Gran would like it known that she said this would happen.', 'The children will take over. That is not a figure of speech.', '{He} is survived by four relatives and a parking fine.', '{He} is running in a better place. It has no fences.', 'In place of flowers, the family asks for carrots.', '{His} last words were "watch this".'],
    acts: {
      piano: 'The piano will be missed as well.', ufo: 'The coffin is empty. Please don\'t shake it.', hole: 'On the bright side, the digging was already done.',
      lightning: '{He} lit up every room, and once a field.', meteor: 'The dinosaurs send their regards.', stone: 'It is what {he} would have tripped over.',
    },
    betAgainst: 'The family knows you bet on this.',
    betOn: 'You had carrots on {him}. The family says that is between you and {him}.',
    rushed: ['The family will remember this.', 'Gran has written down your name.', 'Shame on you. They\'re off again.'],
    epitaph: {
      any: ['{He} did {his} best. This was it.', 'Told you I was tired.', 'Neigh more.', 'Finally in a stable condition.', 'Please jump over.', 'Did not finish.', '{He} came, {he} saw, {he} fell over.', 'Resting. Do not feed.'],
      fence: ['The fence won.', 'It was a small fence.'], piano: ['B flat.', 'Killed by a piano. Forte.'], stone: ['Watch out for this stone.'], ufo: ['Not actually here.'],
      lightning: ['Well done.'], meteor: ['Wrong place. Wrong time. Wrong rock.'], hole: ['Still falling, probably.'],
    },
    warm: ['Shall we?', 'HELLO {name}!', 'WAVE, EVERYONE!', 'WHERE ARE THE TOILETS?', 'GOOD LUCK, {parent}!', 'NOBODY DIE TODAY!'],
    boards: ['HAY NOW', 'GLUE: LET\'S NOT DISCUSS IT', 'NEIGHBOURHOOD WATCH', 'BUDGET COFFINS, SIX SIZES', 'OATS. JUST OATS.', 'THIS FENCE HAS NEVER LOST', 'LIFE INSURANCE: ASK ABOUT HORSES', 'GRAN\'S SANDWICHES (FUNERALS TOO)', 'DO NOT PET THE WINNER'],
    // The lit boards along the far side, as at a football ground: all of them show one, then all the next. None of these companies exist.
    sponsors: [
      { text: 'DOOMDIPPER 3000', small: 'ONE DIP, ONE REEL', back: '#d8343c', ink: '#ffffff' },
      { text: 'THIRSTY FRIEND?', small: 'ANY DRINK, 250 CARROTS', back: '#f2a91c', ink: '#17171c' },
      { text: 'CARROT BANK', small: 'NO WITHDRAWALS', back: '#ee7a1d', ink: '#ffffff' },
      { text: 'NEIGH MOBILE', small: 'NO BARS, ONLY FENCES', back: '#1b3fa0', ink: '#ffffff' },
      { text: 'ETERNAL HAY', small: 'OFFICIAL FUNERAL PARTNER', back: '#17171c', ink: '#ffd95a' },
      { text: 'KIKO AIR', small: 'LANDS MOST DAYS', back: '#0f7d8c', ink: '#ffffff' },
    ],
  };
  /** One of a list, not the same one twice running. */
  const last = new Map();
  function one(options, rng = Math.random) {
    let i = Math.floor(rng() * options.length);
    if (options.length > 1 && last.get(options) === i) i = (i + 1) % options.length;
    last.set(options, i);
    return options[i];
  }
  const api = { ...WORDS, one, epitaphs: how => [...WORDS.epitaph.any, ...(WORDS.epitaph[how] || []), ...(WORDS.epitaph[how] || [])] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Words = api;
})(typeof window !== 'undefined' ? window : globalThis);
