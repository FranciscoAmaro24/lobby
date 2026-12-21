// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { TOPICS } = require('./topics.js');

test('every line has Japanese, a reading in kana only, and English', () => {
  for (const t of TOPICS) for (const l of [...t.example, ...t.opening.ideas]) {
    assert.match(l.text, /[\p{Script=Hiragana}\p{Script=Katakana}]/u); assert.ok(l.english, l.text);
    assert.match(l.kana, /^[\p{Script=Hiragana}\p{Script=Katakana}ー、。 ]+$/u, l.text);
  }
});
test('examples take turns, starting with the other person', () => {
  for (const t of TOPICS) { assert.equal(t.opening.ideas.length, 3); assert.equal(t.opening.text, t.example[0].text); t.example.forEach((l, i) => assert.equal(l.who, i % 2 ? 'me' : 'them', `${t.id} ${i}`)); }
});
