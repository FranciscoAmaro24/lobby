// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('./web/face.js');

test('sanitize keeps good values and replaces bad ones', () => {
  const a = F.sanitize({ name: '  Kiko  ', face: { shape: 'oval', skin: 99 }, eyes: { size: 3, tilt: 2.5 }, hair: 'x', extra: 1 });
  assert.equal(a.name, 'Kiko');
  assert.equal(a.face.shape, 'oval');
  assert.equal(a.face.skin, F.blank().face.skin);
  assert.equal(a.eyes.size, 3);
  assert.equal(a.eyes.tilt, 0);
  assert.deepEqual(a.hair, F.blank().hair);
  assert.equal('extra' in a, false);
  assert.equal(F.sanitize({ name: 'x'.repeat(80) }).name.length, F.NAME_MAX);
  assert.deepEqual(F.sanitize(null), F.blank());
});

test('random faces are always valid', () => {
  let seed = 1;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 500; i++) {
    const a = F.random(rng);
    assert.deepEqual(F.sanitize(a), a);
  }
});

test('every style of every part draws, with no NaN in the output', () => {
  const parts = [['face', 'shape', Object.keys(F.SHAPES)], ['hair', 'style', F.HAIR], ['brows', 'style', F.BROWS], ['eyes', 'style', F.EYES],
    ['nose', 'style', F.NOSES], ['mouth', 'style', F.MOUTHS], ['extras', 'glasses', F.GLASSES], ['extras', 'beard', F.BEARDS]];
  for (const [part, field, list] of parts) for (const v of list) for (const extreme of [-4, 0, 4]) {
    const a = F.blank();
    a[part][field] = v;
    a.eyes.size = a.mouth.size = a.nose.size = extreme;
    Object.assign(a.extras, { mole: true, blush: true, freckles: true });
    const text = F.toSVG(F.draw(a));
    assert.ok(text.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), `${part}.${field}=${v}`);
    assert.ok(!/NaN|undefined/.test(text), `${part}.${field}=${v}: ${text.match(/.{40}(NaN|undefined).{20}/)}`);
  }
});

test('the name never reaches the drawing, and text is escaped', () => {
  const text = F.toSVG(F.draw({ name: '<script>"x"</script>' }));
  assert.ok(!text.includes('script'));
  assert.equal(F.toSVG(['text', { title: '"<&>' }]), '<text title="&quot;&lt;&amp;&gt;"/>');
});
