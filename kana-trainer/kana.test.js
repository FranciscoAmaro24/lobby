// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('./kana.js');

test('the chart has every kana once', () => {
  const count = g => K.ITEMS.filter(i => i.group === g).length;
  assert.equal(count('basic'), 46);
  assert.equal(count('voiced'), 25);
  assert.equal(count('combo'), 33);
  assert.equal(new Set(K.ITEMS.map(i => i.id)).size, K.ITEMS.length);
  assert.equal(new Set(K.ROWS.map(r => r.id)).size, K.ROWS.length);
});

test('katakana is derived correctly', () => {
  const pairs = { あ: 'ア', か: 'カ', し: 'シ', つ: 'ツ', ん: 'ン', を: 'ヲ', ぢ: 'ヂ', ぽ: 'ポ', きゃ: 'キャ', しょ: 'ショ', ぴゅ: 'ピュ' };
  for (const [h, k] of Object.entries(pairs)) {
    assert.equal(K.toKata(h), k);
    assert.equal(K.toHira(k), h);
  }
  for (const i of K.ITEMS) assert.match(K.kana(i, 'k'), /^[ァ-ヶ]+$/u);
});

test('typed answers: Hepburn and the other spellings, judged as they are typed', () => {
  const by = id => K.BY_ID.get(id);
  assert.equal(K.check(by('し'), 'shi'), 'right');
  assert.equal(K.check(by('し'), 'si'), 'right');
  assert.equal(K.check(by('し'), 'sh'), 'partial');
  assert.equal(K.check(by('し'), 'Shi '), 'right');
  assert.equal(K.check(by('し'), 'chi'), 'wrong');
  assert.equal(K.check(by('つ'), 'tu'), 'right');
  assert.equal(K.check(by('を'), 'o'), 'right');
  assert.equal(K.check(by('ぢ'), 'di'), 'right');
  assert.equal(K.check(by('じゃ'), 'jya'), 'right');
  assert.equal(K.check(by('か'), 'x'), 'wrong');
});

test('options: four distinct kana, never two that sound alike, answer place uniform', () => {
  const rng = K.seeded(3);
  const place = [0, 0, 0, 0];
  for (let n = 0; n < 4000; n++) {
    const item = K.ITEMS[n % K.ITEMS.length], script = n % 2 ? 'k' : 'h';
    const pool = K.ROWS.slice(0, 3).flatMap(r => r.cells.filter(Boolean));
    const opts = K.options(item, script, pool, rng);
    assert.equal(opts.length, 4);
    assert.equal(new Set(opts).size, 4);
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) assert.ok(!K.sameSound(opts[a], opts[b]), `${opts[a].id} ${opts[b].id}`);
    place[opts.indexOf(item)]++;
  }
  for (const p of place) assert.ok(Math.abs(p - 1000) < 100, place.join(' '));
});

test('options start with look-alikes', () => {
  const rng = K.seeded(5);
  const tsu = K.BY_ID.get('つ');
  let hits = 0;
  for (let n = 0; n < 200; n++) if (K.options(tsu, 'k', [], rng).some(o => o.id === 'し')) hits++;
  assert.equal(hits, 200);
  assert.deepEqual(K.lookalikes(K.BY_ID.get('きゃ'), 'h').map(i => i.id), ['ちゃ']);
});

test('facts: median of the last five right answers, known after three quick right ones', () => {
  const facts = {};
  const key = 'read:h:か';
  assert.equal(K.fact(facts, key).seen, false);
  K.introduce(facts, key);
  assert.deepEqual(K.fact(facts, key), { seen: true, tries: 0, median: null, missed: false, known: false });
  for (const ms of [900, 1000, 1100]) K.record(facts, key, ms);
  assert.equal(K.fact(facts, key).known, true);
  K.record(facts, key, null);
  assert.equal(K.fact(facts, key).known, false);
  for (const ms of [800, 800, 800, 800]) K.record(facts, key, ms);
  assert.equal(facts[key].length, 6);
  assert.equal(K.fact(facts, key).known, true);
});

test('pick brings in new kana a few at a time, in chart order', () => {
  const keys = K.poolKeys('read', ['h'], ['a', 'ka']);
  assert.equal(keys.length, 10);
  const facts = {}, rng = K.seeded(9), order = [];
  let last = { fresh: false }, recent = [];
  for (let n = 0; n < 40; n++) {
    last = K.pick(facts, keys, { rng, recent, lastFresh: last.fresh });
    recent = [...recent, last.key].slice(-4);
    if (last.fresh) { order.push(last.key); K.introduce(facts, last.key); }
    else K.record(facts, last.key, 3000); // always slow, so nothing becomes known
    const shaky = keys.filter(k => K.fact(facts, k).seen && !K.fact(facts, k).known).length;
    assert.ok(shaky <= 4, `${shaky} unknown at once`);
  }
  assert.deepEqual(order, keys.slice(0, 4));

  // Once those are known, more come in.
  for (const k of keys.slice(0, 4)) for (let i = 0; i < 3; i++) K.record(facts, k, 700);
  const next = K.pick(facts, keys, { rng });
  assert.deepEqual(next, { key: keys[4], fresh: true });
});

test('pick asks slow and missed kana more than quick ones', () => {
  const keys = K.poolKeys('read', ['h'], ['a']);
  const facts = {};
  for (const k of keys) for (let i = 0; i < 5; i++) K.record(facts, k, 700);
  for (let i = 0; i < 5; i++) K.record(facts, keys[2], 3000);
  const rng = K.seeded(1), hits = {};
  for (let n = 0; n < 3000; n++) { const { key } = K.pick(facts, keys, { rng }); hits[key] = (hits[key] || 0) + 1; }
  assert.ok(hits[keys[2]] > 0.8 * 3000, JSON.stringify(hits));
});

test('summary and next row', () => {
  const keys = K.poolKeys('recall', ['h', 'k'], ['a']);
  assert.equal(keys.length, 10);
  const facts = {};
  for (let i = 0; i < 3; i++) K.record(facts, keys[0], 1000);
  K.record(facts, keys[1], 2000);
  assert.deepEqual(K.summary(facts, keys), { total: 10, seen: 2, known: 1, average: 1500 });
  assert.equal(K.nextRow(['a', 'ka']).id, 'sa');
  assert.equal(K.nextRow(K.ROWS.map(r => r.id)), null);
  assert.equal(K.parseKey(keys[5]).item.id, 'あ');
  assert.equal(K.parseKey(keys[5]).script, 'k');
});

test('lifetime counts per kana', () => {
  const stats = {}, key = 'read:k:シ';
  K.count(stats, key, 'seen', null, 100);
  K.count(stats, key, 'right', 1200);
  K.count(stats, key, 'seen', null, 200);
  K.count(stats, key, 'wrong');
  K.count(stats, key, 'seen', null, 300);
  K.count(stats, key, 'right', 900.4);
  assert.deepEqual(stats[key], { seen: 3, right: 2, wrong: 1, best: 900, last: 300 });
  assert.ok(K.validCount(stats[key]));
  assert.ok(!K.validCount({ seen: -1, right: 0, wrong: 0, best: null, last: null }));
  assert.ok(!K.validCount({ seen: 1, right: 0, wrong: 0, best: 'x', last: null }));
});
