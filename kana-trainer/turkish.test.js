// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('./turkish.js');
const P = T.practice;

test('Japanese unless Turkish was chosen, on this device', () => {
  const store = (data = {}) => ({ getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); }, data });
  assert.equal(T.chosen(store()), 'ja'); assert.equal(T.chosen(undefined), 'ja');
  assert.equal(T.chosen({ getItem() { throw new Error('private mode'); } }), 'ja');
  const s = store();
  assert.ok(T.choose(s, 'tr')); assert.equal(T.chosen(s), 'tr');
  assert.ok(T.choose(s, 'anything else')); assert.equal(s.data[T.CHOICE], 'ja'); assert.equal(T.chosen(s), 'ja');
  assert.equal(T.choose({ setItem() { throw new Error('full'); } }, 'tr'), false);
});

test('the chart: eight vowels, then each consonant with every vowel, each said its own way', () => {
  assert.equal(P.ITEMS.length, 8 * 21);
  assert.deepEqual(P.ROWS.slice(0, 5).map(r => r.label), ['a', 'ca', 'ça', 'ja', 'şa']);
  assert.equal(new Set(P.ROWS.map(r => r.id)).size, P.ROWS.length);
  const seen = new Map();
  for (const i of P.ITEMS) for (const s of i.spellings) { assert.match(s, /^[a-z]+$/, i.id); assert.ok(!seen.has(s), `${s}: ${i.id} and ${seen.get(s)}`); seen.set(s, i.id); }
  assert.deepEqual(Object.keys(P.SCRIPTS), ['t']); assert.equal(P.kana(P.BY_ID.get('şü'), 't'), 'şü');
  assert.equal(P.LANGUAGE.store, 'kana-trainer.tr.v1');
});

test('typed answers and choices', () => {
  const by = id => P.BY_ID.get(id);
  assert.equal(P.check(by('ça'), 'cha'), 'right'); assert.equal(P.check(by('ça'), 'ch'), 'partial'); assert.equal(P.check(by('ca'), 'ja'), 'right');
  assert.equal(P.check(by('şı'), 'shuh'), 'right'); assert.equal(P.check(by('jö'), 'zhur'), 'right'); assert.equal(P.check(by('ü'), 'ew'), 'right');
  assert.equal(P.check(by('ca'), 'ca'), 'wrong');
  assert.deepEqual(P.lookalikes(by('çı'), 't').map(i => i.id).sort(), ['cı', 'jı', 'çi'].sort());
  const rng = P.seeded(5);
  for (const item of P.ITEMS) {
    const o = P.options(item, 't', [], rng);
    assert.equal(o.length, 4); assert.equal(new Set(o).size, 4); assert.ok(o.includes(item));
  }
});

test('words: Turkish capitals, long vowels and punctuation are fine, other words are not', () => {
  const W = T.words;
  assert.equal(W.BY_ID.size, W.WORDS.length);
  for (const w of W.WORDS) { assert.ok(w.meaning, w.id); assert.ok(W.understood(w, w.id), w.id); }
  const seen = new Map();
  for (const w of W.WORDS) for (const a of w.accepted) { assert.ok(!seen.has(a), `${a}: ${w.id} and ${seen.get(a)}`); seen.set(a, w.id); }
  assert.ok(W.understood(W.BY_ID.get('Türkiye'), 'TÜRKİYE.')); assert.ok(W.understood(W.BY_ID.get('kırmızı'), 'KIRMIZI'));
  assert.ok(W.understood(W.BY_ID.get('rüzgâr'), 'Rüzgar!')); assert.ok(W.understood(W.BY_ID.get('üç'), '3'));
  assert.ok(!W.understood(W.BY_ID.get('kedi'), 'köpek')); assert.ok(!W.understood(W.BY_ID.get('kedi'), ''));
  assert.equal(W.firstHeard('Kedi, köpek, kuş.'), 'Kedi'); assert.equal(W.firstHeard('Altyazı M.K.'), ''); assert.equal(W.firstHeard('Kelimeler: kedi'), '');
  assert.equal(W.phraseHeard(' Bir çay, lütfen. '), 'Bir çay, lütfen.'); assert.equal(W.phraseHeard('İzlediğiniz için teşekkürler.'), '');
  assert.match(W.hint(['kedi', 'su']), /^Kelimeler: kedi, su\.$/);
});

test('how letters are said', () => {
  assert.deepEqual(T.letters.letters('Çay, ağaç!').map(p => p.sound), ['ch', 'a', 'y', '', '', 'a', 'ː', 'a', 'ch', '']);
  assert.deepEqual(T.letters.letters('Işık').map(p => p.sound), ['uh', 'sh', 'uh', 'k']);
});

test('situations: Turkish and English on every line, taking turns', () => {
  for (const t of T.topics.TOPICS) {
    assert.equal(t.opening.ideas.length, 3); assert.equal(t.opening.text, t.example[0].text);
    t.example.forEach((l, i) => assert.equal(l.who, i % 2 ? 'me' : 'them', `${t.id} ${i}`));
    for (const l of [...t.example, ...t.opening.ideas]) { assert.ok(l.text && l.english, l.text); assert.equal(l.kana, ''); }
  }
});
