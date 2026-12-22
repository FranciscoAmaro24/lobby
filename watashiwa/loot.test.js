const test = require('node:test');
const assert = require('node:assert/strict');
const Loot = require('./loot.js');
const Areas = require('./areas.js');

/** A seeded generator (mulberry32), so a roll can be repeated. */
const seeded = seed => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test('five rarities in order, with their weights and colours', () => {
  assert.deepEqual(Loot.RARITIES.map(r => r.id), ['common', 'uncommon', 'rare', 'epic', 'legendary']);
  assert.deepEqual(Loot.RARITIES.map(r => r.weight), [60, 25, 10, 4, 1]);
  for (const r of Loot.RARITIES) assert.match(r.color, /^#[0-9a-f]{6}$/);
});

test('the catalog: unique ids, every slot with several rarities, known areas only', () => {
  assert.deepEqual(Loot.SLOTS.map(s => s.id), ['aura', 'hat', 'glasses', 'suit', 'cape', 'beard', 'ride', 'weapon']);
  assert.ok(Loot.ITEMS.length >= 40 && Loot.ITEMS.length <= 70, `${Loot.ITEMS.length}`);
  assert.equal(new Set(Loot.ITEMS.map(i => i.id)).size, Loot.ITEMS.length);
  for (const i of Loot.ITEMS) {
    assert.match(i.id, /^[a-z0-9-]{2,20}$/, i.id);
    assert.ok(Loot.SLOT_IDS.has(i.slot), i.id); assert.ok(Loot.RARITY.has(i.rarity), i.id); assert.ok(i.name, i.id);
    for (const a of i.areas || []) assert.ok(Areas.BY_ID.has(a), `${i.id}: ${a}`);
  }
  for (const s of Loot.SLOTS) assert.ok(new Set(Loot.ITEMS.filter(i => i.slot === s.id).map(i => i.rarity)).size >= 3, s.id);
  for (const r of Loot.RARITIES) assert.ok(Loot.ITEMS.some(i => i.rarity === r.id), r.id);
});

test('a seeded roll repeats', () => {
  const a = Array.from({ length: 50 }, (_, i) => Loot.roll(seeded(i), { area: 'forest' })?.id ?? null);
  const b = Array.from({ length: 50 }, (_, i) => Loot.roll(seeded(i), { area: 'forest' })?.id ?? null);
  assert.deepEqual(a, b);
});

test('about half of the fights drop something, rarities by their weights', () => {
  const rng = seeded(7), n = 20000, got = { none: 0 };
  for (let i = 0; i < n; i++) { const it = Loot.roll(rng, { area: 'village' }); const k = it ? it.rarity : 'none'; got[k] = (got[k] || 0) + 1; }
  assert.ok(Math.abs(got.none / n - 0.5) < 0.02, `${got.none / n}`);
  const dropped = n - got.none;
  for (const r of Loot.RARITIES) assert.ok(Math.abs((got[r.id] || 0) / dropped - r.weight / 100) < 0.015, `${r.id}: ${(got[r.id] || 0) / dropped}`);
});

test('a boss always drops, one rarity higher, never past legendary', () => {
  const rng = seeded(3), seen = new Set();
  for (let i = 0; i < 3000; i++) { const it = Loot.roll(rng, { area: 'castle', boss: true }); assert.ok(it); assert.notEqual(it.rarity, 'common'); seen.add(it.rarity); }
  assert.ok(seen.has('legendary') && seen.has('uncommon'));
});

test('an area\'s own things come first, the rest from anywhere', () => {
  const rng = seeded(11);
  for (let i = 0; i < 2000; i++) {
    const it = Loot.roll(rng, { area: 'volcano' });
    if (!it) continue;
    const here = Loot.ITEMS.filter(x => x.rarity === it.rarity && (!x.areas || x.areas.includes('volcano')));
    if (here.length) assert.ok(here.includes(it), `${it.id} is the volcano's, or from anywhere`);
  }
  assert.ok(Loot.roll(seeded(1), { area: 'nowhere', boss: true }), 'an unknown area still drops');
});

test('what can be worn: owned, known, one per slot, in its own slot', () => {
  const hat = Loot.ITEMS.find(i => i.slot === 'hat'), cape = Loot.ITEMS.find(i => i.slot === 'cape');
  assert.deepEqual(Loot.wearable({ items: { [hat.id]: 1, [cape.id]: 2 }, worn: { hat: hat.id, cape: cape.id, beard: 'nope', glasses: hat.id } }), { hat: hat.id, cape: cape.id });
  assert.deepEqual(Loot.wearable({ items: {}, worn: { hat: hat.id } }), {});
  assert.deepEqual(Loot.wearable(null), {});
  assert.deepEqual(Loot.owned({ items: { [hat.id]: 1, nope: 3, [cape.id]: 0 } }), [hat.id]);
});
