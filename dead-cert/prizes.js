/* What a won bet drops: things to wear, tools, and things to play with behind the stables. A bet that makes a profit, with LEAST
   carrots or more on the race, always drops something, and the longer the odds, the rarer. Nothing owned drops again.
   Kept in the account as dead-cert.prizes.v1: { items: { id: 1 }, worn: { slot: id }, updated }. No DOM; gear3d.js and toys3d.js draw them. */
(root => {
  'use strict';
  const LEAST = 50;
  const RARITIES = [['common', 'Common', 40, '#77777f'], ['uncommon', 'Uncommon', 28, '#2f8a3d'], ['rare', 'Rare', 18, '#2f6cc0'], ['epic', 'Epic', 10, '#8a3fc0'], ['legendary', 'Legendary', 4, '#c96a0a']]
    .map(([id, name, weight, color], rank) => Object.freeze({ id, name, weight, color, rank }));
  const SLOTS = [['tool', 'In your hand'], ['hat', 'Head'], ['face', 'Face'], ['back', 'Back'], ['body', 'Clothes'], ['thing', 'Things to put down']].map(([id, name]) => Object.freeze({ id, name }));
  const I = (id, slot, rarity, name, text) => Object.freeze({ id, slot, rarity, name, text });
  const ITEMS = [
    I('pan', 'tool', 'common', 'Frying pan', 'Hits things. They go.'),
    I('baguette', 'tool', 'uncommon', 'Yesterday\'s baguette', 'Harder than the pan, and longer.'),
    I('balloons', 'tool', 'uncommon', 'Balloon pump', 'Ties a balloon to anything. Three will lift a piano.'),
    I('glove', 'tool', 'rare', 'Glove on a spring', 'Reaches further than is fair.'),
    I('blower', 'tool', 'rare', 'Leaf blower', 'There are no leaves. Hold it down.'),
    I('beam', 'tool', 'epic', 'Borrowing beam', 'Picks things up from afar. Swing and let go to throw; it can also leave them hanging in the air.'),
    I('cannon', 'tool', 'epic', 'Party cannon', 'Confetti, at speed.'),
    I('launcher', 'tool', 'legendary', 'Carrot launcher', 'Aim at your own feet once. Everyone does.'),

    I('cone-hat', 'hat', 'common', 'Traffic cone', 'Found on the way home.'),
    I('bucket', 'hat', 'common', 'Bucket', 'Helps you not to see the race.'),
    I('saucepan', 'hat', 'uncommon', 'Saucepan', 'Goes with the frying pan.'),
    I('jockey-cap', 'hat', 'uncommon', 'Jockey\'s cap', 'There are no jockeys here. Ask no questions.'),
    I('wreath', 'hat', 'rare', 'Funeral wreath', 'Somebody was not using it any more.'),
    I('horse-head', 'hat', 'epic', 'Horse head', 'The horses are not fooled. They are flattered.'),
    I('tiny-horse', 'hat', 'legendary', 'A very small horse', 'It lives up there now.'),

    I('carrot-nose', 'face', 'common', 'Carrot nose', 'Do not lean over the stable door.'),
    I('moustache', 'face', 'common', 'Moustache', 'For betting under another name.'),
    I('red-blue', 'face', 'uncommon', 'Red and blue glasses', 'You are already in 3D.'),
    I('patch', 'face', 'rare', 'Eye patch', 'Halves what you see of your losses.'),

    I('hay-pack', 'back', 'common', 'Hay for later', 'You will make friends.'),
    I('bunch', 'back', 'uncommon', 'Bunch of balloons', 'Not quite enough of them.'),
    I('coffin-pack', 'back', 'rare', 'Coffin', 'Always be ready.'),
    I('rocket-pack', 'back', 'epic', 'Used rocket', 'It has gone off once already.'),
    I('gold-wings', 'back', 'legendary', 'Golden wings', 'From a horse who did not need them in the end.'),

    I('hi-vis', 'body', 'common', 'High-visibility vest', 'Nobody asks what you are doing.'),
    I('silks', 'body', 'common', 'Racing silks', 'Red and white, and hardly singed.'),
    I('mourning', 'body', 'uncommon', 'Funeral suit', 'Comes with a handkerchief.'),
    I('barrel-suit', 'body', 'rare', 'Barrel with straps', 'What the bookmaker left you.'),
    I('gold-silks', 'body', 'legendary', 'Golden silks', 'Tasteful, from very far away.'),

    I('bathtub', 'thing', 'common', 'Bathtub', 'Seats one, or a very calm two.'),
    I('toilet', 'thing', 'common', 'Toilet', 'Vacant at last.'),
    I('duck', 'thing', 'uncommon', 'Enormous duck', 'Bounces. Judges.'),
    I('fridge', 'thing', 'uncommon', 'Fridge', 'Full of parsnips. That is why it is yours.'),
    I('coffin', 'thing', 'rare', 'Spare coffin', 'Stackable.'),
    I('piano', 'thing', 'rare', 'The piano', 'Yes. That one.'),
    I('drum', 'thing', 'epic', 'Do Not Drop', 'You are going to drop it.'),
    I('statue', 'thing', 'legendary', 'Statue of a winner', 'Before.'),
  ];
  /** Everybody has these to put down. */
  const FREE = [I('cone', 'thing', 'common', 'Cone', 'Light.'), I('bale', 'thing', 'common', 'Hay bale', 'Good for stacking.'), I('crate', 'thing', 'common', 'Crate', 'Empty. Probably.')];
  const BY_ID = new Map([...ITEMS, ...FREE].map(x => [x.id, x])), RARITY = new Map(RARITIES.map(r => [r.id, r])), SLOT_IDS = new Set(SLOTS.map(s => s.id));

  const object = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const owned = save => ITEMS.filter(x => object(save?.items)[x.id] > 0).map(x => x.id);
  /** What can be seen on someone: known things, each in its own place. have: only of these. */
  function wearable(worn, have = null) {
    const out = {}; for (const { id: slot } of SLOTS) { const id = object(worn)[slot]; if (slot !== 'thing' && typeof id === 'string' && BY_ID.get(id)?.slot === slot && (!have || have.includes(id))) out[slot] = id; }
    return out;
  }
  /** Reads a saved copy. Anything odd in it is dropped. */
  function load(text) {
    let d = null; try { d = JSON.parse(text); } catch { /* none, or broken */ }
    const items = Object.fromEntries(owned(d).map(id => [id, 1]));
    return { items, worn: wearable(d?.worn, Object.keys(items)), updated: Number.isFinite(d?.updated) ? d.updated : 0 };
  }
  /** How good a race was for this: what the best of the bets that came in pays, or 0 for no prize. */
  function worth(settled) {
    const staked = settled.reduce((sum, b) => sum + b.stake, 0), back = settled.reduce((sum, b) => sum + b.back, 0);
    return staked >= LEAST && back > staked ? Math.max(...settled.filter(b => b.back).map(b => b.pays)) : 0;
  }
  /** One thing not in have, or null when there is nothing left. pays: from worth(). The first prize is always a tool, as the rest is more fun with one. */
  function roll(rng, pays, have) {
    let left = ITEMS.filter(x => !have.includes(x.id)); if (!have.some(id => BY_ID.get(id)?.slot === 'tool')) left = left.filter(x => x.slot === 'tool');
    if (!left.length || !(pays > 0)) return null;
    const weights = RARITIES.map(r => (left.some(x => x.rarity === r.id) ? r.weight * Math.max(1, pays) ** (r.rank * 0.3) : 0)); let at = rng() * weights.reduce((a, b) => a + b, 0);
    const k = weights.findIndex(w => w > 0 && (at -= w) < 0), rarity = RARITIES[k < 0 ? weights.findLastIndex(w => w > 0) : k].id, pool = left.filter(x => x.rarity === rarity);
    return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  }
  const api = { LEAST, RARITIES, RARITY, SLOTS, SLOT_IDS, ITEMS, FREE, BY_ID, owned, wearable, load, worth, roll };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Prizes = api;
})(typeof window !== 'undefined' ? window : globalThis);
