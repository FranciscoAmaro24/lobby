/** Requests: who may ask, what the job on GitHub is told, and what may go online by itself. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../src/worker.js';
import { A_DAY, LOST } from '../src/requests.js';
import { free, judge } from '../../.github/requests/rules.mjs';
import { environment, invite } from './local.mjs';

const SITE = 'https://kiko-lobby.dev', KEY = 'a'.repeat(64), SHA = 'c'.repeat(40);
async function person(env, username, { owner = 0, key = KEY } = {}) {
  let cookie = '';
  const call = async (method, path, data) => {
    const r = await worker.fetch(new Request(SITE + path, { method, headers: { Origin: SITE, Cookie: cookie, 'CF-Connecting-IP': '1.2.3.4' }, body: data && JSON.stringify(data) }), env);
    cookie = r.headers.get('Set-Cookie')?.split(';')[0] || cookie; return { status: r.status, data: await r.json() };
  };
  assert.equal((await call('POST', '/api/join', { username, key, code: await invite(env, { owner }) })).status, 200);
  call.id = (await call('GET', '/api/me')).data.id; return call;
}
const job = async (env, data, key = 'sesame') => { const r = await worker.fetch(new Request(`${SITE}/api/builder`, { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: JSON.stringify(data) }), env); return { status: r.status, data: await r.json() }; };
/** A site where requests are on. started: how often the job on GitHub was. */
function site(t) {
  const env = Object.assign(environment(), { GITHUB_TOKEN: 'token', REQUESTS_KEY: 'sesame', REQUESTS_PAID: 'yes' }), calls = [], real = globalThis.fetch;
  globalThis.fetch = async (url, options) => { if (!String(url).startsWith('https://api.github.com/')) return real(url, options); calls.push({ url, options }); return new Response(null, { status: site.github || 204 }); };
  t.after(() => { globalThis.fetch = real; site.github = 0; }); return { env, calls };
}

test('asking takes a password and an owner who lets you', async t => {
  const { env, calls } = site(t), kiko = await person(env, 'kiko', { owner: 1 }), ann = await person(env, 'ann'), ben = await person(env, 'ben', { key: null }), open = await person(env, 'open', { owner: 1, key: null });
  for (const p of [ann, ben, open]) { assert.equal((await p('POST', '/api/requests', { text: 'a hat shop' })).status, 403); assert.equal((await p('GET', '/api/requests')).data.may, false); assert.equal((await p('GET', '/api/requests')).data.people, null); }
  for (const p of [ann, open]) assert.equal((await p('PUT', `/api/requests/${ann.id}`, { allowed: true })).status, 403);
  assert.equal((await kiko('PUT', `/api/requests/${ben.id}`, { allowed: true })).status, 400, 'no password');
  assert.equal((await kiko('PUT', `/api/requests/${ann.id}`, { allowed: true })).data.people.find(p => p.username === 'ann').allowed, true);
  assert.equal(calls.length, 0);
  const r = await ann('POST', '/api/requests', { text: '  a hat shop ' }); assert.equal(r.status, 200); assert.equal(r.data.requests[0].text, 'a hat shop'); assert.equal(r.data.requests[0].state, 'waiting'); assert.equal(r.data.left, A_DAY - 1);
  assert.equal(calls.length, 1); assert.match(calls[0].url, /\/actions\/workflows\/requests\.yml\/dispatches$/); assert.deepEqual(JSON.parse(calls[0].options.body), { ref: 'main' });
  await kiko('PUT', `/api/requests/${ann.id}`, { allowed: false }); assert.equal((await ann('POST', '/api/requests', { text: 'another hat shop' })).status, 403);
  for (const text of ['', 'hm', 7, 'x'.repeat(2001)]) assert.equal((await kiko('POST', '/api/requests', { text })).status, 400);
  delete env.GITHUB_TOKEN; assert.equal((await kiko('POST', '/api/requests', { text: 'a hat shop' })).status, 503); assert.equal((await kiko('GET', '/api/requests')).data.on, false);
});

