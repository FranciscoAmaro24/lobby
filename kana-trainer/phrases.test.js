const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('./phrases.js');

const typing = (text, typed) => P.progress(P.pieces(text), typed).state;

test('the list: words, phrases and sentences, each once, all typeable', () => {
  assert.equal(new Set(P.ITEMS.map(i => i.id)).size, P.ITEMS.length);
  for (const kind of Object.keys(P.KINDS)) assert.ok(P.ITEMS.filter(i => i.kind === kind).length >= 30, kind);
  for (const i of P.ITEMS) {
    assert.match(i.text, /^[ぁ-ゖァ-ヶー ]+[?？]?$/u, i.text);
    assert.ok(i.meaning, i.text);
    // Its own romaji, typed with or without spaces, is right.
    assert.equal(typing(i.text, i.romaji), 'right', `${i.text} ${i.romaji}`);
    assert.equal(typing(i.text, i.romaji.replace(/ /g, '')), 'right', i.text);
  }
  for (const s of ['h', 'k', 'both']) assert.ok(P.choose(s, ['w', 'p', 's']).length >= 30, s);
  assert.ok(P.ITEMS.some(i => i.script === 'mixed'), 'sentences with loanwords');
});

test('romaji: Hepburn shown, other spellings typed', () => {
  const shown = text => P.romaji(P.pieces(text));
  assert.equal(shown('わたしは がくせいです'), 'watashiwa gakuseidesu');
  assert.equal(shown('コーヒー'), 'koohii');
  assert.equal(shown('スパゲッティ'), 'supagetti');
  assert.equal(shown('ほんを よみます'), 'hono yomimasu');
  assert.equal(shown('ちょっと まって ください'), 'chotto matte kudasai');
  assert.equal(typing('コーヒー', 'ko-hi-'), 'right');
  assert.equal(typing('わたしは がくせいです', 'watasiha gakuseidesu'), 'right');
  assert.equal(typing('ほんを よみます', 'honnwoyomimasu'), 'right');
  assert.equal(typing('いっしょに', 'issyoni'), 'right');
  assert.equal(typing('ちょっと', 'tyotto'), 'right');
  assert.equal(typing('こんにちは', 'konnnichiha'), 'right');
  // は is wa only where it ends a word.
  assert.equal(typing('はずかしい', 'wazukashii'), 'wrong');
  assert.equal(typing('がっこうへ いきます', 'gakkoueikimasu'), 'right');
});

test('progress: how far the typing has got, and where a letter goes wrong', () => {
  const parts = P.pieces('わたしは がくせいです');
  assert.deepEqual(P.progress(parts, ''), { state: 'partial', done: 0 });
  assert.deepEqual(P.progress(parts, 'wata'), { state: 'partial', done: 2 });
  assert.deepEqual(P.progress(parts, 'watash'), { state: 'partial', done: 2 });
  assert.deepEqual(P.progress(parts, 'watashiwa'), { state: 'partial', done: 5 }, 'the space after a word counts as done');
  assert.equal(P.progress(parts, 'watashix').state, 'wrong');
  assert.equal(P.progress(parts, 'Watashi Wa ').state, 'partial', 'case and spaces do not matter');
  assert.deepEqual(P.progress(parts, 'watashiwagakuseidesu'), { state: 'right', done: parts.length });
});

test('a session: not seen lately first; four distinct meanings, one right', () => {
  let seed = 9;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const list = P.choose('both', ['w']);
  const recent = list.slice(0, list.length - 5).map(i => i.id);
  const dealt = P.deal(list, 10, recent, rng);
  assert.equal(dealt.length, 10);
  assert.equal(new Set(dealt).size, 10);
  assert.ok(dealt.slice(0, 5).every(i => !recent.includes(i.id)));
  for (const item of P.ITEMS) {
    const m = P.meanings(item, rng);
    assert.equal(m.length, 4);
    assert.equal(m.filter(o => o === item).length, 1);
    assert.equal(new Set(m.map(o => o.meaning)).size, 4);
  }
});

test('a result: kana a minute without the helped ones, letters right first time, meanings of those not new', () => {
  const r = P.result([
    { kana: 10, ms: 6000, letters: 20, mistakes: 0, helped: false, meaningRight: true },
    { kana: 10, ms: 30000, letters: 20, mistakes: 5, helped: true, meaningRight: false },
    { kana: 0, ms: 0, letters: 0, mistakes: 0, helped: false, fresh: true, meaningRight: true },
  ]);
  assert.deepEqual(r, { n: 3, kpm: 100, accuracy: 40 / 45, asked: 2, meanings: 1, fresh: 1 });
  // With the meaning only shown, nothing was asked.
  assert.equal(P.result([{ kana: 5, ms: 3000, letters: 10, mistakes: 0, meaningRight: null }]).asked, 0);
  assert.ok(P.validRun({ at: 1, ...r }));
  assert.ok(!P.validRun({ at: 1, kpm: -1, accuracy: 1, n: 1 }));
});

test('themes: everyday basics first, each with words, phrases and sentences, and every item in one', () => {
  assert.equal(P.THEME_IDS[0], 'basics');
  assert.equal(new Set(P.THEME_IDS).size, P.THEME_IDS.length);
  for (const t of P.THEME_IDS) for (const kind of ['w', 'p', 's']) assert.ok(P.choose('both', [kind], [t]).length >= 2, `${t} ${kind}`);
  assert.ok(P.ITEMS.every(i => P.THEME_IDS.includes(i.theme)));
  assert.equal(P.choose('both', Object.keys(P.KINDS)).length, P.ITEMS.length);
  assert.ok(P.choose('h', ['w'], ['basics']).every(i => i.theme === 'basics' && i.kind === 'w' && i.script === 'h'));
  assert.ok(P.choose('k', ['w'], ['food']).length >= 10, 'plenty of katakana');
  assert.ok(P.ITEMS.length >= 600);
});

test("ん before a vowel or y is shown n', and typed n, nn or n'", () => {
  assert.equal(P.romaji(P.pieces('せんえん')), "sen'en");
  assert.equal(P.romaji(P.pieces('きんようび')), "kin'youbi");
  assert.equal(P.romaji(P.pieces('しんぶん')), 'shinbun');
  for (const t of ["sen'en", 'senen', 'sennen']) assert.equal(typing('せんえん', t), 'right', t);
});
