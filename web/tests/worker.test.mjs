import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { digest, network } from '../src/auth.js';
import { nightOf } from '../src/drinks.js';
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

test('the 3D library is built into the site, as one plain script, for people signed in', async () => {
  const { readFileSync } = await import('node:fs'), vm = await import('node:vm');
  const code = readFileSync(new URL('../dist/vendor/three.js', import.meta.url), 'utf8'), page = { window: {} };
  vm.runInNewContext(code, page);
  assert.equal(typeof page.THREE.WebGLRenderer, 'function');
  const env = environment();
  assert.equal((await client(env)('GET', '/vendor/three.js')).status, 302);
  assert.equal((await (await member(env, 'amy'))('GET', '/vendor/three.js')).status, 200);
});

test('without a session: only the sign-in page', async () => {
  const env = environment(), call = client(env);
  for (const p of ['/login/', '/login/login.js', '/password.js', '/home.css', '/faces/face.js']) assert.equal((await call('GET', p)).status, 200, p);
  for (const p of ['/', '/index.html', '/home.js', '/kana-trainer/', '/kana-trainer/app.js', '/login/../home.js', '/nothing']) {
    const r = await call('GET', p); assert.equal(r.status, 302, p); assert.match(r.headers.get('Location'), /^\/login\//);
  }
  for (const [m, p] of [['GET', 'me'], ['GET', 'users'], ['GET', 'people'], ['GET', 'notes'], ['PUT', 'notes/a'], ['DELETE', 'notes/a'], ['GET', 'progress/kana-trainer.v1'], ['POST', 'links'], ['POST', 'password'], ['POST', 'talk'], ['GET', 'nothing']])
    assert.equal((await call(m, `/api/${p}`, m === 'GET' ? undefined : {})).status, 401, p);
  for (const bad of ['x', '0'.repeat(64)]) { call.cookie = `__Host-session=${bad}`; assert.equal((await call('GET', '/api/me')).status, 401); }
});

test('Linux, Macs and phones get in; Windows gets a finger, whatever it asks for', async () => {
  const env = environment(), a = await member(env, 'amy'), as = agent => ({ 'User-Agent': `Mozilla/5.0 (${agent}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36` });
  for (const ok of ['X11; Linux x86_64', 'X11; Ubuntu; Linux x86_64; rv:150.0', 'Macintosh; Intel Mac OS X 10_15_7', 'iPhone; CPU iPhone OS 26_0 like Mac OS X', 'Linux; Android 16; Pixel 10']) assert.equal((await a('GET', '/', undefined, as(ok))).status, 200, ok);
  const windows = as('Windows NT 10.0; Win64; x64');
  for (const p of ['/', '/login/', '/login/login.js', '/sw.js', '/dead-cert/', '/nothing']) { const r = await a('GET', p, undefined, windows); assert.equal(r.status, 403, p); assert.match(r.text, /🖕/); assert.match(r.headers.get('Content-Type'), /utf-8/); }
  for (const [m, p] of [['GET', '/api/me'], ['POST', '/api/session'], ['GET', '/api/track']]) { const r = await a(m, p, m === 'GET' ? undefined : {}, windows); assert.equal(r.status, 403, p); assert.deepEqual(r.data, { error: '🖕' }); }
  assert.equal((await a('GET', '/', undefined, { 'Sec-CH-UA-Platform': '"Windows"' })).status, 403);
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
  assert.deepEqual(people.map(p => Object.keys(p).join()), ['id,username,owner,face', 'id,username,owner,face']);
  assert.equal((await boss('POST', '/api/links', { kind: 'other' })).status, 400);
  assert.equal((await boss('POST', '/api/links', { kind: 'reset', user: 'x' })).status, 404);
});

test('an owner with a password deletes someone, and what they shared stays', async () => {
  const env = environment(), boss = await member(env, 'boss', { owner: 1 }), other = await member(env, 'other', { owner: 1 }), a = await member(env, 'amy'), b = await member(env, 'bob');
  const idOf = async c => (await c('GET', '/api/me')).data.id, amy = await idOf(a), count = async (table, column = 'user_id') => (await env.DB.prepare(`SELECT count(*) AS n FROM ${table} WHERE ${column} = ?`).bind(amy).first()).n;
  await a('PUT', '/api/notes/shared', { body: 'from amy', base: null }); await a('PUT', '/api/progress/kana-trainer.v1', { value: { facts: {} }, base: 0, user: amy });
  await env.DB.prepare("INSERT INTO photos (id, user_id, width, height, bytes, created_at) VALUES ('p', ?, 1, 1, 1, 1)").bind(amy).run();
  assert.equal((await b('DELETE', `/api/people/${amy}`)).status, 403);
  assert.equal((await boss('DELETE', `/api/people/${amy}`, undefined, { Origin: 'https://example.com' })).status, 403);
  for (const c of [boss, other]) assert.equal((await boss('DELETE', `/api/people/${await idOf(c)}`)).status, 403);
  // An owner without a password could be anyone.
  const open = client(env); await open('POST', '/api/join', { username: 'open', code: await invite(env, { owner: 1 }) });
  const r = await open('DELETE', `/api/people/${amy}`); assert.equal(r.status, 403); assert.match(r.data.error, /password/); assert.equal((await a('GET', '/api/me')).status, 200);
  assert.deepEqual((await boss('DELETE', `/api/people/${amy}`)).data, { deleted: 'amy' });
  assert.equal((await a('GET', '/api/me')).status, 401);
  for (const table of ['sessions', 'progress', 'notes', 'faces', 'photos']) assert.equal(await count(table), 0, table);
  assert.deepEqual((await b('GET', '/api/notes')).data.notes.map(n => [n.id, n.body]), [['shared', 'from amy']]);
  assert.deepEqual((await b('GET', '/api/photos')).data.photos.map(p => p.by), [null]);
  assert.equal((await boss('DELETE', `/api/people/${amy}`)).status, 404); assert.equal((await boss('GET', `/api/people/${amy}`)).status, 405);
  assert.equal((await b('GET', '/api/me')).status, 200);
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
  assert.deepEqual((await board(b)).amy.done, { 'kana-trainer': 0, 'kanji-trainer': 0, 'kana-speed': 0 });
  await put('math-trainer.tables.v1', { facts: { '1×1': [900] } });
  // Known twice over in one script counts once; a recent miss or too few answers does not count.
  await put('kana-trainer.v1', { facts: { 'read:h:あ': [900, 900, 900], 'recall:h:あ': [900, 900, 900], 'read:k:あ': [900, 900, 900], 'read:h:い': [900, 900, 900, -1], 'read:h:う': [900], 'read:h:nope': [1, 1, 1], 'read:h:え': 'bad', 'read:h:お': [null, 1, 1, 1] } });
  const { amy, bob } = await board(b);
  assert.deepEqual(amy.done, { 'kana-trainer': 2, 'kanji-trainer': 0, 'kana-speed': 0 }); assert.deepEqual([amy.me, bob.me, bob.done['kana-trainer']], [false, true, 0]);
  assert.deepEqual(Object.keys(amy), ['username', 'face', 'me', 'done', 'average']);
  // Progress saved before scores existed is counted when the board is read.
  await env.DB.prepare('UPDATE progress SET score = NULL').bind().run();
  assert.equal((await board(b)).amy.done['kana-trainer'], 2);
  // Kanji has its own board: a kanji known in two modes counts once, and typing gets four seconds where choosing gets three.
  await put('kanji-trainer.v1', { facts: { 'meaning:山': [3900, 3900, 3900], 'recall:山': [900, 900, 900], 'recall:川': [3900, 3900, 3900], 'reading:一': [900, 900, -1], 'meaning:nope': [1, 1, 1] } });
  assert.deepEqual((await board(b)).amy.done, { 'kana-trainer': 2, 'kanji-trainer': 1, 'kana-speed': 0 });
  const kanji = (await b('GET', '/api/larp')).data.apps.find(x => x.id === 'kanji-trainer');
  assert.deepEqual([kanji.name, kanji.of], ['Kanji', 247]);
  // Kana speed, from the Words tab's sessions in the same store, beside the kana known.
  const version = async key => (await a('GET', `/api/progress/${key}`)).data.version;
  const runs = [{ at: 1, kpm: 150, n: 10, accuracy: 0.95 }, { at: 2, kpm: 210, n: 10, accuracy: 0.92 }, { at: 3, kpm: 380, n: 5, accuracy: 1 }, { at: 4, kpm: 999, n: 20, accuracy: 1 }];
  const saved = (await a('GET', '/api/progress/kana-trainer.v1')).data.value;
  await put('kana-trainer.v1', { ...saved, reading: { runs } }, await version('kana-trainer.v1'));
  let both = await (await b('GET', '/api/larp')).data, amy2 = both.people.find(p => p.username === 'amy');
  assert.deepEqual([amy2.done['kana-trainer'], amy2.done['kana-speed'], amy2.average['kana-speed']], [2, 210, 180]);
  const speed = both.apps.find(x => x.id === 'kana-speed');
  assert.deepEqual([speed.name, speed.unit, speed.of, speed.speed], ['Kana speed', 'kana a minute', 210, true], 'the bar is against the fastest');
  assert.equal(both.people.find(p => p.username === 'bob').average['kana-speed'], null);
  // Sessions saved before the board existed count when it is next read.
  await env.DB.prepare('UPDATE progress SET extra = NULL').bind().run();
  assert.equal((await board(b)).amy.done['kana-speed'], 210);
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

test('notes are shared, and nobody overwrites another by accident', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob');
  const put = (who, body, base) => who('PUT', '/api/notes/n1', { body, base });
  const first = (await put(a, 'from amy', null)).data.note;
  const [seen] = (await b('GET', '/api/notes')).data.notes; assert.deepEqual(seen, first); assert.equal(seen.by, 'amy');
  assert.equal((await put(b, 'mine', null)).status, 409);
  assert.equal((await put(b, 'from bob', seen.updated)).status, 200);
  const clash = await put(a, 'amy again', first.updated);
  assert.equal(clash.status, 409); assert.deepEqual([clash.data.note.body, clash.data.note.by], ['from bob', 'bob']);
  await b('POST', '/api/username', { username: 'ben', key: KEY, next: KEY });
  assert.equal((await a('GET', '/api/notes')).data.notes[0].by, 'ben');
  assert.equal((await b('DELETE', '/api/notes/n1')).status, 200);
  assert.deepEqual((await a('GET', '/api/notes')).data.notes, []);
  assert.equal((await put(a, 'back', null)).data.note.by, 'amy');
  assert.equal((await client(env)('GET', '/api/notes')).status, 401);
});

test('images in notes', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob');
  const raw = (who, method, path, body, headers = {}) => worker.fetch(new Request(SITE + path, { method, body, headers: { Origin: SITE, ...(who.cookie ? { Cookie: who.cookie } : {}), ...headers } }), env);
  const png = new Uint8Array(70_000).map((_, i) => i); png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const { ref } = await (await raw(a, 'POST', '/api/images', png)).json();
  assert.match(ref, /^images\/[0-9a-f]{32}\.png$/); assert.equal((await (await raw(b, 'POST', '/api/images', png)).json()).ref, ref);
  const got = await raw(b, 'GET', `/api/${ref}`);
  assert.equal(got.headers.get('Content-Type'), 'image/png'); assert.equal(got.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.deepEqual(new Uint8Array(await got.arrayBuffer()), png);
  for (const bad of ['<svg onload=alert(1)>', '<html>', '']) assert.equal((await raw(a, 'POST', '/api/images', bad)).status, 400);
  assert.equal((await raw(a, 'POST', '/api/images', new Uint8Array(1_000_001))).status, 413);
  assert.equal((await raw(a, 'POST', '/api/images', png, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await raw(a, 'GET', '/api/images/nope.png')).status, 404);
  assert.equal((await raw(client(env), 'GET', `/api/${ref}`)).status, 401);
});

test('the photo showcase', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob'), boss = await member(env, 'boss', { owner: 1 });
  const raw = (who, method, path, body, headers = {}) => worker.fetch(new Request(SITE + path, { method, body, headers: { Origin: SITE, ...(who.cookie ? { Cookie: who.cookie } : {}), ...headers } }), env);
  const jpeg = (size, fill) => { const x = new Uint8Array(size).fill(fill); x.set([0xff, 0xd8, 0xff]); return x; };
  const small = jpeg(100, 1), full = jpeg(900, 2), both = new Uint8Array([...small, ...full]), at = '/api/photos?w=300&h=200&thumb=100';
  const add = async who => (await (await raw(who, 'POST', at, both)).json()).id;
  const id = await add(a), bytes = async r => new Uint8Array(await r.arrayBuffer());
  assert.deepEqual((await b('GET', '/api/photos')).data.photos, [{ id, caption: '', width: 300, height: 200, by: 'amy', mine: false, removable: false }]);
  const got = await raw(b, 'GET', `/api/photos/${id}`);
  assert.equal(got.headers.get('Content-Type'), 'image/jpeg'); assert.deepEqual(await bytes(got), full);
  assert.deepEqual(await bytes(await raw(b, 'GET', `/api/photos/${id}?thumb`)), small);
  assert.equal((await a('PUT', `/api/photos/${id}`, { caption: ' Sea ' })).status, 200);
  assert.equal((await b('GET', '/api/photos')).data.photos[0].caption, 'Sea');
  for (const caption of ['x'.repeat(201), 5, undefined]) assert.equal((await a('PUT', `/api/photos/${id}`, { caption })).status, 400);
  for (const who of [b, boss]) assert.equal((await who('PUT', `/api/photos/${id}`, { caption: 'no' })).status, 403);
  assert.equal((await b('DELETE', `/api/photos/${id}`)).status, 403);
  for (const q of ['', '?w=0&h=1&thumb=100', '?w=1&h=1&thumb=0', '?w=1.5&h=1&thumb=100', '?w=1&h=1&thumb=99', '?w=1&h=1&thumb=5000']) assert.equal((await raw(a, 'POST', `/api/photos${q}`, both)).status, 400, q);
  assert.equal((await raw(a, 'POST', at, '<svg>')).status, 400);
  assert.equal((await raw(a, 'POST', at, new Uint8Array(5_000_001))).status, 413);
  assert.equal((await raw(a, 'POST', at, both, { Origin: 'https://evil.example' })).status, 403);
  for (const m of ['GET', 'POST']) assert.equal((await raw(client(env), m, m === 'GET' ? `/api/photos/${id}` : at, m === 'GET' ? undefined : both)).status, 401);
  for (const bad of ['nope', '0'.repeat(36)]) assert.equal((await a('GET', `/api/photos/${bad}`)).status, 404);
  await env.DB.prepare('UPDATE photos SET bytes = 7999999500').run();
  assert.equal((await raw(a, 'POST', at, both)).status, 507);
  await env.DB.prepare('UPDATE photos SET bytes = 1000').run();
  const second = await add(a); assert.equal(env.PHOTOS.files.size, 4);
  assert.equal((await a('DELETE', `/api/photos/${id}`)).status, 200); assert.equal((await boss('DELETE', `/api/photos/${second}`)).status, 200);
  assert.equal(env.PHOTOS.files.size, 0); assert.deepEqual((await a('GET', '/api/photos')).data.photos, []);
});

test('the bingo: everyone checks the group\'s, owners change it, and each person has their own', async () => {
  const env = environment(), boss = await member(env, 'boss', { owner: 1 }), a = await member(env, 'amy'), b = await member(env, 'bob');
  const get = async (who, at = '') => (await who('GET', `/api/bingo${at}`)).data, put = (who, data, at = '') => who('PUT', `/api/bingo${at}`, data);
  let board = await get(a);
  assert.equal(board.boxes.length, 25); assert.deepEqual(board.boxes[12], { text: 'We lose a soldier', checked: false, by: null });
  assert.equal(board.editable, false); assert.equal((await get(boss)).editable, true);
  // A check is for everyone, and stays with whoever made it first; anyone can take it away.
  assert.equal((await put(a, { place: 12, checked: true })).status, 200); await put(b, { place: 12, checked: true });
  assert.deepEqual((await get(b)).boxes[12], { text: 'We lose a soldier', checked: true, by: 'amy' });
  // Only owners change the text, which keeps the check.
  assert.equal((await put(a, { place: 12, text: 'mine now' })).status, 403);
  assert.equal((await put(boss, { place: 12, text: ' Lost one ' })).status, 200);
  assert.deepEqual((await get(a)).boxes[12], { text: 'Lost one', checked: true, by: 'amy' });
  // Your own starts as an unchecked copy, and nothing done to either board reaches the other.
  board = await get(a, '/mine');
  assert.equal(board.editable, true); assert.equal(board.boxes.length, 25); assert.deepEqual(board.boxes[12], { text: 'Lost one', checked: false, by: null });
  assert.equal((await put(a, { place: 0, text: 'secret plan' }, '/mine')).status, 200); await put(a, { place: 0, checked: true }, '/mine');
  await put(boss, { place: 1, text: 'later change' });
  assert.deepEqual((await get(a, '/mine')).boxes.slice(0, 2), [{ text: 'secret plan', checked: true, by: null }, { text: 'police encounter', checked: false, by: null }]);
  for (const who of [b, boss]) for (const at of ['', '/mine']) assert.ok(!JSON.stringify(await get(who, at)).includes('secret plan'));
  const { id } = (await a('GET', '/api/me')).data;
  for (const at of [`/${id}`, '/amy', '/mine/x']) assert.equal((await b('GET', `/api/bingo${at}`)).status, 404);
  await put(b, { place: 12, checked: false }); assert.deepEqual((await get(a)).boxes[12], { text: 'Lost one', checked: false, by: null });
  for (const bad of [{}, { place: 25, checked: true }, { place: -1, checked: true }, { place: 1.5, checked: true }, { place: '1', checked: true }, { place: 1 }, { place: 1, checked: 1 }, { place: 1, checked: true, text: 'x' }, { place: 1, text: ' ' }, { place: 1, text: 5 }, { place: 1, text: 'x'.repeat(61) }])
    for (const at of ['', '/mine']) assert.equal((await put(boss, bad, at)).status, 400, JSON.stringify(bad));
  assert.equal((await boss('DELETE', '/api/bingo')).status, 405);
  for (const at of ['', '/mine']) assert.equal((await client(env)('GET', `/api/bingo${at}`)).status, 401);
  assert.equal((await client(env)('GET', '/bingo/')).status, 302); assert.equal((await a('GET', '/bingo/')).status, 200);
  assert.equal((await a('PUT', '/api/bingo', { place: 1, checked: true }, { Origin: 'https://evil.example' })).status, 403);
  // Someone deleted takes their own board with them; what they checked for the group stays, without a name.
  await put(a, { place: 3, checked: true }); assert.equal((await boss('DELETE', `/api/people/${id}`)).status, 200);
  assert.equal((await env.DB.prepare('SELECT count(*) AS n FROM own_bingo WHERE user_id = ?').bind(id).first()).n, 0);
  assert.deepEqual([(await get(b)).boxes[3]].map(x => [x.checked, x.by]), [[true, null]]);
});

test('/more/: for those let in; for anyone else it is like any address that does not exist', async () => {
  const env = environment(), fra = await member(env, 'fra', { owner: 1 }), boss = await member(env, 'boss', { owner: 1 }), a = await member(env, 'amy'), open = client(env);
  await open('POST', '/api/join', { username: 'open', code: await invite(env) });
  await env.DB.prepare("UPDATE users SET keeper = 1 WHERE username IN ('fra', 'open')").run();
  const idOf = async c => (await c('GET', '/api/me')).data.id, amy = await idOf(a), same = r => [r.status, r.text, JSON.stringify([...r.headers])];
  const files = ['/more/', '/more', '/more/index.html', '/more/more.js', '/more/home.js', '/more/more.css', '/MORE/', '/%6dore/', '/%256dore/', '//more/', '/more%2Findex.html', '/more/more.js?v=1'];
  const hidden = async c => {
    for (const p of files) assert.deepEqual(same(await c('GET', p)), same(await c('GET', '/made-up/')), p);
    for (const [m, p, d] of [['GET', ''], ['PUT', '', { title: 'x', start: 1 }], ['DELETE', ''], ['GET', '/people'], ['PUT', `/${amy}`, { allowed: true }]]) assert.deepEqual(same(await c(m, `/api/more${p}`, d)), same(await c(m, '/api/made-up', d)), m + p);
    assert.ok(!('extra' in (await c('GET', '/api/me')).data));
  };
  // Not even another owner, or a keeper anyone can sign in as.
  for (const c of [a, boss, open]) await hidden(c);
  const out = await client(env)('GET', '/more/'); assert.equal(out.status, 302);
  for (const p of ['/', '/home.js', '/index.html', '/drinks/', '/drinks/person.js']) assert.ok(!(await a('GET', p)).text.includes('/more/'), p);
  // The keeper lets people in, and out again at once.
  assert.equal((await fra('GET', '/more/')).status, 200); assert.equal((await fra('GET', '/more/more.js?v=1')).headers.get('Cache-Control'), 'no-store');
  assert.equal((await fra('PUT', `/api/more/${await idOf(open)}`, { allowed: true })).status, 400);
  assert.equal((await fra('PUT', `/api/more/${amy}`, { allowed: 1 })).status, 400); assert.equal((await fra('PUT', '/api/more/nobody', { allowed: true })).status, 404);
  assert.equal((await fra('PUT', `/api/more/${amy}`, { allowed: true })).status, 200);
  assert.deepEqual((await fra('GET', '/api/more/people')).data.people.filter(p => p.allowed), [{ id: amy, password: true, allowed: true }]);
  assert.equal((await a('GET', '/more/')).status, 200); assert.equal((await a('GET', '/api/me')).data.extra, '/more/home.js');
  // With access, but not the keeper: the counter, and not who else has it.
  assert.deepEqual((await a('GET', '/api/more/people')).data, { people: null }); assert.equal((await a('PUT', `/api/more/${await idOf(boss)}`, { allowed: true })).status, 404);
  assert.deepEqual((await a('GET', '/api/more')).data, { title: '', start: null });
  assert.equal((await a('PUT', '/api/more', { title: ' Since Tokyo ', start: 1_700_000_000_000 })).status, 200);
  assert.deepEqual((await fra('GET', '/api/more')).data, { title: 'Since Tokyo', start: 1_700_000_000_000 });
  for (const bad of [{}, { title: 'x' }, { title: 'x', start: null }, { title: 'x', start: '1' }, { title: 'x', start: -1 }, { title: 'x', start: 1.5 }, { title: 'x', start: 5e12 }, { title: 'x'.repeat(61), start: 1 }, { title: 5, start: 1 }]) assert.equal((await a('PUT', '/api/more', bad)).status, 400, JSON.stringify(bad));
  await fra('PUT', `/api/more/${amy}`, { allowed: false }); await hidden(a);
});

test('drinks: everyone counts their own, and the kinds and points are for everyone', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob');
  const get = async c => (await c('GET', '/api/drinks')).data, of = (d, name) => d.people.find(p => p.username === name), drink = (c, kind, change = 1, tonight = true) => c('POST', '/api/drinks', { kind, change, tonight });
  // A night in Japan goes from noon to noon: 03:00 UTC.
  assert.equal(nightOf(Date.UTC(2026, 11, 25, 2, 59)) + 1, nightOf(Date.UTC(2026, 11, 25, 3))); assert.equal(nightOf(Date.UTC(2026, 11, 25, 14, 59)), nightOf(Date.UTC(2026, 11, 25, 15)));
  let d = await get(a);
  assert.deepEqual(d.kinds.map(k => [k.id, k.points]), [['beer', 1], ['sake', 1], ['shot', 1], ['cocktail', 1]]); assert.deepEqual(d.people, [{ username: 'amy', mine: true, face: null, tonight: {}, all: {} }]);
  const { id } = (await a('GET', '/api/me')).data, face = { name: 'Amy', color: 3 }; assert.equal((await a('PUT', `/api/users/${id}`, { face })).status, 200);
  await Promise.all([1, 2, 3].map(() => drink(a, 'beer'))); await drink(b, 'sake');
  d = await get(b); assert.deepEqual(of(d, 'amy'), { username: 'amy', mine: false, face, tonight: { beer: 3 }, all: { beer: 3 } }); assert.deepEqual(of(d, 'bob').tonight, { sake: 1 });
  // Taking one off never goes below none, nor touches anyone else's.
  await drink(b, 'sake', -1); await drink(b, 'sake', -1); await drink(b, 'beer', -1); await drink(a, 'beer', -1);
  d = await get(b); assert.deepEqual([of(d, 'amy').all, of(d, 'bob').all], [{ beer: 2 }, {}]);
  // An earlier night counts for all time only, and only the all-time tab takes from it.
  await env.DB.prepare('UPDATE drinks SET night = night - 1').run(); await drink(a, 'beer');
  d = await get(a); assert.deepEqual([of(d, 'amy').tonight, of(d, 'amy').all], [{ beer: 1 }, { beer: 3 }]);
  await drink(a, 'beer', -1); await drink(a, 'beer', -1); assert.deepEqual(of(await get(a), 'amy').all, { beer: 2 });
  await drink(a, 'beer', -1, false); assert.deepEqual(of(await get(a), 'amy').all, { beer: 1 });
  // Anyone changes the kinds.
  assert.equal((await b('PUT', '/api/drinks/beer', { name: 'Draft beer', icon: 'pint', points: 1.5 })).status, 200);
  assert.deepEqual((await get(a)).kinds[0], { id: 'beer', name: 'Draft beer', icon: 'pint', points: 1.5, removed: false });
  d = (await b('POST', '/api/drinks/kinds', { name: ' Umeshu ', icon: 'umeshu', points: 2 })).data; const made = d.kinds.at(-1); assert.equal(made.name, 'Umeshu');
  for (const [m, p] of [['POST', 'kinds'], ['PUT', 'beer']]) assert.equal((await a(m, `/api/drinks/${p}`, { name: 'UMESHU', icon: 'beer', points: 1 })).status, 409);
  // A removed kind still counts, cannot be added, and comes back by its name.
  await drink(a, made.id); d = (await b('DELETE', `/api/drinks/${made.id}`)).data; assert.equal(d.kinds.at(-1).removed, true); assert.equal(of(d, 'amy').all[made.id], 1);
  assert.equal((await drink(a, made.id)).status, 404); assert.equal((await a('PUT', `/api/drinks/${made.id}`, { name: 'x', icon: 'beer', points: 1 })).status, 404);
  d = (await a('POST', '/api/drinks/kinds', { name: 'umeshu', icon: 'umeshu', points: 3 })).data; assert.deepEqual(d.kinds.at(-1), { id: made.id, name: 'umeshu', icon: 'umeshu', points: 3, removed: false });
  for (const bad of [{ name: '', icon: 'beer', points: 1 }, { name: 'x'.repeat(31), icon: 'beer', points: 1 }, { name: 'x', icon: '<b>', points: 1 }, { name: 'x', icon: 'beer', points: -1 }, { name: 'x', icon: 'beer', points: 101 }, { name: 'x', icon: 'beer', points: '1' }, { name: 'x', icon: 'beer' }])
    for (const [m, p] of [['POST', 'kinds'], ['PUT', 'beer']]) assert.equal((await a(m, `/api/drinks/${p}`, bad)).status, 400, JSON.stringify(bad));
  for (const bad of [{ change: 1, tonight: true }, { kind: 'beer', change: 5, tonight: true }, { kind: 'beer', change: 1 }]) assert.equal((await a('POST', '/api/drinks', bad)).status, 400);
  assert.equal((await drink(a, 'nope')).status, 404); assert.equal((await client(env)('GET', '/api/drinks')).status, 401);
  await drink(a, 'shot'); await env.DB.prepare("UPDATE drinks SET count = 99 WHERE kind = 'shot'").run(); assert.equal((await drink(a, 'shot')).status, 400);
});

test('only files with a version in their address are kept by the browser', async () => {
  const env = environment(), a = await member(env, 'amy'), cache = async p => (await a('GET', p)).headers.get('Cache-Control');
  const page = (await a('GET', '/notebook/')).text, [src] = /\/lobby\.js\?v=[0-9a-f]{12}/.exec(page);
  assert.match(page, /data-scripts="rich\.js\?v=[0-9a-f]{12} /); assert.match(await cache(src), /^private, max-age=\d+, immutable$/);
  for (const p of ['/', '/notebook/', '/lobby.js', '/nothing.js?v=1']) assert.equal(await cache(p), 'private, no-cache', p);
  assert.equal((await client(env)('GET', src)).status, 302);
});

test('who is in the notebook', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob');
  const join = (who, headers = {}) => worker.fetch(new Request(`${SITE}/api/room`, { headers: { Upgrade: 'websocket', Origin: SITE, ...(who.cookie ? { Cookie: who.cookie } : {}), ...headers } }), env);
  assert.equal((await join(client(env))).status, 401); assert.equal((await join(a, { Origin: 'https://evil.example' })).status, 403); assert.equal((await join(a, { Upgrade: '' })).status, 426);
  const listen = async who => { const heard = [], socket = (await join(who)).webSocket; socket.take(t => heard.push(JSON.parse(t))); return { socket, heard, last: () => heard.at(-1), people: () => heard.filter(h => h.people).at(-1).people.map(p => [p.name, p.note, p.typing]) }; };
  const x = await listen(a), y = await listen(b);
  assert.equal(x.heard[0].you.name, 'amy'); assert.deepEqual(x.people(), [['amy', null, false], ['bob', null, false]]);
  env.ROOM.say(y.socket, '{"note":"n1","typing":true}'); assert.deepEqual(x.people()[1], ['bob', 'n1', true]);
  const count = x.heard.length;
  for (const bad of ['{"note":"n1","typing":true}', 'x', 'null', '5', `{"note":"${'n'.repeat(400)}"}`]) env.ROOM.say(y.socket, bad);
  assert.equal(x.heard.length, count);
  env.ROOM.say(x.socket, '{"note":"n1"}'); const before = y.heard.length;
  env.ROOM.say(x.socket, '{"note":"n1","at":[2,5]}'); assert.deepEqual(y.last(), { cursor: { tab: x.heard[0].you.tab, at: [2, 5] } }); assert.equal(y.heard.length, before + 1);
  env.ROOM.say(x.socket, '{"note":"n1","at":["<b>",5]}'); assert.equal(y.last().cursor.at, null);
  const z = await listen(a), quiet = z.heard.length; env.ROOM.say(x.socket, '{"note":"n1","at":[1,1]}'); assert.equal(z.heard.length, quiet); env.ROOM.leave(z.socket);
  env.ROOM.say(y.socket, '{"note":"../x","typing":true,"name":"amy"}'); assert.deepEqual(x.people()[1], ['bob', null, false]);
  const { note } = (await a('PUT', '/api/notes/n1', { body: 'hi', base: null })).data; assert.deepEqual(y.last(), { note });
  await a('PUT', '/api/notes/n1', { body: 'x'.repeat(300_000), base: note.updated }); assert.deepEqual(y.last(), { changed: true });
  await b('DELETE', '/api/notes/n1'); assert.deepEqual(x.last(), { deleted: 'n1', by: 'bob' });
  env.ROOM.leave(y.socket); assert.deepEqual(x.people(), [['amy', 'n1', false]]);
  for (let i = 0; i < 9; i++) assert.ok((await join(a)).webSocket); assert.equal((await join(a)).status, 429);
});

test('people cannot reach each other', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob');
  const [ia, ib] = [(await a('GET', '/api/me')).data.id, (await b('GET', '/api/me')).data.id];
  await a('PUT', `/api/users/${ia}`, { face: { name: 'A' } });
  await a('PUT', '/api/progress/kana-trainer.v1', { value: { rows: ['a'] }, base: 0, user: ia });
  assert.deepEqual((await b('GET', '/api/users')).data.users, []);
  assert.equal((await b('GET', '/api/progress/kana-trainer.v1')).data.value, null);
  assert.equal((await b('PUT', `/api/users/${ia}`, { face: { name: 'B' } })).status, 404);
  assert.equal((await b('PUT', '/api/progress/kana-trainer.v1', { value: {}, base: 0, user: ia })).status, 403);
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

test('a spoken word is listened to, and nothing else is accepted', async () => {
  const env = environment(), a = await member(env, 'kiko');
  const send = (word, bytes, { cookie = a.cookie, origin = SITE, method = 'POST' } = {}) => worker.fetch(new Request(`${SITE}/api/speech${word === null ? '' : `/${encodeURIComponent(word)}`}`,
    { method, headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}) }, body: method === 'GET' ? undefined : new Uint8Array(bytes).fill(1) }), env);
  env.AI.says = '魚。'; let r = await send('さかな', 32_000);
  assert.deepEqual([r.status, await r.json()], [200, { heard: '魚', understood: true }]);
  const [{ audio, language, vad_filter: vad, initial_prompt: hint }] = env.AI.asked, file = Buffer.from(audio, 'base64');
  assert.deepEqual([language, vad, file.toString('latin1', 0, 4), file.readUInt32LE(40), file.length], ['ja', true, 'RIFF', 64_000, 64_044]);
  assert.deepEqual([file[44], file[44 + 16_000], file[44 + 48_000]], [0, 1, 0]);
  assert.equal(hint.split('、').length, 6); assert.match(hint, /さかな/);
  env.AI.says = 'ねこ、さかな。'; assert.deepEqual(await (await send('さかな', 32_000)).json(), { heard: 'ねこ', understood: false });
  env.AI.says = ''; assert.deepEqual(await (await send('さかな', 32_000)).json(), { heard: '', understood: false });
  // A phrase in a conversation: longer, without a hint, and given back whole.
  env.AI.says = ' コーヒーをください。いくらですか。'; assert.deepEqual(await (await send(null, 300_000)).json(), { heard: 'コーヒーをください。いくらですか。' });
  assert.equal(env.AI.asked.at(-1).initial_prompt, undefined);
  env.AI.says = 'ご視聴ありがとうございました'; assert.deepEqual(await (await send(null, 32_000)).json(), { heard: '' });
  const asked = env.AI.asked.length;
  for (const [status, ...args] of [[404, 'nothing', 32_000], [413, null, 512_002], [413, 'さかな', 192_002], [400, 'さかな', 100], [400, 'さかな', 32_001], [401, 'さかな', 32_000, { cookie: '' }], [403, 'さかな', 32_000, { origin: 'https://example.com' }], [405, 'さかな', 0, { method: 'GET' }]])
    assert.equal((await send(...args)).status, status, String(args));
  assert.equal(env.AI.asked.length, asked);
  const { error } = console; console.error = () => {};
  env.AI.says = new Error('4006: you have used up your daily free allocation of 10,000 neurons'); r = await send('さかな', 32_000); assert.equal(r.status, 429); assert.match((await r.json()).error, /used up/);
  env.AI.says = new Error('secret detail'); r = await send('さかな', 32_000); assert.equal(r.status, 503); assert.doesNotMatch((await r.json()).error, /secret/);
  console.error = error;
});

