const test = require('node:test'), assert = require('node:assert/strict');
const { LESSONS, load } = require('./course.js');

test('odd saved copies are read as nothing done', () => {
  for (const odd of [null, '{', 'null', '5', '{"done":["x",5]}', '{"done":"talk"}']) assert.deepEqual(load(odd), { done: [] }, odd);
  assert.deepEqual(load('{"done":["ask","talk","talk"]}'), { done: ['talk', 'ask'] });
});
test('every lesson is whole', () => { assert.equal(new Set(LESSONS.map(l => l.id)).size, 6); for (const l of LESSONS) for (const k of ['title', 'text', 'weak', 'loud']) assert.ok(l[k], `${l.id} ${k}`); });
