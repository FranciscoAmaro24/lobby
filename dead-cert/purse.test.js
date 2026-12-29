const test = require('node:test');
const assert = require('node:assert/strict');
const { create } = require('./purse.js');

/** A site that keeps one purse, as purses.js does, and can be out of reach. */
function site(carrots) {
  const s = { carrots, done: [], sent: [], off: false, lost: false, async send(body) {
    if (s.off) throw new TypeError('no connection');
    s.sent.push(body);
    for (const c of body.changes) if (!s.done.includes(c.id)) { s.done.push(c.id); s.carrots = Math.max(0, s.carrots + c.by); }
    if (s.lost) { s.lost = false; throw new TypeError('the answer was lost'); }
    return { status: 200, data: { carrots: s.carrots, best: s.carrots, begged: 0, ads: { left: 5, each: 100 } } };
  } };
  return s;
}
const memory = () => { let text = null; return { get: () => text, set: v => { text = v; } }; };
const open = (s, store = memory(), start = { carrots: 1400, best: 2000, begged: 1 }) => create({ store, start, user: 'u', send: s.send });

test('before the site has answered it goes by the old number, and says so once', async () => {
  const s = site(3000), p = open(s); assert.deepEqual(p.now(), { carrots: 1400, best: 2000, begged: 1 });
  assert.equal(await p.sync(), true); assert.equal(p.now().carrots, 3000); assert.deepEqual(s.sent[0].solo, { carrots: 1400, best: 2000, begged: 1 }); assert.equal(p.ads.left, 5);
  await p.sync(); assert.ok(!('solo' in s.sent[1]));
});
test('races without a connection wait on the device, and count once when it is back', async () => {
  const s = site(1000), store = memory(), p = open(s, store); await p.sync(); s.off = true;
  p.add('1:0:in', -300); p.add('1:0:out', 900); p.add('1:0:out', 900); p.add('1:1:in', 0); assert.equal(await p.sync(), false); assert.equal(p.now().carrots, 1600); assert.equal(p.waiting, 2);
  const later = open(s, store); assert.equal(later.now().carrots, 1600, 'also after closing the page');
  s.off = false; s.lost = true; assert.equal(await later.sync(), false); assert.equal(later.waiting, 2); assert.equal(await later.sync(), true);
  assert.equal(s.carrots, 1600, 'sent twice, counted once'); assert.equal(later.now().carrots, 1600); assert.equal(later.waiting, 0);
});
test('what is added while something is being sent goes too, and other tabs keep theirs', async () => {
  const s = site(1000), store = memory(), a = open(s, store), b = open(s, store); await a.sync();
  a.add('x', 10); b.add('y', 20); a.add('z', 30); await a.sync(); await b.sync(); await a.sync(); assert.equal(s.carrots, 1060); assert.equal(a.now().carrots, 1060); assert.equal(b.now().carrots, 1060);
});
test('a refusal for good is not sent again, and one that may pass is', async () => {
  let status = 400; const p = create({ store: memory(), start: { carrots: 5, best: 5, begged: 0 }, user: 'u', send: async () => ({ status, data: {} }) });
  p.add('a', 5); assert.equal(await p.sync(), false); assert.equal(p.waiting, 0); status = 403; p.add('b', 5); assert.equal(await p.sync(), false); assert.equal(p.waiting, 1);
});
test('odd saved copies are not believed, and there are never fewer than none', async () => {
  const store = memory(); store.set('{'); const p = create({ store, start: { carrots: 5, best: 5, begged: 0 }, user: 'u', send: async () => { throw new Error('off'); } });
  assert.equal(p.now().carrots, 5); p.add('a', -50); assert.equal(p.now().carrots, 0); p.add('b', 200, true); assert.equal(p.now().begged, 1);
});
