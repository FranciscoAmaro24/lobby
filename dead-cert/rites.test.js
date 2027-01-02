'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const Horses = require('./horses.js'), Rites = require('./rites.js'), Race = require('./race.js'), Words = require('./words.js'), Clock = require('./clock.js'), Season = require('./season.js');

test('every faith has its horses, and every one of them exists', () => {
  const all = Object.values(Rites.MEMBERS).flat(); assert.equal(new Set(all).size, all.length, 'nobody has two');
  for (const n of all) assert.ok(Horses.NAMES.includes(n), n);
  assert.deepEqual(new Set(Horses.NAMES.map(n => Rites.of(n).faith)), new Set(Object.keys(Rites.FAITHS)));
  assert.equal(Rites.of('Mazel Trot').faith, 'jewish'); assert.equal(Rites.of('Mazel Trot').hat, 'kippah');
});
test('all three ways to go are somebody\'s wish, and Jewish and Muslim horses are always buried', () => {
  const ways = {}; for (const n of Horses.NAMES) (ways[Rites.of(n).way] ||= []).push(Rites.of(n).faith);
  assert.deepEqual(Object.keys(ways).sort(), ['burial', 'cremation', 'science']);
  for (const way of ['cremation', 'science']) { assert.ok(ways[way].length >= 5, way); assert.ok(!ways[way].includes('jewish') && !ways[way].includes('muslim')); }
});
test('a child has the faith of its parent, however long the line, and an unknown name is no problem', () => {
  for (let seed = 1; seed < 200; seed++) for (const h of Horses.field(seed, { heirs: [{ name: 'Mazel Trot II', parent: 'Mazel Trot', coat: ['#000000', '#000000'] }] })) assert.ok(Rites.FAITHS[Rites.of(h.name).faith]);
  for (const n of ['Mazel Trot Junior', 'Mazel Trot III', 'Mazel Trot the Last, Again']) { assert.equal(Rites.house(n), 'Mazel Trot'); assert.equal(Rites.of(n).faith, 'jewish'); }
  for (const n of [undefined, '', 'constructor', '__proto__', 'Somebody Else']) assert.equal(Rites.of(n).faith, 'none');
});
test('there are words for each faith and wish', () => {
  const h = Horses.field(1)[0];
  for (const f of Object.keys(Rites.FAITHS)) assert.ok(Words.rites[f].length >= 3, f);
  for (const way of ['cremation', 'science']) { assert.ok(Words.ways[way].length); assert.ok(Words.epitaphs('piano', way).length > Words.epitaphs('piano').length); }
  for (const n of Horses.NAMES) assert.doesNotMatch(Horses.fill(Rites.of(n).wish, h), /[{}]/);
});
test('missiles hit now and then, more often than any other accident, and dying of them takes as long as it is told', () => {
  const how = {}; let races = 0, deaths = 0;
  for (let seed = 1; seed <= 1500; seed++) { const r = Race.run(Horses.field(seed), [], seed); races++; for (const d of r.deaths) { how[d.how] = (how[d.how] || 0) + 1; deaths++; } }
  assert.ok(deaths / races > 0.8 && deaths / races < 1.05, `${deaths / races} a race`);
  for (const a of Race.ACTS) assert.ok(how[a] > 0, a); for (const a of Race.ACTS) if (a !== 'missile') assert.ok(how.missile > how[a], a);
  assert.ok(Clock.dying('missile') > 1);
});

