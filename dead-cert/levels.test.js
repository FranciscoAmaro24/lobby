const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const Levels = require('./levels.js');

const PACKS = ['paper', 'nosebag', 'horsebox', 'velvet'];
const bet = (stake, pays, won = true) => ({ i: 0, kind: 'win', stake, pays, back: won ? Math.floor(stake * pays) : 0 });
const save = (xp, claimed = {}) => ({ xp, claimed, updated: 0 });

test('only a race that ends in a profit gives XP', () => {
  for (const settled of [[], [bet(100, 3, false)], [bet(100, 1)], [bet(100, 2), bet(300, 9, false)], [bet(100, 2), bet(100, 5, false)]]) assert.equal(Levels.xpFor(settled), 0);
  assert.ok(Levels.xpFor([bet(100, 2), bet(50, 5, false)]) > 0);
});
test('an ordinary win gives 25 to 60, small change next to nothing, and it is always a whole number', () => {
  for (const [stake, pays] of [[50, 2.5], [50, 3], [50, 4], [100, 2], [100, 3], [250, 2]]) { const xp = Levels.xpFor([bet(stake, pays)]); assert.ok(xp >= 25 && xp <= 60, `${stake} at ${pays}: ${xp}`); }
  for (const pays of [2, 6, 50]) { const xp = Levels.xpFor([bet(1, pays)]); assert.ok(xp >= 1 && xp <= 3, `1 at ${pays}: ${xp}`); }
  for (let stake = 1; stake < 1e9; stake *= 7) for (const pays of [1.05, 1.4, 3.35, 17, 50]) assert.ok(Number.isSafeInteger(Levels.xpFor([bet(stake, pays)])));
});
test('more profit gives more XP, but ten times the profit not ten times the XP; so do longer odds for the same profit', () => {
  const xp = (stake, pays) => Levels.xpFor([bet(stake, pays)]);
  assert.ok(xp(500, 3) > xp(50, 3)); assert.ok(xp(50_000, 3) < xp(500, 3) * 3);
  assert.ok(xp(100, 11) > xp(1000, 2)); // both 1000 up
  assert.equal(Levels.xpFor([bet(100, 3), bet(10, 40, false)]), Levels.xpFor([bet(100, 3), bet(10, 2, false)])); // a bet that lost does not count for its odds
});
test('level 1 is at 0 XP, and a level begins at exactly its threshold', () => {
  assert.deepEqual(Levels.at(0), { level: 1, into: 0, need: Levels.from(2) }); assert.equal(Levels.from(1), 0);
  for (let level = 2; level < 1500; level++) {
    const start = Levels.from(level), here = Levels.at(start), before = Levels.at(start - 1);
    assert.equal(here.level, level); assert.equal(here.into, 0); assert.equal(here.need, Levels.from(level + 1) - start);
    assert.equal(before.level, level - 1); assert.equal(before.into, before.need - 1); assert.ok(here.need > before.need);
  }
  for (const odd of [-5, NaN, undefined]) assert.equal(Levels.at(odd).level, 1);
});
test('the first levels take two or three wins, the later ones more', () => {
  const win = Levels.xpFor([bet(50, 3)]);
  for (const level of [1, 2, 3]) { const wins = Math.ceil(Levels.at(Levels.from(level)).need / win); assert.ok(wins >= 2 && wins <= 3, `level ${level}: ${wins}`); }
  assert.ok(Levels.at(Levels.from(20)).need > win * 6);
});
test('every level from 2 gives something that exists, and not the same as the one before', () => {
  let last = '';
  for (let level = 2; level <= 300; level++) {
    const r = Levels.rewardFor(level), text = JSON.stringify(r);
    assert.ok(r.carrots || r.pack || r.prize, `level ${level}`); assert.notEqual(text, last); last = text;
    for (const k of Object.keys(r)) assert.ok(['carrots', 'pack', 'prize', 'title'].includes(k));
    if ('carrots' in r) assert.ok(Number.isInteger(r.carrots) && r.carrots > 0 && r.carrots <= 5000);
    if ('pack' in r) assert.ok(PACKS.includes(r.pack)); if ('prize' in r) assert.equal(r.prize, true);
    if ('title' in r) assert.equal(Levels.titleAt(level), r.title);
  }
  for (const odd of [1, 0, -3, 2.5, NaN, '5']) assert.deepEqual(Levels.rewardFor(odd), {});
});
test('a milestone is worth more than any level up to the next one', () => {
  const PRICE = { paper: 250, nosebag: 700, horsebox: 2000, velvet: 4000 }, worth = level => { const r = Levels.rewardFor(level); return (r.carrots || 0) + (PRICE[r.pack] || 0) + (r.prize ? 400 : 0); };
  for (let m = 10; m <= 100; m += 10) for (let level = Math.max(2, m - 9); level < m + 10; level++) if (level !== m) assert.ok(worth(m) > worth(level) * 1.1, `${m} against ${level}`);
});
test('a title is kept until the next', () => {
  assert.ok(Levels.titleAt(1)); assert.equal(Levels.titleAt(6), Levels.titleAt(5)); assert.notEqual(Levels.titleAt(5), Levels.titleAt(4)); assert.ok(Levels.titleAt(5000));
});
test('what is due is what was reached and not claimed, in order', () => {
  assert.deepEqual(Levels.due(save({})), []); assert.deepEqual(Levels.due(save({ a: Levels.from(2) - 1 })), []); assert.deepEqual(Levels.due(save({ a: Levels.from(2) })), [2]);
  assert.deepEqual(Levels.due(save({ a: Levels.from(5) }, { 3: 1 })), [2, 4, 5]); assert.deepEqual(Levels.due(save({ a: 10 }, { 2: 1, 9: 1 })), []);
});
test('the XP of all devices is added up', () => { assert.equal(Levels.total(save({ a: 100, b: 30 })), 130); assert.equal(Levels.total(save({})), 0); });
test('a saved copy is read, and anything odd in it is dropped', () => {
  const good = { xp: { 'a-1': 120, b: 7 }, claimed: { 2: 1 }, updated: 5 };
  assert.deepEqual(Levels.load(JSON.stringify(good)), good);
  for (const text of [null, undefined, '', '[', '[]', '7', 'null', '{"xp":[1,2],"claimed":"2","updated":"x"}']) assert.deepEqual(Levels.load(text), { xp: {}, claimed: {}, updated: 0 });
  const odd = Levels.load(`{"xp":{"ok":5,"neg":-1,"half":1.5,"huge":1e300,"text":"9","nan":null,"__proto__":50,"a b":4,"":3,"${'x'.repeat(200)}":2},"claimed":{"2":1,"3":0,"4":"1","1":1,"-5":1,"2.5":1,"02":1,"1e3":1,"99999999":1,"__proto__":1,"constructor":1},"updated":-4}`);
  assert.deepEqual(odd, { xp: { ok: 5 }, claimed: { 2: 1 }, updated: 0 }); assert.equal(Object.getPrototypeOf(odd.xp), Object.prototype);
  const crowd = Levels.load(JSON.stringify({ xp: Object.fromEntries(Array.from({ length: 5000 }, (_, k) => [`d${k}`, Levels.MOST])) })); assert.ok(Levels.total(crowd) <= Levels.MOST);
});
test('adding XP is for one device, and never goes past what load() accepts', () => {
  const s = Levels.load(null); Levels.add(s, 'dev', 40); Levels.add(s, 'dev', 2); Levels.add(s, 'other', 1); assert.deepEqual(s.xp, { dev: 42, other: 1 });
  Levels.add(s, 'dev', 1e12); assert.equal(Levels.load(JSON.stringify(s)).xp.dev, Levels.MOST);
});
test('the track shows about twenty levels, what is next, and the next milestone', () => {
  for (let level = 1; level < 200; level++) {
    const { first, last } = Levels.track(level), next = (Math.floor(level / 10) + 1) * 10;
    assert.ok(first >= 2 && first <= level + 1 && last >= next && last % 10 === 0); assert.ok(last - first >= 14 && last - first <= 24, `${first} to ${last}`);
  }
});

