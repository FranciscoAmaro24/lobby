import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { Track } from '../src/track.js';
import { environment, invite } from './local.mjs';

const SITE = 'https://lobby.example', KEY = 'a'.repeat(64), DAY = 86_400_000;
let now = 100 * DAY; Track.now = () => now;
async function member(env, username, solo) {
  let cookie = '';
  const call = async (method, path, data) => {
    const r = await worker.fetch(new Request(SITE + path, { method, headers: { Origin: SITE, Cookie: cookie }, body: data && JSON.stringify(data) }), env);
    cookie = r.headers.get('Set-Cookie')?.split(';')[0] || cookie;
    return { status: r.status, data: await r.json() };
  };
  await call('POST', '/api/join', { username, key: KEY, code: await invite(env) });
  call.id = (await call('GET', '/api/me')).data.id;
  if (solo) assert.equal((await call('PUT', '/api/progress/dead-cert.v1', { value: solo, base: 0, user: call.id })).status, 200);
  call.carrots = async () => (await call('GET', '/api/carrots')).data.carrots;
  call.change = (changes, more) => call('POST', '/api/carrots', { user: call.id, changes, ...more });
  call.send = (to, kind = 'beer') => call('POST', '/api/rounds', { to, kind });
  call.answer = (id, answer) => call('PUT', `/api/rounds/${id}`, { answer });
  call.sit = async () => {
    const { webSocket: socket } = await worker.fetch(new Request(`${SITE}/api/track`, { headers: { Upgrade: 'websocket', Origin: SITE, Cookie: cookie } }), env), heard = [];
    socket.take(t => heard.push(JSON.parse(t)));
    return { say: m => env.TRACK.say(socket, JSON.stringify(m)), row: () => heard.filter(h => h.players).at(-1).players.find(p => p.id === call.id) };
  };
  return call;
}

