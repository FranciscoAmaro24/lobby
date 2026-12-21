'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('./fight.js');

test('quick answers hit harder, and the third in a row is an uppercut', () => {
  const f = F.create(() => 0);
  assert.deepEqual(F.blow(f, 'right', 1000), { hit: 'foe', hurt: 8, big: false });
  assert.deepEqual(F.blow(f, 'right', 3000), { hit: 'foe', hurt: 6, big: false });
  assert.deepEqual(F.blow(f, 'right', 9000), { hit: 'foe', hurt: 8, big: true });
  assert.equal(f.foe, 78);
  F.blow(f, 'wrong');
  assert.equal(f.me, 88);
  assert.equal(F.blow(f, 'right', 1000).big, false, 'a wrong answer breaks the combo');
});

test('health stops at 0, and nobody is hit after a knockout', () => {
  for (const [what, loser] of [['right', 'foe'], ['wrong', 'me'], ['skipped', 'me'], ['stall', 'me']]) {
    const f = F.create();
    for (let i = 0; i < 100 && !F.over(f); i++) F.blow(f, what, 0);
    assert.equal(f[loser], 0);
    assert.equal(F.blow(f, 'right'), null);
  }
});

test('rounds, scores and verdicts', () => {
  assert.deepEqual([0, 59999, 60000, 179999, 180000].map(t => F.round(t, 180000)), [1, 1, 2, 3, 3]);
  assert.equal(F.round(250000, 0), 5);
  const won = { me: 40, foe: 0, name: 'X' }, lost = { me: 0, foe: 30, name: 'X' };
  assert.equal(F.score(won, 12900), 52);
  assert.equal(F.score(lost, 12900), -30);
  assert.equal(F.verdict(won, 2), 'Robaki wins by knockout in round 2');
  assert.equal(F.verdict(lost, 1), 'X wins by knockout in round 1');
  assert.equal(F.verdict({ me: 50, foe: 20, name: 'X' }, 3), 'Robaki wins on points');
  assert.equal(F.verdict({ me: 10, foe: 20, name: 'X' }, 3), 'X wins on points');
  assert.equal(F.verdict({ me: 50, foe: 50, name: 'X' }, 3), 'A draw');
  assert.equal(F.verdict({ me: 50, foe: 20, name: 'X' }, 1, true), 'Fight stopped');
});
