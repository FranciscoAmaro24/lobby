// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { type, finish, voice, small, toKata } = require('./web/japanese.js');
const write = text => {
  let out = '', pending = '';
  for (const c of text) { const r = type(pending, c, out); out += r.done; pending = r.pending; }
  return out + finish(pending);
};

test('the same romaji as the Kana app', () => {
  const { ITEMS } = require('../kana-trainer/kana.js');
  const first = new Map();
  for (const i of ITEMS) for (const s of i.spellings) if (!first.has(s)) first.set(s, i.id);
  assert.ok(first.size > 110);
  for (const [romaji, kana] of first) assert.equal(write(romaji), kana, romaji);
});
test('words', () => {
  for (const [romaji, kana] of Object.entries({ konnichiwa: 'こんにちわ', konna: 'こんな', honnto: 'ほんと', hon: 'ほん', honn: 'ほん', "kin'en": 'きんえん', kinen: 'きねん', konnyaku: 'こんにゃく', gakkou: 'がっこう', matcha: 'まっちゃ', zasshi: 'ざっし',
    shinbun: 'しんぶん', 'hon wo yomu.': 'ほん を よむ。', 'ra-men': 'らーめん', '[hai],': '「はい」、', toukyou: 'とうきょう', fairu: 'ふぁいる', annnai: 'あんない' })) assert.equal(write(romaji), kana, romaji);
});
test('the rest is left alone', () => {
  assert.equal(write('- A B 12'), '- A B 12'); assert.equal(write('Kiko'), 'Kいこ'); assert.equal(write('漢字'), '漢字'); assert.equal(write("'"), "'"); assert.equal(write('q'), 'q');
});
test('keys that change the last kana', () => {
  assert.deepEqual(['か', 'が', 'は', 'ば', 'ぱ', 'カ', 'ハ', 'な', 'つ', 'x'].map(voice), ['が', 'か', 'ば', 'ぱ', 'は', 'ガ', 'バ', 'な', 'づ', 'x']);
  assert.deepEqual(['や', 'ゃ', 'つ', 'ツ', 'か'].map(small), ['ゃ', 'や', 'っ', 'ッ', 'か']);
  assert.equal(toKata('らーめん!'), 'ラーメン!');
});
