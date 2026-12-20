import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { digest, network } from '../src/auth.js';
import { environment, invite } from './local.mjs';

const SITE = 'https://kiko-lobby.dev';
const KEY = 'a'.repeat(64), OTHER = 'b'.repeat(64);
/** A browser: keeps its cookie. */
function client(env, ip = '1.2.3.4') {
  const call = async (method, path, data, headers = {}) => {
    const h = { 'CF-Connecting-IP': ip, ...(call.cookie ? { Cookie: call.cookie } : {}), ...(method === 'GET' ? {} : { Origin: SITE }), ...headers };
    const r = await worker.fetch(new Request(SITE + path, { method, headers: h, body: data && JSON.stringify(data) }), env);
    if (r.headers.get('Set-Cookie')) call.cookie = r.headers.get('Set-Cookie').split(';')[0];
    const text = await r.text();
    let json; try { json = JSON.parse(text); } catch { /* a page */ }
    return { status: r.status, data: json, text, headers: r.headers };
  };
  return call;
}
async function member(env, username, options) {
  const call = client(env);
  assert.equal((await call('POST', '/api/join', { username, key: KEY, code: await invite(env, options) })).status, 200);
  return call;
}

test('without a session: only the sign-in page', async () => {
  const env = environment(), call = client(env);
  for (const p of ['/login/', '/login/login.js', '/password.js', '/home.css', '/faces/face.js']) assert.equal((await call('GET', p)).status, 200, p);
  for (const p of ['/', '/index.html', '/home.js', '/kana-trainer/', '/kana-trainer/app.js', '/login/../home.js', '/nothing']) {
    const r = await call('GET', p); assert.equal(r.status, 302, p); assert.match(r.headers.get('Location'), /^\/login\//);
  }
  for (const [m, p] of [['GET', 'me'], ['GET', 'users'], ['GET', 'people'], ['GET', 'notes'], ['PUT', 'notes/a'], ['DELETE', 'notes/a'], ['GET', 'progress/kana-trainer.v1'], ['POST', 'links'], ['POST', 'password'], ['GET', 'nothing']])
    assert.equal((await call(m, `/api/${p}`, m === 'GET' ? undefined : {})).status, 401, p);
  for (const bad of ['x', '0'.repeat(64)]) { call.cookie = `__Host-session=${bad}`; assert.equal((await call('GET', '/api/me')).status, 401); }
});

test('join, sign in, sign out', async () => {
  const env = environment(), a = await member(env, ' Kiko ');
  assert.equal((await a('GET', '/api/me')).data.username, 'kiko');
  assert.equal((await a('GET', '/')).status, 200);
  const old = a.cookie;
  const r = await a('DELETE', '/api/session'); assert.match(r.headers.get('Set-Cookie'), /Max-Age=0/);
  a.cookie = old; assert.equal((await a('GET', '/api/me')).status, 401);
  const wrong = await a('POST', '/api/session', { username: 'kiko', key: OTHER }), nobody = await a('POST', '/api/session', { username: 'nobody', key: KEY });
  assert.equal(wrong.status, 403); assert.deepEqual([wrong.status, wrong.data], [nobody.status, nobody.data]);
  // What an unknown user's empty salt and hash would be must not open anything.
  assert.equal((await a('POST', '/api/session', { username: 'nobody', key: '0'.repeat(64) })).status, 403);
  const ok = await a('POST', '/api/session', { username: 'KIKO', key: KEY });
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get('Set-Cookie'), /^__Host-session=[0-9a-f]{64}; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax$/);
  assert.equal((await a('GET', '/api/me')).status, 200);
  await env.DB.prepare('UPDATE sessions SET expires = ?').bind(Date.now() - 1).run();
  assert.equal((await a('GET', '/api/me')).status, 401);
});

test('the database holds no usable secrets', async () => {
  const env = environment(), code = await invite(env), a = client(env);
  await a('POST', '/api/join', { username: 'kiko', key: KEY, code });
  let all = '';
  for (const t of ['users', 'sessions', 'links', 'attempts']) all += JSON.stringify((await env.DB.prepare(`SELECT * FROM ${t}`).all()).results);
  for (const secret of [KEY, code, a.cookie.split('=')[1]]) assert.ok(!all.includes(secret));
});

