const test = require('node:test'), assert = require('node:assert/strict');
const { PRICE, LESSONS, load, buy } = require('./course.js'), Season = require('../dead-cert/season.js');

test('buying takes the price once, and leaves the rest of the season alone', () => {
  const purse = { ...Season.blank(7), races: 3 }, course = load(null);
  assert.equal(buy(course, purse, 99), true); assert.deepEqual([course.owned, purse.carrots, purse.races, purse.updated], [true, Season.START - PRICE, 3, 99]);
  assert.equal(buy(course, purse, 100), false, 'not twice'); assert.equal(purse.carrots, Season.START - PRICE);
  assert.equal(Season.load(JSON.stringify(purse), 1).carrots, purse.carrots);
});
test('without enough carrots nothing changes', () => {
  const purse = { carrots: PRICE - 1, updated: 5 }, course = load(null); assert.equal(buy(course, purse, 9), false); assert.deepEqual([purse, course.owned], [{ carrots: PRICE - 1, updated: 5 }, false]);
});
test('odd saved copies are read as nothing', () => {
  for (const odd of ['{', 'null', '5', '{"owned":"yes","done":["x",5]}']) assert.deepEqual(load(odd), { owned: false, done: [] }, odd);
  assert.deepEqual(load('{"owned":true,"done":["ask","talk","talk"]}'), { owned: true, done: ['talk', 'ask'] });
});
test('every lesson is whole', () => { assert.equal(new Set(LESSONS.map(l => l.id)).size, 6); for (const l of LESSONS) for (const k of ['title', 'text', 'weak', 'loud']) assert.ok(l[k], `${l.id} ${k}`); });
