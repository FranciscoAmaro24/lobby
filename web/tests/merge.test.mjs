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

test("Dead Cert's levels: XP won on two devices adds up, and a reward claimed on either is claimed", () => {
  const phone = { xp: { p: 80, c: 10 }, claimed: { 2: 1 }, updated: 5 }, computer = { xp: { p: 30, c: 60 }, claimed: { 3: 1 }, updated: 9 };
  for (const r of [merge('dead-cert.levels.v1', phone, computer), merge('dead-cert.levels.v1', computer, phone)]) { assert.deepEqual(r.xp, { p: 80, c: 60 }); assert.deepEqual(r.claimed, { 2: 1, 3: 1 }); }
});

test("Dead Cert's career: horses from both devices, an opened pack and a sold horse stay gone, the league is the later one", () => {
  const phone = { seed: 1, packs: { starter: 0, x: 'paper' }, cards: { 'starter.0': { name: 'Kevin' }, 'starter.1': 0 }, league: { races: 3 }, updated: 5 };
  const computer = { seed: 1, packs: { starter: 'starter', y: 'velvet' }, cards: { 'starter.1': { name: 'Lasagne' } }, league: { races: 7 }, updated: 9 };
  for (const r of [merge('dead-cert.career.v1', phone, computer), merge('dead-cert.career.v1', computer, phone)]) {
    assert.deepEqual(r.packs, { starter: 0, x: 'paper', y: 'velvet' }); assert.deepEqual(r.cards, { 'starter.0': { name: 'Kevin' }, 'starter.1': 0 }); assert.equal(r.league.races, 7);
  }
});

test('the course: lessons done on either device add up', () => {
  for (const [x, y] of [[['talk'], ['ask', 'talk']], [['ask', 'talk'], ['talk']]]) assert.deepEqual(merge('prompt-course.v1', { done: x }, { done: y }).done.sort(), ['ask', 'talk']);
});

test('Neigh, Your Honour: cases won on either device are won, and an old one pays once a day on both', () => {
  const phone = { won: { carrot: 250 }, again: '2027-01-02', sound: false }, computer = { won: { carrot: 150, tax: 230 }, again: '2027-01-01', sound: true };
  for (const r of [merge('horse-court.v1', phone, computer), merge('horse-court.v1', computer, phone)]) { assert.deepEqual(r.won, { carrot: 250, tax: 230 }); assert.equal(r.again, '2027-01-02'); }
  assert.equal(merge('horse-court.v1', phone, computer).sound, false);
});
