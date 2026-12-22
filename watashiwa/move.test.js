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
test('strafing gains up to a top speed, twice the ride\'s, and never past it', () => {
  assert.ok(Move.speed(play(body({ vz: -6 }), 3, t => strafe(t, 60))) > 7.5, 'it still gains');
  let most = 0;
  play(body({ vz: -9 }), 20, t => strafe(t, 60), { each: b => { most = Math.max(most, Move.speed(b)); } });
  assert.ok(most <= 2 * WALK.speed + 1e-9 && most > 2 * WALK.speed - 0.5, `${most}`);
  assert.ok(Move.speed(play(body({ vz: -40 }), 0.5, t => strafe(t, 60))) <= 2 * WALK.speed + 1e-9, 'too fast is brought down');
});
test('W held in the air goes where you look: turn the view and the jump turns with it, at the same speed', () => {
  const b = play(body({ vz: -5, air: 0.5, rise: 4 }), 0.4, () => ({ move: W, turn: -(Math.PI / 2) / 24 })); // a quarter turn right
  assert.ok(b.vx > 4.5 && Math.abs(b.vz) < 1, `${b.vx}, ${b.vz}`); // facing -z, a right turn faces +x
  assert.ok(Math.abs(Move.speed(b) - 5) < 0.3, `${Move.speed(b)}`);
});
test('a jump from standing, with W held, goes forward', () => {
  const b = play(body(), 0.5, t => ({ move: W, hold: t < 0.05 }));
  assert.ok(b.vz < -4, `${b.vz}`);
});
test('a jump from standing goes the way that is held, whichever it is, not only forward', () => {
  const k = Math.SQRT1_2;
  for (const [x, y] of [[1, 0], [-1, 0], [0, -1], [k, k], [-k, -k]]) {
    const b = play(body(), 0.5, t => ({ move: { x, y }, hold: t < 0.05 })), v = Move.speed(b);
    assert.ok(v > 4 && v < 5.5 && (b.vx * x - b.vz * y) / v > 0.99, `${x}, ${y}: ${b.vx}, ${b.vz}`);
  }
});
test('the keys move you in the air without the mouse: to a side, or back, within one jump and at no gain in speed', () => {
  const S = { x: 0, y: -1 }, A = { x: -1, y: 0 }, up = () => body({ vz: -5, air: 0.01, rise: Math.sqrt(2 * 16 * 1.2) });
  let most = 0; const each = b => { most = Math.max(most, Move.speed(b)); };
  const right = play(up(), 0.3, () => ({ move: D }), { each }), left = play(up(), 0.3, () => ({ move: A }), { each });
  assert.ok(right.vx > 3 && left.vx < -3, `${right.vx}, ${left.vx}`);
  const back = play(up(), 0.6, () => ({ move: S }), { each }); assert.ok(!Move.grounded(back) && back.vz > 3, `${back.vz}`);
  assert.ok(most < 5.05, `${most}`);
  const slight = play(up(), 0.05, () => ({ move: D })); assert.ok(slight.vz < -3, 'a tap only bends it');
  const none = play(up(), 0.5, () => ({ move: NONE })); assert.equal(Move.speed(none), 5);
});
test('a mouse that moves only on some frames still strafes', () => {
  const v = Move.speed(play(body({ vz: -6 }), 3, t => { const c = strafe(t, 60); return { ...c, turn: Math.round(t * 60) % 3 ? 0 : c.turn * 3 }; }));
  assert.ok(v > 7.5, `${v}`);
});
test('you face the way you move, on the ground and in the air, wherever the view points; standing, you keep facing as you were', () => {
  const b = play(body(), 0.5, () => ({ move: D })); // running to the right of the view
  Move.press(b); play(b, 0.3, () => ({ move: D }));
  assert.ok(!Move.grounded(b)); assert.ok(b.vx > 4.5, 'still flying to the right');
  assert.ok(Math.abs(Move.heading(b) - Math.PI / 2) < 0.15, `${Move.heading(b)}`);
  assert.equal(Move.heading(body({ air: 1, rise: 2 })), null);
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
  const b = body({ vz: -9, air: 0.01, rise: -1 });
  play(b, 0.08, () => ({ move: NONE })); assert.equal(Move.grounded(b), true);
  Move.press(b); play(b, 0.2, () => ({ move: NONE })); assert.equal(Move.grounded(b), false); assert.equal(Move.speed(b), 9);
});
test('falling alone still lands', () => {
  const b = body({ air: 1 }); for (let i = 0; i < 60; i++) Move.fall(b, 1 / 60); assert.equal(Move.grounded(b), true);
});