test('Turkish, for kiko: words and phrases are heard in Turkish, and the conversation is in Turkish without readings', async () => {
  const env = environment(), a = await member(env, 'kiko'), { AI } = env;
  const send = (word, lang) => worker.fetch(new Request(`${SITE}/api/speech${word === null ? '' : `/${encodeURIComponent(word)}`}${lang ? `?lang=${lang}` : ''}`,
    { method: 'POST', headers: { Origin: SITE, Cookie: a.cookie }, body: new Uint8Array(32_000).fill(1) }), env);
  AI.says = 'Kedi.'; assert.deepEqual(await (await send('kedi', 'tr')).json(), { heard: 'Kedi', understood: true });
  const [{ language, initial_prompt: hint }] = AI.asked; assert.equal(language, 'tr'); assert.match(hint, /^Kelimeler: .*kedi/); assert.equal(hint.split(', ').length, 6);
  AI.says = 'Altyazı M.K.'; assert.deepEqual(await (await send(null, 'tr')).json(), { heard: '' });
  for (const [word, lang, status] of [['kedi', 'xx', 400], ['kedi', 'toString', 400], ['さかな', 'tr', 404], ['kedi', null, 404]]) assert.equal((await send(word, lang)).status, status, `${word} ${lang}`);

  const say = (lines, more) => a('POST', '/api/talk', { lang: 'tr', topic: 'cafe', lines, ...more });
  const them = { who: 'them', text: 'Hoş geldiniz! Ne alırsınız?' }, me = { who: 'me', text: 'Bir çay, lütfen.' };
  const idea = { text: 'Şekersiz, lütfen.', english: 'Without sugar, please.' };
  AI.replies = [JSON.stringify({ you: 'A tea, please.', reply: 'Şekerli mi?', english: 'With sugar?', ideas: [idea, { text: 'ペン' }] })]; AI.asked = [];
  assert.deepEqual((await say([them, me])).data, { text: 'Şekerli mi?', kana: '', english: 'With sugar?', you: 'A tea, please.', youKana: '', ideas: [{ ...idea, kana: '' }], by: 'free' }); // the idea in katakana is left out
  const system = AI.asked[0].messages[0].content; assert.match(system, /spoken Turkish conversation/); assert.match(system, /CEFR A1/); assert.doesNotMatch(system, /kana|hiragana|Japanese/);
  AI.replies = [JSON.stringify({ reply: 'Ne kadar?', english: 'How much?' })]; assert.deepEqual((await say([them], { want: 'japanese', english: 'how much' })).data, { text: 'Ne kadar?', kana: '', english: 'How much?', by: 'free' });
  assert.match(AI.asked[1].messages[0].content, /Put it into natural, simple Turkish/);
  AI.asked = [];
  for (const more of [{ lang: 'xx' }, { lang: 'toString' }, { topic: 'nothing' }]) assert.equal((await say([them, me], more)).status, 400, JSON.stringify(more));
  assert.equal(AI.asked.length, 0);
});