// ---------- levelup.js, in a page that is only just enough of one ----------
class Fake {
  constructor(tag) { this.tag = tag; this.kids = []; this.on = {}; this.dataset = {}; this.attrs = {}; this.style = { setProperty() {} }; }
  append(...k) { this.kids.push(...k); } replaceChildren(...k) { this.kids = k; } setAttribute(k, v) { this.attrs[k] = v; } addEventListener(k, f) { this.on[k] = f; } contains() { return false; }
  set textContent(t) { this.kids = [String(t)]; } get textContent() { return this.kids.map(k => (typeof k === 'string' ? k : k.textContent)).join(' '); }
  all(tag) { return this.kids.flatMap(k => (typeof k === 'string' ? [] : [...(k.tag === tag ? [k] : []), ...k.all(tag)])); }
}
/** store is kept from one page to the next, as a browser does. */
function open(store, { things = 99, Stable, broken } = {}) {
  const log = [], claimed = () => JSON.parse(store.get('dead-cert.levels.v1') || '{}').claimed || {};
  const localStorage = { getItem: k => store.get(k) ?? null, setItem(k, v) { store.set(k, String(v)); } };
  const say = (what, id) => { log.push([what, id]); if (what !== 'give') assert.ok(claimed()[id.match(/\d+/)[0]], `${id} was paid before it was claimed`); if (what === broken) throw new Error('no'); };
  const host = { earn: (id, n) => { say('earn', id); assert.ok(n > 0); }, grant: (id, kind) => { say('grant', id); assert.ok(PACKS.includes(kind)); }, goCareer: () => log.push(['go']), sound: name => log.push(['sound', name]), count: String };
  const window = { Levels, Stable, Horses: require('./horses.js'), Prizes: require('./prizes.js'), addEventListener() {}, Bag: { give(seed) { say('give', seed); return things-- > 0 ? { name: 'Bucket', text: 'A bucket.', rarity: 'common' } : null; } } };
  const context = { window, localStorage, document: { createElement: tag => new Fake(tag), activeElement: null }, crypto: globalThis.crypto, console: { error() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'levelup.js'), 'utf8'), context);
  const page = new Fake('main'), badge = new Fake('button'); return { up: window.LevelUp.create({ page, badge, host }), log, page, badge, claimed };
}
const paid = log => log.filter(([what]) => what === 'earn' || what === 'grant' || what === 'give');

