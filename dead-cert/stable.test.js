'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const Stable = require('./stable.js'), Horses = require('./horses.js'), Race = require('./race.js');

const copy = save => JSON.parse(JSON.stringify(save)), load = save => Stable.load(JSON.stringify(save), 1);
const started = (seed = 7) => { const s = Stable.blank(seed); Stable.open(s, 'starter'); return s; };
/** A stable of horses that are all this good, each from another stud. */
function stableOf(want, seed = 7, stud = k => Stable.STUDS[k].id) {
  const s = Stable.blank(seed); s.packs.starter = 0;
  for (let k = 0; k < 3; k++) s.cards[`c${k}`] = { name: `Horse ${k}`, sex: 'f', quirk: 'plain', rarity: 'rare', coat: Horses.COATS[k], stud: stud(k), speed: want, footing: want, heart: want };
  Stable.bestSquad(s); return s;
}
/** Runs the next race and puts it in the books. */
function race(save, cheers = []) {
  assert.ok(Stable.begin(save)); for (const c of cheers) Stable.cheered(save, c);
  const { order, deaths, horses } = Stable.finishPending(save); return { horses, ...Stable.settle(save, order, deaths) };
}
/** Settles a race as if ours, or theirs, came in first. */
function decide(save, ours, deaths = []) {
  Stable.begin(save); const { horses } = Stable.lineup(save, Stable.fixture(save), save.league.pending.squad), all = horses.map((_, i) => i).filter(i => !deaths.some(d => d.i === i));
  return Stable.settle(save, [...all.filter(i => horses[i].mine === ours), ...all.filter(i => horses[i].mine !== ours)], deaths);
}
function season(save, wins) { let last; for (let k = 0; k < Stable.SEASON; k++) { last = decide(save, k < wins); assert.equal(Boolean(last.season), k === Stable.SEASON - 1); } return last.season; }

test('the same seed gives the same horses in a pack, another seed gives others', () => {
  const opened = (seed, id, kind) => { const s = Stable.blank(seed); Stable.grant(s, id, kind); return Stable.open(s, id); };
  for (const kind of Stable.PACKS.keys()) {
    const got = opened(5, 'level-3', kind);
    assert.deepEqual(got, opened(5, 'level-3', kind)); assert.equal(got.length, Stable.PACKS.get(kind).size);
    assert.deepEqual(got.map(c => c.id), got.map((_, k) => `level-3.${k}`));
    assert.notDeepEqual(got, opened(6, 'level-3', kind)); assert.notDeepEqual(got.map(c => c.name), opened(5, 'level-4', kind).map(c => c.name));
    assert.equal(new Set(got.map(c => c.name)).size, got.length);
  }
  assert.notDeepEqual(started(1).cards, started(2).cards);
});

test('a pack opens once, a horse is sold once, and neither comes back', () => {
  const s = started(), [worst] = Stable.owned(s).slice(-1);
  assert.equal(s.packs.starter, 0); assert.deepEqual(Stable.open(s, 'starter'), []); assert.equal(Stable.grant(s, 'starter', 'starter'), false);
  assert.ok(Stable.sell(s, worst.id) > 0); assert.equal(s.cards[worst.id], 0); assert.equal(Stable.sell(s, worst.id), 0);
  assert.equal(load(s).cards[worst.id], 0);
  // Another device opens the same pack later: the horse that was sold here stays sold.
  s.packs.starter = 'starter'; assert.equal(Stable.open(s, 'starter').length, 0); assert.equal(s.cards[worst.id], 0);
  assert.equal(Stable.grant(s, 'x', 'gold'), false); assert.equal(Stable.grant(s, '__proto__', 'paper'), false); assert.equal(Stable.grant(s, 'loan-0', 'paper'), false);
  assert.ok(Stable.grant(s, 'constructor', 'paper')); assert.equal(Stable.open(s, 'constructor').length, 3); assert.deepEqual(Stable.open(s, 'toString'), []);
});