test('an invite lets ten people in, even all at once', async () => {
  const env = environment(), boss = await member(env, 'boss', { owner: 1 });
  const { data } = await boss('POST', '/api/links', { kind: 'invite' });
  assert.deepEqual([data.uses, data.days], [10, 7]);
  const join = (username, code = data.code) => client(env)('POST', '/api/join', { username, key: KEY, code });
  // A taken name does not use up a place.
  for (let i = 0; i < 3; i++) assert.equal((await join('boss')).status, 409);
  const all = await Promise.all([...Array(14).keys()].map(i => join(`user${i}`)));
  assert.equal(all.filter(r => r.status === 200).length, 10); assert.equal(all.filter(r => r.status === 403).length, 4);
  assert.equal((await env.DB.prepare('SELECT sum(owner) AS n FROM users').bind().first()).n, 1);
  assert.equal((await join('late', await invite(env, { expires: Date.now() - 1 }))).status, 403);
  assert.equal((await join('guess', OTHER)).status, 403);
  for (const bad of ['a', '-ab', 'a b', 'x'.repeat(31), 'é1', null]) assert.equal((await join(bad, await invite(env))).status, 400);
});

test('the first owner invite works once', async () => {
  const env = environment(), code = await invite(env, { owner: 1 });
  assert.equal((await client(env)('POST', '/api/join', { username: 'one', key: KEY, code })).status, 200);
  assert.equal((await client(env)('POST', '/api/join', { username: 'two', key: KEY, code })).status, 403);
});

test('people without a password are chosen from the list; a password protects', async () => {
  const env = environment(), a = client(env), b = client(env), stranger = client(env);
  assert.equal((await a('POST', '/api/join', { username: 'amy', code: await invite(env, { owner: 1 }) })).status, 200);
  await b('POST', '/api/join', { username: 'bob', key: KEY, code: await invite(env) });
  const list = await stranger('GET', '/api/names');
  assert.deepEqual(list.data.people, [{ username: 'amy', password: false, face: null }, { username: 'bob', password: true, face: null }]);
  const enter = data => client(env)('POST', '/api/session', data).then(r => r.status);
  assert.equal(await enter({ username: 'amy' }), 200);
  for (const key of [undefined, null, OTHER]) assert.equal(await enter({ username: 'bob', key }), 403);
  for (const key of ['', 0, false, {}]) assert.equal(await enter({ username: 'bob', key }), 400);
  assert.equal(await enter({ username: 'nobody' }), 403);
  // Being an owner without a password must not open accounts that have one.
  const bob = (await b('GET', '/api/me')).data; assert.equal(bob.password, true);
  assert.equal((await a('POST', '/api/links', { kind: 'reset', user: bob.id })).status, 403);
  assert.equal((await a('POST', '/api/links', { kind: 'invite' })).status, 200);
  assert.equal((await a('POST', '/api/username', { username: 'anna' })).status, 200);
  assert.equal(await enter({ username: 'anna' }), 200);
  assert.equal((await a('POST', '/api/password', { next: KEY })).status, 200);
  assert.equal(await enter({ username: 'anna' }), 403); assert.equal(await enter({ username: 'anna', key: KEY }), 200);
  assert.equal((await a('POST', '/api/password', { next: OTHER })).status, 403);
  assert.equal((await a('POST', '/api/username', { username: 'x1', next: OTHER })).status, 403);
  assert.equal((await a('POST', '/api/links', { kind: 'reset', user: bob.id })).status, 200);
});

test('only owners see people and make links', async () => {
  const env = environment(), boss = await member(env, 'boss', { owner: 1 }), a = await member(env, 'amy');
  assert.equal((await a('GET', '/api/people')).status, 403);
  for (const kind of ['invite', 'reset']) assert.equal((await a('POST', '/api/links', { kind })).status, 403);
  const { people } = (await boss('GET', '/api/people')).data;
  assert.deepEqual(people.map(p => Object.keys(p).join()), ['id,username,face', 'id,username,face']);
  assert.equal((await boss('POST', '/api/links', { kind: 'other' })).status, 400);
  assert.equal((await boss('POST', '/api/links', { kind: 'reset', user: 'x' })).status, 404);
});

test('a reset link works once, for its own user, and signs them out elsewhere', async () => {
  const env = environment(), boss = await member(env, 'boss', { owner: 1 }), a = await member(env, 'amy');
  const user = (await a('GET', '/api/me')).data.id, { code } = (await boss('POST', '/api/links', { kind: 'reset', user })).data, fresh = client(env);
  assert.equal((await fresh('POST', '/api/join', { username: 'sneak', key: KEY, code })).status, 403);
  assert.deepEqual((await fresh('POST', '/api/reset-name', { code })).data, { username: 'amy' });
  assert.equal((await fresh('POST', '/api/reset', { code, key: OTHER })).status, 200);
  assert.equal((await fresh('GET', '/api/me')).data.username, 'amy');
  assert.equal((await a('GET', '/api/me')).status, 401);
  assert.equal((await boss('GET', '/api/me')).status, 200);
  assert.equal((await fresh('POST', '/api/reset', { code, key: KEY })).status, 403);
  assert.equal((await a('POST', '/api/session', { username: 'amy', key: KEY })).status, 403);
  assert.equal((await a('POST', '/api/session', { username: 'amy', key: OTHER })).status, 200);
  assert.equal((await client(env)('POST', '/api/reset', { code: await invite(env), key: KEY })).status, 403);
});

