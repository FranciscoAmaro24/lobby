import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { Track } from '../src/track.js';
import Race from '../../dead-cert/race.js';
import Season from '../../dead-cert/season.js';
import Clock from '../../dead-cert/clock.js';
import { environment, invite } from './local.mjs';

const SITE = 'https://lobby.example', KEY = 'a'.repeat(64);
let now = 1_000_000; Track.now = () => now;
async function member(env, username) {
  const post = (path, data) => worker.fetch(new Request(SITE + path, { method: 'POST', headers: { Origin: SITE }, body: JSON.stringify(data) }), env);
  await post('/api/join', { username, key: KEY, code: await invite(env) });
  return (await post('/api/session', { username, key: KEY })).headers.get('Set-Cookie').split(';')[0];
}
const join = (env, cookie, headers = {}) => worker.fetch(new Request(`${SITE}/api/track`, { headers: { Upgrade: 'websocket', Origin: SITE, ...(cookie ? { Cookie: cookie } : {}), ...headers } }), env);
async function sit(env, name, cookie) {
  cookie ||= await member(env, name);
  const socket = (await join(env, cookie)).webSocket, heard = []; socket.take(t => heard.push(JSON.parse(t)));
  const all = k => heard.filter(h => k in h).map(h => h[k]), say = m => env.TRACK.say(socket, JSON.stringify(m)), row = who => all('players').at(-1).find(p => p.name === who);
  return { cookie, socket, heard, all, say, row, leave: () => env.TRACK.leave(socket), card: () => all('card').at(-1) };
}
/** The race as any page would run it, from the card and the cheers it was sent. */
const planned = (p, season) => { const { horses, graves, seed } = Season.next(season); return Clock.plan(horses, graves, seed, p.all('cheer')); };

