// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { letters } = require('./letters.js');
const { TOPICS } = require('./topics.js');
const W = require('./words.js');
const show = (t, r) => letters(t, r).map(l => (l.sound ? `${l.text}:${l.sound}` : l.text)).join(' ');

test('kana, one sound at a time', () => {
  assert.equal(show('きょう'), 'きょ:kyo う:u'); assert.equal(show('きって'), 'き:ki って:tte'); assert.equal(show('コーヒー'), 'コー:koo ヒー:hii');
  assert.equal(show('まっちゃ'), 'ま:ma っちゃ:tcha'); assert.equal(show('カフェ'), 'カ:ka フェ:fe'); assert.equal(show('あっ'), 'あ:a っ');
});
test('kanji get their sound from the reading, and は, へ and を are said as markers', () => {
  assert.equal(show('お名前は何ですか。', 'おなまえは なんですか。'), 'お:o 名前:namae は:wa 何:nan で:de す:su か:ka 。');
  assert.equal(show('はい、駅へ行きます', 'はい、 えきへ いきます'), 'は:ha い:i 、 駅:eki へ:e 行:i き:ki ま:ma す:su');
  assert.equal(show('水を', 'みずを'), '水:mizu を:o'); assert.equal(show('Mサイズ', 'えむさいず'), 'M:emu サ:sa イ:i ズ:zu');
  assert.equal(letters('名前', 'なまえ')[0].kana, 'なまえ');
});
test('a missing or wrong reading leaves only the kanji without a sound', () => {
  for (const r of ['', 'ちがう', undefined]) assert.equal(show('駅は', r), '駅 は:wa');
  const long = '駅'.repeat(3) + 'の間'.repeat(140), started = Date.now(); letters(long, 'のあ'.repeat(140) + 'x'); assert.ok(Date.now() - started < 1000);
});
test('every written line and word is covered, and no text is lost', () => {
  for (const { text, kana } of [...TOPICS.flatMap(t => [...t.example, ...t.opening.ideas]), ...W.WORDS.map(w => ({ text: w.id }))]) {
    const l = letters(text, kana); assert.equal(l.map(x => x.text).join(''), text);
    for (const x of l) assert.ok(x.sound || /^[、。]+$/.test(x.text), `${text}: ${x.text}`);
  }
});
