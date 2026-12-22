import test from 'node:test';
import assert from 'node:assert/strict';
import * as Race from '../src/race.js';

const facts = keys => ({ facts: Object.fromEntries(keys.map(k => [k, [900]])) });
const amy = { name: 'amy', kana: facts(['read:h:あ', 'read:h:い', 'read:h:う', 'read:h:か', 'read:h:き', 'read:k:か']) };
const bob = { name: 'bob', kana: facts(['read:h:あ', 'read:h:い', 'read:h:う']) };
const steady = () => 0.42;

test('what each player knows: how many kana met, and which', () => {
  assert.equal(Race.met(amy.kana).length, 6);
  assert.deepEqual(Race.met({}), []);
  assert.deepEqual(Race.met({ facts: { 'read:h:あ': [], 'nonsense': [1], 'read:x:あ': [1], 'read:h:ZZ': [1] } }), [], 'only real kana that were answered');
});

test('the weaker player gets the head start, and the questions come from what they have met', () => {
  const f = Race.start(amy, bob, steady);
  assert.equal(f.first, 'bob');
  for (let i = 0; i < 20; i++) {
    const q = Race.ask(f, steady);
    assert.ok(['あ', 'い', 'う'].includes(q.text), q.text);
    assert.equal(q.options.length, 4); assert.equal(new Set(q.options).size, 4);
    assert.ok(q.options.includes(q.answer));
    assert.ok(!('answer' in Race.shown(q)), 'the answer is not sent');
  }
});

test('a player who has met nothing still gets questions, from the first row', () => {
  const f = Race.start({ name: 'x', kana: {} }, { name: 'y', kana: {} }, steady);
  assert.ok(['あ', 'い', 'う', 'え', 'お'].includes(Race.ask(f, steady).text));
});

test('a race: the first right answer hits; a wrong answer is out for that question; four hits win', () => {
  const f = Race.start(amy, bob, steady);
  let q = Race.ask(f, steady);
  const wrong = q.options.find(o => o !== q.answer);
  assert.deepEqual(Race.answer(f, 'amy', q.n, wrong), { done: false });
  assert.deepEqual(Race.answer(f, 'amy', q.n, q.answer), { done: false }, 'no second try');
  assert.deepEqual(Race.answer(f, 'bob', q.n, q.answer), { done: true, by: 'bob' });
  assert.equal(f.health.amy, 75);
  assert.deepEqual(Race.answer(f, 'bob', q.n, q.answer), { done: false }, 'a question is answered once');
  assert.deepEqual(Race.answer(f, 'bob', q.n + 5, q.answer), { done: false }, 'only the question being asked');
  for (let i = 0; i < 3; i++) { q = Race.ask(f, steady); Race.answer(f, 'bob', q.n, q.answer); }
  assert.equal(Race.winner(f), 'bob');
});

test('both wrong: nobody is hit, the question is over', () => {
  const f = Race.start(amy, bob, steady), q = Race.ask(f, steady), wrong = q.options.find(o => o !== q.answer);
  Race.answer(f, 'amy', q.n, wrong);
  assert.deepEqual(Race.answer(f, 'bob', q.n, wrong), { done: true, by: null });
  assert.deepEqual(f.health, { amy: 100, bob: 100 });
  assert.equal(Race.winner(f), null);
});

test('someone not in the fight cannot answer', () => {
  const f = Race.start(amy, bob, steady), q = Race.ask(f, steady);
  assert.deepEqual(Race.answer(f, 'eve', q.n, q.answer), { done: false });
  assert.deepEqual(f.health, { amy: 100, bob: 100 });
});
