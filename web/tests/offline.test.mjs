import test from 'node:test';
import assert from 'node:assert/strict';
import '../offline/outbox.js';
import worker from '../src/worker.js';
import { environment, invite } from './local.mjs';
const { Outbox } = globalThis; // a plain script, as the browser loads it

const SITE = 'https://lobby.example', KEY = 'a'.repeat(64);
async function member(env, username) {
  const post = (path, data) => worker.fetch(new Request(SITE + path, { method: 'POST', headers: { Origin: SITE }, body: JSON.stringify(data) }), env);
  await post('/api/join', { username, key: KEY, code: await invite(env) });
  const Cookie = (await post('/api/session', { username, key: KEY })).headers.get('Set-Cookie').split(';')[0];
  return async (method, path, body) => { const r = await worker.fetch(new Request(SITE + path, { method, headers: { Cookie, Origin: SITE }, body: body && JSON.stringify(body) }), env, { waitUntil() {} }); return { status: r.status, data: await r.json() }; };
}
/** A device: its outbox in front of the real worker, with a connection that can be cut. */
function device(ask) {
  const kept = new Map(), d = { on: true, ask, sent: [], told: [], clock: Date.now() };
  const store = { get: async k => structuredClone(kept.get(k)), set: async (k, v) => { kept.set(k, structuredClone(v)); }, forget: async p => { for (const k of kept.keys()) if (k.startsWith(p)) kept.delete(k); } };
  const start = () => { d.box = Outbox.create({ store, now: () => d.clock, changed: s => d.told.push(s), send: async (...a) => { if (!d.on) throw new TypeError('no connection'); d.sent.push(`${a[0]} ${a[1]}`); return d.ask(...a); } }); };
  start();
  return Object.assign(d, { start, kept, go: (...a) => d.box.handle(...a), notes: async () => (await d.box.handle('GET', '/api/notes')).data.notes, async back() { d.on = true; await d.box.flush(); } });
}
const N = '/api/notes/one';

