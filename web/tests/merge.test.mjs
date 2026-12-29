import test from 'node:test';
import assert from 'node:assert/strict';
import '../pages/merge.js';
const { merge } = globalThis.LobbyMerge;

test('sessions from both devices are kept once, in order', () => {
  const r = merge('math-trainer.v1', { cfg: 1, sessions: [{ at: 1 }, { at: 3 }] }, { cfg: 2, sessions: [{ at: 1 }, { at: 2 }] });
  assert.deepEqual(r, { cfg: 1, sessions: [{ at: 1 }, { at: 2 }, { at: 3 }] });
});
test('times tables keep the fuller list, then the newer copy', () => {
  const r = merge('math-trainer.tables.v1', { facts: { a: [1], b: [1, 2] }, history: [{ at: 1 }] }, { facts: { a: [9], b: [3], c: [4] }, history: [{ at: 2 }] });
  assert.deepEqual(r.facts, { a: [9], b: [1, 2], c: [4] }); assert.equal(r.history.length, 2);
});
test('each kana keeps its latest practice', () => {
  const r = merge('kana-trainer.v1', { facts: { x: [1], y: [1] }, stats: { x: { last: 5 }, y: { last: 1 } } }, { facts: { x: [2], y: [2], z: [2] }, stats: { x: { last: 4 }, y: { last: 2 } } });
  assert.deepEqual(r.facts, { x: [1], y: [2], z: [2] }); assert.deepEqual(r.stats, { x: { last: 5 }, y: { last: 2 } });
});
test('a missing side gives the other', () => { assert.deepEqual(merge('kana-trainer.v1', null, { a: 1 }), { a: 1 }); assert.deepEqual(merge('kana-trainer.v1', { a: 1 }, null), { a: 1 }); });
test('each spoken word keeps its latest result', () => {
  const r = merge('kana-trainer.v1', { words: { x: { last: 5 }, y: { last: 1 } } }, { words: { x: { last: 4 }, y: { last: 2 }, z: { last: 3 } } });
  assert.deepEqual(r.words, { x: { last: 5 }, y: { last: 2 }, z: { last: 3 } });
  assert.deepEqual(merge('kana-trainer.v1', { words: { x: { last: 5 } } }, {}).words, { x: { last: 5 } });
});

test('Kanji joins as Kana does: each kanji keeps the copy practised last', () => {
  const r = merge('kanji-trainer.v1', { facts: { 'meaning:山': [1] }, stats: { 'meaning:山': { last: 5 } }, history: [{ at: 1 }] },
    { facts: { 'meaning:山': [2], 'recall:川': [2] }, stats: { 'meaning:山': { last: 9 }, 'recall:川': { last: 1 } }, history: [{ at: 2 }] });
  assert.deepEqual(r.facts, { 'meaning:山': [2], 'recall:川': [2] });
  assert.deepEqual(r.history.map(h => h.at), [1, 2]);
});

test("Kana's Words sessions from both devices are kept; its settings come from this one", () => {
  const r = merge('kana-trainer.v1', { reading: { script: 'k', runs: [{ at: 1 }, { at: 3 }], seen: ['a', 'b'] } }, { reading: { script: 'h', count: 5, runs: [{ at: 2 }], seen: ['b', 'c'] } });
  assert.deepEqual(r.reading, { script: 'k', count: 5, runs: [{ at: 1 }, { at: 2 }, { at: 3 }], seen: ['a', 'b', 'c'] });
  assert.equal(merge('kana-trainer.v1', { facts: {} }, { facts: {} }).reading, undefined);
});

test('Dead Cert keeps the later copy whole: carrots cannot be joined', () => {
  const older = { carrots: 5000, races: 3, updated: 10 }, newer = { carrots: 20, races: 4, updated: 20 };
  assert.deepEqual(merge('dead-cert.v1', older, newer), newer); assert.deepEqual(merge('dead-cert.v1', newer, older), newer);
});

test('the course: bought on one device is bought, and lessons add up', () => {
  const a = { owned: false, done: ['talk'] }, b = { owned: true, done: ['ask', 'talk'] };
  for (const [x, y] of [[a, b], [b, a]]) { const m = merge('prompt-course.v1', x, y); assert.equal(m.owned, true); assert.deepEqual([...m.done].sort(), ['ask', 'talk']); }
});