test('so many a day for everyone together; one that waits can be withdrawn', async t => {
  const { env } = site(t), kiko = await person(env, 'kiko', { owner: 1 }), got = await Promise.all(Array.from({ length: A_DAY + 2 }, (_, i) => kiko('POST', '/api/requests', { text: `thing number ${i}` })));
  assert.deepEqual(got.map(r => r.status).sort(), [...Array(A_DAY).fill(200), 429, 429]);
  const { requests } = (await kiko('GET', '/api/requests')).data; assert.equal((await kiko('DELETE', `/api/requests/${requests[0].id}`)).data.requests.length, A_DAY - 1);
  const { data } = await job(env, { act: 'claim' }); assert.equal((await kiko('DELETE', `/api/requests/${data.request.id}`)).status, 409);
});

test('the job shows its key, takes the oldest, one at a time, and says how it went', async t => {
  const { env } = site(t), kiko = await person(env, 'kiko', { owner: 1 });
  for (const key of ['', 'wrong', 'undefined']) assert.equal((await job(env, { act: 'claim' }, key)).status, 401);
  assert.equal((await job({ ...env, REQUESTS_KEY: undefined }, { act: 'claim' }, 'undefined')).status, 401);
  assert.deepEqual((await job(env, { act: 'claim' })).data, { request: null });
  await kiko('POST', '/api/requests', { text: 'the first' }); await kiko('POST', '/api/requests', { text: 'the second' });
  const { request } = (await job(env, { act: 'claim' })).data; assert.equal(request.text, 'the first'); assert.equal(request.undoes, null);
  assert.deepEqual((await job(env, { act: 'claim' })).data, { request: null }); assert.equal((await job(env, { act: 'left' })).data.waiting, 1);
  const say = (state, more) => job(env, { act: 'report', id: request.id, state, ...more }), look = async id => (await kiko('GET', '/api/requests')).data.requests.find(r => r.id === id);
  for (const state of ['undone', 'waiting', 'x']) assert.equal((await say(state)).status, 400);
  assert.equal((await say('live', { note: 'There is a shop.', pr: 7, sha: SHA })).data.kept, true); assert.equal((await say('failed', { note: 'late' })).data.kept, false);
  const done = await look(request.id); assert.equal(done.state, 'live'); assert.equal(done.note, 'There is a shop.'); assert.match(done.link, /\/pull\/7$/); assert.equal(done.undo, true);
  // Undoing is a request of its own, and when it is live the first one is undone.
  assert.equal((await kiko('POST', `/api/requests/${request.id}`)).status, 200); assert.equal((await kiko('POST', `/api/requests/${request.id}`)).status, 409); assert.equal((await look(request.id)).undo, false);
  const second = (await job(env, { act: 'claim' })).data.request; await job(env, { act: 'report', id: second.id, state: 'failed' });
  const back = (await job(env, { act: 'claim' })).data.request; assert.equal(back.undoes, SHA); await job(env, { act: 'report', id: back.id, state: 'live', sha: 'd'.repeat(40) });
  assert.equal((await look(request.id)).state, 'undone');
});

test('a subscription builds only what its owner asks for; everyone else needs the API key', async t => {
  const { env } = site(t), kiko = await person(env, 'kiko', { owner: 1 }), other = await person(env, 'other', { owner: 1 }), ann = await person(env, 'ann'); await kiko('PUT', `/api/requests/${ann.id}`, { allowed: true });
  Object.assign(env, { REQUESTS_PAID: 'no', SUBSCRIBER: 'kiko' });
  for (const p of [ann, other]) { assert.equal((await p('GET', '/api/requests')).data.covered, false); assert.equal((await p('POST', '/api/requests', { text: 'a hat shop' })).status, 403); }
  assert.equal((await kiko('POST', '/api/requests', { text: 'a hat shop' })).status, 200);
  const first = (await job(env, { act: 'claim' })).data.request; assert.equal(first.subscription, true); await job(env, { act: 'report', id: first.id, state: 'live', sha: SHA });
  assert.equal((await other('POST', `/api/requests/${first.id}`)).status, 200, 'an undo needs no Claude'); await job(env, { act: 'report', id: (await job(env, { act: 'claim' })).data.request.id, state: 'live' });
  env.REQUESTS_PAID = 'yes'; assert.equal((await ann('POST', '/api/requests', { text: 'a hat shop' })).status, 200); assert.equal((await job(env, { act: 'claim' })).data.request.subscription, false);
});