test('one purse: the larger of the two there were, once', async () => {
  const env = environment(), rich = await member(env, 'amy', { carrots: 4200, best: 5000, begged: 2 }), poor = await member(env, 'bob', { carrots: 30, best: 1000, begged: 1 }), fresh = await member(env, 'cat');
  assert.deepEqual((await rich('GET', '/api/carrots')).data, { carrots: 4200, best: 5000, begged: 2, ads: { left: 5, each: 100 } });
  assert.equal(await poor.carrots(), 1000); assert.equal(await fresh.carrots(), 1000);
  // A purse from races together, from before this.
  const env2 = environment(), dan = await member(env2, 'dan', { carrots: 700, best: 900, begged: 0 }), eve = await member(env2, 'eve', { carrots: 9000, best: 9000, begged: 0 });
  await (await dan.sit()).say({}); await env2.TRACK.getByName().fetch(new Request('https://track/purse', { method: 'POST', body: JSON.stringify({ people: [{ id: dan.id, name: 'dan' }], act: 'pay', id: 'x', carrots: 2000 }) }));
  assert.equal(await dan.carrots(), 3000); assert.equal((await eve.sit()).row ? (await eve.carrots()) : 0, 9000);
  // Once: spending is not undone by the old number, wherever it comes from.
  await rich.change([{ id: 'a', by: -4000 }], { solo: { carrots: 4200 } }); assert.equal(await rich.carrots(), 200);
});
test('an old number only the device knows counts too, the first time', async () => {
  const env = environment(), a = await member(env, 'amy', { carrots: 1500, best: 1500, begged: 0 });
  assert.equal((await a.change([], { solo: { carrots: 1800, best: 1900, begged: 0 } })).data.carrots, 1800); assert.equal((await a.change([], { solo: { carrots: 9999 } })).data.carrots, 1800);
});
test('races alone and together use the same carrots, and each change counts once', async () => {
  const env = environment(), a = await member(env, 'amy'), seat = await a.sit();
  assert.equal((await a.change([{ id: '7:0:in', by: -100 }, { id: '7:0:out', by: 350 }])).data.carrots, 1250); assert.equal(seat.row().carrots, 1250, 'seen at the racecourse at once');
  assert.equal((await a.change([{ id: '7:0:in', by: -100 }, { id: '7:0:out', by: 350 }])).data.carrots, 1250, 'sent again');
  // A slip that can no longer be paid is torn up.
  await seat.say({ bets: [{ i: 0, kind: 'win', stake: 1000 }] }); assert.equal(seat.row().bets.length, 1);
  await a.change([{ id: '7:1:in', by: -200 }]); assert.equal(seat.row().bets.length, 1); assert.equal(seat.row().carrots, 1050);
  await a.change([{ id: '7:2:in', by: -100 }]); assert.equal(seat.row().bets.length, 0);
  assert.equal((await a.change([{ id: '7:3:in', by: -99_999 }])).data.carrots, 0, 'never below none');
  for (const bad of [null, [{}], [{ id: 'q', by: 1.5 }], [{ id: '', by: 1 }], [{ id: 'q', by: 5 }, { by: 5 }]]) assert.equal((await a.change(bad)).status, 400);
  assert.equal((await a('POST', '/api/carrots', { user: 'someone else', changes: [] })).status, 403); assert.equal(await a.carrots(), 0);
});
test('a drink costs 250 whatever it is, and drinking it counts it for tonight, once', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob');
  let d = (await a.send('bob', 'beer')).data; assert.equal(d.carrots, 750); assert.equal(d.price, 250); assert.equal((await a.send('bob', 'sake')).data.carrots, 500);
  const [beer, sake] = (await b('GET', '/api/rounds/waiting')).data.waiting; assert.deepEqual([beer.from, beer.name, sake.name], ['amy', 'Beer', 'Glass of sake']);
  assert.equal((await a.answer(beer.id, 'drank')).status, 404, 'not for them to say');
  const both = await Promise.all([b.answer(beer.id, 'drank'), b.answer(beer.id, 'drank')]); assert.deepEqual(both.map(r => r.status).sort(), [200, 404]);
  assert.deepEqual((await b('GET', '/api/drinks')).data.people.find(p => p.mine).tonight, { beer: 1 }); assert.equal(await a.carrots(), 500);
  d = (await b('GET', '/api/rounds')).data; assert.deepEqual(d.recent.map(r => [r.to, r.answer]), [['bob', 'drank']]); assert.equal(d.people.find(p => p.username === 'amy').carrots, 500);
});
test('passing, or taking it back, returns the carrots, once', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob');
  await a.send('bob'); await a.send('bob', 'shot'); const [x, y] = (await a('GET', '/api/rounds')).data.sent;
  assert.equal((await b.answer(y.id, 'back')).status, 404); assert.equal((await b.answer(x.id, 'passed')).status, 200); assert.equal((await b.answer(x.id, 'passed')).status, 404); assert.equal((await b.answer(x.id, 'drank')).status, 404); assert.equal(await a.carrots(), 750);
  assert.equal((await a.answer(y.id, 'back')).data.carrots, 1000); assert.equal((await b('GET', '/api/rounds/waiting')).data.waiting.length, 0); assert.deepEqual((await b('GET', '/api/drinks')).data.people.find(p => p.mine).all, {});
});
test('what cannot be sent costs nothing', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob'), seat = await a.sit();
  for (const [to, kind, status] of [['amy', 'beer', 400], ['zed', 'beer', 404], ['bob', 'nope', 404], [null, 'beer', 404]]) assert.equal((await a.send(to, kind)).status, status);
  await seat.say({ bets: [{ i: 0, kind: 'win', stake: 800 }] }); assert.match((await a.send('bob')).data.error, /you have 200 carrots that are not on a horse/); await seat.say({ bets: [] });
  for (let i = 0; i < 3; i++) assert.equal((await a.send('bob')).status, 200); assert.match((await a.send('bob')).data.error, /already has 3/); assert.equal(await a.carrots(), 250);
  await a.change([{ id: 'x', by: -1 }]); assert.equal((await a.send('cat')).status, 404); const c = await member(env, 'cat'); assert.match((await a.send('cat')).data.error, /costs 250 carrots, and you have 249/); assert.equal((await c('GET', '/api/rounds/waiting')).data.waiting.length, 0);
  const put = env.DB.prepare; env.DB.prepare = sql => { if (/^INSERT INTO rounds/.test(sql)) throw new Error('full'); return put(sql); };
  await a.change([{ id: 'y', by: 1 }]); const log = console.error; console.error = () => {}; assert.equal((await a.send('cat')).status, 500); console.error = log; assert.equal(await a.carrots(), 250, 'given back');
});
test('an ad pays 100 once it could have been watched, five times a day', async () => {
  const env = environment(), a = await member(env, 'amy'), start = () => a('POST', '/api/carrots/ad', {}), claim = token => a('POST', '/api/carrots/ad', { token });
  let { token, wait } = (await start()).data; assert.equal(wait, 15_000); assert.equal((await claim(token)).status, 400, 'too quick'); now += wait; assert.equal((await claim('other')).status, 400);
  const paid = (await claim(token)).data; assert.equal(paid.carrots, 1100); assert.deepEqual(paid.ads, { left: 4, each: 100 }); assert.equal((await claim(token)).status, 400, 'once');
  for (let i = 0; i < 4; i++) { ({ token } = (await start()).data); now += wait; assert.equal((await claim(token)).status, 200); }
  assert.equal((await start()).status, 400); assert.equal(await a.carrots(), 1500); now += DAY; assert.equal((await start()).status, 200);
});
test('carrots can be given away, but only your own', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob', { carrots: 2000, best: 2000, begged: 0 }), give = (to, carrots) => a('POST', '/api/carrots/gift', { to, carrots });
  assert.equal((await give('bob', 400)).data.carrots, 600); assert.equal(await b.carrots(), 2400);
  for (const n of [601, 0, -5, 1.5, '5', null]) assert.equal((await give('bob', n)).status, 400, String(n)); assert.equal((await give('amy', 5)).status, 400); assert.equal((await give('zed', 5)).status, 404); assert.equal(await a.carrots(), 600);
});
