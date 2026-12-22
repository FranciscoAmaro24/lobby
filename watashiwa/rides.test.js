const test = require('node:test');
const assert = require('node:assert/strict');
const Rides = require('./rides.js');
const S = beaten => ({ beaten, ride: 'walk' });

test('the rides, in order, with their unlock counts and speeds', () => {
  assert.deepEqual(Rides.RIDES.map(r => r.id), ['walk', 'drippy', 'rollers', 'skate', 'pogo', 'scooter', 'bike', 'car']);
  assert.deepEqual(Rides.RIDES.map(r => r.need), [0, 0, 2, 5, 8, 12, 17, 24]);
  assert.deepEqual(Rides.RIDES.map(r => r.speed), [5, 5.5, 6.5, 7, 6.5, 6, 8.5, 10]);
  assert.equal(Rides.BY_ID.get('pogo').jump, 1.8); assert.equal(Rides.BY_ID.get('walk').jump, 1.2);
});

test('enemies beaten in every area count together', () => {
  assert.equal(Rides.total(S({ village: 3, forest: 2 })), 5);
  assert.equal(Rides.total({}), 0);
  assert.deepEqual(Rides.open(S({})), ['walk', 'drippy']);
  assert.deepEqual(Rides.open(S({ village: 5 })), ['walk', 'drippy', 'rollers', 'skate']);
  assert.equal(Rides.open(S({ village: 5, forest: 6, caves: 6, castle: 7 })).length, 8);
});

test('the ride in use is the saved one if it is open, else walking', () => {
  assert.equal(Rides.current({ beaten: { village: 5 }, ride: 'skate' }).id, 'skate');
  assert.equal(Rides.current({ beaten: { village: 5 }, ride: 'car' }).id, 'walk');
  assert.equal(Rides.current({ beaten: {}, ride: 'jetpack' }).id, 'walk');
  assert.equal(Rides.current({}).id, 'walk');
});

test('the next ride to unlock, and how many more enemies it needs', () => {
  assert.deepEqual(Rides.next(S({ village: 3 })), { ride: Rides.BY_ID.get('skate'), more: 2 });
  assert.equal(Rides.next(S({ village: 30 })), null);
});
