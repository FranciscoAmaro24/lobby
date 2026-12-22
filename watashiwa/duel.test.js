const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../kana-trainer/kana.js');
const W = require('../kana-trainer/words.js');
const Areas = require('./areas.js');
const Duel = require('./duel.js');

/** Kana's saved progress, as localStorage would hold it: every read gets a fresh copy, every write re-reads. */
function memory(value = {}) {
  const box = { value };
  box.read = () => JSON.parse(JSON.stringify(box.value));
  box.write = change => { const s = box.read(); change(s); box.value = s; };
  return box;
}
/** A clock the test moves by hand. */
function clock() { const c = { t: 0 }; c.now = () => c.t; return c; }
// Row あ only, with every kana already met, so nothing new comes up.
const ROW_A = { id: 'test', rows: ['a'], scripts: ['h'], words: false };
const met = mode => Object.fromEntries(K.poolKeys(mode, ['h'], ['a']).map(k => [k, [1000, 1000]]));
const slime = { kind: 'slime', mode: 'read', health: 500, hit: 10, seconds: 10 };
function duel({ area = ROW_A, enemy = slime, facts = met(enemy.mode), value } = {}) {
  const store = memory(value || { facts, stats: {}, history: [] }), c = clock();
  return { d: Duel.create({ K, W, area, enemy, store, rng: K.seeded(7), now: c.now }), store, c };
}
const facts = (store, key) => store.value.facts[key];

test('a right answer records its time and hits the enemy, harder when quicker', () => {
  const { d, store, c } = duel();
  const q1 = Duel.ask(d); c.t += 900;
  const r1 = Duel.answer(d, q1.romaji);
  assert.equal(r1.outcome, 'right'); assert.equal(r1.hit.who, 'enemy');
  assert.deepEqual(facts(store, q1.key), [1000, 1000, 900]);
  assert.equal(store.value.stats[q1.key].right, 1);
  const q2 = Duel.ask(d); c.t += 3500;
  const r2 = Duel.answer(d, q2.romaji);
  assert.equal(facts(store, q2.key).at(-1), 3500);
  assert.ok(r1.hit.hurt > r2.hit.hurt, `${r1.hit.hurt} > ${r2.hit.hurt}`);
  assert.equal(d.foe, slime.health - r1.hit.hurt - r2.hit.hurt);
});
test('typing part of the answer does nothing yet', () => {
  const { d, store } = duel(), q = Duel.ask(d), before = facts(store, q.key).length;
  assert.equal(Duel.answer(d, q.romaji.slice(0, 1)).outcome, q.romaji.length > 1 ? 'partial' : 'right');
  if (q.romaji.length > 1) assert.equal(facts(store, q.key).length, before);
});
test('a wrong answer records a miss, hurts me, and the key comes back three questions later', () => {
  const { d, store, c } = duel();
  const missed = Duel.ask(d); c.t += 1000;
  const r = Duel.answer(d, 'q');
  assert.equal(r.outcome, 'wrong'); assert.deepEqual(r.hit, { who: 'me', hurt: slime.hit });
  assert.equal(facts(store, missed.key).at(-1), -1);
  assert.equal(d.me, Duel.HEALTH - slime.hit);
  const asked = [];
  Duel.answer(d, missed.romaji); // the retype
  for (let i = 0; i < 4; i++) { const q = Duel.ask(d); asked.push(q.key); c.t += 1000; Duel.answer(d, q.romaji); }
  assert.equal(asked[3], missed.key, asked.join());
});
test('the retype after a miss is not recorded, and does not hit', () => {
  const { d, store } = duel();
  const q = Duel.ask(d); Duel.answer(d, 'q');
  const before = JSON.stringify(store.value.facts), foe = d.foe;
  const again = Duel.ask(d);
  assert.equal(again.key, q.key); assert.equal(again.retyping, true);
  const r = Duel.answer(d, q.romaji);
  assert.equal(r.outcome, 'right'); assert.equal(r.hit, null);
  assert.equal(JSON.stringify(store.value.facts), before); assert.equal(d.foe, foe);
});
test('a fresh kana is introduced and shown, but neither timed nor recorded', () => {
  const { d, store, c } = duel({ area: Areas.BY_ID.get('village'), facts: {} });
  const q = Duel.ask(d);
  assert.equal(q.fresh, true); assert.equal(q.seconds, null);
  assert.deepEqual(facts(store, q.key), []);
  assert.equal(Duel.answer(d, 'q').outcome, 'wrong', 'a slip on a new one is not held against you');
  c.t += 20_000;
  const r = Duel.answer(d, q.romaji);
  assert.equal(r.outcome, 'right'); assert.ok(r.hit.hurt > 0);
  assert.deepEqual(facts(store, q.key), []);
  assert.equal(d.me, Duel.HEALTH);
});
test('running out of time is a miss', () => {
  const { d, store, c } = duel(), q = Duel.ask(d);
  assert.equal(q.seconds, slime.seconds);
  c.t += slime.seconds * 1000;
  const r = Duel.timeout(d);
  assert.equal(r.outcome, 'wrong'); assert.equal(facts(store, q.key).at(-1), -1);
});
test('paused time does not count, nor time before the question can be heard', () => {
  const { d, store, c } = duel();
  const q = Duel.ask(d); Duel.pause(d); c.t += 5000; Duel.resume(d); c.t += 800;
  assert.equal(Duel.elapsed(d), 800);
  Duel.answer(d, q.romaji); assert.equal(facts(store, q.key).at(-1), 800);
  const q2 = Duel.ask(d); c.t += 2000; Duel.ready(d); c.t += 700;
  Duel.answer(d, q2.romaji); assert.equal(facts(store, q2.key).at(-1), 700);
});
test('each write re-reads the store, so Kana open in another tab keeps its answers', () => {
  const { d, store, c } = duel();
  const q = Duel.ask(d);
  store.value.facts['recall:h:a'] = [1234]; store.value.rows = ['a', 'ka'];
  c.t += 900; Duel.answer(d, q.romaji);
  assert.deepEqual(store.value.facts['recall:h:a'], [1234]); assert.deepEqual(store.value.rows, ['a', 'ka']);
});
test('choices: recall and listen are answered by choosing', () => {
  const crow = { kind: 'crow', mode: 'recall', health: 500, hit: 10, seconds: 10 };
  const { d, store, c } = duel({ enemy: crow });
  const q = Duel.ask(d);
  assert.equal(q.options.length, 4); assert.ok(q.options.includes(q.text));
  c.t += 1200;
  assert.equal(Duel.answer(d, q.options.indexOf(q.text)).outcome, 'right');
  assert.equal(facts(store, q.key).at(-1), 1200);
  const q2 = Duel.ask(d);
  assert.equal(Duel.answer(d, q2.options.findIndex(o => o !== q2.text)).outcome, 'wrong');
});
test('castle words: typing the romaji is right, and goes to the words Speak keeps', () => {
  const knight = Areas.BY_ID.get('castle').enemies[0];
  const { d, store, c } = duel({ area: Areas.BY_ID.get('castle'), enemy: knight, value: {} });
  const q = Duel.ask(d);
  assert.equal(q.mode, 'word'); assert.ok(W.BY_ID.has(q.text));
  c.t += 2000;
  assert.equal(Duel.answer(d, q.romaji.slice(0, 2)).outcome, 'partial');
  assert.equal(Duel.answer(d, q.romaji).outcome, 'right');
  assert.deepEqual([store.value.words[q.text].said, store.value.words[q.text].right], [1, 1]);
  const q2 = Duel.ask(d); Duel.answer(d, 'q');
  assert.equal(store.value.words[q2.text].ok, false);
});
test('the duel ends at zero health, and end() adds one history entry per script asked', () => {
  const { d, store, c } = duel({ enemy: { ...slime, health: 1 } });
  const q = Duel.ask(d); c.t += 900;
  assert.equal(Duel.answer(d, q.romaji).over, 'won');
  Duel.end(d); Duel.end(d);
  assert.equal(store.value.history.length, 1);
  const [h] = store.value.history;
  assert.deepEqual([h.mode, h.script, h.known], ['read', 'h', K.summary(store.value.facts, K.ITEMS.map(i => K.factKey('read', 'h', i))).known]);
  const lost = duel({ enemy: { ...slime, hit: Duel.HEALTH } });
  Duel.ask(lost.d); assert.equal(Duel.answer(lost.d, 'q').over, 'lost');
});
test('a duel with nothing answered leaves no history', () => {
  const { d, store } = duel(); Duel.ask(d); Duel.end(d);
  assert.equal(store.value.history.length, 0);
});
test('a question asked while paused stays paused', () => {
  const { d, c } = duel();
  Duel.pause(d); const q = Duel.ask(d); c.t += 4000;
  assert.equal(Duel.elapsed(d), 0);
  Duel.resume(d); c.t += 600; assert.equal(Duel.elapsed(d), 600); assert.ok(q);
});