test('a job that went silent is given up, and one that never started is started again', async t => {
  const { env, calls } = site(t), kiko = await person(env, 'kiko', { owner: 1 }), age = ms => env.DB.prepare('UPDATE requests SET updated = updated - ?').bind(ms).run();
  site.github = 500; assert.equal((await kiko('POST', '/api/requests', { text: 'a hat shop' })).data.requests[0].state, 'waiting'); site.github = 0;
  await kiko('GET', '/api/requests'); assert.equal(calls.length, 1); await age(11 * 60_000); await kiko('GET', '/api/requests'); await kiko('GET', '/api/requests'); assert.equal(calls.length, 2);
  await job(env, { act: 'claim' }); await age(LOST + 1); assert.equal((await kiko('GET', '/api/requests')).data.requests[0].state, 'failed');
});

test('what waits says why its job did not start, and tries again soon', async t => {
  const { env, calls } = site(t), kiko = await person(env, 'kiko', { owner: 1 }), note = async () => (await kiko('GET', '/api/requests')).data.requests[0].note, age = () => env.DB.prepare('UPDATE requests SET updated = updated - 60000').run();
  site.github = 403; assert.match((await kiko('POST', '/api/requests', { text: 'a hat shop' })).data.requests[0].note, /403, the GitHub token may not start jobs/);
  site.github = 404; await age(); await note(); assert.match(await note(), /does not reach this repository/); assert.equal(calls.length, 2);
  site.github = 0; await age(); await note(); assert.equal(await note(), ''); await age(); await note(); assert.equal(calls.length, 3, 'started, so it is left alone');
});

test('what may go online by itself, and what waits for an owner', () => {
  for (const p of ['dead-cert/app.js', 'hat-shop/index.html', 'hat-shop/hats/hat.test.js', 'web/src/apps.js', 'web/pages/drinks/drinks.js', 'web/pages/index.html', 'web/tests/browser.mjs', '.gitignore', 'README.md', 'notebook/web/index.html']) assert.equal(free(p), true, p);
  for (const p of ['web/src/auth.js', 'web/src/worker.js', 'web/src/bingo.js', 'web/src/requests.js', 'web/migrations/0018_x.sql', 'web/wrangler.jsonc', 'web/package.json', 'hat-shop/package.json', 'web/scripts/build.mjs', 'web/offline/sw.js', 'web/pages/login/login.js', 'web/pages/lobby.js', 'web/pages/home.js', 'web/pages/requests/requests.js',
    'web/tests/requests.test.mjs', 'notebook/server.py', 'lobby/apps.json', 'CLAUDE.md', 'dead-cert/CLAUDE.md', 'dead-cert/.claude/settings.json', '.claude/settings.json', 'new.js', 'hat-shop/run.sh']) assert.equal(free(p), false, p);
  const f = (path, more = {}) => ({ path, mode: '100644', size: 10, ...more });
  assert.deepEqual(judge([f('dead-cert/app.js')], ['+const a = 1;']), { ask: [] }); assert.deepEqual(judge([f('web/src/auth.js', { mode: '000000' })], []).ask, ['web/src/auth.js']);
  for (const line of ["+fetch('/api/requests')", '+fetch(`/api/people/${id}`)', "+import { env } from 'cloudflare:workers'"]) assert.equal(judge([f('dead-cert/app.js')], [line]).ask.length, 1, line);
  for (const bad of [[], [f('a/b', { mode: '120000' })], [f('a/b', { mode: '160000' })], [f('a/b', { size: 4e6 })], [f('.github/workflows/site.yml')], Array.from({ length: 81 }, (_, i) => f(`a/${i}`))]) assert.ok(judge(bad, []).refuse);
});

