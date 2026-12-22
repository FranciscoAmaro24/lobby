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

test('a colour is a place in the list or a hex value, and nothing else', () => {
  const places = [['face', 'skin'], ['hair', 'color'], ['brows', 'color'], ['eyes', 'color'], ['mouth', 'color'], ['extras', 'glassesColor'], [null, 'color']];
  const a = F.blank(), own = places.map((_, i) => `#12345${i}`);
  a.extras.glasses = 'round'; a.mouth.style = 'lips';
  places.forEach(([part, field], i) => { (part ? a[part] : a)[field] = own[i]; });
  assert.deepEqual(F.sanitize(a), a);
  const text = F.toSVG(F.draw(a));
  for (const c of own) assert.ok(text.includes(c), c);
  for (const bad of ['red', '#fff', '#12345G', '#123456"/><script>', 'url(https://evil.example)', '#123456\n', -1, 99, 1.5, null, ['#123456']]) assert.equal(F.sanitize({ color: bad }).color, F.blank().color, String(bad));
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

test('draw can leave out the eyes, mouth and glasses, for a face that models them some other way', () => {
  const face = F.sanitize({ eyes: { color: 4 }, mouth: { color: 3 }, extras: { glasses: 'round', glassesColor: 4 } });
  const all = F.toSVG(F.draw(face)), some = F.toSVG(F.draw(face, { leave: ['eyes', 'mouth', 'glasses'] }));
  for (const c of [F.EYE_COLORS[4], F.LIP_COLORS[3], F.GLASS_COLORS[4]]) {
    assert.ok(all.includes(c), `${c} is drawn`); assert.ok(!some.includes(c), `${c} is left out`);
  }
  assert.ok(some.includes(F.SKIN[face.face.skin]), 'the rest of the face is still there');
  assert.equal(F.toSVG(F.draw(face, {})), all);
});

test('layout gives where the eyes and mouth sit, the same numbers draw uses', () => {
  const l = F.layout({ eyes: { y: 2, gap: -1, size: 1, tilt: 2 }, mouth: { y: -1, size: 2 } });
  assert.deepEqual(l, { eyeY: 100, gap: 37, eyeSize: 1.1, eyeTilt: 10, mouthY: 140, mouthSize: 1.2 });
});
