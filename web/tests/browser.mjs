/** Drives the site in headless Chrome: node tests/browser.mjs [folder for screenshots]   (needs Google Chrome; run the build first) */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from './dev-server.mjs';
import { invite } from './local.mjs';

const shots = process.argv[2], dir = mkdtempSync(join(tmpdir(), 'lobby-'));
const { server, env } = await serve(0), SITE = `http://localhost:${server.address().port}`;
const chrome = spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}/profile`, '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const problems = [];
try {
  const address = await new Promise((ok, no) => {
    let text = ''; const t = setTimeout(() => no(new Error('Chrome did not start')), 30_000);
    chrome.stderr.on('data', d => { text += d; const m = /ws:\/\/\S+/.exec(text); if (m) { clearTimeout(t); ok(m[0]); } });
  });
  const ws = new WebSocket(address), waiting = new Map(); let n = 0;
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); return m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); }
    if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/409|status of 40[13]|ERR_INTERNET_DISCONNECTED/.test(m.params.entry.text)) problems.push(`${m.params.entry.text} ${m.params.entry.url || ''}`);
    if (m.method === 'Page.javascriptDialogOpening') cdp('Page.handleJavaScriptDialog', { accept: true }, m.sessionId);
  };
  const cdp = (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });

  async function device() {
    const { browserContextId } = await cdp('Target.createBrowserContext');
    const { targetId } = await cdp('Target.createTarget', { url: 'about:blank', browserContextId, width: 1200, height: 800 });
    const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
    const on = (m, p) => cdp(m, p, sessionId);
    for (const d of ['Page', 'Runtime', 'Log', 'Network', 'DOM']) await on(`${d}.enable`);
    const run = async code => {
      const r = await on('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
      return r.result.value;
    };
    const until = async (code, what = code) => {
      for (const end = Date.now() + 15_000; ;) {
        let v; try { v = await run(code); } catch { /* the page is changing */ }
        if (v) return v;
        if (Date.now() > end) throw new Error(`waited too long for: ${what}`);
        await new Promise(r => setTimeout(r, 50));
      }
    };
    return {
      on, run, until,
      go: async (path, ready) => { await run('window.__old = true'); await on('Page.navigate', { url: SITE + path }); await until(`!window.__old && document.readyState === 'complete' && (${ready || 'true'})`, `${path} ${ready || ''}`); },
      offline: v => on('Network.emulateNetworkConditions', { offline: v, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }),
      shot: async (name, width = 1200, height = 800) => {
        if (!shots) return;
        await on('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
        writeFileSync(join(shots, `${name}.png`), Buffer.from((await on('Page.captureScreenshot')).data, 'base64'));
        await on('Emulation.clearDeviceMetricsOverride');
      },
    };
  }
  const stored = key => `fetch('/api/progress/${key}').then(r => r.json())`;
  const MATHS = 'math-trainer.v1', KANA = 'kana-trainer.v1';
  const session = at => ({ at, score: 1, right: 1, wrong: 0, skipped: 0, ms: 1000, name: 'Test', cats: { add: { n: 1, right: 1, ms: 1000 } } });
  const addSession = at => `(() => { const d = JSON.parse(localStorage.getItem('${MATHS}')); d.sessions.push(${JSON.stringify(session(at))}); localStorage.setItem('${MATHS}', JSON.stringify(d)); })()`;
  const ats = `${stored(MATHS)}.then(d => d.value ? d.value.sessions.map(s => s.at).join() : '')`;
  const saved = key => `!localStorage.getItem('lobby.dirty.${key}')`, clean = saved(MATHS);
  const synced = `document.querySelector('.lobby-bar span')?.textContent === '' && document.scripts.length > 2`;
  const step = text => console.log(`ok  ${text}`);

  const a = await device(), b = await device();
  await a.go('/dev/sign-in?user=amy', `!document.getElementById('welcome').hidden`);
  await a.shot('home-new');

  const file = join(dir, 'export.json');
  writeFileSync(file, JSON.stringify({ format: 'lobby-export-1', progress: { [MATHS]: { sessions: [session(1)] }, [KANA]: { rows: ['a', 'ka'], mode: 'recall', facts: {}, stats: {}, history: [] } }, notes: [{ id: 'old note', body: 'From the Mac' }] }));
  for (let i = 0; i < 2; i++) {
    const { root } = await a.on('DOM.getDocument'), { nodeId } = await a.on('DOM.querySelector', { nodeId: root.nodeId, selector: '#import' });
    await a.run(`document.getElementById('imported').textContent = ''`);
    await a.on('DOM.setFileInputFiles', { nodeId, files: [file] });
    await a.until(`/^Import(ed|\\ stopped)/.test(document.getElementById('imported').textContent)`);
    assert.match(await a.run(`document.getElementById('imported').textContent`), i ? /0 notes\. 1 notes were already/ : /2 trainers and 1 notes/);
  }
  assert.equal(await a.run(ats), '1');
  step('import, and importing twice changes nothing');

  await a.go('/math-trainer/', synced); await a.shot('maths'); await a.shot('maths-phone', 390, 800);
  await b.go('/dev/sign-in?user=amy'); await b.go('/math-trainer/', synced);
  await a.run(addSession(2)); await a.until(clean); assert.equal(await a.run(ats), '1,2');
  await b.run(addSession(3)); await b.until(clean); assert.equal(await b.run(ats), '1,2,3');
  await b.run(addSession(4)); await b.until(clean); assert.equal(await b.run(ats), '1,2,3,4');
  step('two devices open at once keep both sets of sessions');

  await a.go('/math-trainer/', synced);
  await a.offline(true); await a.run(addSession(5));
  await a.until(`document.querySelector('.lobby-bar span').textContent.includes('when the connection is back')`); await a.shot('offline');
  await b.run(addSession(6)); await b.until(clean);
  await a.offline(false); await a.run(`window.dispatchEvent(new Event('online'))`); await a.until(clean);
  assert.equal(await a.run(ats), '1,2,3,4,5,6');
  step('work done offline is joined in later');

  await a.run(addSession(7)); await a.go('/');
  await a.until(`${ats}.then(t => t.endsWith('7'))`, 'the last session, saved while leaving');
  step('leaving at once still saves');

  await a.go('/kana-trainer/', synced); await a.shot('kana');
  assert.equal(await a.run(`JSON.parse(localStorage.getItem('${KANA}')).rows.join()`), 'a,ka');
  await a.run(`document.querySelector('#practice input[type=radio]:not(:checked)').click()`); assert.equal(await a.run(saved(KANA)), false); await a.until(saved(KANA));
  assert.deepEqual(await a.run(`${stored(KANA)}.then(d => d.value)`), await a.run(`JSON.parse(localStorage.getItem('${KANA}'))`));
  step('the Kana page itself saves to the account');

  // A shared computer: bob signs in after amy left something unsent.
  await a.go('/math-trainer/', synced); await a.offline(true); await a.run(addSession(8)); await a.until(`document.querySelector('.lobby-bar span').textContent`);
  await a.offline(false); await a.run(`localStorage.setItem('lobby.base.${MATHS}', '1')`);
  await a.on('Network.setBlockedURLs', { urls: ['*/api/progress/*'] });
  await a.go('/dev/sign-in?user=bob'); await a.on('Network.setBlockedURLs', { urls: [] });
  await a.go('/math-trainer/', synced);
  assert.equal(await a.run(`localStorage.getItem('${MATHS}') ? JSON.parse(localStorage.getItem('${MATHS}')).sessions.length : 0`), 0);
  assert.equal(await a.run(ats), '');
  await a.go('/dev/sign-in?user=amy'); await a.go('/math-trainer/', synced); await a.until(clean);
  assert.equal(await a.run(ats), '1,2,3,4,5,6,7,8');
  step('two people on one computer stay separate, and nothing unsent is lost');

  await a.go('/faces/', `document.querySelectorAll('#panel button').length && document.getElementById('new').hidden`);
  await a.run(`(() => { const i = document.getElementById('name'); i.value = 'Kiko'; i.dispatchEvent(new Event('input')); document.getElementById('save').click(); })()`);
  await a.until(`document.getElementById('status').textContent === 'Saved.'`); await a.shot('faces');
  await a.go('/', `document.getElementById('name').textContent === 'Kiko' && document.getElementById('face').naturalWidth > 0`);
  await a.shot('home'); await a.shot('home-phone', 390, 800);
  step('the face shows on the home page');

  await a.go('/notebook/', `document.querySelector('#editor').value === 'From the Mac'`);
  await a.run(`document.getElementById('new').click()`); await a.until(`document.getElementById('editor').value === ''`);
  for (const t of ['First', 'First\nsecond', 'First\nthird']) {
    await a.run(`(() => { const e = document.getElementById('editor'); e.value = ${JSON.stringify(t)}; e.dispatchEvent(new Event('input')); return window.Notebook.save(); })()`);
    assert.match(await a.run(`document.getElementById('status').textContent`), /^Saved/);
  }
  await a.shot('notebook'); await a.shot('notebook-phone', 390, 800);
  await a.run(`document.getElementById('delete').click()`); await a.until(`window.Notebook.notes.length === 1`);
  step('notes save repeatedly and delete');

  // The real sign-in pages, from the first owner's invite on.
  const c = await device(), d = await device();
  const fill = (dev, values, button) => dev.run(`(() => { for (const [k, v] of Object.entries(${JSON.stringify(values)})) document.getElementById(k).value = v; document.getElementById('${button}').click(); })()`);
  await c.go(`/login/#invite=${await invite(env, { owner: 1 })}`, `document.title === 'Join the lobby'`); 
  await fill(c, { username: 'kiko', password: 'short' }, 'go'); await c.until(`/at least 10/.test(document.getElementById('status').textContent)`);
  await fill(c, { password: 'green lamp river' }, 'go');
  await c.until(`location.pathname === '/faces/' && document.getElementById('name')?.value === 'kiko'`);
  await c.run(`document.getElementById('save').click()`); await c.until(`document.getElementById('status').textContent === 'Saved.'`);
  await c.go('/', `document.querySelectorAll('#people li').length === 3`);
  step('an invite makes an account, then a face');

  await c.run(`document.querySelector('#others').open = true; document.getElementById('invite').click()`);
  const link = await c.until(`!document.getElementById('link').hidden && document.getElementById('link').value`);
  assert.match(await c.run(`document.getElementById('link-about').textContent`), /up to 10 people, for 7 days/); await c.shot('owner');
  for (const name of ['dora', 'emil']) {
    await d.go(link.replace(SITE, ''), `document.title === 'Join the lobby'`);
    await fill(d, { username: name, password: 'green lamp river' }, 'go'); await d.until(`location.pathname === '/faces/'`);
    await d.run(`window.onbeforeunload = null`); await d.go('/', `document.getElementById('username').textContent === '${name}'`);
    await d.run(`document.getElementById('sign-out').click()`); await d.until(`location.pathname === '/login/' && document.getElementById('who')?.value === '${name}'`);
  }
  step('one invite lets several people in');

  await c.run(`document.getElementById('sign-out').click()`);
  await c.until(`location.pathname === '/login/' && document.getElementById('who')?.options.length === 5`);
  await c.go('/kana-trainer/', `location.pathname === '/login/' && document.getElementById('who').value === 'kiko' && !document.getElementById('password-row').hidden`); await c.shot('login'); await c.shot('login-phone', 390, 800);
  await fill(c, { password: 'not my password' }, 'go'); await c.until(`/Wrong username or password/.test(document.getElementById('status').textContent)`);
  await fill(c, { password: 'green lamp river' }, 'go'); await c.until(`location.pathname === '/kana-trainer/'`);
  step('signing in with a password, and back to the page you wanted');

  await c.go('/', `document.querySelectorAll('#people li').length === 5`);
  await c.run(`[...document.querySelectorAll('#people li')].find(l => l.textContent.startsWith('dora')).querySelector('button').click()`);
  const resetLink = await c.until(`!document.getElementById('link').hidden && document.getElementById('link').value`);
  await d.go(resetLink.replace(SITE, ''), `document.getElementById('username').value === 'dora'`);
  await fill(d, { password: 'paper moon nine' }, 'go'); await d.until(`location.pathname === '/' && document.getElementById('username')?.textContent === 'dora'`);
  await fill(d, { 'pw-old': 'paper moon nine', 'pw-new': 'orange boat seven' }, 'pw-old');
  await d.run(`document.getElementById('password-form').requestSubmit()`); await d.until(`/^Password saved/.test(document.getElementById('pw-status').textContent)`);
  assert.equal(await d.run(`document.getElementById('others').hidden`), true);
  step('reset link and changing the password');

  await d.run(`(() => { document.getElementById('un-new').value = 'Dory'; document.getElementById('un-password').value = 'orange boat seven'; document.getElementById('username-form').requestSubmit(); })()`);
  await d.until(`/^You are dory now/.test(document.getElementById('un-status').textContent) && document.getElementById('username').textContent === 'dory'`);
  await d.run(`document.getElementById('username-form').closest('details').open = true`); await d.shot('username');
  await d.run(`document.getElementById('sign-out').click()`); await d.until(`location.pathname === '/login/' && document.getElementById('who')?.value === 'dory'`);
  await fill(d, { password: 'orange boat seven' }, 'go'); await d.until(`location.pathname === '/' && document.getElementById('username')?.textContent === 'dory'`);
  step('a new username, with the same password');

  await d.go('/kana-trainer/', synced);
  await d.until(`document.querySelector('.lobby-bar a:last-child').textContent.startsWith('Larp meter: 0%, place')`);
  await d.run(`(() => { const s = JSON.parse(localStorage.getItem('${KANA}')) || {}; s.facts = {}; for (const i of window.Kana.ITEMS.slice(0, 52)) s.facts['read:h:' + i.id] = [900, 900, 900]; localStorage.setItem('${KANA}', JSON.stringify(s)); })()`);
  await d.until(`document.querySelector('.lobby-bar a:last-child').textContent === 'Larp meter: 25%, place 1 of 5'`); await d.shot('kana-larp');
  await d.run(`document.querySelector('.lobby-bar a:last-child').click()`);
  await d.until(`location.pathname === '/larp/' && document.querySelectorAll('#board tbody tr').length === 5`);
  assert.match(await d.run(`document.querySelector('#board tbody tr').innerText`), /you[^]*25%[^]*52 of 208/);
  await d.shot('larp'); await d.shot('larp-phone', 390, 800);
  step('the larp meter: your place in the app, and the leaderboard');

  // No password: join, choose the name from the list, then set one.
  const f = await device();
  await f.go(`/login/#invite=${await invite(env)}`, `document.title === 'Join the lobby'`); await f.shot('join');
  await fill(f, { username: 'Finn' }, 'go'); await f.until(`location.pathname === '/faces/' && document.getElementById('name')?.value === 'finn'`);
  await f.run(`document.getElementById('save').click()`); await f.until(`document.getElementById('status').textContent === 'Saved.'`);
  await f.go('/', `document.getElementById('username').textContent === 'finn' && !document.getElementById('no-password').hidden`);
  await f.run(`document.getElementById('sign-out').click()`);
  await f.until(`location.pathname === '/login/' && document.getElementById('who')?.value === 'finn' && document.getElementById('face').naturalWidth`); await f.shot('login-list'); await f.shot('login-list-phone', 390, 800);
  await f.run(`(() => { const w = document.getElementById('who'); w.value = 'kiko'; w.dispatchEvent(new Event('change')); })()`);
  assert.equal(await f.run(`document.getElementById('password-row').hidden`), false);
  await f.run(`(() => { const w = document.getElementById('who'); w.value = 'finn'; w.dispatchEvent(new Event('change')); document.getElementById('go').click(); })()`);
  await f.until(`location.pathname === '/' && document.getElementById('username')?.textContent === 'finn' && document.getElementById('pw-go').textContent === 'Set a password'`);
  await f.run(`(() => { document.getElementById('pw-new').value = 'silver kite morning'; document.getElementById('password-form').requestSubmit(); })()`);
  await f.until(`/^Password saved/.test(document.getElementById('pw-status').textContent) && document.getElementById('no-password').hidden`);
  step('no password: choose your name from the list, and set one later');

  // Signed out while a page is open: the change waits on the device and is sent after signing in again.
  await a.go('/math-trainer/', synced); await a.run(`fetch('/api/session', { method: 'DELETE' })`); await a.run(addSession(9));
  await a.until(`/Reload the page to sign in again/.test(document.querySelector('.lobby-bar span').textContent)`);
  await a.go('/dev/sign-in?user=amy'); await a.go('/math-trainer/', synced); await a.until(clean); assert.match(await a.run(ats), /9$/);
  step('work done after the sign-in ran out is kept');

  const real = problems.filter(p => !/ERR_BLOCKED_BY_CLIENT|ERR_FAILED/.test(p));
  assert.deepEqual(real, [], 'errors in the browser console');
  step('no errors in the browser console');
} finally {
  const gone = new Promise(r => chrome.once('exit', r));
  chrome.kill(); await gone; server.closeAllConnections(); server.close();
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
