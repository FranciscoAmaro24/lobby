const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('./words.js');
const G = require('./grammar.js');

test('every lesson has a title, an explanation, two or three examples and a check', () => {
  assert.ok(G.LESSONS.length >= 12);
  assert.equal(new Set(G.LESSONS.map(l => l.id)).size, G.LESSONS.length);
  for (const l of G.LESSONS) {
    assert.ok(l.title && l.explain, l.id);
    assert.ok(l.examples.length >= 2 && l.examples.length <= 4, l.id);
    for (const e of l.examples) assert.ok(e.words.length && e.en, l.id);
  }
});

test('romaji follows Kana, and only は, へ and を are said differently (wa, e, o)', () => {
  assert.equal(G.romaji({ words: ['わたし', ['は', 'wa'], 'がくせい', 'です'] }), 'watashi wa gakusei desu');
  assert.equal(G.text({ words: ['わたし', ['は', 'wa'], 'がくせい', 'です'] }), 'わたしはがくせいです。');
  const SAID = { は: 'wa', へ: 'e', を: 'o' };
  for (const l of G.LESSONS) for (const e of [...l.examples, l.check]) for (const w of e.words) {
    if (Array.isArray(w)) assert.equal(SAID[w[0]], w[1], `${l.id}: ${w[0]}`);
    else assert.ok(!['は', 'へ', 'を'].includes(w), `${l.id}: ${w} as a particle is marked with how it is said`);
  }
});

test('every word in the examples is a particle, a grammar word, in the word list, or a checked extra', () => {
  const known = w => G.PARTICLES.has(w) || G.GRAMMAR.has(w) || W.BY_ID.has(w) || Object.hasOwn(G.EXTRA, w);
  for (const l of G.LESSONS) for (const e of [...l.examples, l.check]) for (const w of e.words) {
    const word = Array.isArray(w) ? w[0] : w;
    if (word !== G.BLANK) assert.ok(known(word), `${l.id}: ${word}`);
  }
  for (const [form, base] of Object.entries(G.EXTRA)) assert.ok(W.BY_ID.has(base) || G.CHECKED.has(base), `${form}: ${base}`);
});

test('each check has one blank and four different options, the answer among them', () => {
  for (const l of G.LESSONS) {
    const c = l.check;
    assert.equal(c.words.filter(w => w === G.BLANK).length, 1, l.id);
    assert.equal(c.options.length, 4, l.id); assert.equal(new Set(c.options).size, 4, l.id);
    assert.ok(c.options.includes(c.answer), l.id);
    assert.ok(c.en, l.id);
  }
});

test('a check is marked: right, or wrong with the answer', () => {
  const c = G.LESSONS.find(l => l.id === 'wa').check;
  assert.deepEqual(G.mark(c, c.answer), { right: true, answer: c.answer });
  assert.deepEqual(G.mark(c, c.options.find(o => o !== c.answer)), { right: false, answer: c.answer });
});