test('the whole job, with a pretend GitHub, Claude and site: built, mended, online, turned down, and taken back', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'requests-')), at = (...p) => join(dir, ...p), told = []; t.after(() => rmSync(dir, { recursive: true, force: true }));
  const server = createServer(async (req, res) => { let s = ''; for await (const c of req) s += c; told.push({ key: req.headers.authorization, ...JSON.parse(s) }); res.end(JSON.stringify({ request: at.next, kept: true, waiting: 0 })); }); await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => server.close());
  const tool = (name, code) => { writeFileSync(at('bin', name), `#!/usr/bin/env node\n${code}`); chmodSync(at('bin', name), 0o755); }; mkdirSync(at('bin')); mkdirSync(at('job')); mkdirSync(at('out'));
  cpSync(fileURLToPath(new URL('../../.github/requests', import.meta.url)), at('job'), { recursive: true });
  const git = (...a) => execFileSync('git', ['-C', at('work'), '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(), set = (path, text) => { mkdirSync(join(at('work', path), '..'), { recursive: true }); writeFileSync(at('work', path), text); };
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', at('origin')]); execFileSync('git', ['clone', '-q', at('origin'), at('work')], { stdio: 'ignore' });
  set('hats/hat.js', 'one\n'); set('web/src/auth.js', 'safe\n'); git('add', '-A'); git('commit', '-qm', 'start'); git('push', '-q', 'origin', 'HEAD:main');
  // gh: a merge is a squash onto main, as GitHub does it. Every call is written down.
  tool('gh', `const { execFileSync: x } = require('child_process'), a = process.argv.slice(2), git = (...b) => x('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...b], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); require('fs').appendFileSync('${at('gh.log')}', a.join(' ') + '\\n');
    const k = a.slice(0, 2).join(' '); if (k === 'pr create') console.log('https://github.com/x/y/pull/12'); if (k === 'pr merge') git('push', '-q', 'origin', 'HEAD:main'); if (k === 'pr view' || a[0] === 'api') console.log(git('ls-remote', 'origin', 'main').split('\\t')[0]);
    if (k === 'run list') console.log(JSON.stringify([{ status: 'completed', event: 'workflow_dispatch', conclusion: process.env.DEPLOY || 'success' }]));`);
  // claude: does what the request says, as JavaScript. A second call mends.
  tool('claude', `const fs = require('fs'), p = fs.readFileSync(0, 'utf8'); if (process.argv.includes('--continue')) fs.writeFileSync('hats/hat.js', 'mended\\n'); else eval(/<request>\\n([^]*)\\n<\\/request>/.exec(p)[1]); console.log(JSON.stringify({ subtype: 'success', result: 'There is a hat now.', total_cost_usd: 1, num_turns: 3 }));`);
  writeFileSync(at('tests.sh'), '[ -z "$ANTHROPIC_API_KEY$CLAUDE_CODE_OAUTH_TOKEN" ] && ! grep -q broken hats/hat.js');
  // Not at once: the server here has to answer meanwhile.
  const step = (what, more = {}) => new Promise(ok => { const c = spawn(process.execPath, [at('job/job.mjs'), what], { cwd: at('work'), env: { ...process.env, PATH: `${at('bin')}:${process.env.PATH}`, SITE: `http://127.0.0.1:${server.address().port}`, REQUESTS_KEY: 'sesame', OUT: at('out'), TESTS: at('tests.sh'), ANTHROPIC_API_KEY: 'sk-secret', GITHUB_OUTPUT: at('output'), GITHUB_REPOSITORY: 'x/y', PACE: '0.01', ...more } }); let text = ''; c.stdout.on('data', d => { text += d; }); c.stderr.on('data', d => { text += d; }); c.on('close', code => ok({ code, text })); });
  const main = path => spawnSync('git', ['-C', at('origin'), 'show', `main:${path}`], { encoding: 'utf8' }).stdout;
  let n = 0;
  async function go(text, { undoes = null, subscription = false, keys = {}, ...more } = {}) {
    rmSync(at('out'), { recursive: true }); mkdirSync(at('out')); git('fetch', '-q'); git('checkout', '-q', '-f', '-B', 'job', 'origin/main'); git('clean', '-qfd'); told.length = 0; writeFileSync(at('gh.log'), '');
    at.next = { id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, text, undoes, subscription }; assert.equal((await step('claim')).code, 0); assert.equal(told[0].key, 'Bearer sesame');
    const built = await step('build', { REQUESTS_KEY: '', ...keys }); if (built.code) { await step('report', { ID: at.next.id, STATE: 'failed' }); return { ...told.at(-1), built }; }
    git('reset', '-q', '--hard', JSON.parse(readFileSync(at('out/request.json'), 'utf8')).base); const s = await step('ship', more); assert.equal(s.code, 0, s.text); return { ...told.at(-1), built, gh: readFileSync(at('gh.log'), 'utf8') };
  }
  const first = await go("fs.writeFileSync('hats/hat.js', 'broken\\n'); fs.writeFileSync('hats/new hat.js', 'x  \\n\\n')");
  assert.equal(first.state, 'live', first.built.text); assert.equal(first.pr, 12); assert.equal(first.note, 'There is a hat now.'); assert.match(first.built.text, /round 1: failed[^]*round 2: passed/); assert.equal(main('hats/hat.js'), 'mended\n'); assert.equal(main('hats/new hat.js'), 'x  \n\n'); assert.match(first.gh, /workflow run site\.yml --ref main/);
  const ask = await go("fs.writeFileSync('web/src/auth.js', 'open\\n')"); assert.equal(ask.state, 'ask'); assert.match(ask.note, /web\/src\/auth\.js/); assert.doesNotMatch(ask.gh, /pr merge/); assert.equal(main('web/src/auth.js'), 'safe\n');
  const none = await go('1'); assert.equal(none.state, 'declined'); assert.doesNotMatch(none.gh, /pr create/);
  const link = await go("fs.symlinkSync('/etc/passwd', 'hats/link')"); assert.equal(link.state, 'failed'); assert.match(link.note, /is a link/);
  const own = await go("fs.mkdirSync('.github', { recursive: true }); fs.writeFileSync('.github/x.yml', 'a')"); assert.equal(own.state, 'failed');
  const leak = await go("fs.writeFileSync('hats/key.js', process.env.ANTHROPIC_API_KEY)"); assert.equal(leak.state, 'failed'); assert.equal(existsSync(at('out/change.patch')), false);
  // Each is built with its own key, and with nothing else in reach.
  const which = "fs.writeFileSync('hats/who.js', Object.keys(process.env).filter(k => /^(ANTHROPIC|CLAUDE_CODE_OAUTH)/.test(k)).join())", both = { ANTHROPIC_API_KEY: 'sk-secret', CLAUDE_CODE_OAUTH_TOKEN: 'oat-secret' };
  assert.equal((await go(which, { subscription: true, keys: both })).state, 'live'); assert.equal(main('hats/who.js'), 'CLAUDE_CODE_OAUTH_TOKEN');
  assert.equal((await go(which, { keys: both })).state, 'live'); assert.equal(main('hats/who.js'), 'ANTHROPIC_API_KEY');
  const nobody = await go(which, { keys: { ANTHROPIC_API_KEY: '', CLAUDE_CODE_OAUTH_TOKEN: 'oat-secret' } }); assert.equal(nobody.state, 'failed'); assert.match(nobody.note, /no key for Claude/);
  const bad = await go("fs.writeFileSync('hats/bad.js', 'x')", { DEPLOY: 'failure' }); assert.equal(bad.state, 'failed'); assert.match(bad.note, /taken out again/); assert.equal(main('hats/bad.js'), '');
  const back = await go('', { undoes: first.sha }); assert.equal(back.state, 'live'); assert.equal(main('hats/hat.js'), 'one\n'); assert.equal(main('hats/new hat.js'), '');
  const twice = await go('', { undoes: first.sha }); assert.notEqual(twice.state, 'live');
});