test('the odds shown are the odds, and the floors hold', () => {
  for (const p of Stable.PACKS.values()) assert.ok(Math.abs(Object.values(p.odds).reduce((a, b) => a + b) - 1) < 1e-9);
  const N = 20000, { size, odds, floor } = Stable.PACKS.get('nosebag'), n = {}, s = Stable.blank(99);
  for (let k = 0; k < N; k++) { Stable.grant(s, `p${k}`, 'nosebag'); for (const [id, c] of cardsOf(s, `p${k}`)) { n[c.rarity] = (n[c.rarity] || 0) + 1; delete s.cards[id]; } }
  for (const r of Stable.RARITIES) { const p = odds[r.id]; assert.ok(Math.abs(n[r.id] / (N * size) - p) < 4.5 * Math.sqrt(p * (1 - p) / (N * size)), `${r.id}: ${n[r.id] / (N * size)} is not ${p}`); }
  assert.equal(floor, 'uncommon');
  for (const [kind, least] of [['nosebag', 1], ['horsebox', 2], ['velvet', 3]]) for (let k = 0; k < 400; k++) {
    const q = Stable.blank(k); Stable.grant(q, 'p', kind); assert.ok(Stable.open(q, 'p').some(c => Stable.RARITY.get(c.rarity).rank >= least));
  }
});
/** Opens a pack without what a save does around it, which would be slow 20,000 times over. */
function cardsOf(save, id) { const one = { ...Stable.blank(save.seed), packs: { [id]: save.packs[id] } }; Stable.open(one, id); return Object.entries(one.cards); }

test('cards stay in the range of their rarity, and a pack is never worth buying to sell', () => {
  for (const kind of ['paper', 'nosebag', 'horsebox']) {
    let sum = 0; const N = 1500;
    for (let k = 0; k < N; k++) {
      const s = Stable.blank(k); Stable.grant(s, 'p', kind);
      for (const c of Stable.open(s, 'p')) { const r = Stable.RARITY.get(c.rarity); assert.ok(Stable.rating(c) >= r.least && Stable.rating(c) <= r.most, `${c.name} ${c.rarity} ${Stable.rating(c)}`); sum += Stable.sellPrice(c); }
    }
    assert.ok(sum / N < Stable.PACKS.get(kind).price * 0.6, `${kind} brings in ${sum / N}`);
  }
  for (const l of Stable.LEGENDS.values()) assert.ok(Horses.QUIRK.has(l.quirk) && Stable.STUD.has(l.stud) && Stable.rating(l) >= Stable.RARITY.get('legendary').least && Stable.rating(l) <= 97, l.name);
});

test('the starter pack fields three', () => {
  for (let k = 0; k < 200; k++) { const s = started(k); assert.equal(s.league.squad.length, 3); assert.ok(s.league.squad.every(id => s.cards[id])); }
});

test('load keeps a good save whole and drops what is odd', () => {
  const s = started(); race(s); Stable.begin(s); Stable.cheered(s, { step: 9, i: 2 }); s.updated = 5;
  assert.deepEqual(load(s), s); assert.equal(Stable.load(null, 3).seed, 3); assert.equal(Stable.load('{"seed":-1}', 3).seed, 3); assert.deepEqual(Stable.load('[]', 3), Stable.blank(3));
  const card = s.cards['starter.0'], bad = [{ quirk: 'jetpack' }, { quirk: 'toString' }, { coat: ['red', 'url(x)'] }, { coat: null }, { name: 'x'.repeat(61) }, { name: 5 }, { stud: 'loan' }, { rarity: 'mythic' }, { speed: 100 }, { speed: 0 }, { heart: 4.5 }, { footing: '9' }, { sex: 'x' }];
  bad.forEach((b, k) => { s.cards[`bad${k}`] = { ...card, ...b }; }); s.cards['<b>'] = card; s.cards['loan-0'] = card; s.cards.extra = { ...card, evil: '<script>' };
  const text = JSON.stringify(s).replace('"cards":{', `"cards":{"__proto__":${JSON.stringify(card)},`).replace('"packs":{', '"packs":{"__proto__":"paper","x":"gold","y":7,"z":"paper",'), got = Stable.load(text, 1);
  assert.deepEqual(Object.keys(got.cards).sort(), ['extra', 'starter.0', 'starter.1', 'starter.2', 'starter.3']); assert.equal(got.cards.extra.evil, undefined); assert.deepEqual(got.packs, { starter: 0, z: 'paper' });
  assert.equal(Object.getPrototypeOf(got.cards), Object.prototype);
  const league = more => load({ ...copy(s), league: { ...copy(s.league), ...more } }).league;
  assert.equal(league({ division: 0 }).division, 8); assert.equal(league({ won: 9 }).played, 0); assert.equal(league({ played: 5, points: 99 }).points, s.league.points);
  assert.deepEqual(league({ squad: ['starter.0', 'starter.0', 'nobody', 'loan-1', 7] }).squad, ['starter.0', 'loan-1']);
  assert.deepEqual(league({ hurt: { 'starter.0': 2, 'starter.1': 9, nobody: 1, 'loan-0': 1 } }).hurt, { 'starter.0': 2 });
  const p = s.league.pending;
  for (const pending of [{ ...p, seed: 4 }, { ...p, squad: ['starter.0'] }, { ...p, squad: ['starter.0', 'starter.0', 'starter.1'] }, { ...p, squad: ['starter.0', 'starter.1', 'nobody'] }, 7]) assert.equal(league({ pending }).pending, null);
  assert.deepEqual(league({ pending: { ...p, cheers: [{ step: 1, i: 6 }, { step: -1, i: 1 }, null, { step: 3, i: 1, x: 1 }] } }).pending.cheers, [{ step: 3, i: 1 }]);
});

