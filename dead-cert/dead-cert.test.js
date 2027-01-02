const test = require('node:test');
const assert = require('node:assert/strict');
const Horses = require('./horses.js'), Race = require('./race.js'), Season = require('./season.js'), Words = require('./words.js');

const field = seed => Horses.field(seed), races = (n, graves = []) => Array.from({ length: n }, (_, s) => ({ horses: field(s), ...Race.run(field(s), graves, s) }));

test('a field is six different horses with a family of four each, the same for the same seed', () => {
  for (let s = 0; s < 200; s++) {
    const f = field(s);
    assert.equal(f.length, 6); assert.equal(new Set(f.map(h => h.name)).size, 6);
    assert.deepEqual(f.map(h => h.number), [1, 2, 3, 4, 5, 6]);
    for (const h of f) { assert.equal(h.family.length, 4); assert.ok(h.speed >= 1 && h.speed <= 5 && h.footing >= 1 && h.footing <= 5); }
  }
  assert.deepEqual(field(7), field(7)); assert.notDeepEqual(field(7), field(8));
});
test('names still run out gracefully, when everyone has been used', () => {
  assert.equal(new Set(Horses.field(1, { used: Horses.NAMES }).map(h => h.name)).size, 6);
});
test('every race ends: each horse finishes once or dies once, at most three die unless Uncle Sam is avenged, and the winner explodes', () => {
  for (const { order, deaths, race } of races(500)) {
    assert.deepEqual([...order, ...deaths.map(d => d.i)].sort(), [0, 1, 2, 3, 4, 5]);
    assert.ok(deaths.filter(d => d.how !== 'bomb').length <= Race.MOST_DEATHS); if (!deaths.some(d => d.how === 'bomb')) assert.ok(order.length);
    if (order.length) assert.equal(race.runners[order[0]].state, 'exploded'); assert.equal(race.runners.filter(r => r.state === 'exploded').length, order.length ? 1 : 0); assert.ok(race.t < 100);
  }
});
test('most races have a funeral, but not all', () => {
  const share = races(600).filter(r => r.deaths.length).length / 600;
  assert.ok(share > 0.5 && share < 0.78, String(share));
});
test('the dead do not die again', () => {
  let ghosts = 0;
  for (const { horses, deaths } of races(500)) { const i = horses.findIndex(h => h.quirk === 'ghost'); if (i < 0) continue; ghosts++; assert.ok(!deaths.some(d => d.i === i)); }
  assert.ok(ghosts > 50);
  const s = [...Array(100).keys()].find(n => field(n).some(h => h.quirk === 'ghost')), f = field(s);
  assert.equal(Race.prices(f, [], s, 20)[f.findIndex(h => h.quirk === 'ghost')].funeral, null);
});
test('a race can be run again exactly, cheers included, and a cheer changes it', () => {
  const cheers = [{ step: 150, i: 2 }, { step: 400, i: 2 }], a = Race.run(field(3), [], 3, cheers), b = Race.run(field(3), [], 3, cheers), c = Race.run(field(3), [], 3);
  assert.deepEqual([a.order, a.deaths, a.race.t], [b.order, b.deaths, b.race.t]);
  assert.notEqual(a.race.t, c.race.t);
});
test('only three cheers, and none for the dead', () => {
  const race = Race.create(field(1), [], 1); Race.step(race);
  race.runners[4].state = 'dead'; assert.equal(Race.cheer(race, 4), false); assert.equal(Race.cheer(race, -1), false);
  for (let k = 0; k < Race.CHEERS; k++) assert.equal(Race.cheer(race, 0), true);
  assert.equal(Race.cheer(race, 0), false);
});
test('a gravestone is one more thing to fall over, in its own lane', () => {
  const graves = [60, 90, 160, 190, 270, 300, 390, 420].map(x => ({ lane: 0, x }));
  const deaths = list => list.filter(r => r.deaths.some(d => d.i === 0)).length;
  const clean = races(600), stones = races(600, graves);
  assert.ok(deaths(stones) > deaths(clean) * 1.4, `${deaths(stones)} against ${deaths(clean)}`);
  assert.ok(stones.some(r => r.deaths.some(d => d.how === 'stone')));
  assert.ok(stones.every(r => r.deaths.every(d => d.how !== 'stone' || d.i === 0)));
});
test('prices follow the chances, and the bookmaker keeps a little', () => {
  const p = Race.prices(field(5), [], 5, 400), sum = p.reduce((s, x) => s + 1 / x.win, 0);
  assert.ok(sum > 1.05 && sum < 1.25, String(sum));
  for (const x of p) { assert.ok(x.win >= x.place); assert.ok(x.place >= 1.05); }
  const maker = Race.bookmaker(field(5), [], 5, 400); while (!maker.done) maker.more(7);
  assert.deepEqual(maker.prices(), p, 'a little at a time gives the same');
});
test('bets: win, top 2 and funeral', () => {
  const bets = [{ i: 0, kind: 'win' }, { i: 1, kind: 'win' }, { i: 1, kind: 'place' }, { i: 2, kind: 'place' }, { i: 3, kind: 'funeral' }, { i: 0, kind: 'funeral' }].map(b => ({ ...b, stake: 10, pays: 2.55 }));
  assert.deepEqual(Race.settle(bets, [0, 1, 2], [{ i: 3 }]).map(b => b.back), [25, 0, 25, 0, 25, 0]);
});

