// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseLine, writeLine, plain, cleanNote } = require('./web/rich.js');
const IMG = `![a cat](images/${'a1'.repeat(16)}.jpg)`;

test('what the editor does not know is left exactly as it was', () => {
  for (const line of ['', ' ', 'plain', '# One', '## Two', '### Three', '#### Four', '#tag', '- item', '  - deeper', ' - odd', '* star', '1. one', '| a | b |', '```', '    code', '\ttab',
    '**bold**', 'a **b** c **d e** f', '** not bold **', '****', '**', 'a ** b ** c', '**a*', '***x***', '**a**b**', '*x*', 'a *b* c', '**a *b***', '***a** b*', '**a***b*', '*a***b**', '*a**b*', '2*3*4', 'a*b', '*a', 'a* b*', '* a * b', '****a****', 'c:\\dir', '***', 'かな*斜体*です', '{==猫==}{>>cat<<}が**好き**', '**a** {==**b** c==}{>>x "y" <z> & *w*<<} d', '<font face="Comic Sans MS">fun **b**</font> no', '{==<font face="Comic Sans MS">a</font>b==}{>>both<<}',
    '{==a==}', '{==a==}{>> <<}', '{>>x<<}', '<font face="Arial">x</font>', '<font face="Comic Sans MS" onclick="x">y</font>', '- **x** y', '## a **b**', IMG, `x ${IMG} y ${IMG}`, `**${IMG}**`,
    '![x](https://evil.example/a.png)', '![x](images/../../etc.png)', '<b>x</b>', '<img src=x onerror=alert(1)>', 'trailing  ', 'かな **太字** です', 'windows\r', '-', '- ', '# '])
    assert.equal(writeLine(parseLine(line)), line);
});
test('lines become the right blocks', () => {
  assert.deepEqual(parseLine('## A **b**'), { tag: 'h2', parts: [{ text: 'A ', bold: false, italic: false }, { text: 'b', bold: true, italic: false }] });
  assert.deepEqual(parseLine('    - x'), { tag: 'li', depth: 2, parts: [{ text: 'x', bold: false, italic: false }] });
  assert.equal(parseLine(IMG).parts[0].alt, 'a cat');
  assert.equal(parseLine('![x](https://evil.example/a.png)').parts[0].ref, undefined);
});
test('bold never swallows spaces, and neighbours join', () => {
  assert.equal(writeLine({ tag: 'p', parts: [{ text: 'a ', bold: true }, { text: 'b ', bold: true }, { text: 'c', bold: false }] }), '**a b** c');
  assert.equal(writeLine({ tag: 'p', parts: [{ text: ' ', bold: true }] }), ' ');
});
test('every mix of bold and italic survives being written and read', () => {
  const styles = [[false, false], [true, false], [false, true], [true, true]], words = ['ab', 'c d', 'é', 'かな'];
  for (const a of styles) for (const b of styles) for (const c of styles) for (const gap of ['', ' ']) {
    const made = [a, b, c].map(([bold, italic], i) => ({ text: words[i] + (i < 2 ? gap : ''), bold, italic }));
    const line = writeLine({ tag: 'p', parts: made }), back = parseLine(line).parts;
    const letters = list => list.flatMap(p => [...p.text].filter(x => x !== ' ').map(x => `${x}${p.bold}${p.italic}`)).join();
    assert.equal(letters(back), letters(made), line); assert.equal(back.map(p => p.text).join(''), made.map(p => p.text).join(''), line);
    assert.equal(writeLine({ tag: 'p', parts: back }), line);
  }
});
test('a sum typed with stars stays a sum', () => {
  for (const text of ['a*b*c', '2*3*4', 'x*y']) assert.equal(parseLine(writeLine({ tag: 'p', parts: [{ text, bold: false, italic: false }] })).parts.map(p => p.text + p.italic).join(), `${text}false`);
});
test('comments and Comic Sans', () => {
  assert.deepEqual(parseLine('{==猫==}{>>cat<<}が').parts, [{ text: '猫', bold: false, italic: false, note: 'cat' }, { text: 'が', bold: false, italic: false }]);
  assert.equal(writeLine({ tag: 'p', parts: [{ text: 'a ', bold: true }, { text: 'b', bold: true, note: 'n' }, { text: 'c', font: true }] }), '**a** {==**b**==}{>>n<<}<font face="Comic Sans MS">c</font>');
  assert.equal(cleanNote(' a\n b <<} '), 'a b'); assert.equal(cleanNote('x'.repeat(999)).length, 300);
  assert.equal(plain('{==猫==}{>>cat<<}と*犬*'), '猫と犬');
});
test('plain words for the list', () => { assert.equal(plain(`- **Buy** milk`), 'Buy milk'); assert.equal(plain(IMG), 'a cat'); });