test('changing the password needs the current one', async () => {
  const env = environment(), a = await member(env, 'amy'), b = client(env);
  await b('POST', '/api/session', { username: 'amy', key: KEY });
  assert.equal((await a('POST', '/api/password', { key: OTHER, next: OTHER })).status, 403);
  assert.equal((await a('POST', '/api/password', { key: KEY, next: OTHER })).status, 200);
  assert.equal((await a('GET', '/api/me')).status, 200); assert.equal((await b('GET', '/api/me')).status, 401);
});

test('changing the username', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob');
  await a('PUT', '/api/notes/n', { body: 'mine', base: null });
  const rename = (username, key = KEY) => a('POST', '/api/username', { username, key, next: OTHER });
  assert.equal((await rename('bob')).status, 409);
  assert.equal((await rename('anna', OTHER)).status, 403);
  assert.equal((await rename('no good')).status, 400);
  assert.equal((await b('POST', '/api/session', { username: 'amy', key: KEY })).status, 200); // nothing changed so far
  assert.deepEqual((await rename(' Anna')).data, { username: 'anna' });
  assert.equal((await a('GET', '/api/me')).data.username, 'anna');
  assert.equal((await a('GET', '/api/notes')).data.notes[0].body, 'mine');
  assert.equal((await b('POST', '/api/session', { username: 'amy', key: KEY })).status, 403);
  assert.equal((await b('POST', '/api/session', { username: 'anna', key: OTHER })).status, 200);
  assert.equal((await client(env)('POST', '/api/username', { username: 'x1', key: KEY, next: KEY })).status, 401);
});

test('the larp meter ranks by the apps\' own rules', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob'), id = (await a('GET', '/api/me')).data.id;
  const board = async call => Object.fromEntries((await call('GET', '/api/larp')).data.people.map(p => [p.username, p]));
  const put = (key, value, base = 0) => a('PUT', `/api/progress/${key}`, { value, base, user: id });
  assert.deepEqual((await board(b)).amy.done, { 'kana-trainer': 0 });
  await put('math-trainer.tables.v1', { facts: { '1×1': [900] } });
  // Known twice over in one script counts once; a recent miss or too few answers does not count.
  await put('kana-trainer.v1', { facts: { 'read:h:あ': [900, 900, 900], 'recall:h:あ': [900, 900, 900], 'read:k:あ': [900, 900, 900], 'read:h:い': [900, 900, 900, -1], 'read:h:う': [900], 'read:h:nope': [1, 1, 1], 'read:h:え': 'bad', 'read:h:お': [null, 1, 1, 1] } });
  const { amy, bob } = await board(b);
  assert.deepEqual(amy.done, { 'kana-trainer': 2 }); assert.deepEqual([amy.me, bob.me, bob.done['kana-trainer']], [false, true, 0]);
  assert.deepEqual(Object.keys(amy), ['username', 'face', 'me', 'done']);
  // Progress saved before scores existed is counted when the board is read.
  await env.DB.prepare('UPDATE progress SET score = NULL').bind().run();
  assert.equal((await board(b)).amy.done['kana-trainer'], 2);
  for (const bad of [{ facts: null }, { facts: [] }, { facts: 'x' }, {}]) assert.equal((await put('kana-trainer.v1', bad, (await a('GET', '/api/progress/kana-trainer.v1')).data.version)).status, 200);
  assert.equal((await client(env)('GET', '/api/larp')).status, 401);
});

test('password guessing is stopped', async () => {
  const env = environment(); await member(env, 'amy');
  const guess = (ip, username = 'amy', key = OTHER) => client(env, ip)('POST', '/api/session', { username, key }).then(r => r.status);
  for (let i = 0; i < 20; i++) assert.equal(await guess('9.9.9.9', `user${i}`), 403);
  assert.equal(await guess('9.9.9.9', 'amy', KEY), 429);
  assert.equal(await guess('8.8.8.8', 'amy', KEY), 200);
  let blocked = 0;
  for (let i = 0; i < 60; i++) if (await guess(`7.7.7.${i}`) === 429) blocked++;
  assert.equal(blocked, 11); // 50 allowed, one was the sign-in above
  await env.DB.prepare('UPDATE attempts SET expires = ?').bind(Date.now() - 1).run();
  assert.equal(await guess('9.9.9.9', 'amy', KEY), 200);
  assert.equal(network('2001:db8:1:2:3:4:5:6'), network('2001:0db8:1:2::9')); assert.equal(network('2001:db8::1'), '2001:db8:0:0');
  assert.notEqual(await digest('a'), await digest('b'));
});