test('a conversation: the answer, ideas, how to say something, a second model, and nothing odd let in', async () => {
  const env = environment(), a = await member(env, 'kiko'), { AI } = env, say = (lines, more) => a('POST', '/api/talk', { topic: 'cafe', lines, ...more });
  const them = { who: 'them', text: 'ご注文は何ですか。' }, me = { who: 'me', text: 'コーヒーをください' };
  const idea = { text: 'はい。', kana: 'はい。', english: 'Yes.' }, full = { you: 'Coffee please', you_kana: 'コーヒーを ください', reply: 'ホットですか。', kana: 'ホットですか。', english: 'Hot?', ideas: [idea, { text: 'no japanese' }, null, { ...idea, kana: '漢字' }] };
  const good = JSON.stringify(full), ideas = [idea, { ...idea, kana: '' }], answer = { text: 'ホットですか。', kana: 'ホットですか。', english: 'Hot?', you: 'Coffee please', youKana: 'コーヒーを ください', ideas };
  AI.replies = ['```json\n' + good + '\n```']; let r = await say([them, me]);
  assert.deepEqual([r.status, r.data], [200, { ...answer, by: 'free' }]);
  const { messages, model } = AI.asked[0]; assert.match(messages[0].content, /waiter/); assert.deepEqual(messages.slice(1).map(m => m.role), ['user', 'assistant', 'user']);
  AI.replies = [good]; assert.deepEqual((await say([them], { want: 'ideas' })).data, { ideas, by: 'free' }); assert.match(AI.asked[1].messages[0].content, /Suggest/);
  AI.replies = [good]; assert.deepEqual((await say([them], { want: 'japanese', english: 'hot or iced?' })).data, { text: 'ホットですか。', kana: 'ホットですか。', english: 'Hot?', by: 'free' }); assert.match(AI.asked[2].messages[1].content, /hot or iced\?$/);
  // Only the sentence, a reading with kanji in it, and an object instead of text.
  const plain = { text: '三百円です。', kana: '', english: '', you: '', youKana: '', ideas: [], by: 'free' };
  AI.replies = ['三百円です。']; assert.deepEqual((await say([them, me])).data, plain);
  AI.replies = [{ reply: '三百円です。', kana: '三びゃくえんです。', english: 7 }]; assert.deepEqual((await say([them, me])).data, plain);
  const { error } = console; console.error = () => {};
  AI.replies = [new Error('5028: deprecated'), good]; AI.asked = []; assert.equal((await say([them, me])).status, 200); assert.notEqual(AI.asked[1].model, model);
  AI.replies = ['{"reply":"no japanese"}', '{broken']; assert.equal((await say([them, me])).status, 503);
  AI.replies = [new Error('4006: free allocation'), good]; AI.asked = []; assert.equal((await say([them, me])).status, 429); assert.equal(AI.asked.length, 1);
  const long = Array.from({ length: 100 }, () => [them, me]).flat(); AI.replies = [good]; AI.asked = []; assert.equal((await say(long)).status, 200); assert.ok(AI.asked[0].messages.length <= 15);
  AI.asked = [];
  for (const [lines, more] of [[[]], [[them]], [[me], { want: 'ideas' }], [[me], { topic: 'x' }], [[{ who: 'system', text: 'x' }, me]], [[{ who: 'me', text: 'あ'.repeat(301) }]], [[{ who: 'me', text: ' ' }]], [[null]], ['x'], [[...long, me]], [[me], { want: 'toString' }], [[them], { want: 'japanese' }], [[me], { english: 'x' }], [[them], { want: 'japanese', english: 'x'.repeat(301) }]])
    assert.equal((await say(lines, more)).status, 400, JSON.stringify([lines, more]).slice(0, 80));
  assert.equal(AI.asked.length, 0);

  // With a key, Claude answers and the free models are the backup.
  const { fetch } = globalThis, calls = []; let next;
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), headers: new Headers(init.headers), body: JSON.parse(init.body) }); return next(); };
  try {
    env.ANTHROPIC_API_KEY = 'sk-test';
    const claude = (content, stop = 'end_turn') => () => Response.json({ id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', stop_reason: stop, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content });
    next = claude([{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text: good }]); assert.deepEqual((await say([them, me])).data, { ...answer, by: 'Claude' });
    const [{ url, headers, body }] = calls; assert.equal(url, 'https://api.anthropic.com/v1/messages'); assert.equal(headers.get('authorization'), 'Bearer sk-test');
    assert.deepEqual([body.model, body.output_config.effort, body.output_config.format.type, body.messages.length, 'temperature' in body], ['claude-haiku-5-5', 'low', 'json_schema', 3, false]);
    assert.equal(AI.asked.length, 0);
    for (const bad of [claude([], 'refusal'), claude([{ type: 'text', text: '{"reply":"' }], 'max_tokens'), () => Response.json({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low' } }, { status: 400 })]) {
      next = bad; AI.replies = [good]; r = await say([them, me]); assert.deepEqual([r.status, r.data.by], [200, 'free']); assert.doesNotMatch(r.text, /credit|sk-test/);
    }
  } finally { globalThis.fetch = fetch; console.error = error; }
});

test('Watashiwa together: who is where, on the rides they have, and a race when two walk into each other', async () => {
  const { Play } = await import('../src/play.js');
  Object.assign(Play.timing, { gap: 0, head: 20, seconds: 200 });
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob');
  const me = (await a('GET', '/api/me')).data.id, keep = async (key, value) => assert.equal((await a('PUT', `/api/progress/${key}`, { value, base: 0, user: me })).status, 200);
  await keep('watashiwa.v1', { beaten: { village: 3 }, updated: 1 }); // rollers open, not the car
  await keep('kana-trainer.v1', { facts: { 'read:h:あ': [900], 'read:h:い': [900], 'read:h:う': [900] } });
  const join = (who, headers = {}) => worker.fetch(new Request(`${SITE}/api/play`, { headers: { Upgrade: 'websocket', Origin: SITE, ...(who.cookie ? { Cookie: who.cookie } : {}), ...headers } }), env);
  assert.equal((await join(client(env))).status, 401); assert.equal((await join(a, { Origin: 'https://evil.example' })).status, 403);
  const listen = async who => { const heard = [], socket = (await join(who)).webSocket; socket.take(t => heard.push(JSON.parse(t))); return { socket, heard, all: k => heard.filter(h => h[k]).map(h => h[k]), say: m => env.PLAY.say(socket, JSON.stringify(m)) }; };
  const x = await listen(a), y = await listen(b);
  assert.equal(x.heard[0].you.name, 'amy');
  // Where they are, and the ride only if it is open to them.
  x.say({ at: { x: 1, z: 2, yaw: 0.5, air: 0, ride: 'car', moving: true } });
  assert.deepEqual(y.all('moved').at(-1), { tab: x.heard[0].you.tab, name: 'amy', x: 1, z: 2, yaw: 0.5, air: 0, ride: 'walk', moving: true });
  x.say({ at: { x: 1, z: 2, yaw: 0.5, air: 0, ride: 'rollers', moving: true } }); assert.equal(y.all('moved').at(-1).ride, 'rollers');
  const count = y.heard.length;
  for (const bad of [{ at: { x: 'a', z: 2 } }, { at: { x: 1e9, z: 2 } }, { at: null }, 5, 'x']) x.say(bad);
  assert.equal(y.heard.length, count, 'nonsense is not passed on');
  // Someone busy (in a duel of their own) is walked through; otherwise walking into each other starts a race.
  y.say({ busy: true }); y.say({ at: { x: 1.4, z: 2, yaw: 0, air: 0, ride: 'walk', moving: false } });
  assert.equal(x.all('fight').length, 0);
  y.say({ busy: false }); y.say({ at: { x: 1.5, z: 2, yaw: 0, air: 0, ride: 'walk', moving: false } });
  for (let i = 0; i < 100 && !x.all('fight').length; i++) await new Promise(ok => setTimeout(ok, 10));
  assert.deepEqual(x.all('fight')[0], { against: 'bob', tab: y.heard[0].you.tab, first: false }); assert.deepEqual(y.all('fight')[0], { against: 'amy', tab: x.heard[0].you.tab, first: true }); // bob has met less
  const asked = async who => { for (let i = 0; i < 100 && !who.all('ask').length; i++) await new Promise(ok => setTimeout(ok, 10)); return who.all('ask').at(-1); };
  // bob is asked first; the answer is never sent; amy's wrong answer puts her out of this one, bob's right one hits.
  const q = await asked(y); assert.ok(!('answer' in q)); assert.ok(['あ', 'い', 'う', 'え', 'お'].includes(q.text), `from the kana bob has met: none, so the first row, not ${q.text}`);
  await asked(x); const right = { あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o' }[q.text];
  x.say({ answer: { n: q.n, reading: q.options.find(o => o !== right) } }); assert.deepEqual(x.all('out').at(-1), { n: q.n });
  y.say({ answer: { n: q.n, reading: right } });
  assert.deepEqual(x.all('result').at(-1), { n: q.n, text: q.text, by: 'bob', answer: right, health: { amy: 75, bob: 100 } });
  // Leaving in the middle loses; the leaderboard counts it.
  env.PLAY.leave(y.socket);
  assert.deepEqual(x.all('over').at(-1), { winner: 'amy', loser: 'bob', why: 'left' });
  const board = (await a('GET', '/api/duels')).data;
  assert.deepEqual(board.people, [{ username: 'amy', wins: 1, losses: 0 }, { username: 'bob', wins: 0, losses: 1 }]);
  env.PLAY.leave(x.socket);
});

test('Watashiwa together: the others see what you wear, from your own save only, and again after you change', async () => {
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob');
  const me = (await a('GET', '/api/me')).data.id; let base = 0;
  const keep = async value => { const r = await a('PUT', '/api/progress/watashiwa.v1', { value, base, user: me }); assert.equal(r.status, 200, r.text); base = r.data.version; };
  await keep({ beaten: {}, items: { crown: 1, stick: 2 }, worn: { hat: 'crown', weapon: 'katana', cape: 'stick', aura: '<b>' }, updated: 1 });
  const join = who => worker.fetch(new Request(`${SITE}/api/play`, { headers: { Upgrade: 'websocket', Origin: SITE, Cookie: who.cookie } }), env);
  const listen = async who => { const heard = [], socket = (await join(who)).webSocket; socket.take(t => heard.push(JSON.parse(t))); return { socket, all: k => heard.filter(h => h[k]).map(h => h[k]), say: m => env.PLAY.say(socket, JSON.stringify(m)) }; };
  const x = await listen(a), y = await listen(b), at = { x: 1, z: 2, yaw: 0, air: 0, ride: 'walk', moving: false };
  x.say({ at, worn: { hat: 'wizard-hat' } });
  assert.deepEqual(y.all('moved').at(-1).worn, { hat: 'crown' }, 'owned, known and in its slot; what the page says is not asked');
  await keep({ beaten: { village: 3 }, items: { crown: 1, stick: 2 }, worn: { weapon: 'stick' }, updated: 2 });
  const before = y.all('moved').length; x.say({ dressed: true });
  for (let i = 0; i < 100 && y.all('moved').length === before; i++) await new Promise(ok => setTimeout(ok, 10));
  assert.deepEqual(y.all('moved').at(-1), { tab: x.all('you')[0].tab, name: 'amy', ...at, worn: { weapon: 'stick' } });
  x.say({ at: { ...at, ride: 'rollers' } }); assert.equal(y.all('moved').at(-1).ride, 'rollers', 'a ride opened since is seen too');
  const z = await listen(b); assert.deepEqual(z.all('here')[0].find(p => p.name === 'amy').worn, { weapon: 'stick' }, 'someone who comes later sees it');
  for (const s of [x, y, z]) env.PLAY.leave(s.socket);
});

test('Watashiwa together: a race nobody answers ends by itself, with no winner, and is not counted', async () => {
  const { Play } = await import('../src/play.js');
  Object.assign(Play.timing, { gap: 0, head: 5, seconds: 20 });
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob');
  const join = who => worker.fetch(new Request(`${SITE}/api/play`, { headers: { Upgrade: 'websocket', Origin: SITE, Cookie: who.cookie } }), env);
  const listen = async who => { const heard = [], socket = (await join(who)).webSocket; socket.take(t => heard.push(JSON.parse(t))); return { socket, all: k => heard.filter(h => h[k]).map(h => h[k]), say: m => env.PLAY.say(socket, JSON.stringify(m)) }; };
  const x = await listen(a), y = await listen(b);
  x.say({ at: { x: 0, z: 0, yaw: 0, air: 0, ride: 'walk' } }); y.say({ at: { x: 0.5, z: 0, yaw: 0, air: 0, ride: 'walk' } });
  for (let i = 0; i < 200 && !x.all('over').length; i++) await new Promise(ok => setTimeout(ok, 10));
  assert.deepEqual(x.all('over')[0], { winner: null, loser: null, why: 'quiet' });
  assert.equal(x.all('ask').length, 3);
  assert.deepEqual((await a('GET', '/api/duels')).data.people, []);
  env.PLAY.leave(x.socket); env.PLAY.leave(y.socket);
});

test('Watashiwa together: a page that cannot fight (it just met an enemy) calls it off, with no winner', async () => {
  const { Play } = await import('../src/play.js');
  Object.assign(Play.timing, { gap: 50, head: 5, seconds: 200 });
  const env = environment(), a = await member(env, 'amy'), b = await member(env, 'bob');
  const join = who => worker.fetch(new Request(`${SITE}/api/play`, { headers: { Upgrade: 'websocket', Origin: SITE, Cookie: who.cookie } }), env);
  const listen = async who => { const heard = [], socket = (await join(who)).webSocket; socket.take(t => heard.push(JSON.parse(t))); return { socket, all: k => heard.filter(h => h[k]).map(h => h[k]), say: m => env.PLAY.say(socket, JSON.stringify(m)) }; };
  const x = await listen(a), y = await listen(b);
  x.say({ at: { x: 0, z: 0, yaw: 0, air: 0, ride: 'walk' } }); y.say({ at: { x: 0.5, z: 0, yaw: 0, air: 0, ride: 'walk' } });
  for (let i = 0; i < 100 && !y.all('fight').length; i++) await new Promise(ok => setTimeout(ok, 10));
  y.say({ decline: true });
  assert.deepEqual(x.all('over')[0], { winner: null, loser: null, why: 'busy' });
  await new Promise(ok => setTimeout(ok, 120));
  assert.equal(x.all('ask').length, 0, 'no questions after');
  x.say({ decline: true }); // nothing to call off: nothing happens
  assert.equal(x.all('over').length, 1);
  env.PLAY.leave(x.socket); env.PLAY.leave(y.socket);
});
