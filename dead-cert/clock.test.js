const test = require('node:test');
const assert = require('node:assert/strict');
const Horses = require('./horses.js'), Race = require('./race.js'), Clock = require('./clock.js');

const field = s => Horses.field(s), withFunerals = [...Array(60).keys()].map(s => [s, Clock.plan(field(s), [], s)]).filter(([, p]) => p.deaths.length > 1);

test('a planned race is the same race as one run alone', () => {
  for (let s = 0; s < 40; s++) {
    const cheers = [{ step: 150, i: 2 }, { step: 300, i: 4 }], a = Race.run(field(s), [], s, cheers), b = Clock.plan(field(s), [], s, cheers);
    assert.deepEqual([b.order, b.deaths], [a.order, a.deaths]);
  }
});
test('the race stands still during a funeral and the winner\'s SUIIII, and all of it fits in its time', () => {
  assert.ok(withFunerals.length);
  for (const [, p] of withFunerals) {
    assert.equal(Clock.stepAt(p, 0), 0); assert.equal(Clock.stepAt(p, p.seconds), p.steps);
    let was = 0, still = 0;
    for (let t = 0; t <= p.seconds; t += 0.1) { const n = Clock.stepAt(p, t); assert.ok(n >= was && n - was <= 4, `${was} to ${n}`); if (n === was && t > Clock.GATE) still += 0.1; was = n; }
    assert.ok(Math.abs(still - p.stops.reduce((sum, s) => sum + s.long, 0)) < 1);
  }
});
test('every winner gets one SUIIII before it explodes, also when nobody dies', () => {
  for (let s = 0; s < 60; s++) {
    const p = Clock.plan(field(s), [], s), race = Race.create(field(s), [], s); let step = 0;
    while (!Race.step(race).some(e => e.type === 'explode')) step++;
    assert.deepEqual(p.stops.filter(x => x.long === Clock.SUII), [{ step: step + 1, long: Clock.SUII }]);
  }
  const start = Clock.suii(0), air = Clock.suii(0.9), land = Clock.suii(Clock.LANDS + 0.2), end = Clock.suii(Clock.SUII);
  assert.deepEqual([start.lift, start.rear, start.fling, start.swell], [0, 0, 0, 0]); assert.ok(air.lift > 0.8 && air.fling === 0);
  assert.ok(Math.abs(land.lift) < 1e-9 && land.turn === 1 && land.rear === 1 && land.fling === 1); assert.equal(end.swell, 1);
});
test('many can cheer in one race, but nobody for a horse that is not running', () => {
  const cheers = Array.from({ length: 12 }, (_, k) => ({ step: 60 + k * 5, i: k % 6 }));
  const [s, p] = withFunerals[0], dead = p.deaths[0].i;
  assert.ok(Clock.plan(field(s), [], s, cheers).refused.length < cheers.length);
  const late = { step: p.stops.find(x => x.long !== Clock.SUII).step + 1, i: dead };
  assert.deepEqual(Clock.plan(field(s), [], s, [late]).refused, [late]);
});
test('you cheer for the horse you have most on, unless that is for its funeral', () => {
  assert.equal(Clock.favourite([{ i: 1, kind: 'win', stake: 10 }, { i: 4, kind: 'place', stake: 30 }, { i: 2, kind: 'funeral', stake: 500 }]), 4);
  assert.equal(Clock.favourite([{ i: 2, kind: 'funeral', stake: 500 }]), -1);
});