test('without a connection what was read last is read again, and what never was is not made up', async () => {
  const d = device(await member(environment(), 'amy')); await d.go('GET', '/api/me'); await d.go('GET', '/api/bingo'); d.on = false;
  assert.equal((await d.go('GET', '/api/me')).data.username, 'amy'); assert.equal((await d.go('GET', '/api/bingo')).data.boxes.length, 25);
  await assert.rejects(d.go('GET', '/api/drinks')); assert.equal(d.told.at(-1).offline, true); await d.back(); assert.equal(d.told.at(-1).offline, false);
});
test('a note written without a connection arrives once, as it was last, and can be written on afterwards', async () => {
  const env = environment(), d = device(await member(env, 'amy')), bob = await member(env, 'bob'); await d.go('GET', '/api/me'); await d.notes(); d.on = false;
  const id = (await d.go('POST', '/api/notes')).data.id, path = `/api/notes/${encodeURIComponent(id)}`; assert.match(id, /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}$/);
  let note = (await d.go('PUT', path, { body: 'a', base: null })).data.note; note = (await d.go('PUT', path, { body: 'ab', base: note.updated })).data.note;
  assert.deepEqual((await d.notes()).map(n => [n.id, n.body, n.by]), [[id, 'ab', 'amy']]);
  d.start(); // the browser may stop and start it at any time
  assert.equal((await d.notes()).length, 1); d.sent.length = 0; await d.back(); assert.equal(d.sent.filter(s => s.startsWith('PUT')).length, 1);
  assert.deepEqual((await bob('GET', '/api/notes')).data.notes.map(n => n.body), ['ab']);
  assert.equal((await d.go('PUT', path, { body: 'abc', base: note.updated })).status, 200, 'the page still has the old version'); assert.deepEqual((await bob('GET', '/api/notes')).data.notes.map(n => n.body), ['abc']);
});
test('a note someone else changed meanwhile: both are kept', async () => {
  const env = environment(), d = device(await member(env, 'amy')), bob = await member(env, 'bob'); await d.go('GET', '/api/me'); await d.go('PUT', N, { body: 'start', base: null }); const { updated } = (await d.notes())[0];
  d.on = false; await d.go('PUT', N, { body: 'amy was here', base: updated }); assert.equal((await bob('PUT', N, { body: 'bob was here', base: updated })).status, 200); await d.back();
  assert.deepEqual((await d.notes()).map(n => n.body).sort(), ['amy was here', 'bob was here']); assert.equal((await d.notes()).find(n => n.id === 'one').body, 'bob was here');
});
test('an answer that was lost on the way does not make a second note', async () => {
  const env = environment(), ask = await member(env, 'amy'), d = device(ask); await d.go('GET', '/api/me'); await d.notes();
  d.ask = async (...a) => { const r = await ask(...a); if (a[0] === 'PUT') throw new TypeError('lost'); return r; }; await d.go('PUT', N, { body: 'once', base: null }); d.ask = ask; await d.back();
  assert.deepEqual((await d.notes()).map(n => n.body), ['once']);
});
test('deleting waits too, and a note made and deleted without a connection never arrives', async () => {
  const env = environment(), d = device(await member(env, 'amy')), bob = await member(env, 'bob'); await d.go('GET', '/api/me'); await d.go('PUT', N, { body: 'x', base: null }); await d.notes(); d.on = false;
  await d.go('PUT', '/api/notes/two', { body: 'y', base: null }); await d.go('DELETE', '/api/notes/two'); await d.go('DELETE', N); assert.deepEqual(await d.notes(), []); await d.back(); assert.deepEqual((await bob('GET', '/api/notes')).data.notes, []); assert.equal(d.kept.get('queue').length, 0);
});
test('bingo, drinks and a face', async () => {
  const env = environment(), d = device(await member(env, 'amy')), bob = await member(env, 'bob'); await bob('POST', '/api/drinks/kinds', { name: 'Test beer', icon: 'beer', points: 1 });
  const me = (await d.go('GET', '/api/me')).data; await d.go('GET', '/api/bingo'); const kind = (await d.go('GET', '/api/drinks')).data.kinds[0].id; await d.go('GET', '/api/users'); d.on = false;
  await d.go('PUT', '/api/bingo', { place: 3, checked: true }); await d.go('PUT', '/api/bingo', { place: 3, checked: false }); assert.deepEqual((await d.go('PUT', '/api/bingo', { place: 4, checked: true })).data.boxes.slice(3, 5).map(b => [b.checked, b.by]), [[false, null], [true, 'amy']]);
  const pour = change => d.go('POST', '/api/drinks', { kind, change, tonight: true }); await pour(1); await pour(1); await pour(1); const drunk = (await pour(-1)).data.people.find(p => p.mine); assert.deepEqual([drunk.tonight[kind], drunk.all[kind]], [2, 2]);
  await d.go('PUT', `/api/users/${me.id}`, { face: { name: 'Amy' } }); assert.equal((await d.go('GET', '/api/me')).data.face.name, 'Amy');
  // The next evening, still without a connection: those were last night's.
  d.clock += 24 * 3_600_000; const later = (await d.go('GET', '/api/drinks')).data.people.find(p => p.mine); assert.deepEqual([later.tonight[kind], later.all[kind]], [undefined, 2]); d.clock -= 24 * 3_600_000;
  await d.back(); assert.deepEqual((await bob('GET', '/api/bingo')).data.boxes.slice(3, 5).map(b => [b.checked, b.by]), [[false, null], [true, 'amy']]);
  assert.equal((await bob('GET', '/api/drinks')).data.people.find(p => p.username === 'amy').all[kind], 2); assert.equal((await d.ask('GET', '/api/me')).data.face.name, 'Amy');
});
test('drinks sent later count for the evening they were had, within two weeks', async () => {
  const env = environment(), amy = await member(env, 'amy'); await amy('POST', '/api/drinks/kinds', { name: 'Test beer', icon: 'beer', points: 1 }); const kind = (await amy('GET', '/api/drinks')).data.kinds[0].id, had = at => amy('POST', '/api/drinks', { kind, change: 1, tonight: true, at }), day = 24 * 3_600_000;
  const r = (await had(Date.now() - 2 * day)).data.people[0]; assert.deepEqual([r.all[kind], r.tonight[kind]], [1, undefined]); for (const at of [Date.now() - 30 * day, Date.now() + day, 'x', null]) assert.equal((await had(at)).status, 400, String(at));
});
test('someone else signing in sees nothing of the one before, and sends nothing for them', async () => {
  const env = environment(), amy = await member(env, 'amy'), bob = await member(env, 'bob'), d = device(amy); await d.go('GET', '/api/me'); await d.notes(); d.on = false; await d.go('PUT', N, { body: 'by amy', base: null });
  d.ask = bob; await d.back(); await d.go('GET', '/api/me'); assert.deepEqual(await d.notes(), []); assert.equal((await bob('GET', '/api/notes')).data.notes.length, 0); d.ask = amy; await d.back(); assert.deepEqual((await bob('GET', '/api/notes')).data.notes.map(n => n.by), ['amy']);
});
test('only what is known is handled', () => {
  for (const [m, p] of [['GET', '/api/progress/kana-trainer.v1'], ['PUT', '/api/progress/kana-trainer.v1'], ['POST', '/api/session'], ['POST', '/api/drinks/kinds'], ['GET', '/api/more'], ['GET', '/api/names'], ['DELETE', '/api/photos/1']]) assert.equal(Outbox.handles(m, p), false, `${m} ${p}`);
});
