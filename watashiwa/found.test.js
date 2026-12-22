const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../kana-trainer/kana.js');
const W = require('../kana-trainer/words.js');
const Found = require('./found.js');

test('every kana met, in either script, with how well it is known; the rest are not listed', () => {
  const facts = {
    'read:h:あ': [900, 800, 700], 'recall:h:あ': [], // known when read
    'read:k:か': [-1],                               // met, missed
  };
  const { kana } = Found.list(K, W, { facts, words: {} });
  assert.deepEqual(kana.map(k => [k.text, k.romaji, k.script, k.state]), [['あ', 'a', 'h', 'known'], ['カ', 'ka', 'k', 'met']]);
});

test('every word met, with its reading, meaning, and how often it was right', () => {
  const id = W.WORDS[0].id;
  const { words } = Found.list(K, W, { facts: {}, words: { [id]: { said: 3, right: 2, last: 5, ok: true }, nonsense: { said: 1, right: 1 } } });
  assert.deepEqual(words, [{ id, romaji: W.WORDS[0].romaji, meaning: W.WORDS[0].meaning, said: 3, right: 2 }]);
});

test('nothing saved yet: empty lists', () => {
  assert.deepEqual(Found.list(K, W, {}), { kana: [], words: [] });
  assert.deepEqual(Found.list(K, W, null), { kana: [], words: [] });
});
