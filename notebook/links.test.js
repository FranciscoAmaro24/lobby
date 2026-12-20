// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { find } = require('./web/links.js');
const texts = t => find(t).map(l => t.slice(l.start, l.end));

test('addresses are found, without the sentence around them', () => {
  for (const [text, ...found] of [
    ['see https://example.com/a?b=1#c.', 'https://example.com/a?b=1#c'], ['kiko-lobby.dev, and www.example.org!', 'kiko-lobby.dev', 'www.example.org'],
    ['(https://en.wikipedia.org/wiki/Kana_(x))', 'https://en.wikipedia.org/wiki/Kana_(x)'], ['http://localhost:8810/x', 'http://localhost:8810/x'],
    ['これhttps://example.jp/を見て', 'https://example.jp/'], ['example.jpを', 'example.jp'], ['bbc.co.uk/news', 'bbc.co.uk/news'], ['HTTPS://EXAMPLE.COM', 'HTTPS://EXAMPLE.COM'], ['"https://a.com"', 'https://a.com'],
  ]) assert.deepEqual(texts(text), found, text);
  assert.equal(find('kiko-lobby.dev')[0].url, 'https://kiko-lobby.dev/');
});
test('other text is not', () => {
  for (const text of ['me@example.com', 'notes.md', 'e.g. this', '3.14', 'end.Then', 'javascript:alert(1)', 'file:///etc/passwd', 'https://', 'example.community', 'a.b']) assert.deepEqual(texts(text), [], text);
});
