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
      missile: '{name} was hit by a missile. It was looking for a shed.',
      bomb: 'The Department of Defense has identified everyone else as responsible. {name} included.',
    },
    how: { fence: 'a fence', stone: 'someone else\'s gravestone', piano: 'a piano', lightning: 'lightning', meteor: 'a small meteor', ufo: 'a flying saucer', hole: 'a hole', missile: 'a lost missile', bomb: 'the Department of Defense' },
    /** What the winner does first. */
    suii: ['{name} is first, and is not done yet.', '{name} wins! {He} takes a run-up. Oh no.', '{name} wins, and has clearly practised this.'],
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
      suii: ['SUIIII!', 'SUIIIIIII!', 'SUIIIIIIIIII!'],
      won: ['WE\'RE SO PROUD!', 'WHAT A WAY TO GO!', 'GET A JAR!'],
      loud: ['WE HAVE A MEGAPHONE!', 'COME OOOON!', '{name}! {name}! {name}!', 'THEY PAID TO SEE THIS!'],
      sad: ['*sniff*', '{he} HATED THIS SPORT', 'WHO DO WE CHEER FOR NOW?', 'GO... NUMBER SOMETHING'],
    },

    // ---------- funerals ----------
    /** Whoever leads it, by faith (rites.js). The joke is always the race or the horse, never the faith. */
    rites: {
      christian: ['We are gathered here quickly, because there is a race on.', 'Dearly beloved, and also number {other}.', 'We commit {name} to the turf. The turf started it.'],
      jewish: ['The rabbi says: may {his} memory be a blessing. It is already quite a story.', 'We leave a stone, so that {name} knows we came. Number {other}, do not trip over it.', 'A plain box, as is right. {name} never won anything to put in it.'],
      muslim: ['The imam asks for a quiet moment for {name}. Even number {other} stops chewing.', 'In plain white, like everyone. {name} ran better without the silks anyway.', 'The whole stand lines up, shoulder to shoulder. {name} never saw a start this straight.'],
      buddhist: ['Everything passes, says the monk. {name} mostly passed on the outside.', 'Nothing lasts, says the monk. The lead {name} had certainly did not.', 'The monk rings a bell. Number {other} thinks it is the start.'],
      shinto: ['The priest waves white paper over {name}, who would have shied at it.', 'Two claps without a sound, as is done at a funeral. {name} hated loud noises.', 'A bow for {name}. Number {other} bows too, but was eating grass.'],
      none: ['{name} believed in nothing, except breakfast.', 'No hymns, as {he} asked. Just everyone in a field, feeling awkward.', 'Let us have a moment of silence. Mind the traffic.'],
    },
    /** At the funeral of Uncle Sam, just before. */
    sam: 'Somewhere in Washington, a red telephone is ringing about {name}.',
    /** After the last funeral, when nobody is left to run; and when a ghost is. */
    empty: ['That was all of them. The track is very quiet.', 'There is nobody left to race. Please take your sandwiches with you.'],
    alone: ['{name} ran on during the funerals, and has nobody left to beat.'],
    nobody: 'Nobody won. The Department of Defense says it did',
    /** What is said about where the horse goes, when it is not into the ground. */
    ways: {
      cremation: ['{He} asked for a warm send-off.', 'The ashes go in the urn. The urn goes in the grass. Gran gets the hat.', '{He} never finished this fast.'],
      science: ['{He} goes to science. Science has been told to bring a bigger van.', 'The university is grateful. It would like to know what those legs were doing.', '{He} finally got into university.'],
    },
    eulogy: {
      wife: ['"{He} was a good husband. {He} always came home, except today."', '"{He} said {he} would be back in a minute. {He} was always an optimist."'],
      husband: ['"I told {him} to call in sick."', '"We met at a fence. It wasn\'t this fence. I am suing this fence."'],
    },
    second: ['Gran would like it known that she said this would happen.', 'The children will take over. That is not a figure of speech.', '{He} is survived by four relatives and a parking fine.', '{He} is running in a better place. It has no fences.', 'In place of flowers, the family asks for carrots.', '{His} last words were "watch this".'],
    acts: {
      piano: 'The piano will be missed as well.', ufo: 'The coffin is empty. Please don\'t shake it.', hole: 'On the bright side, the digging was already done.', missile: 'Somebody, somewhere, is filling in a form about this.', bomb: 'The Department of Defense calls the operation a success. Nobody has asked at what.',
      lightning: '{He} lit up every room, and once a field.', meteor: 'The dinosaurs send their regards.', stone: 'It is what {he} would have tripped over.',
    },
    betAgainst: 'The family knows you bet on this.',
    betOn: 'You had carrots on {him}. The family says that is between you and {him}.',
    rushed: ['The family will remember this.', 'Gran has written down your name.', 'Shame on you. They\'re off again.'],
    epitaph: {
      any: ['{He} did {his} best. This was it.', 'Told you I was tired.', 'Neigh more.', 'Finally in a stable condition.', 'Please jump over.', 'Did not finish.', '{He} came, {he} saw, {he} fell over.', 'Resting. Do not feed.'],
      fence: ['The fence won.', 'It was a small fence.'], piano: ['B flat.', 'Killed by a piano. Forte.'], stone: ['Watch out for this stone.'], ufo: ['Not actually here.'],
      lightning: ['Well done.'], meteor: ['Wrong place. Wrong time. Wrong rock.'], hole: ['Still falling, probably.'], missile: ['It was only a test.', 'Return to sender.'], bomb: ['Was standing near Uncle Sam.', 'Collateral.', 'Mission accomplished.', 'Had an oat, which looked like a weapon.'],
      cremation: ['Smaller than you remember.', 'Went out in a blaze.'], science: ['Now a diagram.', 'Second floor, third cupboard.'],
    },