const facts = { into: 'ducks', epitaph: () => 'Neigh more.' };
test('a race is paid for first, and what it won comes at the end', () => {
  const s = Season.blank(9), { horses } = Season.next(s);
  Season.begin(s, [{ i: 2, kind: 'win', stake: 100, pays: 4 }, { i: 1, kind: 'funeral', stake: 50, pays: 6 }]);
  assert.equal(s.carrots, 850);
  const r = Season.end(s, horses, [2, 0, 3, 4, 5], [{ i: 1, how: 'fence', x: 225 }], facts);
  assert.deepEqual([r.staked, r.back, s.carrots, s.best, s.races, s.pending], [150, 700, 1550, 1550, 1, null]);
  assert.throws(() => Season.begin(s, [{ i: 0, kind: 'win', stake: 1551, pays: 2 }])); assert.equal(s.carrots, 1550);
});
test('the dead leave a gravestone, clear of the fences, and a child who runs next', () => {
  const s = Season.blank(9), { horses } = Season.next(s);
  Season.begin(s, []); Season.end(s, horses, [2, 0, 3, 4, 5], [{ i: 1, how: 'fence', x: 225 }], facts);
  assert.equal(s.graves[0].lane, 1); for (const f of Race.FENCES) assert.ok(Math.abs(s.graves[0].x - f) >= 13);
  const child = Season.next(s).horses.find(h => h.parent); assert.equal(child.parent, horses[1].name); assert.equal(child.quirk, 'revenge'); assert.equal(child.name, `${horses[1].name} Junior`);
  assert.equal(s.hall[0].name, horses[2].name);
});
test('names go on down the family', () => {
  let n = 'Gerald'; const line = [n]; for (let k = 0; k < 4; k++) line.push(n = Horses.heirName(n));
  assert.deepEqual(line, ['Gerald', 'Gerald Junior', 'Gerald III', 'Gerald IV', 'Gerald V']);
  assert.equal(Horses.heirName('Gerald X'), 'Gerald the Last');
});
test('a long season stays in order: graves and memory are limited, and a saved copy reads back the same', () => {
  const s = Season.blank(4);
  for (let k = 0; k < 150; k++) { const n = Season.next(s); Season.begin(s, []); const r = Season.finishPending(s); assert.equal(n.horses[0].name, r.horses[0].name); Season.end(s, r.horses, r.order, r.deaths, facts); }
  assert.equal(s.races, 150); assert.equal(s.graves.length, Season.MOST_GRAVES); assert.ok(s.fallen.length <= 60 && s.hall.length <= 60 && s.heirs.length <= 6);
  for (const a of s.graves) for (const b of s.graves) if (a !== b && a.lane === b.lane) assert.ok(Math.abs(a.x - b.x) >= 13);
  assert.deepEqual(Season.load(JSON.stringify(s), 1), s);
});
test('a race left half way ends as it would have, with the cheers already given', () => {
  const s = Season.blank(12), n = Season.next(s); Season.begin(s, [{ i: 0, kind: 'win', stake: 10, pays: 3 }]); s.pending.cheers.push({ step: 200, i: 0 });
  const again = Season.load(JSON.stringify(s), 1), r = Season.finishPending(again), e = Race.run(n.horses, n.graves, n.seed, [{ step: 200, i: 0 }]);
  assert.deepEqual([r.order, r.deaths], [e.order, e.deaths]);
});
test('odd saved copies are cleaned, not believed', () => {
  assert.deepEqual(Season.load('nonsense', 5), Season.blank(5)); assert.deepEqual(Season.load('[1]', 5), Season.blank(5));
  const s = Season.load(JSON.stringify({ carrots: -5, seed: 'x', graves: [{ lane: 9, x: 1, name: 'A' }, { lane: 1, x: 50, name: 'B' }], heirs: [{ name: 'C', parent: 'D', coat: ['red', 'blue'] }], pending: { bets: [{ i: 0, kind: 'win', stake: 5, pays: 1e9 }], cheers: 3 } }), 5);
  assert.equal(s.carrots, 1000); assert.equal(s.seed, 5); assert.equal(s.graves.length, 1); assert.equal(s.heirs.length, 0); assert.deepEqual(s.pending, { bets: [], cheers: [] });
});
test('out of carrots, there are some behind the stables; otherwise not', () => {
  const s = Season.blank(1); assert.equal(Season.beg(s), false); s.carrots = 3; assert.equal(Season.beg(s), true); assert.equal(s.carrots, 203);
});
test('every line can be filled in, for every way to go and every mood', () => {
  const h = field(1)[0], all = [], walk = v => (typeof v === 'string' ? all.push(v) : v && typeof v === 'object' ? Object.values(v).forEach(walk) : null); walk(Words);
  assert.ok(all.length > 120); for (const t of all) assert.doesNotMatch(Horses.fill(t, h, { other: 2, place: 3 }), /[{}]|undefined/);
  assert.equal(Horses.fill('{He} fell, {name}. {his}', { name: 'Kevin', sex: 'f' }), 'She fell, Kevin. her');
  for (const how of ['fence', 'stone', 'bomb', ...Race.ACTS]) { assert.ok(Words.death[how]); assert.ok(Words.how[how]); assert.ok(Words.epitaphs(how).length > 5); }
  for (const m of [...Object.keys(Race.MOODS), 'rocket']) assert.ok(Words.mood[m].length);
  for (const into of Object.keys(Words.into)) assert.ok(Words.explode[into]);
  for (const s of Words.sponsors) { assert.ok(s.text.length <= 16 && s.small.length <= 26, `${s.text} fits its board`); for (const k of ['back', 'ink']) assert.match(s[k], /^#[0-9a-f]{6}$/); }
});

test('in 3D, everything that can be visited can be walked to, and nobody walks onto the track', () => {
  const { plan, block } = require('./course3d.js'), key = (x, z) => `${x},${z}`, seen = new Set(), start = [Math.round(plan.start.x), Math.round(plan.start.z)], todo = [start];
  const free = (x, z) => { const b = block(x, z, 0.4); return Math.hypot(b.x - x, b.z - z) < 0.01; };
  for (let at; (at = todo.pop());) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = at[0] + dx, z = at[1] + dz; if (seen.has(key(x, z)) || !free(x, z) || !free(at[0] + dx / 2, at[1] + dz / 2)) continue;
    assert.ok(z < -2 && Math.abs(x) < 800, `${x}, ${z} is on the track`); seen.add(key(x, z)); todo.push([x, z]);
  }
  const reach = (p, by, what) => { for (let x = Math.floor(p.x - by); x <= p.x + by + 1; x++) for (let z = Math.floor(p.z - by); z <= p.z + by + 1; z++) if (seen.has(key(x, z)) && Math.hypot(x - p.x, z - p.z) <= by) return; assert.fail(`no way to ${what} at ${p.x}, ${p.z}`); };
  assert.equal(plan.stalls.length, 6); plan.stalls.forEach((s, i) => reach(s.door, 1.5, `stall ${i + 1}`)); plan.crowd.forEach(c => reach(c, 3, `a fan at the ${c.kind}`)); plan.spots.forEach(s => reach(s, s.r, s.title));
  reach({ x: 715, z: -11 }, 6, 'the finish');
  // Wherever someone ends up, they are put somewhere they can be, close by.
  for (let x = -72; x < 47; x += 1.7) for (let z = -62; z < -8; z += 1.7) { const b = block(x, z, 0.4); assert.ok(Math.hypot(b.x - x, b.z - z) < 14 && Number.isFinite(b.x + b.z)); }
});
test('every relative and every fan in 3D has something to say', () => {
  for (const role of ['wife', 'husband', 'child', 'gran', 'grandad', 'mum', 'dad', 'accountant', 'cousin']) assert.ok(Words.families[role]);
  for (const kind of ['table', 'queue', 'rail', 'stall', 'ring', 'yard', 'wizard', 'any']) assert.ok(Words.fans[kind].length > 1);
});
test('the wizard gives advice on every race, from the card alone', () => {
  const Wizard = require('./wizard.js'); for (const { id } of Horses.QUIRKS) assert.ok(id === 'plain' || id === 'zebra' || Wizard.QUIRKS[id], id);
  for (let k = 1; k < 25; k++) {
    const horses = field(k), graves = k % 3 ? [{ lane: k % 6, x: 300, name: 'A' }, { lane: k % 6, x: 400, name: 'B' }] : [], prices = Race.prices(horses, graves, k, 60), says = Wizard.sound(horses, graves, prices);
    assert.ok(says.length >= 6 && says.length <= 9, `${says.length}`); for (const t of says) { assert.doesNotMatch(t, /[{}]|undefined|NaN/); assert.ok(t.length < 210, t); }
    const best = prices.reduce((a, p, i) => (p.win < prices[a].win ? i : a), 0); assert.ok(says[0].includes(horses[best].name)); if (graves.length) assert.ok(says.some(t => t.includes('7 of them') && t.includes(horses[k % 6].name)));
  }
});
test('some of what the wizard says is wrong and some is useless, for every race, and he does not change his mind', () => {
  const Wizard = require('./wizard.js'), first = {}, said = new Set();
  for (let k = 1; k < 200; k++) {
    const horses = field(k), prices = Race.prices(horses, [], k, 20), says = Wizard.reading(horses, [], prices), count = kind => says.filter(s => s.kind === kind).length;
    assert.deepEqual([count('sound'), count('wrong'), count('useless')], [4, 2, 2]); assert.equal(new Set(says.map(s => s.text)).size, 8); assert.deepEqual(Wizard.advice(horses, [], prices), says.map(s => s.text)); assert.deepEqual(Wizard.reading(horses, [], prices), says);
    for (const { text, kind } of says) { assert.doesNotMatch(text, /[{}]|undefined|NaN/); assert.ok(text.length < 210, text); if (kind === 'sound') assert.ok(Wizard.sound(horses, [], prices).includes(text)); else said.add(text.replace(new RegExp(horses.map(h => h.name.replace(/[^\w ]/g, '.')).join('|'), 'g'), '')); }
    const tout = says.find(s => /cannot lose today/.test(s.text)); if (tout) { const dear = Math.max(...prices.map(p => p.win)); assert.ok(horses.some((h, i) => prices[i].win === dear && tout.text.startsWith(h.name)), 'the outsider'); }
    first[says[0].kind] = true;
  }
  assert.equal(Object.keys(first).length, 3, 'any kind may come first'); assert.ok(said.size >= Wizard.USELESS.length + 8);
});
test('what the wizard says about cheering is true: after the last fence it helps, before one it makes a horse stumble, and it costs nobody their life', () => {
  const wins = [0, 0, 0], died = [0, 0, 0], trips = [0, 0, 0], last = Race.FENCES.at(-1) + Race.LEAP; // no cheers, cheers after the last fence, cheers from the start
  for (let k = 0; k < 900; k++) {
    const horses = field(k % 30 + 1), i = k % 6;
    for (const [n, from] of [Infinity, last, 0].entries()) {
      const race = Race.create(horses, [], k), r = race.runners[i]; let next = 0;
      while (!race.over) { if (r.state === 'running' && r.x > from && race.t >= next && Race.cheer(race, i)) next = race.t + 1.5; for (const e of Race.step(race)) if (e.i === i) { if (e.type === 'death') died[n]++; else if (e.type === 'trip') trips[n]++; } }
      if (race.order[0] === i) wins[n]++;
    }
  }
  assert.ok(wins[1] > wins[0] * 1.05, `wins ${wins}`); assert.ok(Math.max(died[1], died[2]) <= died[0] + 3, `deaths ${died}`); assert.ok(trips[2] > trips[0] * 1.1, `stumbles ${trips}`);
});

const Prizes = require('./prizes.js'), Toys = require('./toys.js'), open = { block: (x, z) => ({ x, z }) };
test('a prize for a real win only, rarer for longer odds, and never twice', () => {
  const bet = (stake, pays, back) => ({ stake, pays, back });
  assert.equal(Prizes.worth([bet(100, 3, 300)]), 3); assert.equal(Prizes.worth([bet(100, 3, 0)]), 0); assert.equal(Prizes.worth([bet(10, 3, 30)]), 0); assert.equal(Prizes.worth([bet(100, 2, 200), bet(300, 9, 0)]), 0); assert.equal(Prizes.worth([]), 0);
  const rng = Horses.random(5), tools = Prizes.ITEMS.filter(x => x.slot === 'tool').map(x => x.id), mean = pays => { let sum = 0; for (let k = 0; k < 3000; k++) sum += Prizes.RARITY.get(Prizes.roll(rng, pays, ['pan']).rarity).rank; return sum / 3000; };
  for (let k = 0; k < 50; k++) assert.ok(tools.includes(Prizes.roll(rng, 2, []).id)); assert.ok(mean(20) > mean(1.5) + 0.7);
  const have = []; for (let x; (x = Prizes.roll(rng, 2, have));) { assert.ok(!have.includes(x.id)); have.push(x.id); } assert.equal(have.length, Prizes.ITEMS.length);
  assert.equal(new Set([...Prizes.ITEMS, ...Prizes.FREE].map(x => x.id)).size, Prizes.ITEMS.length + Prizes.FREE.length); for (const x of [...Prizes.ITEMS, ...Prizes.FREE]) { assert.ok(Prizes.SLOT_IDS.has(x.slot) && Prizes.RARITY.has(x.rarity)); if (x.slot === 'thing') assert.ok(Toys.KINDS[x.id], x.id); }
  assert.deepEqual(Prizes.load('{"items":{"pan":1,"x":1,"bucket":0},"worn":{"tool":"pan","hat":"bucket","face":"pan"}}').worn, { tool: 'pan' }); assert.deepEqual(Prizes.load('[').items, {}); assert.deepEqual(Prizes.wearable({ hat: 'pan', tool: 'beam', thing: 'duck', constructor: 'pan' }), { tool: 'beam' });
});
const settle = (world, seconds = 8) => { const all = []; for (let t = 0; t < seconds; t += 1 / 60) all.push(...world.step(1 / 60)); return all; };
test('things fall, stack, can be stood on, fly from a blow and come to rest above the ground', () => {
  const w = Toys.create(open), a = w.put('a-1', 'crate', [0, 3, 0]), b = w.put('a-2', 'crate', [0.1, 6, 0.1]); settle(w);
  assert.ok(a.still && b.still, 'at rest'); assert.ok(Math.abs(a.p[1] - 0.45) < 0.02, `${a.p}`); assert.ok(Math.abs(b.p[1] - 1.35) < 0.05, `${b.p}`); assert.ok(Math.abs(w.floor(0, 0, 1.6) - 1.8) < 0.06); assert.equal(w.floor(0, 0, 0), 0); assert.equal(w.floor(5, 0, 2), 0);
  w.hit(a, [9, 4, 0]); settle(w); assert.ok(a.p[0] > 2 && a.still); assert.ok(b.still && b.p[1] < 0.6, 'what stood on it has come down');
  for (const kind of Object.keys(Toys.KINDS)) { if (Toys.KINDS[kind].shot !== undefined || kind === 'drum') continue; const z = Toys.create(open), t = z.put('k-1', kind, [0, 2, 0], [6, 5, -3], [0.4, 1, 0.3], [5, 2, -6]); settle(z, 20); assert.ok(t.still, `${kind} comes to rest`); assert.ok(Math.abs(t.p[1] - t.half[1]) < 0.02, kind); assert.ok(t.p.every(Number.isFinite)); }
});
test('three balloons lift a piano until they burst; a drum goes off when it is dropped, a shot when it touches anything', () => {
  const w = Toys.create(open), p = w.put('a-1', 'piano', [0, 0.65, 0]); settle(w, 1); for (let k = 0; k < 3; k++) w.balloon(p); settle(w, 5); assert.ok(p.p[1] > 2.5, `${p.p}`); settle(w, 60); assert.ok(p.still && p.p[1] < 1.4);
  w.put('a-2', 'drum', [9, 0.5, 0]); assert.ok(!settle(w, 2).some(e => e.type === 'bang')); w.put('a-3', 'drum', [9, 8, 9]); assert.ok(settle(w, 3).some(e => e.type === 'bang' && e.toy.id === 'a-3')); assert.ok(!w.all.has('a-3'));
  w.put('a-4', 'carrot', [-6, 0.6, 0], [25, 0, 0]); assert.ok(settle(w, 1).some(e => e.type === 'bang' && Math.abs(e.toy.p[0]) < 2.2)); const was = p.p[0]; w.boom([p.p[0] - 1, 0, p.p[2]], 16, 6); settle(w); assert.ok(p.p[0] > was + 0.5);
});
test('nothing gets onto the track or through a wall, however hard it is thrown', () => {
  const { block } = require('./course3d.js'), w = Toys.create({ block }), rng = Horses.random(3); for (let k = 0; k < 14; k++) w.put(`a-${k}`, k % 2 ? 'duck' : 'crate', [-20 + k * 2, 2, -20], [(rng() - 0.5) * 80, rng() * 20, (rng() - 0.5) * 80]);
  for (let t = 0; t < 600; t++) { w.step(1 / 60); for (const o of w.all.values()) assert.ok(o.p[2] < -10 && o.p[2] > -61 && o.p[1] > 0, `${o.p}`); }
});
test('only sensible deeds are passed on', () => {
  const toy = { id: 'ab12-3', kind: 'duck', p: [1.234, 2, 3], v: [0, 0, 0], a: [0, 0, 0], w: [0, 0, 0], held: true, extra: 'x' }, out = Toys.clean({ toy }); assert.deepEqual(out.toy.p, [1.23, 2, 3]); assert.equal(out.toy.extra, undefined); assert.equal(out.toy.held, true);
  for (const bad of [null, 5, {}, { toy: { ...toy, kind: 'constructor' } }, { toy: { ...toy, id: '../x' } }, { toy: { ...toy, p: [1, 2] } }, { toy: { ...toy, v: [99, 0, 0] } }, { gone: 'x' }, { boom: { p: [0, 0, 0], big: 9 } }, { hit: { to: 5, v: [0, 0, 0] } }]) assert.equal(Toys.clean(bad), null);
});
