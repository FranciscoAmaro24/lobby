/* Things to wear, dropped by the enemies you beat: auras, hats, glasses, suits, capes, beards, effects for your ride, and
   weapons, each common, uncommon, rare, epic or legendary. Four of five fights won drop one, and a boss always does, one
   rarity up. Nothing owned drops again. An area drops its own things and those from anywhere. Owned things are counted in the save (save.js) as
   items, and what is worn, one per slot, as worn. No page in it, so node tests it; models.js draws them from look. */
(root => {
  const RARITIES = [
    { id: 'common', name: 'Common', weight: 35, color: '#9a9aa4' },
    { id: 'uncommon', name: 'Uncommon', weight: 28, color: '#3fa34d' },
    { id: 'rare', name: 'Rare', weight: 20, color: '#3b7dd8' },
    { id: 'epic', name: 'Epic', weight: 12, color: '#9b4fd1' },
    { id: 'legendary', name: 'Legendary', weight: 5, color: '#e8871e' },
  ].map(r => Object.freeze(r));
  const SLOTS = [
    { id: 'aura', name: 'Aura' }, { id: 'hat', name: 'Hat' }, { id: 'glasses', name: 'Glasses' }, { id: 'suit', name: 'Suit' },
    { id: 'cape', name: 'Cape' }, { id: 'beard', name: 'Beard' }, { id: 'ride', name: 'Ride effect' }, { id: 'weapon', name: 'Weapon' },
  ].map(s => Object.freeze(s));
  const DROP = 0.8; // the part of fights won that drop something (a boss always does)
  // look: what models.js draws; shape picks the build within the slot, color its main colour.
  const I = (id, slot, name, rarity, areas, shape, color) => ({ id, slot, name, rarity, ...(areas ? { areas } : {}), look: { shape, color } });
  const ITEMS = [
    I('dust-ring', 'aura', 'Dust ring', 'common', ['village'], 'ring', 0xc9b58a),
    I('leaf-swirl', 'aura', 'Leaf swirl', 'uncommon', ['forest'], 'motes', 0x5fbf4a),
    I('frost-mist', 'aura', 'Frost mist', 'rare', ['caves'], 'motes', 0x9fe3ff),
    I('ember-glow', 'aura', 'Ember glow', 'rare', ['volcano'], 'motes', 0xff7a2a),
    I('stardust', 'aura', 'Stardust', 'epic', ['castle'], 'motes', 0xd9c2ff),
    I('sun-halo', 'aura', 'Sun halo', 'legendary', null, 'halo', 0xffd24a),

    I('straw-hat', 'hat', 'Straw hat', 'common', ['village'], 'brim', 0xe3c46b),
    I('acorn-cap', 'hat', 'Acorn cap', 'common', ['forest'], 'cap', 0x8a5a2b),
    I('miner-helmet', 'hat', 'Miner\'s helmet', 'uncommon', ['caves'], 'helmet', 0xf2c230),
    I('knight-helm', 'hat', 'Knight\'s helm', 'rare', ['castle'], 'helm', 0xb8bcc6),
    I('lava-horns', 'hat', 'Lava horns', 'epic', ['volcano'], 'horns', 0xff5a1f),
    I('wizard-hat', 'hat', 'Wizard hat', 'epic', null, 'cone', 0x4b3fb8),
    I('crown', 'hat', 'Crown', 'legendary', ['castle'], 'crown', 0xf0c23a),

    I('round-specs', 'glasses', 'Round specs', 'common', null, 'round', 0x3a3a40),
    I('sunglasses', 'glasses', 'Sunglasses', 'uncommon', ['village'], 'shades', 0x1d1d22),
    I('goggles', 'glasses', 'Cave goggles', 'uncommon', ['caves'], 'goggles', 0x6b4a2a),
    I('monocle', 'glasses', 'Monocle', 'rare', ['castle'], 'monocle', 0xd8b04a),
    I('heat-visor', 'glasses', 'Heat visor', 'epic', ['volcano'], 'visor', 0xff3d3d),
    I('star-shades', 'glasses', 'Star shades', 'legendary', null, 'stars', 0xffd24a),

    I('overalls', 'suit', 'Overalls', 'common', ['village'], 'straps', 0x4a6fa5),
    I('hoodie', 'suit', 'Hoodie', 'common', ['caves'], 'plain', 0x6b6b78),
    I('leaf-tunic', 'suit', 'Leaf tunic', 'uncommon', ['forest'], 'plain', 0x4f9a3a),
    I('chainmail', 'suit', 'Chainmail', 'rare', ['castle'], 'metal', 0x9aa0aa),
    I('obsidian-armour', 'suit', 'Obsidian armour', 'epic', ['volcano'], 'metal', 0x2a1f2e),
    I('gold-suit', 'suit', 'Golden suit', 'legendary', null, 'shine', 0xe8b83a),

    I('sack-cape', 'cape', 'Sack cape', 'common', ['village'], 'cape', 0xb59a6a),
    I('moss-cloak', 'cape', 'Moss cloak', 'uncommon', ['forest'], 'cape', 0x3f7a35),
    I('bat-wings', 'cape', 'Bat wings', 'rare', ['caves'], 'wings', 0x3a2f45),
    I('royal-cape', 'cape', 'Royal cape', 'epic', ['castle'], 'cape', 0xb32638),
    I('flame-cape', 'cape', 'Flame cape', 'legendary', ['volcano'], 'cape', 0xff6a1a),

    I('stubble', 'beard', 'Stubble', 'common', null, 'stubble', 0x4a3a30),
    I('goatee', 'beard', 'Goatee', 'uncommon', ['forest'], 'goatee', 0x6b4a2a),
    I('viking-beard', 'beard', 'Viking beard', 'rare', ['caves'], 'long', 0xc2622a),
    I('wizard-beard', 'beard', 'Wizard beard', 'epic', ['castle'], 'long', 0xeeeeee),
    I('fire-beard', 'beard', 'Fire beard', 'legendary', ['volcano'], 'long', 0xff7a1a),

    I('dust-trail', 'ride', 'Dust trail', 'common', ['village'], 'trail', 0xc9b58a),
    I('leaf-trail', 'ride', 'Leaf trail', 'uncommon', ['forest'], 'trail', 0x5fbf4a),
    I('sparks', 'ride', 'Sparks', 'rare', ['caves'], 'sparks', 0xfff07a),
    I('ghost-lights', 'ride', 'Ghost lights', 'rare', ['castle'], 'sparks', 0xa8f0ff),
    I('flames', 'ride', 'Flames', 'epic', ['volcano'], 'flames', 0xff5a1f),
    I('rainbow', 'ride', 'Rainbow trail', 'legendary', null, 'rainbow', 0xffffff),

    I('stick', 'weapon', 'A good stick', 'common', ['village'], 'stick', 0x8a5a2b),
    I('wooden-sword', 'weapon', 'Wooden sword', 'common', ['forest'], 'sword', 0xb08850),
    I('spear', 'weapon', 'Spear', 'uncommon', ['village'], 'spear', 0x9aa0aa),
    I('pickaxe', 'weapon', 'Pickaxe', 'uncommon', ['caves'], 'pick', 0x8a8f98),
    I('knight-sword', 'weapon', 'Knight\'s sword', 'rare', ['castle'], 'sword', 0xd8dce4),
    I('fire-staff', 'weapon', 'Fire staff', 'epic', ['volcano'], 'staff', 0xff5a1f),
    I('katana', 'weapon', 'Katana', 'legendary', null, 'katana', 0xeef2ff),
  ].map(i => Object.freeze(i));
  const BY_ID = new Map(ITEMS.map(i => [i.id, i]));
  const RARITY = new Map(RARITIES.map((r, i) => [r.id, { ...r, rank: i }]));
  const SLOT_IDS = new Set(SLOTS.map(s => s.id));
  const TOTAL = RARITIES.reduce((n, r) => n + r.weight, 0);

  /** What an area can still drop: its own things and those from anywhere, but for what is owned (ids). */
  const left = (area, have = []) => ITEMS.filter(x => (!x.areas || x.areas.includes(area)) && !have.includes(x.id));
  /** What a won fight drops: an item that is not in have, or null. rng() gives numbers in [0, 1). A rarity with nothing left
   *  here gives way to the next one up that has something, or else the next one down. */
  function roll(rng, { area, boss = false, have = [] } = {}) {
    const drops = rng() < DROP, r = rng() * TOTAL, pick = rng(), all = left(area, have);
    if (!all.length || (!boss && !drops)) return null;
    let i = 0;
    for (let n = RARITIES[0].weight; r >= n && i < RARITIES.length - 1; n += RARITIES[++i].weight);
    if (boss) i = Math.min(i + 1, RARITIES.length - 1);
    const ids = RARITIES.map(x => x.id), rarity = [...ids.slice(i), ...ids.slice(0, i).reverse()].find(id => all.some(x => x.rarity === id));
    const pool = all.filter(x => x.rarity === rarity);
    return pool[Math.floor(pick * pool.length)];
  }
  const count = n => Number.isInteger(n) && n > 0;
  /** The ids of things owned, from a save's items. */
  const owned = save => Object.entries(save?.items && typeof save.items === 'object' ? save.items : {}).filter(([id, n]) => BY_ID.has(id) && count(n)).map(([id]) => id);
  /** What a save may be seen wearing: { slot: id }, each owned, known and in its own slot. */
  function wearable(save) {
    const have = new Set(owned(save)), worn = save?.worn && typeof save.worn === 'object' ? save.worn : {}, out = {};
    for (const s of SLOTS) { const id = worn[s.id]; if (typeof id === 'string' && have.has(id) && BY_ID.get(id).slot === s.id) out[s.id] = id; }
    return out;
  }
  const api = { RARITIES, RARITY, SLOTS, SLOT_IDS, ITEMS, BY_ID, DROP, left, roll, owned, wearable };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Loot = api;
})(typeof window !== 'undefined' ? window : globalThis);