test('the squad: fit horses, in their places, and loans for the rest', () => {
  const s = started(), [a, b, c, d] = Stable.owned(s).map(x => x.id);
  assert.deepEqual(Stable.pickSquad(s, [d, a]), [d, a, 'loan-0']); assert.deepEqual(Stable.pickSquad(s, [a, a, 'nobody']), [a, 'loan-0', 'loan-1']);
  s.league.hurt = { [a]: 2 }; assert.ok(!Stable.bestSquad(s).includes(a)); assert.equal(Stable.pickSquad(s, [a, b, c])[0], 'loan-0');
  s.league.hurt = { [a]: 1, [b]: 1, [c]: 1, [d]: 1 }; assert.deepEqual(Stable.bestSquad(s), ['loan-0', 'loan-1', 'loan-2']); assert.ok(race(s).table.length === 6);
  assert.ok(s.league.squad.every(id => s.cards[id])); // back from the vet, and the loan horses go home
  Stable.begin(s); assert.equal(Stable.sell(s, s.league.pending.squad[0]), 0);
  assert.ok(Stable.squad(started()).every(x => x.id && x.name));
});

test('a stud together is worth more', () => {
  const cards = studs => studs.map(stud => ({ stud })), bonus = studs => Stable.chemistry(cards(studs)).bonus;
  assert.equal(bonus(['gravy', 'soggy', 'doom']), 0); assert.ok(bonus(['gravy', 'soggy', 'gravy']) > 0); assert.ok(bonus(['gravy', 'gravy', 'gravy']) > bonus(['gravy', 'soggy', 'gravy'])); assert.equal(bonus(['loan', 'loan', 'loan']), 0); assert.equal(Stable.chemistry([]).bonus, 0);
});

test('the next race stays the same until it is run, and looks like any other field', () => {
  const s = started(), f = Stable.fixture(s); assert.deepEqual(Stable.fixture(load(s)), f);
  const { horses } = Stable.lineup(s, f, s.league.squad), field = Horses.field(1);
  assert.deepEqual(Stable.lineup(s, f, Stable.squad(s)), { horses }); assert.equal(horses.length, 6); assert.equal(horses.filter(h => h.mine).length, 3);
  for (const [i, h] of horses.entries()) { for (const k of Object.keys(field[0])) assert.ok(k in h, k); assert.equal(h.number, i + 1); assert.equal(h.cloth, Horses.CLOTHS[i]); assert.equal(h.family.length, 4); assert.ok(h.heart > 0.5 && h.heart < 2.1); }
  race(s); assert.notEqual(Stable.fixture(s).seed, f.seed);
  const names = new Set(); for (let k = 0; k < 6; k++) { s.league.played = k; names.add(Stable.fixture(s).rival.name); } assert.equal(names.size, 6);
  const level = division => { let sum = 0; for (let k = 0; k < 40; k++) { const q = Stable.blank(k); q.league.division = division; sum += Stable.fixture(q).rival.rating; } return sum / 40; };
  for (let d = 8; d > 1; d--) assert.ok(level(d - 1) > level(d) + 3);
});

