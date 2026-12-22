const test = require('node:test');
const assert = require('node:assert/strict');
const Move = require('./move.js');

const WALK = { speed: 5, jump: 1.2 }, CAR = { speed: 10, jump: 1.2 };
const body = more => ({ x: 0, z: 0, yaw: 0, ...Move.still, ...more });
const go = (b, dx, dz) => { b.x += dx; b.z += dz; };
/** Plays seconds at fps; controls(t) gives each frame's controls. */
function play(b, seconds, controls, { fps = 60, ride = WALK, each = () => {} } = {}) {
  for (let i = 0; i < Math.round(seconds * fps); i++) { Move.step(b, controls(i / fps, b), ride, 1 / fps, go); each(b); }
  return b;
}
const W = { x: 0, y: 1 }, D = { x: 1, y: 0 }, NONE = { x: 0, y: 0 };
// Strafing right, then left, a jump each: the key and the turn go the same way.
const strafe = (t, fps, turn = 1.8) => { const s = Math.floor(t / 0.775) % 2 ? -1 : 1; return { move: { x: s, y: 0 }, turn: -s * turn / fps, hold: true }; };

test('on the ground: up to the speed of the ride and no faster, then to a stop', () => {
  for (const ride of [WALK, CAR]) {
    const b = play(body(), 1.5, () => ({ move: W }), { ride });
    assert.ok(Math.abs(Move.speed(b) - ride.speed) < 0.05, String(Move.speed(b)));
    assert.ok(b.z < -4 && Math.abs(b.x) < 1e-9, 'forward is towards -z');
    play(b, 1, () => ({ move: NONE }), { ride }); assert.equal(Move.speed(b), 0);
  }
});
test('holding the jump jumps again on every landing, and loses no speed', () => {
  const b = play(body(), 1.5, () => ({ move: W })), before = Move.speed(b);
  let hops = 0, last = 0;
  play(b, 4, () => ({ move: W, hold: true }), { each: x => { if (x.rise > 0 && last <= 0) hops++; last = x.rise; } });
  assert.ok(hops >= 5, String(hops)); assert.ok(Move.speed(b) >= before - 0.01, `${before} to ${Move.speed(b)}`);
  assert.ok(Move.speed(b) < 5.1, 'only hopping forward does not gain');
});
test('strafing with the turn keeps gaining, hop after hop', () => {
  const b = play(body({ vz: -5 }), 3, t => strafe(t, 60)), first = Move.speed(b);
  assert.ok(first > 6.5, String(first));
  play(b, 3, t => strafe(t, 60)); assert.ok(Move.speed(b) > first + 1, `${first} to ${Move.speed(b)}`);
});
test('strafing against the turn, or without turning, does not gain', () => {
  assert.ok(Move.speed(play(body({ vz: -5 }), 3, t => strafe(t, 60, -1.8))) < 5.2);
  assert.ok(Move.speed(play(body({ vz: -5 }), 3, () => ({ move: D, hold: true }))) < 5.2);
});
test('a slow and a fast screen gain about the same', () => {
  const at = fps => Move.speed(play(body({ vz: -5 }), 6, t => strafe(t, fps), { fps }));
  const all = [30, 60, 144, 240].map(at);
  assert.ok(Math.max(...all) / Math.min(...all) < 1.15, all.join());
});
test('landing without a hop, the ground takes the extra speed', () => {
  const b = body({ vz: -15 }); play(b, 1, () => ({ move: W })); assert.ok(Move.speed(b) < 5.1, String(Move.speed(b)));
});
test('a tap jumps once, just before landing it is kept, long before it is not', () => {
  const b = body(); Move.press(b);
  let top = 0; play(b, 0.5, () => ({ move: NONE }), { each: x => { top = Math.max(top, x.air); } });
  assert.ok(Math.abs(top - 1.2) < 0.06, String(top));
  play(b, 1, () => ({ move: NONE })); assert.equal(Move.grounded(b), true, 'once');
  const again = wait => { const c = body(); Move.press(c); play(c, wait, () => ({ move: NONE })); Move.press(c); play(c, 0.9 - wait, () => ({ move: NONE })); return !Move.grounded(c); };
  assert.equal(again(0.7), true); assert.equal(again(0.3), false);
});
test('no top speed: strafing still gains when already very fast', () => {
  const gain = (v, turn) => Move.speed(play(body({ vz: -v }), 3, t => strafe(t, 60, turn))) - v;
  assert.ok(gain(60) > 1.5 && gain(10) > 2, `${gain(10)} at 10, ${gain(60)} at 60`);
  assert.ok(gain(500, 0.2) > 0.2, `${gain(500, 0.2)} at 500, turning slowly`);
});
test('W held with A or D does not spoil a strafe', () => {
  const both = (t, fps) => { const c = strafe(t, fps); return { ...c, move: { x: c.move.x * Math.SQRT1_2, y: Math.SQRT1_2 } }; };
  assert.ok(Move.speed(play(body({ vz: -5 }), 3, t => both(t, 60))) > 6);
});
test('turning in the air turns the way you fly', () => {
  const b = play(body({ vz: -10, air: 1, rise: 6 }), 0.5, () => ({ move: D, turn: -Math.PI / 60 })); // 90 degrees to the right
  assert.ok(!Move.grounded(b)); assert.ok(b.vx > 8 && Math.abs(b.vz) < 5, `${b.vx}, ${b.vz}`);
});
test('a hop a little after landing keeps all the speed', () => {
  const b = body({ vz: -15, air: 0.01, rise: -1 });
  play(b, 0.08, () => ({ move: NONE })); assert.equal(Move.grounded(b), true);
  Move.press(b); play(b, 0.2, () => ({ move: NONE })); assert.equal(Move.grounded(b), false); assert.equal(Move.speed(b), 15);
});
test('falling alone still lands', () => {
  const b = body({ air: 1 }); for (let i = 0; i < 60; i++) Move.fall(b, 1 / 60); assert.equal(Move.grounded(b), true);
});
