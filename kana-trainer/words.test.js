// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('./words.js');

test('every word has its romaji, a meaning, and its own spelling', () => {
  assert.equal(W.BY_ID.size, W.WORDS.length);
  for (const w of W.WORDS) { assert.match(w.romaji || '', /^[a-z]+$/, w.id); assert.ok(w.meaning, w.id); assert.ok(W.understood(w, w.id), w.id); }
  for (const [kana, romaji] of [['きっぷ', 'kippu'], ['ざっし', 'zasshi'], ['まっちゃ', 'matcha'], ['コーヒー', 'koohii'], ['じてんしゃ', 'jitensha'], ['チョコレート', 'chokoreeto']]) assert.equal(W.romaji(kana), romaji);
  assert.equal(W.romaji('x'), null);
});
test('no two words are written the same, so a wrong word is never accepted', () => {
  const seen = new Map();
  for (const w of W.WORDS) for (const a of w.accepted) { assert.ok(!seen.has(a), `${a}: ${w.id} and ${seen.get(a)}`); seen.set(a, w.id); }
});
test('what was heard: kanji, katakana, punctuation and twice are fine, other words are not', () => {
  const fish = W.BY_ID.get('さかな');
  for (const t of ['魚', '魚。', 'サカナ', ' さかな! ', '魚魚']) assert.ok(W.understood(fish, t), t);
  for (const t of ['', '猫', 'さかなや', '。']) assert.ok(!W.understood(fish, t), t);
  assert.ok(W.understood(W.BY_ID.get('カメラ'), 'カメラ。')); assert.ok(W.understood(W.BY_ID.get('にほん'), '２本'));
  assert.equal(W.firstHeard('きっぷ、じてんしゃ、テレビ。'), 'きっぷ'); assert.equal(W.firstHeard('ご視聴ありがとうございました'), ''); assert.equal(W.firstHeard('単語: さかな。'), ''); assert.equal(W.firstHeard(undefined), '');
});
test('results, and words to try again come up most', () => {
  const r = {};
  W.record(r, 'さかな', false, 5); assert.deepEqual(r['さかな'], { said: 1, right: 0, last: 5, ok: false });
  W.record(r, 'ねこ', true, 6); W.record(r, 'ねこ', true, 7); assert.deepEqual(r['ねこ'], { said: 2, right: 2, last: 7, ok: true });
  assert.ok(Object.values(r).every(W.validResult)); for (const bad of [null, {}, { said: 1, right: 2, last: 1, ok: true }, { said: 1, right: 0, last: 'x', ok: true }]) assert.ok(!W.validResult(bad));
  const n = {}; for (let i = 0; i < 24_000; i++) { const w = W.pick(r, ['いぬ'], () => (i + 0.5) / 24_000).id; n[w] = (n[w] || 0) + 1; }
  assert.equal(n['いぬ'], undefined); assert.ok(n['さかな'] > n['とり'] && n['とり'] > n['ねこ']);
});
