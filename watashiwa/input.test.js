const test = require('node:test');
const assert = require('node:assert/strict');
const Input = require('./input.js');

const none = { keys: new Set(), pads: [], stick: null };
const pad = (axes, pressed = []) => ({ axes, buttons: [0, 1, 2, 3].map(i => ({ pressed: pressed.includes(i) })) });
const length = m => Math.hypot(m.x, m.y);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('nothing held: standing still', () => {
  assert.deepEqual(Input.combine(none), { move: { x: 0, y: 0 }, turn: 0, choose: null, pressed: [false, false, false, false], space: false, jump: false, hold: false });
});
test('WASD and arrows walk, and two keys together are not faster', () => {
  assert.deepEqual(Input.combine({ ...none, keys: new Set(['KeyW']) }).move, { x: 0, y: 1 });
  assert.deepEqual(Input.combine({ ...none, keys: new Set(['ArrowDown']) }).move, { x: 0, y: -1 });
  assert.deepEqual(Input.combine({ ...none, keys: new Set(['KeyA']) }).move, { x: -1, y: 0 });
  const both = Input.combine({ ...none, keys: new Set(['KeyW', 'ArrowRight']) }).move;
  near(length(both), 1); assert.ok(both.x > 0 && both.y > 0);
  assert.deepEqual(Input.combine({ ...none, keys: new Set(['KeyW', 'KeyS']) }).move, { x: 0, y: 0 });
});
test('Q and E turn the camera', () => {
  assert.equal(Input.combine({ ...none, keys: new Set(['KeyQ']) }).turn, -1);
  assert.equal(Input.combine({ ...none, keys: new Set(['KeyE']) }).turn, 1);
});
test("a controller's left stick walks, with a dead zone of 0.15", () => {
  assert.deepEqual(Input.combine({ ...none, pads: [pad([0.1, -0.1, 0, 0])] }).move, { x: 0, y: 0 });
  const m = Input.combine({ ...none, pads: [pad([0, -0.6, 0, 0])] }).move;
  near(m.x, 0); assert.ok(m.y > 0.4 && m.y < 0.6, String(m.y)); // pushed up is forward
  near(Input.combine({ ...none, pads: [pad([1, 0, 0, 0])] }).move.x, 1);
});
test('the right stick turns', () => {
  assert.equal(Input.combine({ ...none, pads: [pad([0, 0, 0.1, 0])] }).turn, 0);
  assert.ok(Input.combine({ ...none, pads: [pad([0, 0, -0.9, 0])] }).turn < -0.8);
  assert.equal(Input.combine({ ...none, pads: [pad([0, 0])] }).turn, 0, 'a Joy-Con alone has only one stick');
});
test('face buttons 0 to 3 choose options 1 to 4, once per press', () => {
  const first = Input.combine({ ...none, pads: [pad([0, 0], [2])] });
  assert.equal(first.choose, 2);
  assert.equal(Input.combine({ ...none, pads: [pad([0, 0], [2])] }, first).choose, null, 'still held');
  const up = Input.combine({ ...none, pads: [pad([0, 0])] }, first);
  assert.equal(Input.combine({ ...none, pads: [pad([0, 0], [2])] }, up).choose, 2, 'pressed again');
  assert.equal(Input.combine({ ...none, pads: [{ axes: [0, 0], buttons: [] }] }).choose, null);
});
test('the on-screen stick walks', () => {
  assert.deepEqual(Input.combine({ ...none, stick: { x: 0, y: 0.5 } }).move, { x: 0, y: 0.5 });
});
test('all three at once are not faster, and nothing odd gets through', () => {
  const m = Input.combine({ keys: new Set(['KeyW']), pads: [pad([0, -1, 0, 0])], stick: { x: 0, y: 1 } }).move;
  near(length(m), 1);
  assert.deepEqual(Input.combine({ keys: new Set(), pads: [null, pad([NaN, Infinity])], stick: { x: NaN, y: 3 } }).move, { x: 0, y: 1 });
});

test('Space or the bottom button jumps once per press', () => {
  const held = Input.combine({ keys: new Set(['Space']) });
  assert.equal(held.jump, true);
  assert.equal(Input.combine({ keys: new Set(['Space']) }, held).jump, false, 'held down is one press');
  assert.equal(Input.combine({ keys: new Set(['Space']) }, held).hold, true, 'and still held');
  const pad = { axes: [0, 0, 0, 0], buttons: [{ pressed: true }] };
  const first = Input.combine({ keys: new Set(), pads: [pad] });
  assert.equal(first.jump, true);
  const still = Input.combine({ keys: new Set(), pads: [pad] }, first);
  assert.equal(still.jump, false); assert.equal(still.hold, true);
  assert.equal(Input.combine({ keys: new Set() }).jump, false);
});
