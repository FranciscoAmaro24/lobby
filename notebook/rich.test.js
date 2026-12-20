// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseLine, writeLine, plain } = require('./web/rich.js');
const IMG = `![a cat](images/${'a1'.repeat(16)}.jpg)`;

test('what the editor does not know is left exactly as it was', () => {
  for (const line of ['', ' ', 'plain', '# One', '## Two', '### Three', '#### Four', '#tag', '- item', '  - deeper', ' - odd', '* star', '1. one', '| a | b |', '```', '    code', '\ttab',
    '**bold**', 'a **b** c **d e** f', '** not bold **', '****', '**', 'a ** b ** c', '**a*', '***x***', '**a**b**', '- **x** y', '## a **b**', IMG, `x ${IMG} y ${IMG}`, `**${IMG}**`,
    '![x](https://evil.example/a.png)', '![x](images/../../etc.png)', '<b>x</b>', '<img src=x onerror=alert(1)>', 'trailing  ', 'かな **太字** です', 'windows\r', '-', '- ', '# '])
    assert.equal(writeLine(parseLine(line)), line);
});
test('lines become the right blocks', () => {
  assert.deepEqual(parseLine('## A **b**'), { tag: 'h2', parts: [{ text: 'A ', bold: false }, { text: 'b', bold: true }] });
  assert.deepEqual(parseLine('    - x'), { tag: 'li', depth: 2, parts: [{ text: 'x', bold: false }] });
  assert.equal(parseLine(IMG).parts[0].alt, 'a cat');
  assert.equal(parseLine('![x](https://evil.example/a.png)').parts[0].ref, undefined);
});
test('bold never swallows spaces, and neighbours join', () => {
  assert.equal(writeLine({ tag: 'p', parts: [{ text: 'a ', bold: true }, { text: 'b ', bold: true }, { text: 'c', bold: false }] }), '**a b** c');
  assert.equal(writeLine({ tag: 'p', parts: [{ text: ' ', bold: true }] }), ' ');
});
test('plain words for the list', () => { assert.equal(plain(`- **Buy** milk`), 'Buy milk'); assert.equal(plain(IMG), 'a cat'); });
