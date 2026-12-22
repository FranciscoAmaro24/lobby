const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../kana-trainer/kana.js');
const Areas = require('./areas.js');

const area = id => Areas.AREAS.find(a => a.id === id);
const groupOf = key => K.ROWS.find(r => r.cells.some(c => c && c.id === K.parseKey(key).item.id)).group;
const scriptsOf = keys => [...new Set(keys.map(k => K.parseKey(k).script))];

test('the areas, from the start outward', () => {
  assert.deepEqual(Areas.AREAS.map(a => a.id), ['village', 'forest', 'caves', 'castle', 'volcano']);
});
test('village asks only the basic hiragana rows', () => {
  const keys = Areas.keys(area('village'), 'read');
  assert.equal(keys.length, 46);
  assert.deepEqual(scriptsOf(keys), ['h']);
  assert.deepEqual([...new Set(keys.map(groupOf))], ['basic']);
  assert.ok(keys.every(k => k.startsWith('read:')));
});
test('forest covers all hiragana, voiced and combinations', () => {
  const keys = Areas.keys(area('forest'), 'recall');
  assert.deepEqual(scriptsOf(keys), ['h']);
  assert.deepEqual([...new Set(keys.map(groupOf))].sort(), ['basic', 'combo', 'voiced']);
});
test('caves are katakana only', () => {
  const keys = Areas.keys(area('caves'), 'read');
  assert.deepEqual(scriptsOf(keys), ['k']);
  assert.equal(keys.length, Areas.keys(area('forest'), 'read').length);
});
test('the castle asks words', () => {
  assert.equal(area('castle').words, true);
  assert.ok(area('castle').enemies.every(e => e.mode === 'word'));
  assert.deepEqual(Areas.keys(area('castle'), 'word'), []);
});
test('every enemy kind has health, hit and seconds above 0, and deeper areas are tougher', () => {
  for (const a of Areas.AREAS) for (const e of a.enemies) {
    assert.ok(e.kind && ['read', 'recall', 'listen', 'word'].includes(e.mode), e.kind);
    for (const n of ['health', 'hit', 'seconds']) assert.ok(e[n] > 0, `${e.kind} ${n}`);
  }
  const most = Areas.AREAS.map(a => Math.max(...a.enemies.map(e => e.health)));
  assert.ok(most.every((h, i) => i === 0 || h > most[i - 1]), most.join());
});
test('areas open in order', () => {
  assert.deepEqual(Areas.open({ beaten: {} }), ['village']);
  assert.deepEqual(Areas.open({ beaten: { village: area('village').toOpen - 1 } }), ['village']);
  assert.deepEqual(Areas.open({ beaten: { village: area('village').toOpen } }), ['village', 'forest']);
  assert.deepEqual(Areas.open({ beaten: { forest: 99 } }), ['village'], 'an area opens only after the one before it');
  const all = Object.fromEntries(Areas.AREAS.map(a => [a.id, a.toOpen]));
  assert.deepEqual(Areas.open({ beaten: all }), ['village', 'forest', 'caves', 'castle', 'volcano']);
  assert.deepEqual(Areas.open(null), ['village']);
});

test('the volcano is past the castle: six beaten there open it, and it asks both scripts', () => {
  const v = Areas.BY_ID.get('volcano');
  assert.deepEqual(Areas.AREAS.map(a => a.id), ['village', 'forest', 'caves', 'castle', 'volcano']);
  assert.equal(Areas.BY_ID.get('castle').toOpen, 6); assert.equal(v.toOpen, Infinity);
  const all = { village: 5, forest: 6, caves: 6 };
  assert.ok(!Areas.open({ beaten: { ...all, castle: 5 } }).includes('volcano'));
  assert.ok(Areas.open({ beaten: { ...all, castle: 6 } }).includes('volcano'));
  const keys = Areas.keys(v, 'read');
  assert.ok(keys.some(k => k.startsWith('read:h:')) && keys.some(k => k.startsWith('read:k:')), 'both scripts');
  assert.deepEqual([...new Set(v.enemies.map(e => e.kind))], ['salamander', 'imp', 'phoenix', 'dragon']);
  assert.ok(v.enemies.every(e => e.seconds === 6));
  assert.equal(v.enemies.find(e => e.kind === 'dragon').health, 250);
});
test('the two bosses are marked, for what they drop', () => {
  assert.deepEqual(Areas.AREAS.flatMap(a => a.enemies).filter(e => e.boss).map(e => e.kind), ['boss', 'dragon']);
});
