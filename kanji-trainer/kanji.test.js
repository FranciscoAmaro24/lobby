const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('./kanji.js');

const at = id => K.BY_ID.get(id);

test('the list: N5 and N4, each kanji once, in rows', () => {
  assert.equal(K.ITEMS.length, 247);
  assert.equal(K.ITEMS.filter(i => i.group === 'n5').length, 103);
  assert.equal(new Set(K.ITEMS.map(i => i.id)).size, K.ITEMS.length);
  assert.equal(new Set(K.ROWS.map(r => r.id)).size, K.ROWS.length);
  for (const r of K.ROWS) assert.ok(r.cells.length >= 5 && r.cells.length <= 10, r.id);
  for (const i of K.ITEMS) {
    assert.match(i.id, /^\p{Script=Han}$/u);
    assert.ok(i.meanings.length && i.meanings.every(m => /^[A-Za-z][A-Za-z' ]*$/.test(m)), i.id);
    assert.ok(i.on.every(r => /^[ァ-ヶ]+$/.test(r)), `${i.id} on`);
    assert.ok(i.kun.every(r => /^[ぁ-ゖ]+$/.test(r.kana)), `${i.id} kun`);
    assert.ok(i.word.text.includes(i.id), `${i.id} is in its word`);
    assert.match(i.word.kana, /^[ぁ-ゖー]+$/, `${i.id} word kana`);
    assert.ok(i.word.en, `${i.id} word English`);
  }
  for (const g of K.LOOKS) for (const c of g) assert.ok(K.BY_ID.has(c), `look-alike ${c} is in the list`);
});

test('readings in romaji: Hepburn first, other spellings too', () => {
  assert.deepEqual(K.romaji('シャ'), ['sha', 'sya']);
  assert.deepEqual(K.romaji('よっつ'), ['yottsu', 'yottu']);
  assert.deepEqual(K.romaji('キン'), ['kin', 'kinn']);
  assert.deepEqual(K.romaji('しゅっぱつ'), ['shuppatsu', 'shuppatu', 'syuppatsu', 'syuppatu']);
  assert.ok(K.romaji('マッチ').includes('matchi') && K.romaji('マッチ').includes('macchi'));
  assert.equal(K.romaji('ジュウ')[0], 'juu');
  assert.equal(at('食').romaji, 'shoku');
  assert.deepEqual(at('食').spellings.reading, ['shoku', 'syoku', 'taberu']);
});

test('typed answers: a meaning or a reading, with or without "to"', () => {
  const big = at('大'), eat = at('食'), clock = at('時');
  assert.equal(K.check(big, 'meaning', 'big'), 'right');
  assert.equal(K.check(big, 'meaning', 'Large '), 'right');
  assert.equal(K.check(big, 'meaning', 'la'), 'partial');
  assert.equal(K.check(big, 'meaning', 'huge'), 'wrong');
  assert.equal(K.check(eat, 'meaning', 'to eat'), 'right');
  assert.equal(K.check(clock, 'meaning', "o'clock"), 'right');
  assert.equal(K.check(clock, 'meaning', 'oclock'), 'right');
  assert.equal(K.check(eat, 'reading', 'SYOKU'), 'right');
  assert.equal(K.check(eat, 'reading', 'tabe'), 'partial');
  assert.equal(K.check(eat, 'reading', 'eat'), 'wrong');
  assert.equal(K.check(at('私'), 'meaning', 'i'), 'right');
  // On at once only when no longer answer begins with it.
  assert.ok(K.complete(big, 'meaning', 'big'));
  assert.ok(K.complete(eat, 'reading', 'taberu'));
  assert.ok(!K.complete(at('四'), 'reading', 'yon'), 'yonn is still possible');
  assert.ok(!K.complete(at('七'), 'reading', 'nana'), 'nanatsu is still possible');
  assert.ok(!K.complete(big, 'meaning', 'bi'));
});

test('options: four, the answer once, nothing that would also be right', () => {
  const pool = K.ROWS.flatMap(r => r.cells);
  for (const mode of ['recall', 'listen']) {
    for (let seed = 1; seed < 40; seed++) {
      for (const item of K.ITEMS) {
        const rng = K.seeded(seed * 1000 + K.ITEMS.indexOf(item));
        const opts = K.options(item, mode, pool.slice(0, 20), rng);
        assert.equal(opts.length, 4);
        assert.equal(opts.filter(o => o === item).length, 1);
        assert.equal(new Set(opts).size, 4);
        for (const o of opts) for (const p of opts) if (o !== p) assert.ok(!K.clash(mode, o, p), `${mode} ${item.id}: ${o.id} and ${p.id}`);
      }
      if (seed > 3) break; // every kanji, a few times over
    }
  }
  // 学 (ガク) and 校 (コウ) sound different, but 校 and 高 do not.
  assert.ok(K.clash('listen', at('校'), at('高')));
  assert.ok(!K.clash('listen', at('学'), at('校')));
  assert.ok(K.clash('recall', at('言'), at('語')), 'both are "word"');
  assert.ok(!K.clash('recall', at('山'), at('川')));
});

test('look-alikes come first in a choice', () => {
  const rng = K.seeded(7);
  const looks = K.lookalikes(at('待')).map(i => i.id);
  assert.deepEqual(looks.sort(), ['持', '時', '特'].sort());
  const opts = K.options(at('待'), 'recall', [], rng).map(i => i.id);
  assert.ok(opts.filter(c => looks.includes(c)).length >= 2, opts.join(''));
});

test('known: three right, median under the goal for the mode, no recent miss', () => {
  const facts = { 'meaning:山': [3000, 3500, 3900], 'recall:山': [3000, 3500, 3900], 'reading:川': [900, 900, -1] };
  assert.ok(K.fact(facts, 'meaning:山').known, 'typing has four seconds');
  assert.ok(!K.fact(facts, 'recall:山').known, 'choosing has three');
  assert.ok(!K.fact(facts, 'reading:川').known);
  assert.equal(K.knownAnywhere(facts), 1);
  K.record(facts, 'reading:川', 800); K.record(facts, 'reading:川', 800);
  assert.equal(K.knownAnywhere(facts), 2);
  for (let i = 0; i < 10; i++) K.record(facts, 'reading:川', 500);
  assert.equal(facts['reading:川'].length, 6);
});

test('practice brings every new kanji in, one in three, however many seen ones are unknown', () => {
  const keys = K.poolKeys('meaning', ['numbers']);
  assert.deepEqual(keys.slice(0, 3), ['meaning:一', 'meaning:二', 'meaning:三']);
  const facts = {}, stats = {}, rng = K.seeded(3), asked = [];
  let since = Infinity;
  for (let i = 0; i < 3 * keys.length; i++) {
    const p = K.pickNext(facts, stats, keys, { rng, sinceFresh: since });
    if (p.fresh) K.introduce(facts, p.key);
    K.count(stats, p.key, 'seen', null, 1000 * i);
    since = p.fresh ? 0 : since + 1; asked.push(p);
  }
  assert.deepEqual(asked.slice(0, 2).map(p => p.key), ['meaning:一', 'meaning:二'], 'the first two at once');
  assert.deepEqual(asked.filter(p => p.fresh).map(p => p.key), keys, 'every one, in list order, though none is known');
  assert.ok(asked.slice(2, 3 * keys.length - 3).every((p, i) => p.fresh === (i % 3 === 2)), 'then one in every three');
  assert.equal(K.nextRow(['numbers']).id, 'money-and-time');
  assert.equal(K.parseKey('listen:山').item, at('山'));
});