test('a race left half way ends as it would have ended', () => {
  for (let seed = 1; seed < 8; seed++) {
    const live = started(seed); Stable.begin(live); assert.equal(Stable.begin(live), false);
    const { horses } = Stable.lineup(live, Stable.fixture(live), live.league.pending.squad), run = Race.create(horses, [], live.league.pending.seed), deaths = [], i = horses.findIndex(h => h.mine);
    for (let n = 0; !run.over; n++) { if (n === 200 || n === 500) { if (Race.cheer(run, i)) Stable.cheered(live, { step: n, i }); } for (const e of Race.step(run)) if (e.type === 'death') deaths.push(e); }
    const later = load(live), r = Stable.finishPending(later); assert.deepEqual(r.order, run.order); assert.deepEqual(r.deaths, deaths);
    assert.deepEqual(Stable.settle(later, r.order, r.deaths), Stable.settle(live, run.order, deaths)); assert.deepEqual(later, live);
    assert.equal(Stable.settle(live, run.order, deaths), null); assert.equal(Stable.finishPending(live), null); // the other tab was first
    assert.equal(Stable.cheered(live, { step: 1, i: 1 }), false);
  }
});

test('points, carrots, and the vet', () => {
  const s = started(), won = decide(s, true); assert.deepEqual([won.mine, won.theirs, won.result, won.carrots, s.league.points], [19, 6, 'won', 60, 3]); assert.equal(decide(s, false).carrots, 20);
  const t = started(), { horses } = Stable.lineup(t, Stable.fixture(t)), i = horses.findIndex(h => h.mine), { id } = horses[i], after = decide(t, true, [{ i, how: 'piano', x: 9 }]);
  assert.deepEqual(after.hurt, [id]); assert.equal(after.table.find(r => r.i === i).points, 0); assert.equal(t.league.hurt[id], 2); assert.ok(!t.league.squad.includes(id));
  decide(t, true); assert.equal(t.league.hurt[id], 1); decide(t, true); assert.equal(t.league.hurt[id], undefined);
  Stable.begin(t); assert.equal(Stable.settle(t, [], [], 5), null); assert.ok(t.league.pending);
});

test('seasons: up, down, and the ends of the league', () => {
  const s = started(); assert.deepEqual(season(s, 4), { finished: true, result: 'up', up: true, points: 12, from: 8, division: 7, pack: 'nosebag' }); assert.equal(s.packs['season-1'], 'nosebag'); assert.equal(s.league.season, 2); assert.equal(s.league.played, 0);
  assert.equal(season(s, 1).result, 'down'); assert.equal(s.league.division, 8); assert.equal(season(s, 0).result, 'stay'); assert.equal(s.league.division, 8);
  assert.deepEqual([season(s, 3).pack, s.league.division], ['paper', 8]);
  s.league.division = 1; const top = season(s, 4); assert.deepEqual([top.result, top.pack, s.league.division, s.league.titles], ['champion', 'velvet', 1, 1]); assert.equal(season(s, 0).division, 2);
});

test('balance: a starter stable has a chance, equals are equal, ten points better wins most', () => {
  let won = 0, n = 0;
  for (let k = 0; k < 300; k++) { const s = started(k); for (let j = 0; j < 3; j++) { Stable.bestSquad(s); won += race(s).result === 'won'; n++; } }
  assert.ok(won / n > 0.4 && won / n < 0.6, `the starter wins ${won / n}`);
  const duel = (own, theirs) => { let w = 0; const N = 900; for (let k = 0; k < N; k++) {
    const s = stableOf(own, k), f = Stable.fixture(s); f.rival.horses = Object.values(stableOf(theirs).cards);
    const { horses } = Stable.lineup(s, f, s.league.squad); let sum = 0; Race.run(horses, [], f.seed).order.forEach((i, at) => { sum += Stable.POINTS[at] * (horses[i].mine ? 1 : -1); }); w += sum > 0 ? 1 : sum === 0 ? 0.5 : 0;
  } return w / N; };
  const equal = duel(55, 55), better = duel(65, 55); assert.ok(Math.abs(equal - 0.5) < 0.07, `equal: ${equal}`); assert.ok(better > 0.63 && better < 0.79, `better: ${better}`);
});