test('only members may sit down, and only from this site', async () => {
  const env = environment(), cookie = await member(env, 'amy');
  assert.equal((await join(env)).status, 401); assert.equal((await join(env, cookie, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await join(env, cookie, { Upgrade: '' })).status, 426);
});
test('a whole race: bets seen by all, both ready, cheers, the same result everywhere, and carrots paid', async () => {
  const env = environment(), a = await sit(env, 'amy'), b = await sit(env, 'bob'), { season, prices, running } = b.card();
  assert.deepEqual(a.card().season, season); assert.equal(running, null); assert.equal(prices.length, 6); assert.equal(a.row('bob').carrots, 1000);
  await a.say({ bets: [{ i: 0, kind: 'win', stake: 300, pays: 50 }, { i: 1, kind: 'place', stake: 100 }] });
  assert.deepEqual(b.row('amy').bets[0], { i: 0, kind: 'win', stake: 300, pays: prices[0].win }, 'at the price here, not the one sent');
  for (const bad of [[{ i: 0, kind: 'win', stake: 1001 }], [{ i: 0, kind: 'win', stake: 600 }, { i: 1, kind: 'win', stake: 600 }], [{ i: 6, kind: 'win', stake: 1 }], [{ i: 0, kind: 'pays', stake: 1 }], [{ i: 0, kind: 'win', stake: -5 }], [{ i: 0, kind: 'win', stake: 1.5 }], [{ i: 0, kind: 'win', stake: 1 }, { i: 0, kind: 'win', stake: 1 }], [null]]) await a.say({ bets: bad });
  assert.equal(b.row('amy').bets.length, 2, 'bad slips change nothing');
  await b.say({ bets: [{ i: prices.findIndex(x => x.funeral), kind: 'funeral', stake: 50 }] }); // a ghost has no price for it
  await a.say({ ready: true }); assert.equal(b.all('off').length, 0); assert.equal(b.all('closes').at(-1), 30_000); assert.equal(b.row('amy').ready, true);
  await b.say({ ready: true }); assert.equal(a.all('off').length, 1); assert.equal(a.row('amy').carrots, 600); assert.equal(a.row('bob').carrots, 950);
  await a.say({ bets: [] }); assert.equal(a.row('amy').carrots, 600, 'no taking it back');
  now += 4000;
  for (let k = 0; k < 5; k++) await a.say({ cheer: true });
  await b.say({ cheer: true }); // only bet on a funeral
  const cheers = b.all('cheer'); assert.equal(cheers.length, 3); assert.deepEqual(a.all('cheer'), cheers); assert.ok(cheers.every(c => c.i === 0 && c.name === 'amy' && c.step > 60));
  await a.say({ flower: true }); assert.equal(b.all('flower').length, 1); assert.equal(a.all('flower').length, 0);
  // Someone who comes in the middle is told how far it is.
  const c = await sit(env, 'cat'); assert.equal(c.card().running.elapsed, 4); assert.equal(c.card().running.cheers.length, 3);
  await env.TRACK.alarm(); assert.equal(a.all('over').length, 0, 'not before the end');
  const p = planned(b, season); now += p.seconds * 1000; await env.TRACK.alarm();
  const over = b.all('over')[0]; assert.deepEqual([over.order, over.deaths], JSON.parse(JSON.stringify([p.order, p.deaths])));
  const mine = Object.values(over.books).find(x => x.name === 'amy'); assert.deepEqual(mine.settled, Race.settle(mine.settled.map(({ back, ...bet }) => bet), p.order, p.deaths));
  assert.equal(a.row('amy').carrots, 600 + mine.back); assert.equal(mine.staked, 400);
  const next = a.card(); assert.equal(next.season.races, 1); assert.equal(next.season.fallen.length, p.deaths.length); assert.equal(next.running, null); assert.ok(a.all('players').at(-1).every(x => !x.ready && !x.bets.length));
});
test('30 seconds after the first is ready it starts without the rest, and not if they change their mind', async () => {
  const env = environment(), a = await sit(env, 'amy'), b = await sit(env, 'bob');
  await a.say({ ready: true }); await a.say({ ready: false }); assert.equal(b.all('closes').at(-1), null); now += 31_000; await env.TRACK.alarm(); assert.equal(b.all('off').length, 0);
  await a.say({ ready: true }); now += 10_000; await env.TRACK.alarm(); assert.equal(b.all('off').length, 0); now += 20_000; await env.TRACK.alarm(); assert.equal(b.all('off').length, 1);
});
test('whoever is not ready can leave without holding up the others, and a bet stays when its owner goes', async () => {
  const env = environment(), a = await sit(env, 'amy'), b = await sit(env, 'bob');
  await b.say({ bets: [{ i: 3, kind: 'place', stake: 500 }] }); await a.say({ ready: true }); b.leave(); await new Promise(r => setTimeout(r, 20));
  assert.equal(a.all('off').length, 1); assert.equal(a.row('bob').here, false); assert.equal(a.row('bob').carrots, 500);
  now += 300_000; await env.TRACK.alarm();
  const back = await sit(env, 'bob', b.cookie), paid = Object.values(a.all('over')[0].books).find(x => x.name === 'bob'); assert.equal(back.row('bob').carrots, 500 + paid.back);
});
test('carrots behind the stables, only for those with none; and a removed person leaves nothing', async () => {
  const env = environment(), a = await sit(env, 'amy'), b = await sit(env, 'bob'); await a.say({ beg: true }); assert.equal(a.row('amy').carrots, 1000);
  let tries = 0; while (a.row('amy').carrots >= 10 && tries++ < 60) { await a.say({ bets: [{ i: tries % 6, kind: 'win', stake: a.row('amy').carrots }] }); await a.say({ ready: true }); await b.say({ ready: true }); now += 300_000; await env.TRACK.alarm(); }
  assert.equal(a.row('amy').carrots, 0); await a.say({ beg: true }); assert.equal(a.row('amy').carrots, 200); await a.say({ beg: true }); assert.equal(a.row('amy').carrots, 200);
  await env.TRACK.getByName().fetch(new Request('https://track/leave', { method: 'POST', body: 'amy' })); assert.ok(!b.all('players').at(-1).some(p => p.name === 'amy'));
});
test('those who walk around in 3D see each other, and nobody else is told', async () => {
  const env = environment(), a = await sit(env, 'amy'), b = await sit(env, 'bob'), c = await sit(env, 'cat'), at = { x: -40.123, z: -15, yaw: 1, up: 0, moving: true, cart: false };
  await a.say({ at }); assert.deepEqual(a.all('walkers'), [[]]); assert.equal(b.all('moved').length, 0);
  await b.say({ at: { ...at, x: 5, cart: true, name: 'amy', tab: 'x' } }); assert.equal(b.all('walkers')[0].length, 1); assert.equal(b.all('walkers')[0][0].name, 'amy'); assert.equal(b.all('walkers')[0][0].x, -40.12);
  const seen = a.all('moved'); assert.equal(seen.length, 1); assert.equal(seen[0].name, 'bob'); assert.equal(seen[0].cart, true); assert.notEqual(seen[0].tab, 'x');
  for (const bad of [{ ...at, x: 1e9 }, { ...at, z: 'a' }, { x: 1 }, 5, [], true]) await b.say({ at: bad }); assert.equal(a.all('moved').length, 1, 'nonsense is not passed on');
  await b.say({ wave: true }); await c.say({ wave: true }); assert.deepEqual(a.all('wave'), [seen[0].tab]);
  // A race makes no difference, and their place is still known after it starts.
  for (const p of [a, b, c]) await p.say({ ready: true }); assert.equal(a.all('off').length, 1); await b.say({ at }); assert.equal(a.all('moved').length, 2);
  await b.say({ at: null }); assert.deepEqual(a.all('left'), [seen[0].tab]); await a.say({ at }); assert.equal(b.all('moved').length, 0, 'out of the 3D place, nothing more is heard');
  await b.say({ at }); await b.leave(); assert.equal(a.all('left').length, 2);
  assert.ok(!c.heard.some(h => h.moved || h.walkers || h.left || h.wave));
});
test('what someone wears is seen, and what they do with a tool is passed on, to those who are there', async () => {
  const env = environment(), a = await sit(env, 'amy'), b = await sit(env, 'bob'), c = await sit(env, 'cat'), at = { x: 0, z: -20, yaw: 0, up: 0 }, toy = { id: 'x-1', kind: 'duck', p: [0, 1, -20], v: [0, 0, 0], a: [0, 0, 0], w: [0, 0, 0] };
  await a.say({ do: { toy } }); await a.say({ at, worn: { hat: 'bucket', face: 'bucket', tool: 'nope' } }); await b.say({ at }); assert.deepEqual(b.all('walkers')[0][0].worn, { hat: 'bucket' }); await a.say({ at: { ...at, x: 1 } }); assert.deepEqual(b.all('moved')[0].worn, { hat: 'bucket' }, 'still on');
  await a.say({ do: { toy } }); await a.say({ do: { toy: { ...toy, kind: 'bomb' } } }); const did = b.all('did'); assert.equal(did.length, 1); assert.equal(did[0].toy.kind, 'duck'); assert.equal(did[0].by, a.all('tab')[0]);
  await b.say({ do: { hit: { to: a.all('tab')[0], v: [1, 2, 3] } } }); assert.deepEqual(a.all('did')[0].hit.v, [1, 2, 3]); assert.equal(c.all('did').length, 0);
  for (let k = 0; k < 90; k++) await a.say({ do: { toy } }); assert.ok(b.all('did').length <= 41, 'not without end'); now += 2000; const heard = b.all('did').length; await a.say({ do: { toy } }); assert.equal(b.all('did').length, heard + 1);
});
test('Harry has 4,000 carrots, once, and no end of cucumbers, which do nothing', async () => {
  const env = environment(), ann = await sit(env, 'ann'), harry = await sit(env, 'Harry'), look = async (p, path = 'carrots') => (await worker.fetch(new Request(`${SITE}/api/${path}`, { headers: { Cookie: p.cookie } }), env)).json();
  assert.equal(ann.row('harry').carrots, 4000); assert.equal(ann.row('harry').cucumbers, '∞'); assert.equal(ann.row('ann').carrots, 1000); assert.ok(!('cucumbers' in ann.row('ann')));
  const me = await look(harry); assert.equal(me.carrots, 4000); assert.equal(me.cucumbers, '∞'); assert.ok(!('cucumbers' in await look(ann)));
  const { people } = await look(ann, 'rounds'); assert.equal(people.find(p => p.username === 'harry').cucumbers, '∞'); assert.ok(!('cucumbers' in people.find(p => p.username === 'ann')));
  await worker.fetch(new Request(`${SITE}/api/carrots/gift`, { method: 'POST', headers: { Origin: SITE, Cookie: harry.cookie }, body: JSON.stringify({ to: 'ann', carrots: 1500 }) }), env);
  harry.leave(); assert.equal((await look(await sit(env, 'Harry', harry.cookie))).carrots, 2500, 'not topped up again');
});
test('a Harry who was here before gets his carrots when the racecourse wakes up', async () => {
  const kept = new Map(), awake = async () => { let begun; const t = new Track({ storage: { get: async k => structuredClone(kept.get(k)), put: async (k, v) => { kept.set(k, structuredClone(v)); } }, getWebSockets: () => [], blockConcurrencyWhile: f => { begun = f(); } }); await begun; return t; };
  const t = await awake(); t.table.purses = { h: { name: 'harry', carrots: 9000, best: 9000, begged: 0, joined: true }, a: { name: 'ann', carrots: 7, best: 1000, begged: 0, joined: true } }; t.table.race.bets.h = [{ i: 0, kind: 'win', stake: 5000, pays: 2 }]; await t.keep();
  const { table } = await awake(); assert.equal(table.purses.h.carrots, 4000); assert.equal(table.purses.h.best, 9000); assert.equal(table.purses.a.carrots, 7); assert.ok(!table.race.bets.h, 'a slip that can no longer be paid is torn up'); assert.equal(kept.get('table').purses.h.carrots, 4000);
});