/** A field with Uncle Sam in lane 0, and a race in which the missile finds him at x. */
const withSam = (seed, x) => { const f = Horses.field(seed); f[0] = { ...f[0], name: 'Uncle Sam II', quirk: 'plain' }; const race = Race.create(f, [], seed); race.runners.forEach(r => { r.fate = null; }); race.runners[0].fate = { x, how: 'missile' }; return { f, race }; };
const finish = race => { const deaths = []; while (!race.over) deaths.push(...Race.step(race).filter(e => e.type === 'death')); return deaths; };
test('if a missile gets Uncle Sam, all others are bombed: nobody is left but a ghost, and nobody has to win', () => {
  let none = 0, ghosts = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const { f, race } = withSam(seed, 20), deaths = finish(race), ghost = f.findIndex(h => h.quirk === 'ghost');
    assert.deepEqual(race.runners.map((r, i) => i).filter(i => race.runners[i].state !== 'dead'), ghost < 0 ? [] : [ghost]); assert.equal(deaths[0].how, 'missile'); assert.ok(deaths.slice(1).every(d => d.how === 'bomb'));
    assert.equal(Clock.scenes(deaths).length, 2, 'his own, and one for all the others'); ghost < 0 ? none++ : ghosts++;
    const s = Season.blank(seed); Season.begin(s, [{ i: 1, kind: 'win', stake: 10, pays: 4 }, { i: 1, kind: 'funeral', stake: 10, pays: 4 }]);
    const { back } = Season.end(s, f, race.order, deaths, { into: 'ducks', epitaph: () => 'Hm.' }); assert.equal(back, 40); assert.equal(s.hall.length, ghost < 0 ? 0 : 1); assert.equal(s.fallen.length, deaths.length); assert.deepEqual(Season.load(JSON.stringify(s), 1).fallen, s.fallen);
  }
  assert.ok(none && ghosts);
});
test('after the bombs it is over at once, and a ghost who is left has only the finish to do', () => {
  let none = 0, ghosts = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const { f, race } = withSam(seed, 20); while (!race.runners.some(r => r.how === 'bomb')) Race.step(race);
    const t = race.t, ghost = f.findIndex(h => h.quirk === 'ghost'); if (ghost < 0) { assert.ok(race.over); none++; continue; }
    finish(race); assert.deepEqual(race.order, [ghost]); assert.ok(race.t - t < 8, `${race.t - t} seconds`); ghosts++;
  }
  assert.ok(none && ghosts);
  // Nobody has to be got ready to run again.
  const s = [...Array(4000).keys()].find(k => { const p = Clock.plan(Horses.field(k), [], k); return !p.order.length; }), p = Clock.plan(Horses.field(s), [], s), last = p.deaths.filter(d => d.how === 'bomb')[0];
  assert.ok(last); assert.ok(Math.abs(p.stops.at(-1).long - ['missile', 'bomb'].reduce((sum, how) => sum + Clock.dying(how) * Clock.FADE + Clock.FUNERAL, 0)) < 1e-6);
});
test('another horse is not avenged, nor is Uncle Sam if it was a piano, and who is home is safe', () => {
  const { race } = withSam(3, 20); race.runners[0].fate.how = 'piano'; assert.ok(!finish(race).some(d => d.how === 'bomb'));
  const other = withSam(4, 20).race; other.runners[0].fate = null; other.runners[1].fate = { x: 20, how: 'missile' }; assert.ok(!finish(other).some(d => d.how === 'bomb'));
  const late = withSam(5, 695).race; late.runners[0].base = 12; finish(late); assert.ok(late.order.length >= 1); for (const i of late.order) assert.notEqual(late.runners[i].state, 'dead');
  assert.ok(!Horses.isSam('Uncle Samuel')); for (const n of ['Uncle Sam', 'Uncle Sam Junior', 'Uncle Sam, Again']) assert.ok(Horses.isSam(n), n);
});

test('betting on funerals does not pay: not blindly, not with Uncle Sam in the race, and not with cheers to help it along', () => {
  // The prices come from one set of races, and what really happens from another.
  const back = { blind: [], sam: [], cheered: [] }, RUNS = 110;
  const play = (f, seed, target) => { const race = Race.create(f, [], seed), dead = new Set(); while (!race.over) {
    if (target >= 0) { const r = race.runners[target], n = r.fences[r.next]; if (!r.jump && !r.boost && n && n.x - r.x < 12 && n.x - r.x > 5) Race.cheer(race, target); } // at the worst moment for the horse
    for (const e of Race.step(race)) if (e.type === 'death') dead.add(e.i); } return dead; };
  for (let seed = 1; seed <= 14; seed++) for (const sam of [false, true]) {
    const f = Horses.field(seed); f.forEach(h => { if (Horses.isSam(h.name)) h.name = 'Gerald'; }); if (sam) f[0] = { ...f[0], name: 'Uncle Sam', quirk: 'plain' };
    const prices = Race.prices(f, [], seed, 250), can = prices.map((p, i) => i).filter(i => prices[i].funeral), likely = can.reduce((a, i) => (prices[i].funeral < prices[a].funeral ? i : a));
    let all = 0, cheered = 0; for (let k = 0; k < RUNS; k++) { const s = Horses.mix(seed, 5, k), dead = play(f, s, -1); for (const i of can) if (dead.has(i)) all += prices[i].funeral / can.length; if (!sam && play(f, s, likely).has(likely)) cheered += prices[likely].funeral; }
    back[sam ? 'sam' : 'blind'].push(all / RUNS); if (!sam) back.cheered.push(cheered / RUNS);
  }
  for (const [how, list] of Object.entries(back)) { const mean = list.reduce((a, b) => a + b) / list.length; assert.ok(mean > 0.78 && mean < 0.99, `${how}: ${mean.toFixed(3)} back for every carrot`); }
});
test('a faith changes nothing about the race or the prices', () => {
  const f = Horses.field(8), as = n => f.map((h, i) => ({ ...h, name: `${n}${' Junior'.repeat(i)}` }));
  for (const n of ['Mazel Trot', 'Kevin', 'Left on Read']) { assert.deepEqual(Race.prices(as(n), [], 8, 60), Race.prices(as('Gerald'), [], 8, 60)); }
});
test('CR7 is on the card, his children too, and everything known about a horse can be filled in', () => {
  const h = Horses.field(1)[0], r = Rites.of('Cristiano Ronaldhoof Junior'); assert.ok(Horses.NAMES.includes('Cristiano Ronaldhoof')); assert.equal(r.hat, 'cr7'); assert.match(r.note, /CR7/); assert.ok(r.cheers.some(c => /^SUI/.test(c)));
  for (const n of Horses.NAMES) assert.doesNotMatch(Horses.fill(Rites.of(n).note, h), /[{}]/); assert.equal(Rites.of('Gerald').cheers, null);
});
