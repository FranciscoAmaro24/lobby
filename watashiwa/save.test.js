const test = require('node:test');
const assert = require('node:assert/strict');
const Save = require('./save.js');
require('../web/pages/merge.js');
const { merge } = globalThis.LobbyMerge;

test('nonsense loads as a blank save', () => {
  for (const text of ['x', 'null', '', null, '[]', '{"beaten":"no"}']) assert.deepEqual(Save.load(text), Save.blank(), String(text));
  const odd = Save.load(JSON.stringify({ at: { x: 'far', z: 1, area: 'moon' }, beaten: { village: -3, nowhere: 2, forest: 2.5, caves: 4 }, sound: 'yes', mouse: 1, updated: -1 }));
  assert.deepEqual(odd, { ...Save.blank(), beaten: { caves: 4 } });
});
test('a valid save loads as itself', () => {
  const s = { at: { x: 3.5, z: -2, area: 'forest' }, beaten: { village: 5, forest: 1 }, sound: false, mouse: true, ride: 'skate', seen: ['walk', 'skate'], items: { crown: 1, stick: 4 }, worn: { hat: 'crown' }, updated: 1700000000000 };
  assert.deepEqual(Save.load(JSON.stringify(s)), s);
});
test('two devices: beaten counts take the larger, the position and settings the later', () => {
  const a = { at: { x: 1, z: 1, area: 'village' }, beaten: { village: 5, forest: 1 }, sound: true, updated: 10 };
  const b = { at: { x: 9, z: 9, area: 'forest' }, beaten: { village: 3, forest: 4, caves: 1 }, sound: false, updated: 20 };
  assert.deepEqual(merge('watashiwa.v1', a, b), { at: b.at, beaten: { village: 5, forest: 4, caves: 1 }, sound: false, updated: 20 });
  assert.deepEqual(merge('watashiwa.v1', b, a), merge('watashiwa.v1', a, b));
  assert.deepEqual(merge('watashiwa.v1', { beaten: 'x' }, a).beaten, a.beaten, 'an odd copy does not break joining');
});

test('the ride is kept if it is one the game knows', () => {
  const Save = require('./save.js');
  assert.equal(Save.blank().ride, 'walk');
  assert.equal(Save.load(JSON.stringify({ ride: 'bike' })).ride, 'bike');
  assert.equal(Save.load(JSON.stringify({ ride: 'jetpack' })).ride, 'walk');
  assert.equal(Save.load(JSON.stringify({ ride: 7 })).ride, 'walk');
});

test('the rides already looked at are kept, known ones only, once each', () => {
  const Save = require('./save.js');
  assert.deepEqual(Save.blank().seen, ['walk']);
  assert.deepEqual(Save.load(JSON.stringify({ seen: ['bike', 'bike', 'jetpack', 3] })).seen, ['bike']);
});

test('things found are kept by count, known ones only; worn only if owned and in its slot', () => {
  const Loot = require('./loot.js');
  const hat = Loot.ITEMS.find(i => i.slot === 'hat'), aura = Loot.ITEMS.find(i => i.slot === 'aura');
  assert.deepEqual(Save.blank().items, {}); assert.deepEqual(Save.blank().worn, {});
  const s = Save.load(JSON.stringify({ items: { [hat.id]: 3, [aura.id]: 1, jetpack: 2, x: -1 }, worn: { hat: hat.id, aura: 'jetpack', cape: aura.id } }));
  assert.deepEqual(s.items, { [hat.id]: 3, [aura.id]: 1 });
  assert.deepEqual(s.worn, { hat: hat.id });
  assert.deepEqual(Save.load(JSON.stringify({ items: { [hat.id]: 2.5 }, worn: { hat: hat.id } })).worn, {});
  assert.deepEqual(Save.load(JSON.stringify({ items: [1], worn: 'hat' })).items, {});
});
test('two devices: things found take the larger count', () => {
  const a = { beaten: {}, items: { x: 2, y: 1 }, worn: { hat: 'x' }, updated: 10 }, b = { beaten: {}, items: { x: 1, z: 4 }, worn: {}, updated: 20 };
  assert.deepEqual(merge('watashiwa.v1', a, b).items, { x: 2, y: 1, z: 4 });
  assert.deepEqual(merge('watashiwa.v1', a, b).worn, {});
});
