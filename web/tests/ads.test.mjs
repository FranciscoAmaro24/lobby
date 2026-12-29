import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { ads } from '../src/ads.js';
const require = createRequire(import.meta.url), Ads = require('../../ads/player.js'), Dipper = require('../../ads/doomdipper.js');
const Bar = require('../../ads/goldbarren.js'), Prompting = require('../../ads/prompting.js'), Judo = require('../../ads/judo.js'), Kanpai = require('../../ads/kanpai.js');

test('one ad a day, at random, and not the same one twice in a row', () => {
  const list = ['doomdipper', 'videos/a.mp4', 'videos/b.mp4'], after = last => JSON.stringify({ day: 'Mon', last });
  assert.equal(Ads.next(list, after('doomdipper'), 'Mon'), null, 'already seen today');
  assert.deepEqual([0, 0.5, 0.99].map(n => Ads.next(list, null, 'Mon', () => n)), list, 'any of them at first');
  assert.deepEqual([0, 0.99].map(n => Ads.next(list, after('videos/a.mp4'), 'Tue', () => n)), ['doomdipper', 'videos/b.mp4']);
  assert.deepEqual([0, 0.5, 0.99].map(n => Ads.next(list, after('gone.mp4'), 'Tue', () => n)), list);
  assert.equal(Ads.next(['doomdipper'], after('doomdipper'), 'Tue'), 'doomdipper', 'the only one there is');
  for (const odd of ['{', '5', 'null', '[]']) assert.ok(list.includes(Ads.next(list, odd, 'Tue')), odd);
  assert.equal(Ads.next([], null, 'Mon'), null);
});
test('the star is someone else from the lobby, or a made-up customer when there is nobody', () => {
  const people = [{ username: 'amy', me: true }, { username: 'bob' }, { username: 'cat' }];
  assert.deepEqual([0, 0.99].map(n => Ads.star(people, () => n).username), ['bob', 'cat']);
  assert.ok(Ads.star([people[0]]).username); assert.ok(Ads.star(null).username);
});
test('every animated ad lasts 30 seconds, its lines in order and none over another', () => {
  for (const [name, ad] of Object.entries({ Dipper, Bar, Prompting, Judo, Kanpai })) {
    assert.equal(ad.SECONDS, 30, name); let end = 0;
    for (const l of ad.lines('bob', [])) { assert.ok(l.at >= end && l.to > l.at && l.to <= 30, l.text); assert.ok(l.text); end = l.to; }
    for (const [at, from, to, long] of ad.SOUNDS) assert.ok(at >= 0 && at < 30 && from > 0 && to > 0 && long > 0, name);
  }
  for (const ad of [Dipper, Bar, Prompting, Kanpai]) assert.ok(ad.lines('bob').some(l => l.text.includes('bob')));
});
test('every line has a recorded voice that says it, and is over before the next', () => {
  const folder = new URL('../../ads/voices/', import.meta.url), voices = JSON.parse(readFileSync(new URL('voices.json', folder)));
  for (const [name, ad] of Object.entries({ doomdipper: Dipper, goldbarren: Bar, prompting: Prompting, judo: Judo, kanpai: Kanpai })) {
    const lines = ad.lines('X', []); assert.deepEqual(voices[name].map(v => v.say), lines.map(l => l.speak || l.say || l.text), `${name}: run ads/voices.py`);
    lines.forEach((l, i) => { assert.ok(voices[name][i].seconds <= l.to - l.at, `${name} ${i}`); assert.ok(statSync(new URL(`${name}-${i}.m4a`, folder)).size > 2000); });
  }
});
test('Kiko throws the others, and is never thrown', () => {
  const people = ['amy', 'Kiko', 'bob', 'cat', 'dan', 'eve'].map(username => ({ username }));
  for (let i = 0; i < 50; i++) { const { kiko, others } = Judo.cast(people); assert.equal(kiko.username, 'Kiko'); assert.equal(others.length, 4); assert.ok(others.every(p => p.username !== 'Kiko')); }
  for (const few of [null, [], [{ username: 'kiko' }]]) { const { kiko, others } = Judo.cast(few); assert.equal(kiko.username, 'kiko'); assert.equal(others.length, 1); assert.notEqual(others[0].username, 'kiko'); }
});
test('a throw goes up, over and onto the back, and never through the mat', () => {
  for (let p = 0; p <= 1; p += 0.01) { const { x, y, angle } = Judo.pose(p); assert.ok(y > 0.3, `${p}: ${y}`); assert.ok(Math.abs(x) < 1.7 && angle >= 0); }
  assert.ok(Math.abs(Judo.pose(1).angle - Math.PI * 1.5) < 1e-9); assert.ok(Judo.pose(0.59).y > 1.6);
  for (let t = 0, was = 0; t < 30; t += 0.05) { const n = Judo.count(t); assert.ok(n >= was && n <= was + 1); was = n; }
});
test('Goldbarren go round in a circle: each recipe makes what the other needs, faster and faster', () => {
  let was = 0;
  for (let t = 5; t < 30; t += 0.05) { const g = Bar.grid(t); assert.deepEqual([g.from, g.to].sort(), ['barren', 'klumpen']); assert.ok(g.swaps >= was && g.swaps <= was + 1); was = g.swaps; }
  assert.equal(Bar.grid(6).from, 'barren'); assert.equal(Bar.grid(12).from, 'klumpen'); assert.ok(was > 10);
});
test('the sake runs over into its box only once the glass is full', () => {
  for (let t = 0; t < 30; t += 0.05) { const { beer, sake, box } = Kanpai.poured(t); for (const k of [beer, sake, box]) assert.ok(k >= 0 && k <= 1); if (box > 0) assert.equal(sake, 1); }
  assert.equal(Kanpai.poured(29).box, 1);
  const names = ['amy', 'bob', 'cat', 'dan', 'eve'].map(username => ({ username })); assert.deepEqual(Kanpai.table(names[1], names).map(p => p.username), ['bob', 'amy', 'cat', 'dan']); assert.equal(Kanpai.table(names[1], null).length, 1);
});
test('one dip, one reel: the count only goes up, by whole dips', () => {
  let was = 0;
  for (let t = 0; t <= 30; t += 0.05) { const n = Dipper.dips(t); assert.ok(Number.isInteger(n) && n >= was && n <= was + 1); was = n; const d = Dipper.depth(t); assert.ok(d >= 0 && d <= 1); }
  assert.ok(was >= 5);
});
test('any video in the folder is an ad; other files, odd names and files too large for the site are not let through', () => {
  const MB = 1024 * 1024;
  assert.deepEqual(ads([{ name: 'dips.mp4', size: MB }, { name: '.DS_Store', size: 1 }, { name: 'README.md', size: 1 }, { name: 'a-2.webm', size: MB }]), ['doomdipper', 'goldbarren', 'prompting', 'judo', 'kanpai', 'videos/a-2.webm', 'videos/dips.mp4']);
  assert.throws(() => ads([{ name: 'my ad.mp4', size: MB }]), /my ad.mp4/);
  assert.throws(() => ads([{ name: 'big.mp4', size: 26 * MB }]), /25 MB/);
});