// ---------- behind the races, in 3D ----------
    /** What you see of a relative, before they speak. */
    families: {
      wife: 'Married to {name}. Has packed a black dress, just in case. Always does.', husband: 'Married to {name}. Cannot watch. Is watching.', child: 'Has been told it is a very long walk {parent} is going on.',
      gran: 'Has been to four hundred races and two hundred and ten funerals.', grandad: 'Ran here in his day, uphill, both ways round.', mum: 'Would have preferred {name} to be a dentist.',
      dad: 'Taught {name} everything {he} knows. Is sorry.', accountant: 'Not family. Comes to every race. Asks about the will.', cousin: 'Nobody is sure whose cousin.',
    },
    bios: ['Came for the hats. Stayed because the gate was locked.', 'Has a system. The system is shouting.', 'Used to race. Now has knees and opinions.', 'Is only here until the rain stops. It is not raining.', 'Has not looked at the track once.',
      'Says {he} knew the winner before {he} was famous, and before {he} was confetti.', 'Bet on a gravestone, for the safety.', 'Is saving this place for someone. It has been three years.', 'Thinks this is an airport.', 'Collects horseshoes. Do not ask from where.'],
    pats: ['{name} leans on you. {He} is very heavy.', '{name} ate your sleeve.', '{name} says nothing, but warmly.', '{name} would like you to know {he} is ready.', '{name} smells of hay and nerves.', '{name} closes {his} eyes. Please don\'t stop.'],
    /** From a fan or a horse that was hit with something. */
    ouch: ['OW', 'RUDE', 'MY HAT', 'WHAT WAS THAT FOR', 'I SAW THAT', 'NOT THE FACE', 'I WILL REMEMBER THIS', 'I HAVE A LAWYER', 'AGAIN'],
    /** The other fans, by where they stand. */
    fans: {
      wizard: ['The crystal is warm. Someone sat on it.', 'I knew you would come. I say that to everyone.', 'Do not touch the ball. It is a paperweight, but a good one.'],
      any: ['Lovely day for it. For what? Nobody says.', 'I had carrots on the last one. Now I have none and a ladle.', 'Never bet on a horse that waves goodbye.', 'I only come for the funerals. The cake is better.', 'My cousin exploded here. Best day of his life.', 'Which way is the race? No, don\'t tell me.', 'I am the third wheel. Literally, look at the name tag.'],
      table: ['These sandwiches are from the last funeral. Still good!', 'Sit down. No, not there, that is Gran\'s.', 'We brought a rug. The rug has seen things.'],
      queue: ['I have been in this queue since the spring.', 'Is this the queue? I just stood behind somebody.', 'There is one door and I have been thinking about it.'],
      rail: ['You can feel the ground shake! Or it is my legs.', 'RUN! ...Sorry. Practising.', 'From here you can nearly smell the fear.'],
      stall: ['Stroke the nose, not the back. The back has plans.', 'I tell them all they will win. One in six, I am a prophet.', 'Don\'t look number three in the eye. Or any of them.'],
      ring: ['They walk in a circle so they learn where the end is.', 'Look at those ankles. No idea what I am looking for.'],
      yard: ['The vet is very good. The vet has a lot of coffins.', 'Mind the heap. It has been climbed.', 'I clean the stalls. Ask me nothing.'],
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
  const api = { ...WORDS, one, epitaphs: (how, way) => [...WORDS.epitaph.any, ...(WORDS.epitaph[how] || []), ...(WORDS.epitaph[how] || []), ...(WORDS.epitaph[way] || [])] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Words = api;
})(typeof window !== 'undefined' ? window : globalThis);
