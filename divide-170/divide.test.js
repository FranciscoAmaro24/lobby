'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('./divide.js');

const answer = text => D.write(D.divide(D.read(text)));

test('divides by 170', () => {
  for (const [text, want] of [['170', '1'], ['850', '5'], ['0', '0'], ['-0', '0'], ['42.5', '0.25'], ['-340', '−2'], ['17', '0.1'],
    ['100', '0.588235294118'], ['1,700,000', '10,000']]) assert.equal(answer(text), want, text);
});

test('reads numbers as people type them', () => {
  for (const [text, want] of [['1,250', 1250], ['1,250.5', 1250.5], ['2,5', 2.5], ['0,125', 0.125], [' 1 700 ', 1700], ['.5', 0.5], ['5.', 5], ['+3', 3], ['−3', -3]])
    assert.equal(D.read(text), want, text);
});

test('anything else is not a number', () => {
  for (const text of ['', ' ', '-', '.', 'abc', '1e5', '0x10', '1.2.3', '1,2,3', '12,34.5', 'Infinity', '9'.repeat(400)]) assert.equal(D.read(text), null, text);
});
