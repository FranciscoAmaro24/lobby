const test = require('node:test');
const assert = require('node:assert/strict');
const Loot = require('./loot.js');
const Areas = require('./areas.js');

/** A seeded generator (mulberry32), so a roll can be repeated. */
const seeded = seed => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test('five rarities in order, with their weights and colours', () => {
  assert.deepEqual(Loot.RARITIES.map(r => r.id), ['common', 'uncommon', 'rare', 'epic', 'legendary']);
  assert.deepEqual(Loot.RARITIES.map(r => r.weight), [35, 28, 20, 12, 5]);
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

test('four of five fights drop something, rarities by their weights while the area has all of them', () => {
  const rng = seeded(7), n = 20000, got = { none: 0 };
  for (let i = 0; i < n; i++) { const it = Loot.roll(rng, { area: 'castle' }); const k = it ? it.rarity : 'none'; got[k] = (got[k] || 0) + 1; }
  assert.ok(Math.abs(got.none / n - 0.2) < 0.02, `${got.none / n}`);
  // The castle has no uncommon thing, so those become the next rarity up.
  const want = { common: 0.35, rare: 0.48, epic: 0.12, legendary: 0.05 };
  for (const [r, part] of Object.entries(want)) assert.ok(Math.abs((got[r] || 0) / (n - got.none) - part) < 0.015, `${r}: ${got[r]}`);
});

test('nothing drops twice, and every thing can be found where the inventory says', () => {
  for (const { id: area } of Areas.AREAS) for (const boss of [false, true]) {
    const rng = seeded(5), have = [], here = Loot.ITEMS.filter(x => !x.areas || x.areas.includes(area));
    for (let i = 0; i < 400; i++) { const it = Loot.roll(rng, { area, boss, have }); if (it) { assert.ok(!have.includes(it.id), it.id); assert.ok(here.includes(it), it.id); have.push(it.id); } }
    assert.equal(have.length, here.length, area); assert.equal(Loot.left(area, have).length, 0);
    assert.equal(Loot.roll(rng, { area, boss, have }), null, 'nothing is left here');
  }
});

test('a boss drops every time while something is left, one rarity higher, never past legendary', () => {
  const rng = seeded(3), seen = new Set();
  for (let i = 0; i < 3000; i++) { const it = Loot.roll(rng, { area: 'castle', boss: true }); assert.ok(it); assert.notEqual(it.rarity, 'common'); seen.add(it.rarity); }
  assert.ok(seen.has('legendary') && seen.has('rare'));
  assert.ok(Loot.roll(seeded(1), { area: 'nowhere', boss: true }), 'an unknown area drops what is from anywhere');
});

test('what can be worn: owned, known, one per slot, in its own slot', () => {
  const hat = Loot.ITEMS.find(i => i.slot === 'hat'), cape = Loot.ITEMS.find(i => i.slot === 'cape');
  assert.deepEqual(Loot.wearable({ items: { [hat.id]: 1, [cape.id]: 2 }, worn: { hat: hat.id, cape: cape.id, beard: 'nope', glasses: hat.id } }), { hat: hat.id, cape: cape.id });
  assert.deepEqual(Loot.wearable({ items: {}, worn: { hat: hat.id } }), {});
  assert.deepEqual(Loot.wearable(null), {});
  assert.deepEqual(Loot.owned({ items: { [hat.id]: 1, nope: 3, [cape.id]: 0 } }), [hat.id]);
});