test('a win gives its XP once for each race, also after the page is opened again', () => {
  const store = new Map(), a = open(store), settled = [bet(50, 3)];
  assert.match(a.up.won(settled, 'race 1').textContent, new RegExp(`\\+${Levels.xpFor(settled)} XP`)); assert.equal(a.up.won(settled, 'race 1'), null); assert.equal(a.up.won([bet(50, 3, false)], 'race 2'), null);
  assert.equal(open(store).up.won(settled, 'race 1'), null); assert.ok(a.up.won(settled, 'race 3'));
  assert.equal(Levels.total(Levels.load(store.get('dead-cert.levels.v1'))), 2 * Levels.xpFor(settled)); assert.equal(Object.keys(Levels.load(store.get('dead-cert.levels.v1')).xp).join(), store.get('dead-cert.device'));
  for (let k = 0; k < 60; k++) a.up.won(settled, `more ${k}`); assert.ok(JSON.parse(store.get('dead-cert.levelled')).length <= 40);
});
test('several levels at once are all paid, each claimed before it is paid, and never again', () => {
  const store = new Map([['dead-cert.device', 'dev'], ['dead-cert.levels.v1', JSON.stringify(save({ other: Levels.from(5) - 1 }, { 2: 1 }))]]), a = open(store, { broken: 'none' });
  assert.deepEqual(Object.keys(a.claimed()), ['2', '3', '4']); // from another session
  store.set('dead-cert.levels.v1', JSON.stringify(save({ other: Levels.from(11) - 1 }, { 2: 1, 3: 1, 4: 1 }))); a.log.length = 0;
  const box = a.up.won([bet(50, 3)], 'x'); for (const level of [5, 8, 10, 11]) assert.match(box.textContent, new RegExp(`Level ${level}\\b`));
  assert.ok(paid(a.log).length >= 7); const [button] = box.all('button'); button.on.click(); assert.ok(a.log.some(([what]) => what === 'go'));
  const again = open(store); assert.deepEqual(paid(again.log), []); assert.match(again.badge.textContent, /Level 11/); assert.match(again.page.textContent, /Level 11/);
});
test('when there is no prize left, it is carrots; and a reward that fails does not stop the page', () => {
  const start = () => new Map([['dead-cert.levels.v1', JSON.stringify(save({ other: Levels.from(11) }))]]);
  assert.ok(open(start(), { things: 0 }).log.some(([what, id]) => what === 'earn' && /prize/.test(id)));
  const a = open(start(), { broken: 'grant' }); assert.equal(Object.keys(a.claimed()).length, 10); assert.ok(a.log.some(([what]) => what === 'earn'));
});
test('packs are called what the stable calls them, once it is there', () => {
  const store = new Map(); assert.match(open(store).page.textContent, /pack/); assert.match(open(store, { Stable: { PACKS: new Map([['paper', { name: 'Soggy bag' }]]) } }).page.textContent, /Soggy bag/);
});
test('a broken device id is replaced', () => {
  const store = new Map([['dead-cert.device', '__proto__']]); open(store).up.won([bet(50, 3)], 'r'); assert.notEqual(store.get('dead-cert.device'), '__proto__'); assert.ok(Levels.total(Levels.load(store.get('dead-cert.levels.v1'))) > 0);
});
test('the bag gives things until everything is in it, and then nothing', () => {
  const store = new Map(), Prizes = require('./prizes.js'), window = { Prizes, Horses: require('./horses.js') };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'bag.js'), 'utf8'), { window, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, document: {} });
  const got = Prizes.ITEMS.map((_, k) => window.Bag.give(k).id); assert.equal(new Set(got).size, Prizes.ITEMS.length); assert.equal(Prizes.BY_ID.get(got[0]).slot, 'tool');
  assert.equal(window.Bag.give(1), null); assert.equal(Prizes.owned(Prizes.load(store.get('dead-cert.prizes.v1'))).length, Prizes.ITEMS.length);
});