test('the fight remembers every question asked, its answer, its meaning, and whether it was missed', () => {
  const { d } = duel();
  const q1 = Duel.ask(d); Duel.answer(d, q1.romaji);
  const q2 = Duel.ask(d); Duel.answer(d, 'zzz'); Duel.answer(d, q2.romaji);
  assert.deepEqual(d.asked, [
    { text: q1.text, romaji: q1.romaji, meaning: null, missed: false },
    { text: q2.text, romaji: q2.romaji, meaning: null, missed: true }]);
  const w = duel({ enemy: { kind: 'knight', mode: 'word', health: 500, hit: 10, seconds: 12 }, value: { facts: {}, stats: {}, history: [], words: {} } });
  const q = Duel.ask(w.d); Duel.answer(w.d, q.romaji);
  assert.equal(w.d.asked[0].meaning, q.meaning); assert.ok(q.meaning);
});

test('one answer from elsewhere (a duel with a player) counts as Kana practice, right with its time or wrong', () => {
  const Duel = require('./duel.js'), K = require('../kana-trainer/kana.js');
  let saved = { other: 1 };
  const store = { read: () => saved, write: change => { const s = structuredClone(saved); change(s); saved = s; } };
  Duel.practice(K, store, 'read:h:あ', 812);
  Duel.practice(K, store, 'read:h:あ', null);
  assert.deepEqual(saved.facts['read:h:あ'], [812, -1]);
  assert.equal(saved.other, 1);
  assert.ok(saved.stats && Object.keys(saved.stats).length > 0);
  Duel.practice(K, store, 'nonsense', 5);
  assert.equal(saved.facts.nonsense, undefined, 'only real kana');
});