test('people cannot reach each other', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob');
  const [ia, ib] = [(await a('GET', '/api/me')).data.id, (await b('GET', '/api/me')).data.id];
  await a('PUT', `/api/users/${ia}`, { face: { name: 'A' } });
  await a('PUT', '/api/notes/n1', { body: 'secret', base: null });
  await a('PUT', '/api/progress/kana-trainer.v1', { value: { rows: ['a'] }, base: 0, user: ia });
  assert.deepEqual((await b('GET', '/api/users')).data.users, []);
  assert.deepEqual((await b('GET', '/api/notes')).data.notes, []);
  assert.equal((await b('GET', '/api/progress/kana-trainer.v1')).data.value, null);
  assert.equal((await b('PUT', `/api/users/${ia}`, { face: { name: 'B' } })).status, 404);
  assert.equal((await b('DELETE', '/api/notes/n1')).status, 404);
  assert.equal((await b('PUT', '/api/progress/kana-trainer.v1', { value: {}, base: 0, user: ia })).status, 403);
  assert.equal((await b('PUT', '/api/notes/n1', { body: 'mine', base: null })).status, 200);
  assert.equal((await a('GET', '/api/notes')).data.notes[0].body, 'secret');
  assert.equal((await a('GET', '/api/me')).data.face.name, 'A');
  assert.notEqual(ia, ib);
});

test('other websites cannot write', async () => {
  const call = await member(environment(), 'amy');
  for (const Origin of ['https://evil.example', 'null', '']) {
    assert.equal((await call('PUT', '/api/notes/a', { body: 'x', base: null }, { Origin })).status, 403);
    assert.equal((await call('POST', '/api/session', { username: 'amy', key: KEY }, { Origin })).status, 403);
  }
});

test('notes: save, conflict, delete, bring back', async () => {
  const call = await member(environment(), 'amy');
  let base = null;
  for (let i = 0; i < 10; i++) {
    const r = await call('PUT', '/api/notes/a%20b', { body: `v${i}`, base });
    assert.equal(r.status, 200); base = r.data.note.updated;
  }
  const clash = await call('PUT', '/api/notes/a%20b', { body: 'old', base: base - 5e6 });
  assert.equal(clash.status, 409); assert.equal(clash.data.note.body, 'v9');
  assert.equal((await call('PUT', '/api/notes/a%20b', { body: 'new', base: null })).status, 409);
  assert.equal((await call('DELETE', '/api/notes/a%20b')).status, 200);
  const gone = await call('PUT', '/api/notes/a%20b', { body: 'x', base });
  assert.equal(gone.status, 409); assert.equal(gone.data.note, null);
  assert.equal((await call('PUT', '/api/notes/a%20b', { body: 'back', base: null })).status, 200);
  const { id } = (await call('POST', '/api/notes', {})).data;
  assert.equal((await call('PUT', `/api/notes/${encodeURIComponent(id)}`, { body: 'かな', base: null })).status, 200);
  for (const bad of ['.hidden', '..%2Fx', '%', 'x'.repeat(130)]) assert.equal((await call('PUT', `/api/notes/${bad}`, { body: 'x', base: null })).status, 400);
});

test('progress: versions and limits', async () => {
  const call = await member(environment(), 'amy'), user = (await call('GET', '/api/me')).data.id, path = '/api/progress/math-trainer.v1';
  const put = (value, base) => call('PUT', path, { value, base, user });
  assert.equal((await put({ n: 1 }, 0)).data.version, 1);
  assert.equal((await put({ n: 2 }, 1)).data.version, 2);
  for (const base of [0, 1]) { const r = await put({ n: 3 }, base); assert.equal(r.status, 409); assert.deepEqual(r.data, { value: { n: 2 }, version: 2 }); }
  for (const v of [null, [], 'x']) assert.equal((await put(v, 2)).status, 400);
  assert.equal((await put({ x: 'é'.repeat(800_000) }, 2)).status, 413);
  assert.equal((await call('GET', '/api/progress/other')).status, 404);
});

test('pages carry the security headers; unknown ones are 404', async () => {
  const call = await member(environment(), 'amy');
  const r = await call('GET', '/kana-trainer/');
  assert.equal(r.status, 200); assert.match(r.text, /lobby\.js/); assert.match(r.headers.get('Content-Security-Policy'), /default-src 'self'/);
  for (const p of ['/nothing', '/kana-trainer/kana.test.js', '/api/nothing']) assert.equal((await call('GET', p)).status, 404);
});
