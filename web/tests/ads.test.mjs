import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { ads } from '../src/ads.js';
const require = createRequire(import.meta.url), Ads = require('../../ads/player.js'), Dipper = require('../../ads/doomdipper.js');

test('one ad a day, each in turn', () => {
  const list = ['doomdipper', 'videos/a.mp4', 'videos/b.mp4'];
  assert.equal(Ads.next(list, null, 'Mon'), 'doomdipper');
  assert.equal(Ads.next(list, JSON.stringify({ day: 'Mon', last: 'doomdipper' }), 'Mon'), null, 'already seen today');
  assert.equal(Ads.next(list, JSON.stringify({ day: 'Mon', last: 'doomdipper' }), 'Tue'), 'videos/a.mp4');
  assert.equal(Ads.next(list, JSON.stringify({ day: 'Mon', last: 'videos/b.mp4' }), 'Tue'), 'doomdipper');
  assert.equal(Ads.next(list, JSON.stringify({ day: 'Mon', last: 'gone.mp4' }), 'Tue'), 'doomdipper');
  for (const odd of ['{', '5', 'null', '[]']) assert.equal(Ads.next(list, odd, 'Tue'), 'doomdipper', odd);
  assert.equal(Ads.next([], null, 'Mon'), null);
});
test('the star is someone else from the lobby, or a made-up customer when there is nobody', () => {
  const people = [{ username: 'amy', me: true }, { username: 'bob' }, { username: 'cat' }];
  assert.deepEqual([0, 0.99].map(n => Ads.star(people, () => n).username), ['bob', 'cat']);
  assert.ok(Ads.star([people[0]]).username); assert.ok(Ads.star(null).username);
});
test('the DoomDipper ad lasts 30 seconds, its lines in order and none over another', () => {
  assert.equal(Dipper.SECONDS, 30);
  let end = 0;
  for (const l of Dipper.lines('bob')) { assert.ok(l.at >= end && l.to > l.at && l.to <= 30, l.text); assert.ok(l.text); end = l.to; }
  assert.ok(Dipper.lines('bob').some(l => l.text.includes('bob')));
});
test('one dip, one reel: the count only goes up, by whole dips', () => {
  let was = 0;
  for (let t = 0; t <= 30; t += 0.05) { const n = Dipper.dips(t); assert.ok(Number.isInteger(n) && n >= was && n <= was + 1); was = n; const d = Dipper.depth(t); assert.ok(d >= 0 && d <= 1); }
  assert.ok(was >= 5);
});
test('any video in the folder is an ad; other files, odd names and files too large for the site are not let through', () => {
  const MB = 1024 * 1024;
  assert.deepEqual(ads([{ name: 'dips.mp4', size: MB }, { name: '.DS_Store', size: 1 }, { name: 'README.md', size: 1 }, { name: 'a-2.webm', size: MB }]), ['doomdipper', 'videos/a-2.webm', 'videos/dips.mp4']);
  assert.throws(() => ads([{ name: 'my ad.mp4', size: MB }]), /my ad.mp4/);
  assert.throws(() => ads([{ name: 'big.mp4', size: 26 * MB }]), /25 MB/);
});
