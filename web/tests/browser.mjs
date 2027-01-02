/** Drives the site in headless Chrome: node tests/browser.mjs [folder for screenshots]   (needs Google Chrome or Chromium, on Linux or a Mac; run the build first).
 *  CHROME=<path> if it is not in a usual place. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from './dev-server.mjs';
import { invite } from './local.mjs';
import { Track } from '../src/track.js';

// node tests/browser.mjs [folder for pictures] [pages | watashiwa | phone | races | career | funerals | yard | court | toys | ads | moreads | offline | rest]: without the last word, everything.
// Each has its own site and browser, so they can run at the same time, which is much quicker. rest is pages and watashiwa in one.
const [, , shots, part = 'all'] = process.argv, dir = mkdtempSync(join(tmpdir(), 'lobby-'));
const { server, env, requests } = await serve(0), SITE = `http://localhost:${server.address().port}`;
// What the pretend microphone hears, again and again: something like a word, then silence. What the lobby makes of it is up to the test (env.AI.says).
writeFileSync(join(dir, 'said.wav'), sound());
function sound(rate = 48_000) {
  const wav = Buffer.alloc(44 + rate * 4.4 * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(wav.length - 44, 40);
  // Three syllables of a low voice, from 0.6 to 1.4 seconds.
  for (let i = rate * 0.6; i < rate * 1.4; i++) { const t = i / rate, loud = Math.abs(Math.sin((t - 0.6) / 0.8 * Math.PI * 3)); wav.writeInt16LE(Math.round(9000 * loud * [1, 2, 3, 5].reduce((s, h) => s + Math.sin(t * 160 * h * Math.PI * 2) / h, 0) / 2), 44 + i * 2); }
  return wav;
}
const CHROMES = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/opt/google/chrome/chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'];
const chrome = spawn(process.env.CHROME || CHROMES.find(p => existsSync(p)) || CHROMES[0],
  ['--headless=new', '--enable-unsafe-swiftshader' /* 3D without a graphics card */, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--disable-features=AudioServiceSandbox,MacWebContentsOcclusion', '--disable-backgrounding-occluded-windows' /* a covered window feels no taps */, `--use-file-for-fake-audio-capture=${dir}/said.wav`, '--remote-debugging-port=0', `--user-data-dir=${dir}/profile`, '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const problems = [];
// Never hang without a word, for example when Chrome stops answering.
const PATIENCE = part === 'all' || part === 'rest' ? 15 : 5; // minutes; 3D without a graphics card is slow
setTimeout(() => { console.error(`gave up after ${PATIENCE} minutes`); chrome.kill('SIGKILL'); process.exit(2); }, PATIENCE * 60_000).unref();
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
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/409|status of (40[13]|429)|ERR_INTERNET_DISCONNECTED/.test(m.params.entry.text)
      // Without a connection, /more/ says it needs one.
      && !(/status of 503/.test(m.params.entry.text) && /\/more\/$/.test(m.params.entry.url))
      // The Talk step makes both models fail once, on purpose.
      && !(/status of 503/.test(m.params.entry.text) && /\/api\/talk$/.test(m.params.entry.url))) problems.push(`${m.params.entry.text} ${m.params.entry.url || ''}`);
    if (m.method === 'Page.javascriptDialogOpening') cdp('Page.handleJavaScriptDialog', { accept: true }, m.sessionId);
  };
  const cdp = (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });

  async function device({ ads = false, keeps = false } = {}) {
    const { browserContextId } = await cdp('Target.createBrowserContext');
    const { targetId } = await cdp('Target.createTarget', { url: 'about:blank', browserContextId, width: 1200, height: 800 });
    const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
    const on = (m, p) => cdp(m, p, sessionId);
    for (const d of ['Page', 'Runtime', 'Log', 'Network', 'DOM']) await on(`${d}.enable`);
    // Everyone here has seen today's ad, but for the step about the ads.
    if (!ads) await on('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('lobby.ad', JSON.stringify({ day: new Date().toDateString() })); } catch {}` });
    // Which ad comes is chance, so a step names the one it is about: the page is changed before its player starts.
    else await on('Page.addScriptToEvaluateOnNewDocument', { source: `new MutationObserver(() => { const s = document.querySelector('script[data-list]'); if (s) s.dataset.list = '${ads}'; }).observe(document, { childList: true, subtree: true })` });
    // Only the step about it keeps the site on the device; the others count requests, or change what is served.
    if (!keeps) await on('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(navigator, 'serviceWorker', { value: undefined })` });
    const run = async code => {
      const r = await on('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
      return r.result.value;
    };
    const until = async (code, what = code) => {
      for (const end = Date.now() + 45_000; ;) {
        let v; try { v = await run(code); } catch { /* the page is changing */ }
        if (v) return v;
        if (Date.now() > end) throw new Error(`waited too long for: ${what}`);
        await new Promise(r => setTimeout(r, 50));
      }
    };
    return {
      on, run, until,
      /** A finger. On Linux a tab behind another feels nothing, and Input.synthesizeTapGesture never becomes a click. */
      async tap(x, y) {
        // Not Page.bringToFront, which newer versions of Chrome do not answer, and after which they feel nothing.
        await cdp('Target.activateTarget', { targetId }); await on('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await new Promise(r => setTimeout(r, 60)); await on('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      },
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
  const synced = `document.querySelector('.lobby-bar span')?.textContent === '' && document.scripts.length > 2 && (window.KanaApp || !location.pathname.startsWith('/kana-trainer/'))`; // Kana's own scripts have run too
  const step = text => console.log(`ok  ${text}`);

  const a = await device(), b = await device();
  await a.go('/dev/sign-in?user=amy', `!document.getElementById('welcome').hidden`);
  await a.shot('home-new');

  if (part === 'all' || part === 'rest' || part === 'pages') {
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

  {
    const act = name => `document.querySelector('#speak [data-act=${name}]')`, told = `document.querySelector('#speak .feedback').textContent`;
    const tap = key => a.run(`document.activeElement.blur(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', bubbles: true, cancelable: true }))`);
    await a.run(`document.querySelector('[data-go=speak]').click(); KanaApp.speak.set('さかな')`); assert.equal(await a.run(`${act('mine')}.disabled`), true);
    env.AI.says = '魚。'; await tap(' '); await a.until(`${act('speak')}.textContent.startsWith('Stop')`); await a.shot('speak-recording');
    await a.until(`/^Understood: さかな/.test(${told})`); await a.shot('speak'); await a.shot('speak-phone', 390, 800);
    const spoken = Buffer.from(env.AI.asked[0].audio, 'base64'); if (shots) writeFileSync(join(shots, 'spoken.wav'), spoken);
    const length = (spoken.length - 44) / 32_000; assert.ok(length > 1.3 && length < 3, `it stopped by itself and was cut to the word: ${length} s`);
    await a.run(`${act('mine')}.click()`); env.AI.says = '猫'; await a.run(`${act('speak')}.click()`); await a.until(`/^It sounded like 猫/.test(${told})`);
    assert.match(await a.run(`document.getElementById('speak').textContent`), /To try again: さかな/);
    env.AI.says = new Error('4006: daily free allocation'); await a.run(`${act('speak')}.click()`); await a.until(`/used up/.test(${told})`);
    await a.until(saved(KANA)); const kept = await a.run(`${stored(KANA)}.then(d => d.value.words['さかな'])`); assert.deepEqual([kept.said, kept.right, kept.ok], [2, 1, false]);
    // Leaving turns the microphone off and sends nothing.
    const sent = env.AI.asked.length; await a.run(`${act('speak')}.click()`); await a.until(`KanaApp.speak.phase === 'recording'`); await a.run(`document.querySelector('[data-go=chart]').click()`);
    await new Promise(ok => setTimeout(ok, 700)); assert.deepEqual([await a.run('KanaApp.speak.phase'), env.AI.asked.length], ['idle', sent]);
    await a.run(`document.querySelector('[data-go=speak]').click()`); await tap('Enter'); assert.notEqual(await a.run(`document.querySelector('.said-word').textContent`), 'さかな');
    // On the Mac there is no site to listen, so the tab only says the words.
    await a.run(`window.Lobby = undefined; KanaApp.speak.render()`); assert.equal(await a.run(`${act('speak')} === null && /open Kana on the website/.test(document.getElementById('speak').textContent)`), true); await a.shot('speak-mac');
  }
  step('Speak: a word is recorded, checked and kept, and leaving turns the microphone off');

  {
    const act = name => `document.querySelector('#talk [data-act=${name}]')`, click = name => a.run(`${act(name)}.click()`), told = `document.querySelector('#talk .feedback').textContent`;
    const said = `[...document.querySelectorAll('#talk .said')].map(p => p.textContent).join('|')`, idle = n => a.until(`KanaApp.talk.phase === 'idle' && KanaApp.talk.lines.length === ${n}`);
    const reply = (you, text, english, ideas = [{ text: 'アイスです。', kana: 'アイス です。', english: 'Iced.' }]) => JSON.stringify({ you, reply: text, kana: 'ホット ですか。', english, ideas }), page = `document.getElementById('talk').textContent`;
    await a.go('/kana-trainer/', synced); await a.run(`document.querySelector('[data-go=talk]').click()`); await a.until(act('example') + ' !== null'); await a.shot('talk-start');
    await click('example'); assert.match(await a.run(page), /Example: At a café.*四百円です。/s); await a.shot('talk-example', 1200, 1000);
    // How each letter is said: on pointing at it, or for all of them.
    const point = await a.run(`(() => { const b = document.querySelector('#talk .said .sound[data-sound=chuumon]').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`), shown = when => a.run(`getComputedStyle(document.querySelector('#talk .said .sound[data-sound=chuumon]'), '::${when}').content`);
    await a.on('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point }); assert.equal(await shown('after'), '"ちゅうもん chuumon"'); assert.equal(await shown('before'), 'none'); await a.shot('talk-hover', 1200, 1000);
    await a.on('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 }); await click('sounds'); assert.equal(await shown('before'), '"chuumon"'); await a.shot('talk-sounds', 1200, 1000); await a.shot('talk-sounds-phone', 390, 1000);
    await a.until(saved(KANA)); assert.equal(await a.run(`${stored(KANA)}.then(d => d.value.sounds)`), true); await click('sounds');
    await click('begin'); await idle(1); assert.match(await a.run(page), /You could answer: .*コーヒーをください。.*Coffee, please\./s);
    env.AI.says = 'コーヒーをください。'; env.AI.replies = [reply('A coffee, please.', 'ホットですか。', 'Hot?')];
    await click('speak'); await idle(3);
    assert.match(await a.run(said), /\|コーヒーをください。\|ホットですか。$/);
    assert.match(await a.run(page), /アイスです。/);
    env.AI.replies = [reply('', '', '', [{ text: '熱いのをください。', kana: 'あついのを ください。', english: 'A hot one, please.' }])]; await click('idea'); await a.until(`/熱いのをください。/.test(${page}) && !/アイスです。/.test(${page})`);
    await a.run(`document.querySelectorAll('#talk li:last-child .link')[document.querySelectorAll('#talk li:last-child .link').length - 1].click()`);
    // A failure keeps what you said, to send again; and a misheard line can be taken back.
    const type = text => a.run(`(() => { const i = ${act('type')}; i.value = '${text}'; i.dispatchEvent(new Event('input')); i.form.requestSubmit(); })()`);
    env.AI.replies = [reply('', '砂糖はありますか。', 'Is there sugar?')]; await type('do you have sugar'); await a.until(`/You can say it like this:砂糖はありますか。/.test(${page})`); await idle(3); await a.shot('talk', 1200, 1100); await a.shot('talk-phone', 390, 1200);
    env.AI.replies = [new Error('x'), new Error('x')]; await type('はい'); await a.until(`/not working/.test(${told})`); assert.deepEqual([await a.run(`${act('type')}.value`), await a.run('KanaApp.talk.lines.length')], ['はい', 3]);
    env.AI.replies = [reply('Yes', 'わかりました。', 'Understood.')]; await type('はい'); await idle(5); await click('undo'); await idle(3);
    // Saving: your own translation stays, the model fills in the others.
    await click('save'); await a.run(`(() => { const i = document.querySelectorAll('#talk li input')[1]; i.value = 'Coffee *please*'; i.dispatchEvent(new Event('input')); })()`);
    await click('fill'); await a.shot('talk-save'); await click('store'); await a.until(`/Saved/.test(${told})`);
    const { notes } = await a.run(`fetch('/api/notes').then(r => r.json())`), note = notes.find(n => n.body.startsWith('# Talk: At a café'));
    assert.deepEqual(note.body.split('\n').slice(2), ['', '**Waiter:** いらっしゃいませ。ご注文は何ですか。', '*Welcome. What would you like to order?*', '', '**amy:** コーヒーをください。', '*Coffee please*', '', '**Waiter:** ホットですか。', '*Hot?*']);
    await a.go('/notebook/', `/コーヒーをください/.test(document.body.textContent)`); await a.shot('talk-note');
    assert.equal(await a.run(`fetch('/api/notes/' + encodeURIComponent(${JSON.stringify(note.id)}), { method: 'DELETE' }).then(r => r.status)`), 200);
    await a.go('/kana-trainer/', synced); await a.run(`document.querySelector('[data-go=talk]').click(); window.Lobby = undefined; KanaApp.talk.render()`); assert.match(await a.run(`document.getElementById('talk').textContent`), /need the website/);
    await a.go('/');
  }
  step('Talk: say something, get an answer, and save it to the notebook with translations');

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

  const e = await device(), type = (dev, t) => dev.run(`(() => { const e = document.getElementById('editor'); e.value = ${JSON.stringify(t)}; e.dispatchEvent(new Event('input')); return window.Notebook.save(); })()`);
  await e.go('/dev/sign-in?user=bob'); await e.go('/notebook/', `document.getElementById('editor').value === 'From the Mac'`);
  await type(e, 'From the Mac\nand bob');
  // Amy's page is left alone: it has to notice by itself.
  await a.until(`document.getElementById('editor').value.endsWith('and bob') && /bob/.test(document.querySelector('#list small').textContent)`); await a.shot('notebook-shared');
  await a.run(`(() => { const e = document.getElementById('editor'); e.value += ' and amy'; e.dispatchEvent(new Event('input')); return window.Notebook.save(); })()`);
  await e.until(`document.getElementById('editor').value.endsWith('and bob and amy') && /^Changed by amy/.test(document.getElementById('status').textContent)`);
  await e.until(`document.getElementById('here').textContent === 'amy is here' || document.getElementById('here').textContent === 'amy is typing'`); await e.shot('notebook-here', 900, 420);
  await e.run(`(() => { const e = document.getElementById('editor'); e.value = 'bob was still typing'; e.dispatchEvent(new Event('input')); })()`);
  await a.until(`document.getElementById('here').textContent === 'bob is typing'`);
  await a.run(`(() => { const e = document.getElementById('editor'); e.value += ' too'; e.dispatchEvent(new Event('input')); return window.Notebook.save(); })()`);
  await e.run(`window.Notebook.save()`); assert.equal(await e.run(`document.getElementById('conflict').hidden`), false);
  await e.run(`document.getElementById('theirs').click()`);
  step('a shared notebook: who is here, changes at once, and a clash asks first');

  // Cursors: at the right letter, and yours stays with your words when someone writes above you.
  const put = (dev, t) => dev.run(`(() => { const e = document.getElementById('editor'); e.value = ${JSON.stringify(t)}; e.dispatchEvent(new Event('input')); return window.Notebook.save(); })()`);
  const caretAt = (dev, line, offset) => dev.run(`(() => { const e = document.getElementById('editor'), n = e.querySelectorAll('p')[${line}].firstChild; e.focus(); getSelection().collapse(n, ${offset}); })()`);
  await put(e, 'First line\nSecond line\nThird line'); await a.until(`document.getElementById('editor').value.endsWith('Third line')`);
  await caretAt(a, 1, 6);
  await e.until(`(() => { const c = document.querySelector('.cursor'); if (!c || c.hidden || c.textContent !== 'amy') return false; const r = document.createRange(); r.setStart(document.querySelectorAll('#editor p')[1].firstChild, 6); const want = r.getBoundingClientRect(), got = c.getBoundingClientRect(); return Math.abs(want.left - got.left) < 2 && Math.abs(want.top - got.top) < 2; })()`);
  await e.shot('notebook-cursor', 900, 420);
  await put(e, 'Zero\nFirst line\nSecond line\nThird line'); await a.until(`document.getElementById('editor').value.startsWith('Zero')`);
  await a.on('Input.insertText', { text: '!' }); assert.equal(await a.run(`document.getElementById('editor').value`), 'Zero\nFirst line\nSecond! line\nThird line');
  await e.until(`document.getElementById('editor').value.includes('Second! line')`); await a.run(`window.Notebook.save()`);
  step('other people\'s cursors, and yours stays in place');

  // Deleting: a warning when someone is in the note, word to the others, and a way back.
  await e.run(`document.getElementById('new').click()`); await e.until(`document.getElementById('editor').classList.contains('blank')`); await type(e, 'Precious'); await a.until(`/Precious/.test(document.getElementById('list').textContent)`);
  await a.run(`[...document.querySelectorAll('#list button')].find(b => /Precious/.test(b.textContent)).click()`); await e.until(`document.getElementById('here').textContent === 'amy is here'`);
  await e.run(`window.confirm = t => { window.asked = t; return true; }; document.getElementById('delete').click()`); assert.match(await e.run('window.asked'), /^Amy is in this note right now\. Delete "Precious"/);
  await a.until(`/^bob deleted "Precious"/.test(document.getElementById('status').textContent) && !document.getElementById('restore').hidden`);
  await a.run(`document.getElementById('restore').click()`); await a.until(`document.getElementById('editor').value === 'Precious'`); await e.until(`/Precious/.test(document.getElementById('list').textContent) && document.getElementById('restore').hidden`);
  await a.run(`document.getElementById('delete').click()`); await e.until(`!/Precious/.test(document.getElementById('list').textContent)`);
  step('deleting warns, tells the others, and can be undone by anyone');

  // Formatting, typed with real keys.
  const key = async (dev, k, modifiers = 0, code = 0) => { for (const t of ['keyDown', 'keyUp']) await dev.on('Input.dispatchKeyEvent', { type: t, key: k, modifiers, windowsVirtualKeyCode: code, ...(t === 'keyDown' && k === 'Enter' ? { text: '\r' } : t === 'keyDown' && k === ' ' ? { text: ' ' } : {}) }); };
  const write = (dev, text) => dev.on('Input.insertText', { text }), enter = dev => key(dev, 'Enter', 0, 13), press = (dev, id) => dev.run(`document.getElementById('${id}').click()`);
  const value = dev => dev.run(`document.getElementById('editor').value`);
  const g = await device();
  await g.go('/dev/sign-in?user=bob'); await g.go('/notebook/', `document.querySelectorAll('#list button').length`);
  await press(g, 'new'); await g.until(`document.activeElement.id === 'editor' && document.getElementById('editor').classList.contains('blank')`);
  await write(g, '#'); await key(g, ' ', 0, 32); await write(g, 'Trip'); await enter(g);
  await write(g, 'Pack '); await press(g, 'bold'); await write(g, 'warm'); await press(g, 'bold'); await write(g, ' things'); await enter(g);
  await press(g, 'h2'); await write(g, 'List'); await enter(g);
  await write(g, '-'); await key(g, ' ', 0, 32); await write(g, 'socks'); await enter(g); await write(g, 'wool'); await key(g, 'Tab', 0, 9); await enter(g); await key(g, 'Tab', 8, 9); await write(g, 'hat'); await enter(g); await enter(g);
  await write(g, 'End');
  const text = '# Trip\nPack **warm** things\n## List\n- socks\n  - wool\n- hat\nEnd';
  assert.equal(await value(g), text);
  await press(g, 'bullets'); assert.equal(await value(g), text.replace('\nEnd', '\n- End')); await press(g, 'bullets'); assert.equal(await value(g), text);
  await press(g, 'h2'); assert.equal(await value(g), text.replace('\nEnd', '\n## End')); await press(g, 'h2'); assert.equal(await value(g), text);
  // The caret stays where it was when a line changes kind, and when the text is put in again.
  await g.run(`(() => { const e = document.getElementById('editor'); e.refresh(e.value); })()`);
  await write(g, '!'); assert.equal(await value(g), text + '!'); await key(g, 'Backspace', 0, 8); assert.equal(await value(g), text);
  await press(g, 'bullets'); await write(g, '?'); assert.equal(await value(g), text.replace('\nEnd', '\n- End?')); await key(g, 'Backspace', 0, 8); await press(g, 'bullets');
  assert.equal(await value(g), text);
  const pressed = () => g.run(`['h1', 'h2', 'h3'].filter(h => document.getElementById(h).getAttribute('aria-pressed') === 'true').join()`);
  for (const [h, marks] of [['h1', '#'], ['h3', '###'], ['h2', '##']]) { await press(g, h); assert.equal(await value(g), text.replace('\nEnd', `\n${marks} End`)); assert.equal(await pressed(), h); }
  await write(g, '!'); assert.match(await value(g), /\n## End!$/); await key(g, 'Backspace', 0, 8); await press(g, 'h2'); assert.equal(await value(g), text); assert.equal(await pressed(), '');
  await press(g, 'bullets'); await press(g, 'h1'); assert.equal(await value(g), text.replace('\nEnd', '\n# End')); await press(g, 'h1'); assert.equal(await value(g), text);
  await write(g, ' '); await press(g, 'italic'); await write(g, 'soft'); await press(g, 'bold'); await write(g, 'loud'); await press(g, 'italic'); await press(g, 'bold'); await write(g, ' on');
  assert.equal(await value(g), `${text} *soft**loud*** on`); await g.run(`(() => { const e = document.getElementById('editor'); e.refresh(e.value); })()`);
  assert.equal(await value(g), `${text} *soft**loud*** on`); assert.equal(await g.run(`document.querySelector('#editor b i').textContent`), 'loud'); await g.shot('notebook-italic', 900, 560);
  await key(g, 'i', 4, 73); assert.equal(await g.run(`document.getElementById('italic').getAttribute('aria-pressed')`), 'true'); await key(g, 'i', 4, 73);
  await g.run(`(() => { const e = document.getElementById('editor'); e.refresh(${JSON.stringify(text)}); const s = getSelection(); s.selectAllChildren(e.lastChild); s.collapseToEnd(); })()`); assert.equal(await value(g), text);
  step('formatting: headings 1 to 3, bold, italic and bullets, by button and by typing');

  // A real picture, with a photo's size.
  await g.run(`(async () => { const c = document.createElement('canvas'); c.width = 3000; c.height = 1500; const x = c.getContext('2d'); for (let i = 0; i < 300; i++) { x.fillStyle = 'hsl(' + i * 7 + ' 60% 60%)'; x.fillRect(i * 10, 0, 10, 1500); }
    const f = new File([await new Promise(r => c.toBlob(r, 'image/jpeg'))], 'my [cat].jpg', { type: 'image/jpeg' }), d = new DataTransfer(); d.items.add(f);
    document.getElementById('editor').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); })()`);
  await g.until(`document.querySelector('#editor img')?.naturalWidth === 1600`);
  const withImage = await value(g); assert.match(withImage, /\nEnd\n?!\[my  cat \]\(images\/[0-9a-f]{32}\.jpg\)$/);
  await g.until(`/^Saved/.test(document.getElementById('status').textContent)`); await g.shot('notebook-rich'); await g.shot('notebook-rich-phone', 390, 800);
  const h = await device(); await h.go('/dev/sign-in?user=amy'); await h.go('/notebook/', `document.querySelector('#editor img')?.naturalWidth === 1600`);
  assert.equal(await value(h), withImage); assert.equal(await h.run(`document.querySelectorAll('#editor h1, #editor h2, #editor li, #editor b').length`), 6);
  step('a pasted photo is made smaller, saved, and seen by others');

  const pasteText = t => g.run(`(() => { const d = new DataTransfer(); d.setData('text/plain', ${JSON.stringify(t)}); document.getElementById('editor').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); })()`);
  await press(g, 'new'); await g.until(`document.getElementById('editor').classList.contains('blank')`);
  await pasteText('<img src=x onerror="window.hacked=1"> **hi**\n- one\n<script>window.hacked=1</scr' + 'ipt>');
  assert.equal(await value(g), '<img src=x onerror="window.hacked=1"> **hi**\n- one\n<script>window.hacked=1</scr' + 'ipt>');
  assert.equal(await g.run(`window.hacked === undefined && !document.querySelector('#editor img, #editor script')`), true);
  step('pasted Markdown is formatted, and HTML stays harmless text');
  await g.run(`window.Notebook.save()`); await press(g, 'delete'); await g.until(`window.Notebook.notes.every(n => !n.body.includes('hacked'))`);
  await press(g, 'new'); await g.until(`document.getElementById('editor').classList.contains('blank')`);
  await pasteText('Levels\n- one\n  - two\n    - three\n      - four');
  assert.equal(await g.run(`new Set([...document.querySelectorAll('#editor li')].map(l => getComputedStyle(l).listStyleType)).size`), 4); await g.shot('notebook-levels', 900, 420);
  await g.run(`window.Notebook.save()`); await press(g, 'delete'); await g.until(`window.Notebook.notes.every(n => !n.body.includes('Levels'))`);
  step('each bullet level has its own mark');
  // Comments on words, and Comic Sans.
  await press(g, 'new'); await g.until(`document.getElementById('editor').classList.contains('blank')`);
  const at = (from, to = from) => g.run(`(() => { const e = document.getElementById('editor'), r = document.createRange(), w = document.createTreeWalker(e, 4); let n, i = 0, a, b; while ((n = w.nextNode())) { if (!a && i + n.length > ${from}) a = [n, ${from} - i]; if (!b && i + n.length >= ${to}) b = [n, ${to} - i]; i += n.length; } e.focus(); getSelection().setBaseAndExtent(...(a || b), ...b); })()`);
  const comment = async t => { await press(g, 'comment'); await g.until(`!document.getElementById('comment-box').hidden && document.activeElement.closest('#comment-box')`); await g.run(`(() => { const b = document.getElementById('comment-box'); b.querySelector('input').value = ${JSON.stringify(t)}; b.requestSubmit(); })()`); };
  await write(g, '猫が大好き and dogs'); await at(0); await comment('cat');
  assert.equal(await value(g), '{==猫==}{>>cat<<}が大好き and dogs');
  await g.run(`document.execCommand('undo')`); assert.equal(await value(g), '猫が大好き and dogs', 'undo'); await g.run(`document.execCommand('redo')`);
  assert.equal(await value(g), '{==猫==}{>>cat<<}が大好き and dogs', 'redo');
  await at(11); await comment('犬 "いぬ" <b>'); assert.equal(await value(g), '{==猫==}{>>cat<<}が大好き and {==dogs==}{>>犬 "いぬ" <b><<}');
  await g.run(`(() => { const t = document.querySelectorAll('#editor mark')[1].lastChild; getSelection().collapse(t, t.length); })()`); await write(g, '!'); await write(g, '!');
  assert.equal(await value(g), '{==猫==}{>>cat<<}が大好き and {==dogs==}{>>犬 "いぬ" <b><<}!!');
  const spot = await g.run(`(() => { const r = document.querySelector('#editor mark').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`), mouse = (type, more = {}) => g.on('Input.dispatchMouseEvent', { type, ...spot, ...more });
  await mouse('mouseMoved'); await g.until(`!document.getElementById('hint').hidden && document.getElementById('hint').textContent === 'cat'`); await g.shot('notebook-hint', 900, 420);
  await mouse('mousePressed', { button: 'left', clickCount: 1 }); await mouse('mouseReleased', { button: 'left', clickCount: 1 });
  await g.until(`!document.getElementById('comment-box').hidden && document.querySelector('#comment-box input').value === 'cat' && document.getElementById('hint').hidden`); await g.shot('notebook-comment', 900, 420);
  await g.run(`(() => { const b = document.getElementById('comment-box'); b.querySelector('input').value = 'a cat'; b.requestSubmit(); })()`); assert.match(await value(g), /^\{==猫==\}\{>>a cat<<\}が/);
  await g.run(`(() => { document.querySelector('#editor mark').click(); document.querySelector('#comment-box [type=button]').click(); })()`); assert.match(await value(g), /^猫が大好き/);
  await at(6, 9); await press(g, 'comic'); assert.match(await value(g), / <font face="Comic Sans MS">and<\/font> /); assert.equal(await g.run(`document.getElementById('comic').getAttribute('aria-pressed')`), 'true'); await g.shot('notebook-comic', 900, 420);
  const kept = await value(g); await g.run(`(() => { const e = document.getElementById('editor'); e.refresh(e.value); })()`); assert.equal(await value(g), kept);
  await at(6, 9); await press(g, 'comic'); assert.match(await value(g), /^猫が大好き and \{==dogs/);
  await g.run(`window.Notebook.save()`); await press(g, 'delete'); await g.until(`window.Notebook.notes.every(n => !n.body.includes('dogs'))`);
  step('comments on words: add, undo, hover, change and remove; and Comic Sans');
  // Colours, highlight and rainbow, on letters and phrases.
  await press(g, 'new'); await g.until(`document.getElementById('editor').classList.contains('blank')`); await write(g, 'red rainbow plain');
  const pick = async (menu, name) => { await press(g, menu); await g.run(`document.querySelector('#palette [aria-label="${name}"]').click()`); assert.equal(await g.run(`document.getElementById('palette').hidden`), true); };
  await at(0, 1); await pick('color', 'Red'); await at(4, 11); await pick('color', 'Rainbow'); await at(12, 17); await pick('highlight', 'Yellow');
  const painted2 = '<span style="color: #d93636">r</span>ed <span style="color: rainbow">rainbow</span> <span style="background-color: #ffd600">plain</span>';
  assert.equal(await value(g), painted2); await g.run(`(() => { const e = document.getElementById('editor'); e.refresh(e.value); })()`); assert.equal(await value(g), painted2);
  await at(0); await press(g, 'color'); await g.shot('notebook-colors', 900, 420); await press(g, 'color');
  await at(0, 1); await pick('color', 'No colour'); await at(12, 17); await pick('highlight', 'No highlight'); await at(4, 11); await pick('color', 'No colour'); assert.equal(await value(g), 'red rainbow plain');
  await at(17); await pick('color', 'Blue'); await write(g, 'er'); assert.equal(await value(g), 'red rainbow plain<span style="color: #1f78d1">er</span>');
  await g.run(`window.Notebook.save()`); await press(g, 'delete'); await g.until(`window.Notebook.notes.every(n => !n.body.includes('rainbow'))`);
  step('colours, highlight and rainbow');

  // Web addresses become links.
  await press(g, 'new'); await g.until(`document.getElementById('editor').classList.contains('blank')`);
  await write(g, 'Look at kiko-lobby.dev'); await enter(g); await write(g, 'or https://example.com/'); await press(g, 'bold'); await write(g, 'page'); await press(g, 'bold'); await write(g, ' now');
  const painted = () => g.run(`[...CSS.highlights.get('link')].map(r => r.toString())`);
  assert.deepEqual(await painted(), ['kiko-lobby.dev', 'https://example.com/page']); assert.equal(await value(g), 'Look at kiko-lobby.dev\nor https://example.com/**page** now');
  await g.run(`window.opened = []; window.open = (...a) => { window.opened.push(a); return null; }`);
  const clickAt = async (line, part) => { const p = await g.run(`(() => { const n = document.querySelectorAll('#editor p')[${line}].firstChild, r = document.createRange(); r.setStart(n, ${part}); r.setEnd(n, ${part} + 1); const b = r.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
    for (const [type, more] of [['mouseMoved', {}], ['mousePressed', { button: 'left', clickCount: 1 }], ['mouseReleased', { button: 'left', clickCount: 1 }]]) await g.on('Input.dispatchMouseEvent', { type, ...p, ...more }); };
  await clickAt(0, 2); assert.deepEqual(await g.run('window.opened'), []);
  await clickAt(0, 12); assert.equal(await g.run(`document.getElementById('editor').classList.contains('on-link')`), true);
  await clickAt(1, 6); assert.deepEqual(await g.run('window.opened'), [['https://kiko-lobby.dev/', '_blank', 'noopener,noreferrer'], ['https://example.com/page', '_blank', 'noopener,noreferrer']]);
  await g.shot('notebook-links', 900, 420);
  await g.run(`window.Notebook.save()`); await press(g, 'delete'); await g.until(`window.Notebook.notes.every(n => !n.body.includes('Look at'))`);
  step('web addresses become links, and the text stays as typed');
  // The Japanese keyboard: typed romaji, and the keys on the screen.
  const letters = async (dev, t) => { for (const c of t) await write(dev, c); }, tap = t => g.run(`[...document.querySelectorAll('#keys button')].find(b => b.textContent === ${JSON.stringify(t)}).click()`);
  await press(g, 'new'); await g.until(`document.getElementById('editor').classList.contains('blank')`);
  await press(g, 'japanese'); await letters(g, 'konnnichiwa'); await enter(g); await letters(g, 'hon'); await enter(g); await letters(g, 'Kiko');
  assert.equal(await value(g), 'こんにちわ\nほん\nKいこ');
  await letters(g, 'ky'); await key(g, 'Backspace', 0, 8); await letters(g, 'a'); assert.equal((await value(g)).split('\n')[2], 'Kいこか');
  await enter(g); for (const t of ['か', '゛゜', 'つ', '小', 'カタカナ', 'ハ', '゛゜', '゛゜', 'ヤ', '小', 'ー', 'ン', 'Delete', '。']) await tap(t);
  assert.equal((await value(g)).split('\n')[3], 'がっパャー。');
  await g.shot('notebook-japanese'); await g.shot('notebook-japanese-phone', 390, 800);
  await g.on('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: true });
  const room = await g.run(`(() => { const e = document.getElementById('editor').getBoundingClientRect(), k = document.getElementById('keys').getBoundingClientRect(); return { note: e.height, apart: e.bottom <= k.top + 1, end: k.bottom <= innerHeight + 1 }; })()`);
  assert.ok(room.note > 120 && room.apart && room.end, `the keyboard covers the note on a phone: ${JSON.stringify(room)}`);
  await g.on('Emulation.clearDeviceMetricsOverride');
  await press(g, 'japanese'); await letters(g, 'ka'); assert.equal((await value(g)).split('\n')[3], 'がっパャー。ka');
  await g.until(`/^Saved/.test(document.getElementById('status').textContent)`); await press(g, 'delete'); await g.until(`window.Notebook.notes.every(n => !n.body.includes('ほん'))`);
  step('the Japanese keyboard: romaji and keys');



  // The real sign-in pages, from the first owner's invite on.
  const c = await device(), d = await device();
  const fill = (dev, values, button) => dev.run(`(() => { for (const [k, v] of Object.entries(${JSON.stringify(values)})) document.getElementById(k).value = v; document.getElementById('${button}').click(); })()`);
  await c.go(`/login/#invite=${await invite(env, { owner: 1 })}`, `document.title === 'Join the lobby'`); 
  for (const rel of ['icon', 'apple-touch-icon']) assert.deepEqual(await c.run(`fetch(document.querySelector('link[rel="${rel}"]').href).then(r => [r.status, r.headers.get('Content-Type')])`), [200, 'image/png'], `${rel}, before signing in`);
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
  const card = name => `[...document.querySelectorAll('#people li')].find(l => l.textContent.startsWith('${name}'))`;
  assert.deepEqual(await c.run(`[${card('kiko')}, ${card('emil')}].map(l => Boolean(l.querySelector('.danger')))`), [false, true]);
  await c.run(`document.querySelector('#others').open = true`); await c.shot('delete-person');
  await c.run(`${card('emil')}.querySelector('.danger').click()`); await c.until(`document.querySelectorAll('#people li').length === 4 && document.getElementById('link-about').textContent === 'emil was deleted.'`);
  step('an owner deletes someone');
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
  await d.until(`document.querySelector('.lobby-bar a:last-child').textContent === 'Larp meter: 25%, place 1 of 4'`); await d.shot('kana-larp');
  await d.run(`document.querySelector('.lobby-bar a:last-child').click()`);
  await d.until(`location.pathname === '/larp/' && document.querySelectorAll('#board tbody tr').length === 4`);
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

  // Any colour for a face.
  const k = await device(), skin = `document.querySelector('[data-key="face.skin.own"]')`;
  await k.go('/dev/sign-in?user=bob'); await k.go('/faces/', skin);
  await k.run(`(() => { window.first = window.Faces.face.face.skin; const i = ${skin}; for (const c of ['#55aa77', '#66bb88']) { i.value = c; i.dispatchEvent(new Event('input', { bubbles: true })); } window.kept = i.isConnected; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  assert.deepEqual(await k.run(`[window.kept, window.Faces.face.face.skin, document.getElementById('preview').innerHTML.includes('#66bb88'), ${skin}.className, document.querySelectorAll('.swatches [aria-pressed="true"]').length]`), [true, '#66bb88', true, 'chosen', 0]);
  await k.run(`document.getElementById('undo').click()`); assert.equal(await k.run(`window.Faces.face.face.skin === window.first`), true);
  await k.run(`(() => { const i = ${skin}; i.value = '#66bb88'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('save').click(); })()`);
  await k.until(`document.getElementById('status').textContent === 'Saved.'`); await k.shot('faces-color');
  await k.go('/', `decodeURIComponent(document.getElementById('face').src).includes('#66bb88')`);
  step('a face can have any colour, with one undo for each pick');

  // The photo showcase.
  const p = await device(), q = await device();
  await p.on('Emulation.setFocusEmulationEnabled', { enabled: true }); // Chrome may put off the pictures of a hidden tab
  await p.go('/dev/sign-in?user=bob'); await p.go('/photos/', `document.getElementById('status').textContent === 'No photos yet.'`);
  await p.run(`(async () => { const d = new DataTransfer();
    for (const [i, [w, h]] of [[3000, 2000], [1500, 2000], [2400, 1000]].entries()) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, ['#274', '#a53', '#258'][i]); g.addColorStop(1, '#fd9'); x.fillStyle = g; x.fillRect(0, 0, w, h); d.items.add(new File([await new Promise(r => c.toBlob(r, 'image/jpeg'))], i + '.jpg', { type: 'image/jpeg' })); }
    d.items.add(new File(['nope'], 'broken.jpg', { type: 'image/jpeg' }));
    const f = document.getElementById('files'); f.files = d.files; f.dispatchEvent(new Event('change')); })()`);
  await p.until(`/^3 photos added. Not added: broken.jpg/.test(document.getElementById('status').textContent) && [...document.querySelectorAll('#wall img')].filter(i => i.naturalWidth).length === 3`);
  await p.shot('photos'); await p.shot('photos-phone', 390, 800);
  await p.run(`document.querySelectorAll('#wall button')[2].click()`); await p.until(`document.getElementById('large').naturalWidth === 2400 && document.getElementById('next').disabled`);
  await p.run(`(() => { const c = document.getElementById('caption-edit'); c.value = 'By the sea'; c.dispatchEvent(new Event('change')); })()`); await p.until(`/Caption saved/.test(document.getElementById('by').textContent)`);
  await p.shot('photo-open'); await p.shot('photo-open-phone', 390, 800);
  await q.go('/dev/sign-in?user=amy'); await q.go('/photos/', `[...document.querySelectorAll('#wall img')].filter(i => i.naturalWidth).length === 3`);
  await q.run(`document.querySelectorAll('#wall button')[2].click()`); await q.until(`document.getElementById('caption').textContent === 'By the sea' && document.getElementById('delete').hidden && document.getElementById('caption-edit').hidden`);
  await q.run(`document.getElementById('previous').click()`); await q.until(`document.getElementById('large').naturalWidth === 1500`);
  await p.run(`document.getElementById('delete').click()`); await p.until(`!document.getElementById('viewer').open && document.querySelectorAll('#wall button').length === 2`);
  await p.go('/', `document.getElementById('username').textContent`); await p.shot('home-photos');
  step('photos: add, look, caption and delete, and others only look');

  // The bingo: a check on the group's board reaches the others, and your own board is yours to change.
  await p.go('/bingo/', `document.querySelectorAll('#board button').length === 25`); assert.equal(await p.run(`document.getElementById('edit').hidden`), true);
  await p.run(`for (const i of [0, 6, 12, 18, 24]) document.querySelectorAll('#board button')[i].click()`); await p.until(`document.getElementById('who').textContent.includes('bob') && !document.getElementById('who').textContent.includes('you')`);
  assert.match(await p.run(`document.getElementById('count').textContent`), /^5 of 25 checked. Bingo! 1 line$/); await p.shot('bingo', 1200, 1100); await p.shot('bingo-phone', 390, 800);
  await q.go('/bingo/', `document.querySelectorAll('#board [aria-pressed=true]').length === 5`);
  await q.run(`location.hash = 'mine'`); await q.until(`document.querySelectorAll('#board [aria-pressed=false]').length === 25 && !document.getElementById('edit').hidden`);
  await q.run(`document.getElementById('edit').click(); document.querySelector('#board button').click(); document.getElementById('text').value = 'climb Fuji'; document.getElementById('editor-form').requestSubmit(); document.getElementById('edit').click(); document.querySelector('#board button').click()`);
  await q.until(`fetch('/api/bingo/mine').then(r => r.json()).then(d => d.boxes[0].text === 'climb Fuji' && d.boxes[0].checked)`);
  await q.go('/'); await q.go('/bingo/#mine', `document.querySelector('#board button')?.textContent === 'climb Fuji'`); await q.shot('bingo-mine', 1200, 1100);
  await q.run(`location.hash = 'group'`); await q.until(`document.querySelector('#board button')?.textContent === 'infinite sake'`);
  step('bingo: the group checks one board, and your own is separate');

  // /more/: three taps on your name open it, for those its keeper lets in.
  await env.DB.prepare("UPDATE users SET keeper = 1, owner = 1 WHERE username = 'bob'").run();
  const taps = `for (let i = 0; i < 3; i++) document.getElementById('name').click()`, extra = `!!document.querySelector('script[src="/more/home.js"]')`;
  await q.go('/', `document.getElementById('username').textContent`); assert.equal(await q.run(extra), false); await q.run(taps); await q.run(`new Promise(r => setTimeout(r, 300))`); assert.equal(await q.run('location.pathname'), '/');
  await p.go('/', `document.querySelector('#people [data-extra]')`);
  await p.run(`document.getElementById('others').open = true; [...document.querySelectorAll('#people li')].find(l => l.textContent.startsWith('amy')).querySelector('[data-extra]').click()`); await p.until(`/amy[^]*Remove extra/.test(document.getElementById('people').textContent)`); await p.shot('more-people', 1200, 1200);
  await q.go('/', extra); await q.until(`location.pathname === '/more/' || (() => { ${taps}; return false; })()`); await q.until(`!document.getElementById('edit').hidden`);
  const since = hours => q.run(`fetch('/api/more', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Since we landed', start: Date.now() - ${hours} * 3600000 - 60000 }) }).then(() => 1)`), drunk = `document.querySelector('#person svg').getAttribute('aria-label')`;
  await since(77.5); await q.go('/more/', `document.querySelectorAll('#beers img').length === 77`); assert.equal(await q.run(`document.getElementById('time').textContent`), '3 days and 5 hours'); assert.match(await q.run(drunk), /passed out/); await q.shot('more', 1200, 900);
  await q.run(`document.querySelector('[data-mode=day]').click()`); await q.until(`document.querySelectorAll('#beers img').length === 4`); assert.match(await q.run(drunk), /cheerful/); await q.shot('more-day', 1200, 900); await q.shot('more-phone', 375, 800);
  await q.run(`document.getElementById('edit').click(); document.getElementById('new-title').value = 'New'; document.getElementById('now').click(); document.getElementById('editor-form').requestSubmit()`); await q.until(`document.getElementById('title').textContent === 'New' && document.getElementById('time').textContent === '0 days and 0 hours'`); assert.match(await q.run(drunk), /sober/);
  await env.DB.prepare('DELETE FROM more_people').run(); await env.DB.prepare("UPDATE users SET keeper = 0, owner = 0 WHERE username = 'bob'").run();
  step('/more/: only for people let in, and it counts in beers');

  // The drinks: counted by each person, seen by all, and anyone makes a new kind.
  const pour = (c, label, times = 1) => c.run(`for (let i = 0; i < ${times}; i++) document.querySelector('[aria-label="${label}"]').click()`), ranking = `[...document.querySelectorAll('#leaders li')].map(l => l.querySelector('.who').textContent + ' ' + parseFloat(l.querySelector('.score').textContent)).join()`, counted = (c, all) => c.until(`fetch('/api/drinks').then(r => r.json()).then(d => JSON.stringify(d.people.find(p => p.mine).all) === '${all}')`);
  await p.go('/drinks/', `document.querySelectorAll('#mine li').length === 4 && !document.getElementById('nobody').hidden`);
  await pour(p, 'One more: Beer', 5); await pour(p, 'One more: Shot', 3); await pour(p, 'One fewer: Shot'); await counted(p, '{"beer":5,"shot":2}');
  await q.go('/drinks/', `document.querySelectorAll('#leaders li').length === 1`); await q.run(`document.getElementById('edit').click(); document.querySelector('#mine .new button').click(); document.getElementById('kind-name').value = 'Lemon sour'; document.getElementById('kind-points').value = '2.5'; document.querySelector('[data-icon=lemonsour]').click()`); await q.shot('drinks-new', 1200, 900);
  await q.run(`document.getElementById('editor-form').requestSubmit(); document.getElementById('edit').click()`); await q.until(`document.querySelector('[aria-label="One more: Lemon sour"]')`); await pour(q, 'One more: Lemon sour', 3);
  await q.until(`${ranking} === 'amy 7.5,bob 7'`); await q.go('/', `document.querySelector('a[href="/drinks/"]')`); await q.go('/drinks/#all', `${ranking} === 'amy 7.5,bob 7'`); 
  // By points, not by drinks: three drinks of 2.5 points look like 7.5.
  assert.deepEqual(await q.run(`[...document.querySelectorAll('#leaders .man svg')].map(s => s.getAttribute('aria-label'))`), ['drunk', 'drunk']); await q.shot('drinks', 1200, 1100); await q.shot('drinks-phone', 375, 1000);
  step('drinks: everyone counts their own, and the leaderboard adds the points');

  // A drink for carrots: paid for, announced on the home page, and counted once it is drunk.
  const purse = n => `document.getElementById('balance').textContent === '${n} carrots'`;
  await p.go('/drinks/', purse('1,000')); await p.run(`document.getElementById('send-to').value = 'amy'; document.getElementById('send-form').requestSubmit()`); await p.until(purse('750'));
  await q.go('/', `/bob sent you a drink: Beer/.test(document.getElementById('rounds').textContent)`); await q.go('/drinks/', `document.querySelector('#waiting button')`); await q.shot('rounds', 1200, 1400); await q.shot('rounds-phone', 375, 1600);
  await q.run(`document.querySelector('#waiting button').click()`); await q.until(`${ranking} === 'amy 8.5,bob 7'`);
  await p.run(`document.getElementById('send-form').requestSubmit()`); await p.until(purse('500')); await p.run(`document.querySelector('#sent button').click()`); await p.until(purse('750'));
  step('a drink sent for 250 carrots, drunk, and one taken back');

  // Requests are limited, so a second visit asks only for the page and its data, and practice does not send every answer.
  const r = await device(); await r.go('/dev/sign-in?user=bob'); await r.go('/notebook/', `document.querySelectorAll('#list button').length`); await r.go('/');
  requests.length = 0; await r.go('/notebook/', `document.querySelectorAll('#list button').length`);
  assert.deepEqual(requests.filter(x => !x.startsWith('GET /api/images/')).sort(), ['GET /api/notes', 'GET /notebook/', 'LIVE /api/room']);
  await r.go('/kana-trainer/', synced); requests.length = 0;
  for (let i = 0; i < 12; i++) { await r.run(`localStorage.setItem('kana-trainer.v1', localStorage.getItem('kana-trainer.v1') || '{}')`); await new Promise(ok => setTimeout(ok, 250)); }
  assert.ok(requests.filter(x => x.startsWith('PUT')).length <= 1, requests.join(', ')); await r.until(saved('kana-trainer.v1'));
  assert.ok(requests.filter(x => x.startsWith('PUT')).length <= 2 && !requests.includes('GET /api/larp') && requests.length <= 2, requests.join(', '));
  step('few requests: files are kept by the browser, and answers are sent together');

  // Signed out while a page is open: the change waits on the device and is sent after signing in again.
  await a.go('/math-trainer/', synced); await a.run(`fetch('/api/session', { method: 'DELETE' })`); await a.run(addSession(9));
  await a.until(`/Reload the page to sign in again/.test(document.querySelector('.lobby-bar span').textContent)`);
  await a.go('/dev/sign-in?user=amy'); await a.go('/math-trainer/', synced); await a.until(clean); assert.match(await a.run(ats), /9$/);
  step('work done after the sign-in ran out is kept');


  }
  if (part === 'all' || part === 'rest' || part === 'watashiwa') {
  await a.go('/dev/sign-in?user=amy');
  // Watashiwa: on the home page, with the 3D library, and in Japanese even when this device chose Turkish for Kana.
  await a.go('/'); assert.equal(await a.run(`!!document.querySelector('#apps a[href="/watashiwa/"]')`), true);
  await a.run(`localStorage.setItem('kana-trainer.language', 'tr')`);
  await a.go('/watashiwa/', `window.THREE && document.querySelector('canvas')`);
  assert.equal(await a.run(`window.Kana.LANGUAGE.id`), 'ja');
  await a.run(`localStorage.removeItem('kana-trainer.language')`);
  step('Watashiwa opens, with the 3D library, and always in Japanese');

  {
    // The island: drawn at a quarter of the window's pixels or fewer, walked with the keyboard, and an enemy met.
    await a.on('Emulation.setFocusEmulationEnabled', { enabled: true }); // a hidden tab draws no frames
    await a.go('/watashiwa/', `window.Watashiwa?.world?.enemies.length > 0`);
    await a.shot('watashiwa-title'); await a.run(`document.getElementById('play').click()`);
    assert.equal(await a.run(`(() => { const c = document.querySelector('canvas'); return c.width * c.height <= innerWidth * innerHeight / 4; })()`), true);
    assert.equal(await a.run(`Watashiwa.world.position().area`), 'village');
    const where = () => a.run(`JSON.stringify(Watashiwa.world.position())`), before = await where();
    await a.run(`Watashiwa.world.enemies.forEach(e => { e.x += 100; })`); // out of the way
    await a.on('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
    await new Promise(ok => setTimeout(ok, 1000));
    await a.on('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
    assert.notEqual(await where(), before, 'W walks');
    // A and D walk to the left and to the right of where the camera looks, from a spot with room on both sides.
    const side = async (code, key, vk) => {
      await a.until(`Watashiwa.world.speed === 0`, 'standing still'); // a stop takes a moment
      const x0 = await a.run(`Watashiwa.world.position().x + 0`);
      await a.on('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: vk });
      // Until it gets no faster, however slowly this computer draws.
      const top = await a.run(`new Promise(ok => { let top = 0, same = 0; (function look() { const { speed } = Watashiwa.world; if (speed > top + 0.01) { top = speed; same = 0; } else if (top) same++; if (same > 8) ok(top); else requestAnimationFrame(look); })(); })`);
      await a.on('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk });
      return { went: (await a.run(`Watashiwa.world.position().x + 0`)) - x0, top };
    };
    assert.ok((await side('KeyA', 'a', 65)).went < -0.5, 'A walks left');
    assert.ok((await side('KeyD', 'd', 68)).went > 0.5, 'D walks right');
    // A ride sets the speed: the car is twice as fast as walking.
    const fast = async ride => { await a.run(`Watashiwa.world.setRide('${ride}')`); const { top } = await side('KeyD', 'd', 68); await side('KeyA', 'a', 65); return top; };
    const walked = await fast('walk'), drove = await fast('car');
    assert.ok(drove > walked * 1.8, `the car goes faster: ${walked} walking, ${drove} by car`);
    await a.run(`Watashiwa.world.setRide('walk')`);
    // Space jumps: up past 0.8 and back down. An enemy reached in the air is not met.
    await a.on('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Space', key: ' ', windowsVirtualKeyCode: 32 });
    await a.on('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Space', key: ' ', windowsVirtualKeyCode: 32 });
    await a.until(`Watashiwa.world.position().air > 0.8`, 'a jump');
    await a.run(`(() => { const p = Watashiwa.world.position(), e = Watashiwa.world.enemies.find(e => e.area === 'village'); e.x = p.x; e.z = p.z; window.underfoot = e; })()`);
    await new Promise(ok => setTimeout(ok, 60));
    assert.equal(await a.run(`Watashiwa.met === null || Watashiwa.met === undefined`), true, 'nobody is met in the air');
    await a.run(`window.underfoot.x += 100`);
    await a.until(`Watashiwa.world.position().air === 0`, 'landing');
    // Bunnyhopping: Space held jumps on every landing, and D with a turn to the right (E) keeps adding speed; without a hop the ground takes it.
    const key = (type, code, k, vk) => a.on('Input.dispatchKeyEvent', { type, code, key: k, windowsVirtualKeyCode: vk });
    const DOWN = [['KeyD', 'd', 68], ['KeyE', 'e', 69], ['Space', ' ', 32]];
    await a.run(`Watashiwa.world.respawn()`);
    for (const k of DOWN) await key('keyDown', ...k);
    await a.until(`Watashiwa.world.speed > 6.5`, 'faster by strafing');
    const faced = () => a.run(`(v => Math.cos(Watashiwa.world.facing - Math.atan2(v.x, v.z)))(Watashiwa.world.velocity)`);
    assert.ok(await faced() > 0.9, 'in the air you face the way you fly');
    for (const k of DOWN.slice(1)) await key('keyUp', ...k);
    await a.until(`Watashiwa.world.speed <= 5.1 && Watashiwa.world.position().air === 0`, 'the ground slows you');
    await key('keyUp', ...DOWN[0]);
    // A notch of the mouse wheel jumps.
    await a.on('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 600, y: 300, deltaX: 0, deltaY: 100 });
    await a.until(`Watashiwa.world.position().air > 0.8`, 'a jump by the wheel');
    await a.until(`Watashiwa.world.position().air === 0`, 'landing');
    // A jump while running to the side keeps going, and facing, to the side: the camera, still looking ahead, does not turn you.
    await a.run(`Watashiwa.world.respawn()`);
    await key('keyDown', ...DOWN[0]); await a.until(`Watashiwa.world.speed > 4`, 'running to the right');
    await key('keyDown', ...DOWN[2]); await key('keyUp', ...DOWN[2]); await a.until(`Watashiwa.world.position().air > 0.6`, 'a jump to the side');
    const across = await a.run(`Math.cos(Watashiwa.world.facing - Watashiwa.world.yaw - Math.PI)`);
    assert.ok(Math.abs(across) < 0.4 && await faced() > 0.9, `still facing the side in the air: ${across}`);
    await a.shot('watashiwa-side-jump');
    await key('keyUp', ...DOWN[0]); await a.until(`Watashiwa.world.position().air === 0`, 'landing');
    // A key pressed only once in the air moves you: a jump forward, then D takes it to the right.
    await a.run(`Watashiwa.world.respawn()`);
    await key('keyDown', 'KeyW', 'w', 87); await a.until(`Watashiwa.world.speed > 4`, 'running ahead');
    await key('keyDown', ...DOWN[2]); await key('keyUp', ...DOWN[2]); await a.until(`Watashiwa.world.position().air > 0.2`, 'a jump ahead');
    await key('keyUp', 'KeyW', 'w', 87); await key('keyDown', ...DOWN[0]);
    await a.until(`Watashiwa.world.velocity.x > 2.5 && Watashiwa.world.position().air > 0`, 'moved to the right in the air');
    await key('keyUp', ...DOWN[0]); await a.until(`Watashiwa.world.position().air === 0`, 'landing');
    // W held in the air flies where you look: a jump, then a quarter turn with the mouse (as the lock would give it).
    await a.run(`Watashiwa.world.respawn()`);
    await key('keyDown', 'KeyW', 'w', 87); await key('keyDown', 'Space', ' ', 32); await key('keyUp', 'Space', ' ', 32);
    await a.until(`Watashiwa.world.position().air > 0.3`, 'a forward jump');
    const yaw0 = await a.run(`Watashiwa.world.yaw`);
    // Kept only from frames in the air: on the ground W would turn you anyway.
    await a.run(`window.__flight = null; (function see() { const w = Watashiwa.world, v = w.velocity; if (w.position().air > 0.05) { __flight = [Math.atan2(v.x, v.z), w.yaw]; requestAnimationFrame(see); } })()`);
    for (const [type, x] of [['mousePressed', 600], ['mouseMoved', 700], ['mouseMoved', 800], ['mouseReleased', 800]]) await a.on('Input.dispatchMouseEvent', { type, x, y: 300, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    await a.until(`Watashiwa.world.position().air === 0`, 'landing');
    const [flight, look] = await a.run(`__flight`);
    await key('keyUp', 'KeyW', 'w', 87);
    assert.ok(Math.abs(look - yaw0) > 0.5, `the drag turned the view: ${yaw0} to ${look}`);
    // Forward is (−sin yaw, −cos yaw): the flight is that of the view just before landing.
    const want = Math.atan2(-Math.sin(look), -Math.cos(look));
    assert.ok(Math.cos(flight - want) > 0.95, `the jump turned with the view: flying ${flight}, looking ${want}`);
    // The inventory, opened and closed with I, leaves Space to jump, not to press its button again.
    await key('keyDown', 'KeyI', 'i', 73); await key('keyUp', 'KeyI', 'i', 73); await a.until(`!document.getElementById('inventory').hidden`);
    await key('keyDown', 'KeyI', 'i', 73); await key('keyUp', 'KeyI', 'i', 73); await a.until(`document.getElementById('inventory').hidden`);
    await a.run(`document.getElementById('inv-button').click()`); await a.until(`!document.getElementById('inventory').hidden`);
    await a.run(`document.getElementById('inv-close').click()`); await a.until(`document.getElementById('inventory').hidden`);
    await a.on('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Space', key: ' ', windowsVirtualKeyCode: 32, text: ' ' });
    await a.on('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Space', key: ' ', windowsVirtualKeyCode: 32 });
    await a.until(`Watashiwa.world.position().air > 0.5`, 'Space jumps after the inventory');
    assert.equal(await a.run(`document.getElementById('inventory').hidden`), true, 'Space did not open the inventory again');
    await a.until(`Watashiwa.world.position().air === 0`, 'landing');
    // The view locked to the mouse, in and out of the menus. The browser's lock is played here, answering a moment later as
    // the real one does, because whether a test may have the real one is up to the browser; __refuse is a browser saying no.
    await a.run(`(() => {
      let on = null; window.__refuse = false;
      const tell = name => document.dispatchEvent(new Event(name));
      Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => on });
      Element.prototype.requestPointerLock = function () { return new Promise((ok, no) => setTimeout(() => { if (__refuse) { tell('pointerlockerror'); no(new Error('refused')); } else { on = this; tell('pointerlockchange'); ok(); } }, 30)); };
      document.exitPointerLock = window.__lose = () => setTimeout(() => { on = null; tell('pointerlockchange'); }, 30);
    })()`);
    const tap = async (code, k, vk) => { await key('keyDown', code, k, vk); await key('keyUp', code, k, vk); }, still = () => new Promise(ok => setTimeout(ok, 400));
    const hidden = id => `document.getElementById('${id}').hidden`, seen = `document.getElementById('relock').checkVisibility()`;
    const locked = what => a.until(`document.pointerLockElement && ${hidden('inventory')} && ${hidden('pause')} && ${hidden('relock')}`, what);
    const mouse = async () => { await tap('Escape', 'Escape', 27); await a.until(`!${hidden('pause')}`, 'the pause menu'); await a.run(`document.getElementById('mouse').click(); document.getElementById('resume').click()`); };
    await mouse(); await locked('the lock, after resuming');
    for (const [open, close] of [[['KeyI', 'i', 73], ['KeyI', 'i', 73]], [['Tab', 'Tab', 9], ['Tab', 'Tab', 9]], [['KeyI', 'i', 73], ['Escape', 'Escape', 27]], [['KeyI', 'i', 73], null]]) {
      await tap(...open); await a.until(`!document.pointerLockElement && !${hidden('inventory')}`, 'the inventory with the pointer free');
      await still(); assert.equal(await a.run(seen), false, 'no hint over the inventory');
      if (close) await tap(...close); else await a.run(`document.getElementById('inv-close').click()`);
      await locked(`the lock again after ${open[0]} and ${close ? close[0] : 'the close button'}`);
    }
    // Opened and closed before the browser has let go of the mouse: locked again, not paused.
    await a.run(`(() => { const i = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyI', key: 'i', bubbles: true, cancelable: true })); i(); i(); })()`);
    await still(); await locked('the lock after a quick look');
    // Escape takes the lock from the page, which pauses; resuming with a refusal shows the hint, and a click on it locks.
    await a.run(`__refuse = true; __lose()`); await a.until(`!${hidden('pause')}`, 'a lost lock pauses');
    await still(); assert.equal(await a.run(seen), false, 'no hint over the pause menu');
    await tap('Escape', 'Escape', 27); await a.until(seen, 'the hint to click');
    await a.shot('watashiwa-hint');
    await a.run(`__refuse = false; document.getElementById('relock').click()`); await locked('the lock from the hint');
    await mouse(); await a.until(`!document.pointerLockElement`, 'the mouse free');
    await still(); assert.equal(await a.run(seen), false, 'no hint with the lock off');
    await a.run(`Watashiwa.world.respawn()`);
    await a.run(`Watashiwa.world.enemies.forEach(e => { if (Math.abs(e.x) < 60) e.x += 100; })`);
    await a.shot('watashiwa-world');
    await a.run(`(() => { const p = Watashiwa.world.position(), e = Watashiwa.world.enemies.find(e => e.area === 'village' && e.mode === 'read'); e.cooldown = 0; e.x = p.x + 0.6; e.z = p.z; })()`);
    await a.until(`Watashiwa.met`, 'an enemy met');
    assert.equal(await a.run(`Watashiwa.world.enemies.find(e => e.id === Watashiwa.met).area`), 'village');
    await a.shot('watashiwa-met');
  }
  step('Watashiwa: a pixel island, walked with the keyboard, and an enemy met');
  {
    // A duel: every question answered right until the enemy falls; the answers are Kana practice, kept in the account.
    const w = a.run, KEYS = { 1: 49, 2: 50, 3: 51, 4: 52 };
    const press = async (key, code) => { for (const type of ['keyDown', 'keyUp']) await a.on('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: KEYS[key] || 0 }); };
    const answerRight = async () => {
      const q = await w(`(() => { const q = Watashiwa.duel?.q; return q && !q.done ? { romaji: q.romaji, right: q.items ? q.items.indexOf(q.item) : -1 } : null; })()`);
      if (!q) return;
      if (q.right >= 0) await press(String(q.right + 1), `Digit${q.right + 1}`);
      else { await a.until(`document.activeElement?.id === 'answer'`, 'the answer box'); await a.on('Input.insertText', { text: q.romaji }); }
    };
    const meet = async (mode, area = 'village') => {
      await w(`Watashiwa.duel = null; Watashiwa.met = null`);
      await w(`(() => { const p = Watashiwa.world.position(), e = Watashiwa.world.enemies.find(e => e.area === '${area}' && e.mode === '${mode}' && !(e.gone > 0)); e.cooldown = 0; e.x = p.x + 0.5; e.z = p.z; })()`);
      await a.until(`Watashiwa.duel?.q && document.getElementById('duel').checkVisibility()`, `a ${mode} duel`);
    };
    const facts = () => w(`Object.keys(JSON.parse(localStorage.getItem('${KANA}') || '{}').facts || {}).length`), before = await facts();
    await a.until(`Watashiwa.duel?.q && document.getElementById('duel').checkVisibility()`, 'the duel with the enemy met');
    assert.equal(await w(`Watashiwa.world.enemies.find(e => e.id === Watashiwa.met).mode`), 'read');
    await a.shot('watashiwa-duel');
    // Letters typed into the answer do not walk, and Escape there does not pause.
    const at = await w(`JSON.stringify(Watashiwa.world.position())`);
    await a.until(`document.activeElement?.id === 'answer'`, 'the answer box');
    await a.on('Input.insertText', { text: 'wasd' }); await new Promise(ok => setTimeout(ok, 300));
    assert.equal(await w(`JSON.stringify(Watashiwa.world.position())`), at);
    await a.shot('watashiwa-duel-wrong');
    await press('Escape', 'Escape'); assert.equal(await w(`document.getElementById('pause').hidden`), true);
    await w(`document.getElementById('answer').value = ''`);
    // A hidden page stops the clock.
    await w(`Object.defineProperty(document, 'visibilityState', { get: () => 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange'))`);
    await new Promise(ok => setTimeout(ok, 3000));
    await w(`delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange'))`);
    await w(`Loot.roll = () => Loot.BY_ID.get('crown')`); // what this win drops
    await w(`Watashiwa.save.beaten.village = 1`); // so this win is the second, which unlocks the rollers
    for (let i = 0; i < 40 && await w(`!Watashiwa.duel.over`); i++) { await answerRight(); await new Promise(ok => setTimeout(ok, 150)); }
    // When it ends, the duel box stays as a summary of every question, until Continue.
    await a.until(`Watashiwa.duel.over === 'won' && !!document.querySelector('#duel .summary')`, 'the summary');
    await new Promise(ok => setTimeout(ok, 1500));
    assert.equal(await w(`document.getElementById('duel').hidden`), false, 'the summary stays');
    assert.equal(await w(`document.querySelectorAll('#duel .summary li').length`), await w(`Watashiwa.duel.asked.length`));
    assert.equal(await w(`Watashiwa.world.state`), 'duel', 'nobody else is met while it shows');
    assert.match(await w(`document.querySelector('#duel .drop.legendary').textContent`), /Dropped: Crown legendary hat.*New/);
    await a.shot('watashiwa-summary');
    await w(`document.getElementById('continue').click()`);
    await a.until(`document.getElementById('duel').hidden && Watashiwa.world.state === 'walk'`, 'won');
    assert.match(await w(`document.getElementById('message').textContent`), /Rollers/, 'the unlock is said');
    // The inventory: you on each ride, spinning; the rollers are new; locked rides say how many more; pick one.
    await w(`document.getElementById('inv-button').click()`);
    await a.until(`!document.getElementById('inventory').hidden && document.querySelectorAll('#inv-tiles button').length === 8`, 'the inventory');
    assert.match(await w(`document.querySelector('#inv-tiles [data-ride=rollers]').textContent`), /new/);
    assert.match(await w(`document.querySelector('#inv-tiles [data-ride=skate]').textContent`), /3 more/);
    await w(`document.querySelector('#inv-tiles [data-ride=car]').click()`);
    assert.match(await w(`document.querySelector('.inv-name').textContent`), /22 more enemies/);
    assert.equal(await w(`document.getElementById('ride-this').disabled`), true, 'a locked ride cannot be picked');
    const still = await w(`JSON.stringify(Watashiwa.world.position())`);
    await a.on('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
    await new Promise(ok => setTimeout(ok, 500));
    await a.on('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
    assert.equal(await w(`JSON.stringify(Watashiwa.world.position())`), still, 'the game stands still while it is open');
    await w(`document.querySelector('#inv-tiles [data-ride=rollers]').click()`);
    assert.equal(await w(`JSON.parse(localStorage.getItem('watashiwa.v1')).seen.includes('rollers')`), true, 'looked at: no longer new');
    await new Promise(ok => setTimeout(ok, 400)); await a.shot('watashiwa-inventory');
    await w(`document.getElementById('ride-this').click()`);
    assert.equal(await w(`document.getElementById('inventory').hidden`), true);
    assert.equal(await w(`Watashiwa.world.ride`), 'rollers');
    assert.equal(await w(`JSON.parse(localStorage.getItem('watashiwa.v1')).ride`), 'rollers');
    // I opens it too; the Found page lists the kana met in the duel; Escape closes it, without pausing.
    await a.on('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyI', key: 'i', windowsVirtualKeyCode: 73 });
    await a.on('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyI', key: 'i', windowsVirtualKeyCode: 73 });
    await a.until(`!document.getElementById('inventory').hidden`, 'I opens the inventory');
    await w(`document.getElementById('tab-found').click()`);
    assert.ok(await w(`document.querySelectorAll('.kana-grid .k').length`) > 0, 'kana found');
    await a.shot('watashiwa-found');
    await a.on('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Escape', key: 'Escape', windowsVirtualKeyCode: 27 });
    await a.on('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Escape', key: 'Escape', windowsVirtualKeyCode: 27 });
    await a.until(`document.getElementById('inventory').hidden && document.getElementById('pause').hidden`, 'Escape closes it, without pausing');
    await w(`Watashiwa.world.setRide('walk')`);
    const times = await w(`Object.values(JSON.parse(localStorage.getItem('${KANA}')).facts).flat().filter(t => t > 0)`);
    assert.ok(times.every(t => t < 3000), `no answer took the hidden 3 seconds: ${times}`);
    assert.ok(await facts() > before, 'Kana progress grew');
    await a.until(saved(KANA)); assert.deepEqual(await w(`${stored(KANA)}.then(d => Object.keys(d.value.facts).length)`), await facts());
    assert.equal(await w(`JSON.parse(localStorage.getItem('watashiwa.v1')).beaten.village`), 2);
    // With no Japanese voice, an enemy that would say the kana shows the romaji instead.
    await w(`speechSynthesis.getVoices = () => []`);
    await meet('listen'); assert.equal(await w(`Watashiwa.duel.q.mode`), 'recall');
    // The question shows with its clock already running, never before.
    assert.equal(await w(`Watashiwa.duel.pausedAt`), null, 'the clock runs once the question shows');
    // Cmd with a number belongs to the browser, not to the duel.
    const answeredCount = () => w(`Watashiwa.duel.log.length + ':' + Watashiwa.duel.q.done`), was = await answeredCount();
    for (const type of ['keyDown', 'keyUp']) await a.on('Input.dispatchKeyEvent', { type, key: '1', code: 'Digit1', windowsVirtualKeyCode: 49, modifiers: 4 });
    assert.equal(await answeredCount(), was, 'Cmd+1 is not an answer');
    // Another window in front stops the clock, and it runs again on return.
    await w(`dispatchEvent(new Event('blur'))`); assert.notEqual(await w(`Watashiwa.duel.pausedAt`), null, 'blur stops the clock');
    await w(`dispatchEvent(new Event('focus'))`); assert.equal(await w(`Watashiwa.duel.pausedAt`), null, 'focus starts it');
    // Escape when not typing pauses, and the clock with it.
    await press('Escape', 'Escape'); await a.until(`!document.getElementById('pause').hidden`, 'paused'); await a.shot('watashiwa-pause');
    // While paused the question is out of sight, and cannot be answered.
    assert.equal(await w(`getComputedStyle(document.getElementById('duel')).visibility`), 'hidden');
    const held = await answeredCount(); await w(`document.querySelectorAll('#options button').forEach(b => b.click())`);
    assert.equal(await answeredCount(), held, 'no answers while paused');
    assert.equal(await w(`Watashiwa.duel.pausedAt !== null`), true);
    await w(`document.getElementById('resume').click()`); assert.equal(await w(`Watashiwa.duel.pausedAt`), null);
    // Hidden just after a right answer: the next question waits with its clock stopped.
    await a.until(`!Watashiwa.duel.q.done`, 'a question');
    await w(`(q => { document.querySelectorAll('#options button')[q.items.indexOf(q.item)].click(); Object.defineProperty(document, 'visibilityState', { get: () => 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); })(Watashiwa.duel.q)`);
    await new Promise(ok => setTimeout(ok, 800));
    assert.notEqual(await w(`Watashiwa.duel.pausedAt`), null, 'the next question waits while hidden');
    await w(`delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange'))`);
    // Losing: wrong answers until your health is gone, and you wake in the village.
    await w(`Watashiwa.duel.foe = 9999`); // so the new kana, which must be answered right, cannot win it
    for (let i = 0; i < 60 && await w(`!Watashiwa.duel.over`); i++) {
      await a.until(`Watashiwa.duel.over || !Watashiwa.duel.q.done`, 'the next question'); if (await w(`!!Watashiwa.duel.over`)) break;
      const wrong = await w(`(() => { const q = Watashiwa.duel.q; return q.items.findIndex(o => o !== q.item); })()`);
      // A new kana or a retype has to be answered right to go on; anything else is answered wrong.
      await w(`(q => document.querySelectorAll('#options button')[q.retyping || q.fresh ? q.items.indexOf(q.item) : ${wrong}].click())(Watashiwa.duel.q)`);
      await new Promise(ok => setTimeout(ok, 100));
    }
    await a.until(`Watashiwa.duel.over === 'lost' && !!document.querySelector('#duel .summary')`, 'the summary');
    await press('Enter', 'Enter');
    await a.until(`Watashiwa.duel.over === 'lost' && Watashiwa.world.state === 'walk'`, 'lost');
    assert.deepEqual(await w(`(p => [Math.round(p.x), Math.round(p.z), p.area])(Watashiwa.world.position())`), [0, 6, 'village']);
  }
  step('Watashiwa: a duel won by answering, counted as Kana practice; paused, hidden and lost');
  {
    // A model of its own for every kind of enemy, and every head shape and hair style of a face in 3D.
    const kinds = await a.run(`[...new Set(Areas.AREAS.flatMap(a => a.enemies.map(e => e.kind)))]`);
    const looks = await a.run(`(() => {
      const box = new THREE.Box3(), size = new THREE.Vector3();
      const look = g => { let n = 0; g.traverse(o => { if (o.isMesh) n++; }); box.setFromObject(g).getSize(size); return n + ':' + [size.x, size.y, size.z].map(v => v.toFixed(2)).join(); };
      return Object.fromEntries(${JSON.stringify(kinds)}.map(k => [k, Models.has(k) ? look(Models.make(k).group) : 'none']));
    })()`);
    assert.ok(Object.values(looks).every(l => l !== 'none'), JSON.stringify(looks));
    assert.equal(new Set(Object.values(looks)).size, kinds.length, `every kind looks different: ${JSON.stringify(looks)}`);
    const faces = await a.run(`(async () => {
      const missing = [...Face.HAIR.filter(h => !Models.HAIR[h]), ...Object.keys(Face.SHAPES).filter(s => !Models.HEADS[s])];
      const heads = new Set(Object.keys(Face.SHAPES).map(shape => { const g = Models.make('person', { face: Face.sanitize({ face: { shape } }) }).head; return g.scale.toArray().join() + g.children.length; }));
      const hair = new Set(Face.HAIR.map(style => { let n = 0; Models.make('person', { face: Face.sanitize({ hair: { style } }) }).hair.traverse(o => { if (o.isMesh) n++; }); return style === 'none' ? 'none' : n; }));
      const drawn = await Promise.all(Face.HAIR.map(style => FaceTexture.make(Face.sanitize({ hair: { style } })).then(() => true, () => false)));
      return { missing, heads: heads.size, hair: hair.size, drawn: drawn.every(Boolean) };
    })()`);
    assert.deepEqual(faces.missing, []); assert.equal(faces.drawn, true);
    assert.ok(faces.heads >= 6 && faces.hair >= 6, JSON.stringify(faces));
    // Eyes, mouths and glasses are blocks on the head, each style its own, and are not also drawn flat on the face.
    const parts = await a.run(`(() => {
      const look = (face, name) => { const head = Models.make('person', { face: Face.sanitize(face) }).head, o = head.getObjectByName(name); if (!o) return 'none';
        head.updateMatrixWorld(true);
        const l = []; o.traverse(m => { if (m.isMesh) l.push(m.geometry.parameters.width.toFixed(3) + m.getWorldPosition(new THREE.Vector3()).toArray().map(n => n.toFixed(3)).join()); }); return l.join(';'); };
      return {
        eyes: new Set(Face.EYES.map(style => look({ eyes: { style } }, 'eyes'))).size,
        mouths: new Set(Face.MOUTHS.map(style => look({ mouth: { style } }, 'mouth'))).size,
        glasses: Face.GLASSES.map(glasses => look({ extras: { glasses } }, 'glasses')),
        moved: look({ eyes: { y: 3, gap: 2 } }, 'eyes') !== look({}, 'eyes'),
      };
    })()`);
    assert.equal(parts.eyes, 8, JSON.stringify(parts)); assert.equal(parts.mouths, 8, JSON.stringify(parts));
    assert.equal(parts.glasses[0], 'none'); assert.equal(new Set(parts.glasses.slice(1)).size, 4, JSON.stringify(parts.glasses));
    assert.equal(parts.moved, true, 'the eyes follow where the face puts them');
    assert.equal(await a.run(`FaceTexture.LEAVE.join()`), 'eyes,mouth,glasses');
    // Every ride has its own model on the person, and changing back to walking takes it all away.
    const rides = await a.run(`(() => {
      const p = Models.make('person', { face: Face.sanitize({}) });
      const meshes = () => { const l = []; p.group.traverse(o => { if (o.isMesh && o.userData.ride) l.push(o.geometry.parameters.width.toFixed(2) + o.geometry.parameters.height.toFixed(2)); }); return l.sort().join(); };
      const looks = {};
      for (const r of Rides.RIDES) { const made = Models.ride(p, r.id); p.animate(1.3, true, { air: 0, time: 2 }); looks[r.id] = (made && made.id === r.id) ? meshes() : 'missing'; }
      Models.ride(p, 'walk');
      return { looks, after: meshes() };
    })()`);
    assert.equal(rides.looks.walk, '', 'walking adds nothing');
    const others = ['walk', 'drippy', 'rollers', 'skate', 'pogo', 'scooter', 'bike', 'car'].filter(id => id !== 'walk').map(id => rides.looks[id]);
    assert.ok(others.every(l => l && l !== 'missing'), JSON.stringify(rides.looks));
    assert.equal(new Set(others).size, 7, 'every ride looks different');
    assert.equal(rides.after, '', 'back to walking leaves nothing behind');
    // Everyone in a row, for the picture.
    await a.run(`(() => { const p = Watashiwa.world.position(); Watashiwa.world.gallery(${JSON.stringify(kinds)}, p); })()`);
    await new Promise(ok => setTimeout(ok, 600)); await a.shot('watashiwa-kinds');
  }
  {
    // The wardrobe: the crown just dropped can be worn, and is kept; what is not found is a shadow that says where it drops.
    const kept = () => a.run(`JSON.parse(localStorage.getItem('watashiwa.v1'))`);
    assert.equal((await kept()).items.crown, 1);
    await a.run(`document.getElementById('inv-button').click(); document.getElementById('tab-wear').click()`);
    await a.until(`document.querySelectorAll('.slots button').length === 8 && document.querySelector('[data-thing=crown]')`, 'the wardrobe');
    await a.run(`document.querySelector('[data-thing=lava-horns]').click()`);
    assert.match(await a.run(`document.querySelector('.inv-wear .inv-name').textContent`), /Lava horns, epic: not found yet, dropped in the volcano/);
    assert.deepEqual((await kept()).worn, {}, 'what is not found cannot be worn');
    await a.run(`document.querySelector('[data-thing=crown]').click()`); assert.deepEqual((await kept()).worn, { hat: 'crown' });
    await new Promise(ok => setTimeout(ok, 400)); await a.shot('watashiwa-wardrobe');
    await a.run(`document.querySelector('[data-thing=crown]').click()`); assert.deepEqual((await kept()).worn, {}, 'again takes it off');
    await a.run(`document.getElementById('inv-close').click()`);
    // Every slot, all found, to look at; and every single thing adds something to the model and is taken away again.
    const bare = await a.run(`(() => {
      const count = m => { let n = 0; m.group.traverse(() => n++); return n + ':' + m.shirts.map(s => s.material.uuid); };
      const m = Models.make('person', { face: null }), was = count(m);
      return Loot.ITEMS.filter(i => { Models.wear(m, { [i.slot]: i.id }); m.animate(1, true, { time: 1 }); const on = count(m); Models.wear(m, {}); return on === was || count(m) !== was; }).map(i => i.id);
    })()`);
    assert.deepEqual(bare, [], 'things that draw nothing, or stay behind');
    await a.run(`window.__had = JSON.stringify([Watashiwa.save.items, Watashiwa.save.worn]); Loot.ITEMS.forEach(i => { Watashiwa.save.items[i.id] = 1; });
      document.getElementById('inv-button').click(); document.getElementById('tab-wear').click()`);
    for (const s of ['aura', 'hat', 'glasses', 'suit', 'cape', 'beard', 'ride', 'weapon']) {
      await a.run(`document.querySelector('[data-slot=${s}]').click(); [...document.querySelectorAll('#things button')].at(-1).click()`);
      await new Promise(ok => setTimeout(ok, 300)); await a.shot(`watashiwa-wear-${s}`);
    }
    await a.run(`document.getElementById('inv-close').click()`); await new Promise(ok => setTimeout(ok, 500)); await a.shot('watashiwa-dressed');
    await a.run(`[Watashiwa.save.items, Watashiwa.save.worn] = JSON.parse(__had); localStorage.setItem('watashiwa.v1', JSON.stringify(Watashiwa.save)); Watashiwa.world.wear({})`);
  }
  step('Watashiwa: enemies drop things, and the wardrobe wears them');
  step('Watashiwa: every kind of enemy has its own model, and every face shape and hair style is drawn');
  {
    // A closed gate stops you and says what opens it.
    // For so long in the game's time, which goes on by at most a tenth of a second for each picture (world.js), however slowly this computer draws.
    const hold = async ms => { await a.on('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 }); await a.run(`new Promise(ok => { let left = ${ms}, last = performance.now(); (function look(now) { left -= Math.min(100, Math.max(0, now - last)); last = now; if (left > 0) requestAnimationFrame(look); else ok(); })(last); })`); await a.on('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 }); };
    const reach = async area => { const w = { code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 }; await a.on('Input.dispatchKeyEvent', { type: 'keyDown', ...w }); await a.until(`Watashiwa.world.position().area === '${area}'`, `walking to the ${area}`); await a.on('Input.dispatchKeyEvent', { type: 'keyUp', ...w }); };
    const play = async () => { await a.go('/watashiwa/', `window.Watashiwa?.world?.enemies.length > 0`); await a.run(`document.getElementById('play').click(); Watashiwa.world.enemies.forEach(e => { e.x += 100; e.cooldown = 999; })`); };
    await a.run(`localStorage.setItem('watashiwa.v1', JSON.stringify({ at: { x: 0, z: -16, area: 'village' }, beaten: {}, sound: false, updated: Date.now() }))`);
    await play(); await hold(1500);
    assert.ok(await a.run(`Watashiwa.world.position().z > -20`), 'the gate holds');
    assert.match(await a.run(`document.getElementById('message').textContent`), /forest opens once/);
    await a.shot('watashiwa-gate');
    // With every area open: enemies everywhere, a boss in the castle, and through the gate you go.
    await a.run(`localStorage.setItem('watashiwa.v1', JSON.stringify({ at: { x: 0, z: -16, area: 'village' }, beaten: Object.fromEntries(Areas.AREAS.map(a => [a.id, a.toOpen === Infinity ? 0 : a.toOpen])), sound: false, updated: Date.now() }))`);
    await play();
    const areas = await a.run(`(() => { const n = {}; for (const e of Watashiwa.world.enemies) n[e.area] = (n[e.area] || 0) + 1; return n; })()`);
    assert.deepEqual(Object.keys(areas).sort(), ['castle', 'caves', 'forest', 'village', 'volcano']);
    assert.equal(await a.run(`Watashiwa.world.enemies.filter(e => e.area === 'volcano' && e.kind === 'dragon').length`), 1, 'the dragon');
    assert.equal(await a.run(`(() => { const castle = Watashiwa.world.enemies.filter(e => e.area === 'castle'); const boss = castle.find(e => e.kind === 'boss'); return !!boss && castle.every(e => e === boss || e.spec.health < boss.spec.health); })()`), true);
    await reach('forest');
    await a.shot('watashiwa-forest');
    // From behind the castle's boss, through the passage in the keep, to the volcano.
    await a.run(`localStorage.setItem('watashiwa.v1', JSON.stringify({ at: { x: 0, z: -109, area: 'castle' }, beaten: Object.fromEntries(Areas.AREAS.map(a => [a.id, a.toOpen === Infinity ? 0 : a.toOpen])), sound: false, updated: Date.now() }))`);
    await play(); await reach('volcano');
    await hold(1200); await a.run(`Watashiwa.world.setRide && 0`); await a.shot('watashiwa-volcano');
    assert.equal(await a.run(`(() => { const z = Watashiwa.world.position().z; return z > -125 + 1.5; })()`), true, 'the lava river stops you');
    await hold(1500); assert.equal(await a.run(`Watashiwa.world.position().z > -125 + 1.5`), true, 'still on this side of the lava');
    await a.run(`localStorage.removeItem('watashiwa.v1')`);
  }
  step('Watashiwa: gates open area by area, the castle has its boss, and past it the volcano its dragon');
  {
    // Kana open in another tab: when it saves, it keeps what Watashiwa wrote in the meantime.
    await a.go('/kana-trainer/', synced);
    const key = await a.run(`Kana.factKey('read', 'h', Kana.BY_ID.get('け'))`);
    await a.run(`(() => { const d = JSON.parse(localStorage.getItem('${KANA}')); d.facts['${key}'] = [777]; localStorage.setItem('${KANA}', JSON.stringify(d)); })()`);
    await a.run(`document.querySelector('#practice input[type=radio]:not(:checked)').click()`);
    assert.deepEqual(await a.run(`JSON.parse(localStorage.getItem('${KANA}')).facts['${key}']`), [777]);
  }
  step('Watashiwa and Kana in two tabs keep each other\'s answers');

  {
    // Kana's Grammar: lessons in order; one opens with its examples, said as they are said (は as wa), and a check.
    await a.go('/kana-trainer/', `[...document.querySelectorAll('main')].some(m => !m.hidden)`);
    await a.run(`document.querySelector('nav [data-go=grammar]').click()`);
    await a.until(`document.querySelectorAll('#grammar ol.lessons button').length >= 12`, 'the lessons');
    await a.run(`document.querySelector('#grammar [data-lesson=wa]').click()`);
    assert.equal(await a.run(`document.querySelectorAll('#grammar .example').length`), 3);
    assert.match(await a.run(`document.querySelector('#grammar .example .romaji').textContent`), /^watashi wa gakusei desu$/);
    assert.match(await a.run(`document.querySelector('#grammar .said').textContent`), /said “wa”/);
    await a.run(`[...document.querySelectorAll('#grammar .options button')].find(b => b.textContent === 'を').click()`);
    assert.equal(await a.run(`document.querySelector('#grammar .result').textContent`), 'It is は.');
    assert.equal(await a.run(`document.querySelectorAll('#grammar .options button:disabled').length`), 4);
    await a.shot('kana-grammar');
    // Japanese grammar is not there when Kana is in Turkish.
    await a.run(`localStorage.setItem('kana-trainer.language', 'tr')`); await a.go('/kana-trainer/', `[...document.querySelectorAll('main')].some(m => !m.hidden)`);
    assert.equal(await a.run(`document.querySelector('nav [data-go=grammar]').checkVisibility()`), false);
    await a.run(`localStorage.removeItem('kana-trainer.language')`);
  }
  step('Kana: a Grammar tab, lesson by lesson, with examples and a check; not in Turkish');

  {
    // Two players: each sees the other, with their name; walking into each other starts a race the site judges.
    const b = await device(); await b.on('Emulation.setFocusEmulationEnabled', { enabled: true });
    await b.go('/dev/sign-in?user=bob');
    const enter = async (t, at) => {
      await t.go('/watashiwa/', `window.Watashiwa?.world?.enemies.length > 0`);
      await t.run(`localStorage.setItem('watashiwa.v1', JSON.stringify({ at: ${JSON.stringify(at)}, beaten: {}, items: { crown: 1 }, worn: { hat: 'crown' }, updated: Date.now() }))`);
      await t.go('/watashiwa/', `window.Watashiwa?.world?.enemies.length > 0`);
      await t.run(`Watashiwa.world.enemies.forEach(e => { e.x += 100; }); document.getElementById('play').click()`);
    };
    await enter(a, { x: 0, z: 1, area: 'village' }); await enter(b, { x: 0, z: 4.5, area: 'village' });
    await a.until(`Watashiwa.world.others.some(o => o.name === 'bob')`, 'amy sees bob');
    await b.until(`Watashiwa.world.others.some(o => o.name === 'amy')`, 'bob sees amy');
    await b.until(`Watashiwa.world.others.find(o => o.name === 'amy').worn.hat === 'crown'`, 'bob sees what amy wears');
    await a.shot('watashiwa-together');
    await b.on('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
    await b.until(`!!Watashiwa.pvp || Watashiwa.world.position().z < 0`, 'bob walks to amy');
    await b.on('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
    await a.until(`Watashiwa.pvp?.against === 'bob' && document.getElementById('duel').checkVisibility()`, 'a race for amy');
    await b.until(`Watashiwa.pvp?.against === 'amy'`, 'a race for bob');
    assert.match(await b.run(`document.getElementById('duel').textContent`), /you see each question first/, 'bob has met fewer kana');
    // bob answers right four times, as each question comes; amy does not answer. The right reading, from the kana shown.
    for (let i = 0; i < 4; i++) {
      await b.until(`(q => q && !q.done && q.chose === null)(Watashiwa.pvp?.q)`, `question ${i + 1} for bob`);
      if (i === 0) await a.shot('watashiwa-pvp');
      await b.run(`(() => { const q = Watashiwa.pvp.q, item = Kana.ITEMS.find(k => Kana.kana(k, 'h') === q.text || Kana.kana(k, 'k') === q.text);
        document.querySelectorAll('#options button')[q.options.indexOf(item.romaji)].click(); })()`);
      await b.until(`Watashiwa.pvp.q.done`, `question ${i + 1} judged`);
    }
    await b.until(`/You beat amy!/.test(document.getElementById('duel').textContent)`, 'bob won');
    await a.until(`/bob beat you/.test(document.getElementById('duel').textContent)`, 'amy lost');
    assert.equal(await a.run(`document.querySelectorAll('#duel ul.summary li.missed').length`), 4);
    for (const t of [a, b]) { await t.run(`document.getElementById('continue').click()`); await t.until(`!Watashiwa.pvp && Watashiwa.world.state === 'walk'`); }
    // The leaderboard, in the inventory.
    await a.run(`document.getElementById('inv-button').click()`); await a.until(`!document.getElementById('inventory').hidden`);
    await a.run(`document.getElementById('tab-duels').click()`);
    await a.until(`document.querySelectorAll('.inv-duels tbody tr').length === 2`, 'the leaderboard');
    assert.deepEqual(await a.run(`[...document.querySelectorAll('.inv-duels tbody tr')].map(r => r.textContent)`), ['1bob10', '2amy01']);
    await a.shot('watashiwa-duels');
    await a.run(`document.getElementById('inv-close').click()`);
    // bob closes the game: amy sees him go.
    await b.go('/');
    await a.until(`!Watashiwa.world.others.some(o => o.name === 'bob')`, 'bob is gone').catch(async e => { throw new Error(`${e.message}: ${await a.run('JSON.stringify(Watashiwa.world.others)')}`); });
    await a.run(`localStorage.removeItem('watashiwa.v1')`);
  }
  step('Watashiwa together: players see each other, race when they meet, and a leaderboard keeps the results');
  }
  if (part === 'all' || part === 'ads') {
    // The ad before the first app of the day: 30 seconds that Escape, a hidden page and the app behind cannot shorten.
    const v = await device({ ads: 'doomdipper' }), other = await device(); const wait = ms => new Promise(r => setTimeout(r, ms));
    await other.go('/dev/sign-in?user=bob'); await v.go('/dev/sign-in?user=amy');
    // Meanwhile on a phone, upright and then on its side: all of it fits, and nothing scrolls.
    const phone = (async () => {
      const p = await device({ ads: 'doomdipper' }), turned = (width, height) => { size = [width, height]; return p.on('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true }); };
      let size; await turned(375, 667); await p.on('Emulation.setTouchEmulationEnabled', { enabled: true }); await p.on('Emulation.setFocusEmulationEnabled', { enabled: true });
      await p.go('/dev/sign-in?user=cat'); await p.go('/kana-trainer/', `document.getElementById('spot-watch')?.disabled === false`);
      const [x, y] = await p.run(`(r => [r.x + r.width / 2, r.y + r.height / 2])(document.getElementById('spot-watch').getBoundingClientRect())`);
      await p.tap(x, y); await p.until(`!document.getElementById('spot-watch')`, 'the tap starts it');
      const from = Date.now(), at = async (s, name) => {
        await wait(Math.max(0, s * 1000 - (Date.now() - from)));
        assert.deepEqual(await p.run(`[...document.querySelectorAll('#spot p, #spot .spot-stage')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > ${size[0]} + 1 || r.top < -1 || r.bottom > ${size[1]} + 1); }).map(e => e.className)`), [], `${name}: off the screen`);
        if (shots) writeFileSync(join(shots, `${name}.png`), Buffer.from((await p.on('Page.captureScreenshot')).data, 'base64'));
      };
      await at(2, 'ad-phone-1'); await at(6.5, 'ad-phone-2'); await at(10.5, 'ad-phone-3'); await at(15, 'ad-phone-4');
      await turned(667, 375); await at(17.5, 'ad-phone-side-1'); await at(22, 'ad-phone-side-2'); await turned(375, 667); await at(24, 'ad-phone-5'); await at(28, 'ad-phone-6');
      await p.until(`!document.getElementById('spot') && document.querySelector('main:not([hidden])')`, 'the app opens on the phone');
    })(); phone.catch(() => {});
    await v.on('Emulation.setFocusEmulationEnabled', { enabled: true }); // a tab behind another draws no frames
    await v.go('/kana-trainer/', `document.getElementById('spot-watch')?.disabled === false`); await v.shot('ad-start');
    assert.equal(await v.run(`!!window.KanaApp || !!document.querySelector('main:not([hidden])')`), false, 'the app waits');
    const from = Date.now(); await v.run(`document.getElementById('spot-watch').click()`);
    const at = async (s, name) => { await wait(Math.max(0, s * 1000 - (Date.now() - from))); await v.shot(name); };
    await at(2, 'ad-1'); await at(3.4, 'ad-2'); assert.match(await v.run(`document.querySelector('#spot .spot-left').textContent`), /^Ad: 2\d seconds left$/);
    for (const type of ['keyDown', 'keyUp']) await v.on('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    assert.equal(await v.run(`document.querySelectorAll('#spot button').length`), 0, 'nothing to skip it with');
    assert.equal(await v.run(`[...document.body.children].every(e => e.id === 'spot' || e.inert || e.tagName === 'SCRIPT')`), true, 'the page behind cannot be used');
    await at(7, 'ad-3'); await at(10.5, 'ad-4'); await at(13.9, 'ad-5'); await at(17.1, 'ad-6'); 
    // Hidden, the time stands still.
    const left = () => v.run(`Number(/\\d+/.exec(document.querySelector('#spot .spot-left').textContent)[0])`);
    await v.run(`Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))`); await wait(100);
    const was = await left(); await wait(2500); assert.equal(await left(), was, 'no time passes while it is hidden');
    await v.run(`delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))`);
    await at(25.5, 'ad-7'); assert.match(await v.run(`document.getElementById('spot').textContent`), /bob, real customer/); await at(30.9, 'ad-8');
    assert.ok(await v.run(`!!document.getElementById('spot')`), 'still on');
    await v.until(`!document.getElementById('spot') && document.querySelector('main:not([hidden])')`, 'the app opens after the ad');
    const took = (Date.now() - from) / 1000; assert.ok(took > 32, `it took ${took} s`);
    await v.go('/faces/', `document.querySelector('#lobby-bar, .lobby-bar')`); await wait(300); assert.equal(await v.run(`!!document.getElementById('spot')`), false, 'once a day');
    // An ad that cannot be loaded does not keep anyone from the app; nor is it counted as seen.
    await v.run(`localStorage.removeItem('lobby.ad')`); await v.on('Network.setBlockedURLs', { urls: ['*doomdipper*'] });
    await v.go('/kana-trainer/', `document.querySelector('main:not([hidden])')`); assert.equal(await v.run(`!!document.getElementById('spot') || !!localStorage.getItem('lobby.ad')`), false);
    await v.on('Network.setBlockedURLs', { urls: [] });
    await phone;
    step('the ad: 30 seconds before the first app of the day, not skipped, and out of the way if it fails');
  }
  // Every page on a phone: nothing runs off the side, and everything to tap is large enough.
  if (part === 'all' || part === 'moreads') {
    // The other animated ads, all at once and in full: one upright on a phone. The one about prompting offers a course afterwards.
    const wait = ms => new Promise(r => setTimeout(r, ms));
    for (const name of ['kiko', 'bob', 'cat', 'dan', 'amy']) await (await device()).go(`/dev/sign-in?user=${name}`);
    const watch = async (name, phone, times) => {
      const d = await device({ ads: name }); await d.go('/dev/sign-in?user=amy'); await d.on('Emulation.setFocusEmulationEnabled', { enabled: true });
      if (phone) await d.on('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 2, mobile: true });
      await d.go('/math-trainer/', `document.getElementById('spot-watch')?.disabled === false`); const from = Date.now(); await d.run(`document.getElementById('spot-watch').click()`);
      await d.run(`window.heard = { recorded: 0, device: 0 }; { const start = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer?.duration > 1) heard.recorded++; return start.apply(this, a); }; const speak = speechSynthesis.speak; speechSynthesis.speak = u => { if (u.text) heard.device++; return speak.call(speechSynthesis, u); }; }`);
      await d.run(`window.titles = new Set(); setInterval(() => titles.add(document.querySelector('#spot .spot-title')?.textContent), 50)`); // some show only briefly
      const small = [];
      for (const t of times) {
        await wait(Math.max(0, t * 1000 - (Date.now() - from)));
        // By the ad's own clock too, which falls behind where the drawing is slow.
        await d.until(`Number(/\\d+/.exec(document.querySelector('#spot .spot-left').textContent)[0]) <= ${Math.ceil(30 - t)}`, `${name} at ${t}`);
        small.push(await d.run(`document.querySelector('#spot').innerText`));
        if (phone) assert.deepEqual(await d.run(`[...document.querySelectorAll('#spot p, #spot .spot-stage')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > 376 || r.top < -1 || r.bottom > 668); }).map(e => e.className)`), [], `${name} at ${t}: off the screen`);
        if (shots) writeFileSync(join(shots, `${name}${phone ? '-phone' : ''}-${t}.png`), Buffer.from((await d.on('Page.captureScreenshot')).data, 'base64'));
      }
      const lines = await d.run(`LobbyAdScenes['${name}'].lines('X', []).length`); assert.deepEqual(await d.run('heard'), { recorded: lines, device: 0 }, `${name}: every line is a recording`);
      return Object.assign(d, { small });
    };
    // One for carrots, by someone else: paid before the offer, which could take them away from the page.
    const earns = async () => {
      const d = await device({ ads: 'prompting' }); await d.go('/dev/sign-in?user=bob'); await d.on('Emulation.setFocusEmulationEnabled', { enabled: true });
      await d.go('/drinks/', `document.getElementById('balance').textContent === '1,000 carrots'`); await d.run(`document.getElementById('watch').click()`); await d.until(`document.getElementById('spot-watch')?.disabled === false && document.getElementById('spot-stop')`);
      await d.run(`document.getElementById('spot-watch').click()`); await d.until(`document.getElementById('spot-buy') && !document.getElementById('spot-stop')`, 'the offer');
      assert.equal(await d.run(`fetch('/api/carrots').then(r => r.json()).then(r => r.carrots)`), 1100, 'paid already'); assert.equal(await d.run(`document.getElementById('spot-no').textContent`), 'No thanks');
      await d.run(`document.getElementById('spot-no').click()`); await d.until(`!document.getElementById('spot') && document.getElementById('balance').textContent === '1,100 carrots'`);
    };
    const opens = d => d.until(`!document.getElementById('spot') && document.querySelector('main:not([hidden])')`, 'the app opens');
    const all = await Promise.all([watch('goldbarren', false, [3, 6, 11.7, 16, 22, 28.5]), watch('judo', false, [3.7, 4.3, 4.7, 28.5]),
      watch('prompting', false, [3, 8, 14, 20, 28]), watch('prompting', true, [3, 8, 20, 28]).then(async d => { await d.until(`document.getElementById('spot-buy')`, 'the offer'); await d.shot('offer-phone', 375, 667); return d; }),
      watch('goldbarren', true, [11.7, 22, 28.5]), watch('judo', true, [4.3, 13.4, 28.5]),
      watch('kanpai', false, [3, 7.5, 10, 15, 19, 21, 24, 28.5]), watch('kanpai', true, [7.5, 15, 21, 24, 28.5]), earns()]);
    const [gold, judo, prompting, small, ...phones] = all.filter(Boolean); // the last gives nothing back
    assert.ok(await judo.run(`titles.has('IPPON!')`), 'a throw is scored'); assert.match(judo.small.at(-1), /Ministry of Judo/);
    for (const d of [gold, judo, ...phones]) await opens(d);
    await small.run(`document.getElementById('spot-no').click()`); await opens(small);
    await prompting.until(`document.getElementById('spot-buy')`, 'the offer'); await prompting.run(`document.getElementById('spot-buy').click()`);
    const c = prompting; await c.until(`location.pathname === '/prompt-course/' && document.querySelectorAll('#lessons section').length === 6`, 'the course');
    for (let i = 0; i < 6; i++) await c.run(`document.querySelectorAll('#lessons button')[${i}].click()`);
    assert.equal(await c.run(`document.getElementById('graduate').textContent`), 'amy'); await c.shot('course-done');
    // It is in the account, on other devices too, and nobody's carrots were touched.
    await c.until(`fetch('/api/progress/prompt-course.v1').then(r => r.json()).then(d => d.value?.done.length === 6)`, 'saved in the account');
    assert.equal(await c.run(`localStorage.getItem('dead-cert.v1')`), null); assert.equal(await c.run(`fetch('/api/progress/dead-cert.v1').then(r => r.json()).then(d => d.value ?? null)`), null);
    // There is no other way in: not on the home page, and its address leads back there.
    await small.go('/prompt-course/', `location.pathname === '/' && document.querySelector('#apps a')`); assert.equal(await small.run(`document.querySelectorAll('#apps a[href*="prompt-course"]').length`), 0);
    await small.run(`sessionStorage.setItem('prompt-course.pass', '1')`);
    await small.go('/prompt-course/', `!document.getElementById('diploma').hidden`); await small.shot('course-phone', 375, 800);
    await small.on('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 2, mobile: true }); assert.ok(await small.run(`document.documentElement.scrollWidth`) <= 376);
    step('the other ads: Goldbarren, judo, kanpai, prompting, whose course is free, and one for carrots');
  }
  if (part === 'all' || part === 'offline') {
    // Without a connection: the network is cut for the page and for the worker that keeps the site.
    const p = await device({ keeps: true }), other = await device(); await other.go('/dev/sign-in?user=bob');
    await p.go('/dev/sign-in?user=amy'); await p.go('/', `document.getElementById('offline-ready')`);
    for (const path of ['/notebook/', '/bingo/', '/drinks/', '/larp/', '/photos/', '/faces/']) await p.go(path, `navigator.serviceWorker.controller`);
    await p.go('/kana-trainer/', synced); const cut = on => { server.cut = on; return p.offline(on); }; await cut(true);
    await p.go('/', `document.getElementById('username').textContent === 'amy' && /No connection/.test(document.querySelector('.offline').textContent)`); await p.shot('offline-home', 1200, 900);
    const apps = await p.run(`[...document.querySelectorAll('#apps a')].map(a => a.getAttribute('href'))`); assert.ok(apps.length >= 10);
    const ready = { '/watashiwa/': `!!window.Watashiwa?.world`, '/dead-cert/': `document.querySelector('#runners button:not(:disabled)')`, '/bingo/': `document.querySelectorAll('#board button').length === 25`, '/notebook/': `window.Notebook`, '/drinks/': `document.querySelector('#mine li')` };
    for (const path of apps) await p.go(path, ready[path] || `document.querySelector('main:not([hidden]), .tiles, #people, #board')`);
    await p.go('/more/', `/needs a connection/.test(document.body.textContent)`);
    // Changes wait: practice, a note, a box and a drink.
    await p.go('/math-trainer/', `document.querySelector('main:not([hidden])')`); await p.run(`localStorage.getItem('${MATHS}') || localStorage.setItem('${MATHS}', '{"sessions":[]}')`); await p.run(addSession(5));
    await p.go('/notebook/', `window.Notebook`); await p.run(`document.getElementById('new').click()`); await p.until(`Notebook.current && !document.getElementById('editor').hidden`);
    await p.run(`document.getElementById('editor').focus()`); await p.on('Input.insertText', { text: 'written on the plane' }); await p.run(`Notebook.save()`); await p.until(`/1 change kept/.test(document.querySelector('.offline').textContent)`); await p.shot('offline-notebook');
    await p.go('/bingo/', ready['/bingo/']); const was = await p.run(`document.querySelectorAll('#board button')[7].getAttribute('aria-pressed')`); await p.run(`document.querySelectorAll('#board button')[7].click()`); await p.until(`/2 changes kept/.test(document.querySelector('.offline').textContent)`);
    await p.go('/notebook/', `Notebook.notes.some(n => n.body.includes('on the plane'))`);
    await cut(false); await p.run(`window.dispatchEvent(new Event('online'))`); await p.until(`document.querySelector('.offline').hidden`);
    const notes = `fetch('/api/notes').then(r => r.json()).then(d => d.notes.filter(n => n.body.includes('on the plane')).length)`; assert.equal(await other.run(notes), 1);
    assert.notEqual(await other.run(`fetch('/api/bingo').then(r => r.json()).then(d => String(d.boxes[7].checked))`), was);
    await p.go('/math-trainer/', synced); await p.until(`fetch('/api/progress/${MATHS}').then(r => r.json()).then(d => d.value?.sessions?.length > 0)`);
    // Signing out leaves nothing to read.
    await p.go('/', `document.getElementById('username').textContent`); await p.run(`document.getElementById('sign-out').click()`); await p.until(`location.pathname === '/login/'`);
    await p.go('/bingo/', `location.pathname === '/login/'`); // with a connection, the lobby still decides who may look
    await cut(true); await p.go('/', `document.getElementById('status')?.textContent`); assert.equal(await p.run(`document.getElementById('username').textContent`), ''); await cut(false);
    step('without a connection: every app opens, changes wait and arrive once, and signing out forgets');
  }
  if (part === 'all' || part === 'races') {
    // Dead Cert together, one on a computer and one on a phone: the same card, the same race, the same end.
    const p = await device(), q = await device(), D = 'window.DeadCert'; let ahead = 0; Track.now = () => Date.now() + ahead;
    await q.on('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 2, mobile: true });
    for (const [d, name] of [[p, 'ann'], [q, 'ben']]) { await d.on('Emulation.setFocusEmulationEnabled', { enabled: true }); await d.go(`/dev/sign-in?user=${name}`); await d.go('/dead-cert/', `document.querySelector('#runners button:not(:disabled)')`); }
    for (const d of [p, q]) { await d.run(`window.__old = true; document.getElementById('together').click()`); await d.until(`!window.__old && document.querySelectorAll('#players li').length && document.querySelector('#runners button:not(:disabled)')`, 'the shared card'); }
    await p.until(`document.querySelectorAll('#players li').length === 2`);
    const names = `[...document.querySelectorAll('#runners h3')].map(h => h.textContent).join()`; assert.equal(await p.run(names), await q.run(names));
    await p.run(`document.querySelector('[data-bet="0 win"]').click(); document.querySelector('[data-bet="1 place"]').click()`); await q.run(`document.querySelector('[data-bet="2 win"]').click()`);
    await q.until(`document.querySelector('#runners').textContent.includes('On it: ann (Win)')`); await p.until(`document.querySelector('#runners').textContent.includes('On it: ben (Win)')`);
    const picture = async (d, name) => { if (shots) writeFileSync(join(shots, `${name}.png`), Buffer.from((await d.on('Page.captureScreenshot')).data, 'base64')); };
    await p.run(`document.getElementById('start').click()`); await q.until(`/Starts in \\d+ seconds, or when you are ready/.test(document.getElementById('table-says').textContent)`);
    await q.run(`document.getElementById('table').scrollIntoView()`); await picture(p, 'races-card'); await picture(q, 'races-card-phone');
    await q.run(`document.getElementById('start').click()`); await p.until(`${D}.steps > 40`); await q.until(`${D}.steps > 40`);
    const [m, n] = await Promise.all([p.run(`${D}.steps`), q.run(`${D}.steps`)]); assert.ok(Math.abs(m - n) < 12, `${m} and ${n} steps`);
    assert.equal(await p.run(`${D}.save.carrots`), 900); assert.equal(await p.run(`document.getElementById('carrots').textContent`), '900');
    await p.run(`document.getElementById('cheer').click()`); await q.until(`${D}.house.cheers.length === 1`); await q.until(`/ann cheers for/.test(document.getElementById('log').textContent)`);
    assert.match(await p.run(`document.getElementById('cheer').textContent`), /2 left$/); await picture(p, 'races-run'); await picture(q, 'races-run-phone');
    // Coming back in the middle finds the race where the others are.
    await q.go('/dead-cert/?again#together', `${D}?.steps > 60`); assert.ok(Math.abs(await p.run(`${D}.house.elapsed()`) - await q.run(`${D}.house.elapsed()`)) < 1);
    const where = `(d => [d.steps, d.mode])(${D})`, [x, y] = await Promise.all([p.run(where), q.run(where)]); assert.ok(Math.abs(x[0] - y[0]) < 15, `${x} and ${y}`);
    ahead += 200_000; await env.TRACK.alarm();
    for (const d of [p, q]) await d.until(`${D}.mode === 'result' && !document.getElementById('result').hidden`, 'the results');
    const end = `JSON.stringify([${D}.race.order, document.querySelector('#result h2').textContent, [...document.querySelectorAll('#result .columns > :last-child li')].map(l => l.textContent)])`;
    assert.equal(await p.run(end), await q.run(end)); assert.match(await p.run(end), /ann/); await picture(p, 'races-result'); await picture(q, 'races-result-phone');
    await p.run(`document.querySelector('#result .primary').click()`); await p.until(`document.getElementById('race-name').textContent === 'Race 2' && document.querySelector('#runners button:not(:disabled)')`);
    // Your own races are as you left them, and the carrots are the same ones.
    const carrots = await p.run(`${D}.save.carrots`); await p.run(`window.__old = true; document.getElementById('together').click()`); await p.until(`!window.__old && document.querySelector('#runners button:not(:disabled)')`); await p.until(`${D}.save.carrots === ${carrots}`); assert.equal(await p.run(`document.getElementById('race-name').textContent`), 'Race 1');
    await q.until(`document.querySelectorAll('#players li').length === 1`); Track.now = () => Date.now();
    step('Dead Cert together: one card, one race and one result on two screens, with cheers, and back in the middle');
  }
  if (part === 'all' || part === 'career') {
    // The career: the first pack, a race of three against three, one left half way, buying and selling; and levels from betting. On a computer and on a phone.
    await Promise.all([false, true].map(async phone => {
      const p = await device(), D = 'window.DeadCert', ready = `document.querySelector('#runners button:not(:disabled)')`, end = phone ? '-phone' : '', size = phone ? [390, 780] : [1200, 900];
      const press = async key => { await p.until(`document.querySelector('#career [data-key="${key}"]:not(:disabled)')`, `the button ${key}`); await p.run(`document.querySelector('#career [data-key="${key}"]').click()`); };
      const look = async name => {
        assert.ok(await p.run('document.documentElement.scrollWidth <= innerWidth'), `${name}${end} is wider than the screen`);
        if (shots) writeFileSync(join(shots, `career-${name}${end}.png`), Buffer.from((await p.on('Page.captureScreenshot', { captureBeyondViewport: true, clip: { x: 0, y: 0, width: size[0], height: await p.run('Math.min(2600, document.documentElement.scrollHeight)'), scale: 1 } })).data, 'base64'));
      };
      const saved = key => `JSON.parse(localStorage.getItem('dead-cert.${key}.v1'))`, purse = `Number(document.getElementById('carrots').textContent.replace(/,/g, ''))`, horses = `Object.values(${saved('career')}.cards).filter(Boolean).length`;
      const go = page => p.run(`document.querySelector('[data-go=${page}]').click()`);
      const toEnd = () => p.until(`(() => { for (let i = 0; i < 400 && ${D}.mode !== 'result'; i++) ${D}.tick(0.05); return ${D}.mode === 'result'; })()`, 'the race ends');
      await p.on('Emulation.setFocusEmulationEnabled', { enabled: true }); await p.on('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: phone });
      await p.go(`/dev/sign-in?user=${phone ? 'pia' : 'max'}`); await p.go('/dead-cert/', ready);
      assert.match(await p.run(`document.getElementById('level').textContent`), /Level 1/);
      if (process.platform === 'darwin') assert.ok(await p.run(`document.querySelector('nav').offsetHeight < 60`), 'the menu fits on one line'); // Linux has wider letters
      await go('career'); await look('first');
      await press('first'); await look('sealed'); await press('next'); await look('turned'); await press('all'); await look('pack'); assert.equal(await p.run(horses), 4);
      await press('done'); await look('race'); await press('slot 0'); await look('choose'); await press('slot 0'); await press('best'); await press('start');
      await p.until(`${D}.mode === 'race' && ${D}.steps > 30`); assert.equal(await p.run(`document.querySelectorAll('#my-bets .pick button').length`), 3); assert.equal(await p.run(purse), 1000);
      await p.run(`document.querySelectorAll('#my-bets .pick button')[1].click(); document.getElementById('cheer').click()`); assert.equal(await p.run(`${saved('career')}.league.pending.cheers.length`), 1); await look('running');
      // Looking at the stable is a pause, and no second race can start meanwhile.
      await go('career'); assert.equal(await p.run(`Boolean(document.querySelector('#career [data-key=start]:not(:disabled)'))`), false); await go('races');
      await toEnd(); await look('result'); assert.equal(await p.run(`${saved('career')}.league.races`), 1);
      const won = await p.run(`${purse} - 1000`); assert.ok([20, 35, 60].includes(won), `${won} carrots`);
      await p.run(`document.querySelector('#result > .primary').click()`); await p.until(`!document.getElementById('career').hidden`);
      // Left half way: it is finished as it stood, and paid once.
      await press('start'); await p.until(`${D}.steps > 20`);
      // In 3D it is the same race, with your three to cheer for.
      if (!phone) { await p.run(`document.getElementById('walk').click()`); await p.until(`${D}.walk && document.getElementById('walk-says').hidden`, 'the 3D view'); assert.equal(await p.run(`[...document.querySelectorAll('#my-bets .pick button')].filter(b => b.checkVisibility()).length`), 3); await look('walking'); }
      await p.go('/dead-cert/?again', `!document.getElementById('career').hidden && document.querySelector('.career-note')`); await look('away');
      assert.equal(await p.run(`${saved('career')}.league.races`), 2); const after = await p.run(purse); assert.ok(after > 1000 + won);
      await p.go('/dead-cert/?once-more', ready); assert.equal(await p.run(purse), after); assert.equal(await p.run(`${saved('career')}.league.races`), 2);
      // A pack from the shop.
      await go('career'); await p.run(`[...document.querySelectorAll('.career-tabs button')].find(b => /Packs/.test(b.textContent)).click()`); await look('shop'); await press('buy paper'); await p.until(`${purse} === ${after - 250}`, 'the pack is paid for');
      await press('open'); await press('all'); await press('done'); await look('horses'); assert.equal(await p.run(horses), 7);
      await p.until(`fetch('/api/progress/dead-cert.career.v1').then(r => r.json()).then(d => d.value && Object.values(d.value.cards).filter(Boolean).length === 7)`, 'the career is saved in the account');
      // Levels: the favourite to win, until there is enough XP for level 2. The site's copy of the purse is not needed for that.
      await go('races'); await p.until(ready); const there = `(${saved('levels')}?.claimed || {})[2] === 1`;
      for (let n = 0; n < 60 && !await p.run(there); n++) {
        await p.run(`(() => { if (!document.getElementById('beg').hidden) document.getElementById('beg').click(); document.querySelector('#stake').value = Math.min(50, ${D}.save.carrots); const [i] = ${D}.now.prices.map((x, i) => [i, x.win]).sort((a, b) => a[1] - b[1])[0]; document.querySelector('[data-bet="' + i + ' win"]').click(); document.getElementById('start').click(); })()`);
        await toEnd(); if (await p.run(there)) break;
        await p.run(`document.querySelector('#result > .primary').click()`); await p.until(ready);
      }
      await look('level-up'); assert.ok(await p.run(`Boolean(document.querySelector('#result .level-up'))`), 'the new level is in the results');
      assert.match(await p.run(`document.getElementById('level').textContent`), /Level [2-9]/); await p.run(`document.getElementById('level').click()`); await look('levels');
      await p.on('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }); await look('levels-dark'); await go('career'); await look('dark');
      // From the shared course the career is one tap away too.
      await p.go('/dead-cert/?x#together', `document.querySelector('#players li')`); await p.run(`window.__old = true; document.querySelector('[data-go=career]').click()`); await p.until(`!window.__old && !document.getElementById('career').hidden && document.querySelector('.career-tabs')`, 'back at the stable');
    }));
    step('the career: packs, a race of three against three, one left half way, the shop, and levels from betting');
  }
  if (part === 'all' || part === 'court') {
    // Neigh, Your Honour, on a computer and on a phone: a case lost, tried again and won, the next one won without a mistake, and the carrots in the one purse.
    await Promise.all([false, true].map(async phone => {
      const p = await device(), $ = id => `document.getElementById('${id}')`, look = name => p.shot(`court-${name}${phone ? '-phone' : ''}`, phone ? 375 : 1000, phone ? 667 : 860);
      const small = () => phone && p.on('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 2, mobile: true });
      const fits = async where => { await small(); const bad = await p.run(`[...document.querySelectorAll('button')].filter(b => b.checkVisibility() && (b.getBoundingClientRect().right > innerWidth + 1 || b.getBoundingClientRect().height < 32)).map(b => b.textContent).concat(document.documentElement.scrollWidth > innerWidth + 1 ? ['the page is too wide'] : [])`); assert.deepEqual(bad, [], `${where} fits`); };
      const says = async (id, text, why) => assert.equal(await p.run(`${$(id)}.textContent`), text, why);
      await p.go(`/dev/sign-in?user=${phone ? 'kim' : 'lou'}`); await p.go('/horse-court/', `${$('carrots')}?.textContent === '1,000' && document.querySelectorAll('#cases button').length === 5`); await fits('the list'); await look('cases');
      if (phone) { await p.on('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true }); assert.ok(await p.run('document.documentElement.scrollWidth <= 320'), 'the list on a small phone'); await small(); }
      assert.deepEqual(await p.run(`[...document.querySelectorAll('#cases button')].map(b => b.disabled)`), [false, true, true, true, true]);
      /** Goes on until a witness can be asked something, or there is a verdict (then false). */
      const listen = () => p.run(`(async () => { for (let i = 0; i < 900 && !${$('court')}.hidden && ${$('press')}.disabled; i++) { ${$('next')}.click(); await new Promise(r => setTimeout(r, 15)); } return !${$('court')}.hidden; })()`);
      /** Shows evidence against the statement that is there. */
      const show = id => p.run(`(() => { ${$('object')}.click(); const name = Cases.CASES.flatMap(c => [...c.record, ...c.later]).find(e => e.id === '${id}').name; [...document.querySelectorAll('#evidence li')].find(li => li.querySelector('h3').textContent === name).querySelector('button').click(); })()`);
      /** Goes to the lie, and gives what proves it to be one. */
      const lie = () => p.run(`(async () => { for (let i = 0; i < 9; i++) { const said = ${$('told')}.textContent, s = Cases.CASES.flatMap(c => c.testimonies.flatMap(t => t.statements)).find(x => said.endsWith(': ' + x.text)); if (s?.lie) return [s.lie].flat()[0]; ${$('next')}.click(); ${$('next')}.click(); await new Promise(r => setTimeout(r, 15)); } })()`);
      const win = async () => { while (await listen()) await show(await lie()); }, button = text => p.run(`[...document.querySelectorAll('#after button')].find(b => b.textContent.startsWith('${text}')).click()`);
      await p.run(`document.querySelector('#cases button').click()`); assert.ok(await listen()); await fits('the court');
      if (phone) for (const [width, height] of [[320, 568], [390, 844], [667, 375], [844, 390], [375, 667]]) {
        await p.on('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
        const bad = await p.run(`(async () => { await new Promise(r => setTimeout(r, 450)); const box = ${$('box')}, says = ${$('says')}, was = [...says.childNodes], inside = e => { const b = e.getBoundingClientRect(); return b.left >= -1 && b.top >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1; };
          const bad = [...document.querySelectorAll('#stage, #box, #acts button')].filter(e => !inside(e)).map(e => 'not on the screen: ' + e.id); if (${$('stage')}.clientHeight < 200) bad.push('the room is small');
          for (const text of Cases.CASES.flatMap(c => [...c.intro, ...c.end, ...c.testimonies.flatMap(t => [...t.before, ...t.right, ['', t.hint], ...t.statements.flatMap(s => [['', s.text], ...s.press])])]).map(l => l[1])) { says.textContent = text; if (says.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom) bad.push('too long: ' + text); }
          says.replaceChildren(...was); return bad.slice(0, 5); })()`); assert.deepEqual(bad, [], `${width} by ${height}`);
      }
      await p.run(`${$('press')}.click()`); assert.equal(await p.run(`${$('shout')}.hidden ? '' : ${$('shout')}.textContent.trim()`), 'HOLD IT!'); await listen(); assert.match(await p.run(`${$('topic')}.textContent`), /2 of 4/); await look('statement');
      for (let i = 4; i >= 0; i--) { await show('badge'); if (i === 4) await look('objection'); await listen(); if (i) assert.match(await p.run(`${$('lives')}.getAttribute('aria-label')`), new RegExp(`^${i} of 5`)); }
      assert.match(await p.run(`${$('result')}.textContent`), / is guilty/); await says('carrots', '1,000'); await fits('the verdict'); await look('guilty');
      await button('Try this'); await win(); assert.match(await p.run(`${$('result')}.textContent`), / is not guilty/); await says('carrots', '1,150', 'no horseshoes are paid for after losing'); await look('won');
      await button('Next case'); await win(); await says('carrots', '1,400', 'won without a mistake');
      // Won again: a little, once a day.
      for (let i = 0; i < 2; i++) { await button('All cases'); await p.run(`document.querySelector('#cases button').click()`); await win(); await says('carrots', '1,450'); }
      // The site has them, and so has Dead Cert; the cases are in the account.
      await p.until(`fetch('/api/carrots').then(r => r.json()).then(d => d.carrots === 1450)`, 'the site has the carrots'); await p.until(`fetch('/api/progress/horse-court.v1').then(r => r.json()).then(d => d.value?.won.carrot === 150 && d.value.won.tax === 250)`, 'the cases are in the account');
      await p.go('/horse-court/?again', `${$('carrots')}?.textContent === '1,450' && [...document.querySelectorAll('#cases button')].filter(b => !b.disabled).length === 3`); await look('cases-won');
      await p.go('/dead-cert/', `${$('carrots')}?.textContent === '1,450'`);
    }));
    step('the horse court: pressing, objecting, a case lost and then won, and carrots for it');
  }
  if (part === 'all' || part === 'funerals') {
    // One funeral of each kind, staged: the horses get names with a known faith and wish, and the race only hands out accidents. On the course, then in 3D.
    const CASES = [['Gerald', 'A Christian burial'], ['Mazel Trot', 'A Jewish burial'], ['Kevin', 'A Muslim burial'], ['Left on Read', 'A Buddhist cremation'], ['Slightly Damp', 'A Shinto cremation'], ['Divorce Lawyer', 'Given to science']];
    for (const kind of ['flat', 'phone', '3d']) {
      const p = await device(), D = 'window.DeadCert', size = kind === 'phone' ? [375, 740] : [1100, 760], wait = ms => new Promise(r => setTimeout(r, ms));
      await p.on('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: kind === 'phone' }); await p.on('Emulation.setFocusEmulationEnabled', { enabled: true });
      const picture = async what => { if (shots) writeFileSync(join(shots, `funeral-${kind}-${what}.png`), Buffer.from((await p.on('Page.captureScreenshot')).data, 'base64')); };
      await p.go(`/dev/sign-in?user=${{ flat: 'gus', phone: 'hal', '3d': 'ida' }[kind]}`); await p.go('/dead-cert/', `document.querySelector('#runners button:not(:disabled)')`);
      assert.match(await p.run(`document.querySelector('#runners .faith').textContent`), /^(Christian|Jewish|Muslim|Buddhist|Shinto|Not religious)\. (Wants to be (buried|cremated)|Leaves (his|her) body to science)\.$/);
      await p.run(`(names => { ${D}.now.horses.forEach((h, i) => { h.name = names[i]; }); ${D}.now.graves = []; })(${JSON.stringify(CASES.map(c => c[0]))})`);
      if (kind === '3d') { await p.run(`document.getElementById('walk').click()`); await p.until(`${D}.walk && ${D}.walk.renderer.info.render.frame > 2`, 'the 3D place'); await p.run(`document.querySelector('.cart').click()`); }
      await p.run(`(Race => { const real = Race.step, todo = [0, 1, 2, 3, 4, 5]; let calm = 120; window.__real = () => { Race.step = real; }; Race.step = r => { if (calm-- > 0) { r.runners.forEach((o, i) => { o.x = 290 - calm * 0.2; }); return []; } if (!todo.length) return real(r); const i = todo.shift(), x = 300 + i * 9, how = ['missile', 'piano', 'missile', 'meteor', 'lightning', 'missile'][i]; Object.assign(r.runners[i], { state: 'dead', v: 0, jump: null, mood: null, how, x }); r.deaths++; return [{ type: 'death', i, how, x }]; }; })(window.Race)`);
      await p.run(`document.getElementById('start').click()`);
      // On in small steps, as the 3D view needs to see things happen, until s seconds into the funeral (or the death).
      const until = (test, what) => p.until(`(() => { for (let i = 0; i < 4 && !(${test}); i++) ${D}.tick(0.05); return ${test}; })()`, what);
      for (const [i, [name, title]] of CASES.entries()) {
        await until(`${D}.mode === 'death' && ${D}.view.death.i === ${i} && ${D}.view.death.k > 0.14`, `${name} in trouble`); if (i < 3) await picture(`${i}-a-dying`);
        if (!i) { await until(`${D}.view.death.k > 0.25`); await picture('0-b-hit'); }
        await until(`${D}.mode === 'funeral' && ${D}.view.funeral.t > 4`, `the funeral of ${name}`);
        assert.equal(await p.run(`document.querySelector('#service .small').textContent`), `${title}, in memory of`); assert.equal(await p.run(`document.getElementById('flower').textContent`), name === 'Mazel Trot' ? 'Leave a stone' : 'Throw a flower');
        await p.run(`for (let k = 0; k < 4; k++) document.getElementById('flower').click()`); await until(`${D}.view.funeral.t > 5.5`); await picture(`${i}-c-service`);
        await until(`${D}.view.funeral.t > 7.9`); await picture(`${i}-d-goodbye`); await until(`${D}.view.funeral.t > 9.4`); await picture(`${i}-e-after`);
      }
      await until(`${D}.mode === 'result' || ${D}.mode === 'after'`, 'the end'); await wait(300); await picture('f-graves');
      await until(`${D}.mode === 'result'`, 'the result'); await p.run('window.__real()');
      assert.match(await p.run(`document.querySelector('#result h2').textContent`), /^Nobody won\./);
      // Uncle Sam, and what the Department of Defense thinks of it. A missile, his funeral, then the planes, and one service for the other five.
      await p.run(`document.querySelector('#result .primary').click()`); await p.until(`document.querySelector('#runners button:not(:disabled)')`, 'the next card');
      await p.run(`(names => { ${D}.now.horses.forEach((h, i) => { h.name = names[i]; }); ${D}.now.horses[2].quirk = 'plain'; })(['Cristiano Ronaldhoof', 'Mazel Trot', 'Uncle Sam', 'Kevin', 'Left on Read', 'Slightly Damp'])`); if (kind === '3d') { await p.run(`document.getElementById('walk').click()`); await p.until(`!${D}.walk`); await p.run(`document.getElementById('walk').click()`); await p.until(`${D}.walk && ${D}.walk.renderer.info.render.frame > 2`, 'the 3D place'); await p.run(`document.querySelector('.cart').click()`); }
      await p.run(`(Race => { const real = Race.step; let calm = 120; window.__real = () => { Race.step = real; }; Race.step = r => { if (r.runners[2].state === 'dead') return real(r); r.runners.forEach((o, i) => { o.x = 290 + i * 8; o.fences = []; }); if (calm-- > 0) return []; r.runners[2].fate = { x: 1, how: 'missile' }; return real(r); }; })(window.Race)`); await p.run(`document.getElementById('start').click()`);
      await until(`${D}.mode === 'death' && ${D}.view.death.k > 0.15`, 'the missile'); await picture('h-sam'); await until(`${D}.mode === 'funeral' && ${D}.view.funeral.t > 7`, 'his funeral'); await picture('i-sam-service');
      assert.equal(await p.run(`${D}.view.funeral.lines[2]`), 'Somewhere in Washington, a red telephone is ringing about Uncle Sam.');
      await until(`${D}.mode === 'death' && ${D}.view.death.how === 'bomb' && ${D}.view.death.k > 0.26`, 'the planes'); await picture('j-planes'); await until(`${D}.view.death.k > 0.48`); await picture('k-bombs');
      assert.equal(await p.run(`${D}.view.death.also.length + ${D}.now.horses.filter(h => h.quirk === 'ghost').length`), 4); await until(`${D}.mode === 'funeral' && ${D}.view.funeral.t > 5`, 'the joint service'); await picture('l-joint');
      assert.match(await p.run(`document.querySelector('#service .who').textContent`), / and [34] others$/); await until(`${D}.mode === 'result'`, 'the result'); await p.run('window.__real()'); await wait(300); await picture('m-result'); assert.ok(await p.run(`${D}.save.pending === null && ${D}.save.races === 2`));
      if (kind !== '3d') {
        await p.run(`${D}.go('cemetery')`); await p.until(`document.querySelectorAll('.graves li').length >= 11`, 'the graves');
        assert.deepEqual([...new Set(await p.run(`[...document.querySelectorAll('.graves li')].map(l => l.className)`))].filter(f => f !== 'none').sort(), ['buddhist', 'christian', 'jewish', 'muslim', 'science', 'shinto']);
        assert.ok(await p.run('document.documentElement.scrollWidth <= innerWidth'), 'the cemetery fits'); await p.run(`document.querySelector('.graves').scrollIntoView()`); await picture('g-cemetery');
      } else {
        await p.run(`document.querySelector('#result .primary').click()`); await wait(800); await p.run(`document.querySelector('.cart').click()`); await p.run(`(w => { const s = w.course.graves(${D}.save.fallen.length).slice(0, 6), x = s.reduce((a, g) => a + g.x, 0) / 6, z = s.reduce((a, g) => a + g.z, 0) / 6, g = s[0]; Object.assign(w.you, { x: x + Math.sin(g.yaw + Math.PI / 2) * 6, z: z + Math.cos(g.yaw + Math.PI / 2) * 6, yaw: g.yaw + Math.PI / 2, tilt: -0.1 }); })(${D}.walk)`); await wait(900); await picture('g-cemetery');
      }
    }
    step('Dead Cert: a funeral of every kind, on the course, a phone and in 3D, and a cemetery with a stone for each');
  }
  if (part === 'all' || part === 'yard') {
    // Behind the races, in 3D: nothing of it is fetched before someone goes in; then the horses, the fans, a bet, a race seen from the stand, and out again.
    await Promise.all([false, true].map(async phone => {
      const p = await device(), D = 'window.DeadCert', w = `${D}.walk`, name = phone ? 'yard-phone' : 'yard', wait = ms => new Promise(r => setTimeout(r, ms));
      if (phone) { await p.on('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: true }); await p.on('Emulation.setTouchEmulationEnabled', { enabled: true }); } else await p.on('Emulation.setDeviceMetricsOverride', { width: 1000, height: 640, deviceScaleFactor: 1, mobile: false });
      await p.on('Emulation.setFocusEmulationEnabled', { enabled: true });
      const picture = async what => { if (shots) writeFileSync(join(shots, `${name}-${what}.png`), Buffer.from((await p.on('Page.captureScreenshot')).data, 'base64')); };
      const fetched = `performance.getEntriesByType('resource').filter(r => /three|3d\\.js/.test(r.name)).length`, stand = (x, z, yaw) => p.run(`Object.assign(${w}.you, { x: ${x}, z: ${z}, yaw: ${yaw} })`);
      await p.go(`/dev/sign-in?user=${phone ? 'cas' : 'dee'}`); await p.go('/dead-cert/', `document.querySelector('#runners button:not(:disabled)')`);
      assert.equal(await p.run(fetched), 0); await p.run(`document.getElementById('walk').click()`); await p.until(`${w} && ${w}.renderer.info.render.frame > 2`, 'the 3D place'); assert.ok(await p.run(fetched) >= 6);
      await wait(400); await picture('start');
      // To the first stall: who lives there, a pat, and a bet, which is the same bet as on the card.
      await p.run(`(s => Object.assign(${w}.you, { x: s.door.x, z: s.door.z, yaw: 0 }))(${w}.course.stalls[0])`);
      await p.until(`document.querySelector('.found h3')?.textContent === '1. ' + ${D}.now.horses[0].name`, 'the first horse'); await p.run(`[...document.querySelectorAll('.found button')].find(b => /^Stroke/.test(b.textContent)).click()`);
      await p.until(`[...document.querySelectorAll('.bubbles p')].some(b => !b.hidden && b.textContent)`, 'something is said'); await picture('horse');
      const before = Number(await p.run(`${D}.save.carrots`)); await p.run(`document.querySelector('.found [data-bet="0 win"]').click()`);
      assert.equal(await p.run(`document.querySelector('.found [data-bet="0 win"]').getAttribute('aria-pressed') + document.querySelector('#runners [data-bet="0 win"]').getAttribute('aria-pressed')`), 'truetrue');
      // The prices of all six, from wherever one stands: another bet, and closed again.
      await (phone ? p.run(`document.getElementById('board').click()`) : p.on('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyB', key: 'b' })); await p.until(`document.querySelectorAll('#runners [data-bet]').length === 18 && document.querySelector('#runners [data-bet="5 place"]').checkVisibility()`, 'the prices'); await p.run(`document.querySelector('#runners [data-bet="3 place"]').click()`);
      assert.match(await p.run(`document.getElementById('slip-says').textContent`), /^2 bets, 100/); await wait(200); await picture('board'); assert.ok(await p.run(`(l => l.scrollHeight <= l.clientHeight + 1)(document.getElementById('runners'))`), 'all six without scrolling');
      assert.deepEqual(await p.run(`[...document.querySelectorAll('#card button')].filter(b => b.checkVisibility()).filter(b => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || r.height < 32; }).map(b => b.textContent)`), [], 'every price on the screen');
      await p.run(`document.querySelector('#runners [data-bet="3 place"]').click()`); await p.on('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Escape', key: 'Escape' }); assert.ok(await p.run(`!document.querySelector('#runners [data-bet]').checkVisibility() && Boolean(${w})`), 'closed, and still here');
      // A walk on real keys, and a wall in the way.
      const at = `[${w}.you.x, ${w}.you.z].join()`, was = await p.run(at); await p.on('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyD', key: 'd' }); await p.until(`${at} !== '${was}'`, 'a step'); await p.on('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyD', key: 'd' });
      // Two thumbs: the one on the joystick walks and never turns the view, whatever the other does; the other turns it by as much as it moves.
      if (phone) {
        const pad = await p.run(`(r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }))(document.querySelector('.joystick').getBoundingClientRect())`), touch = (type, ...points) => p.on('Input.dispatchTouchEvent', { type, touchPoints: points.map(([id, x, y]) => ({ id, x, y })) }), view = async () => { await wait(120); return JSON.parse(await p.run(`JSON.stringify([${w}.you.yaw, ${w}.you.tilt, ${w}.you.x, ${w}.you.z])`)); };
        await p.run(`Object.assign(${w}.you, { x: -36, z: -16, yaw: 0.4, tilt: 0 })`); const v0 = await view(); await touch('touchStart', [1, pad.x, pad.y]); await touch('touchStart', [1, pad.x, pad.y], [2, 250, 250]);
        for (let k = 1; k <= 5; k++) await touch('touchMove', [1, pad.x + k, pad.y - k * 8], [2, 250, 250]); const v1 = await view(); assert.ok(Math.hypot(v1[2] - v0[2], v1[3] - v0[3]) > 0.1, 'it walks'); assert.deepEqual(v1.slice(0, 2), v0.slice(0, 2), 'and looks where it looked');
        await touch('touchMove', [1, pad.x + 5, pad.y - 40], [2, 290, 250]); const v2 = await view(); assert.ok(Math.abs(v2[0] - v1[0] + 0.24) < 0.03 && Math.abs(v2[1]) < 0.01, `turned by the other thumb only: ${v2}`);
        await touch('touchEnd', [1, pad.x + 5, pad.y - 40]); await wait(300); await touch('touchMove', [2, 270, 250]); const v3 = await view(), v4 = await view(); assert.ok(Math.abs(v3[0] - v2[0] - 0.12) < 0.03, 'still turning when the first is lifted'); assert.deepEqual(v3, v4, `and standing still: ${v3} ${v4}`); await touch('touchEnd');
      }
      // Another fan, and the families, on whose stand one can go along.
      // Q and E do not turn the view: E is for saying hello.
      const yaw = await p.run(`${w}.you.yaw`); for (const k of ['q', 'q', 'e']) { const code = `Key${k.toUpperCase()}`; await p.on('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k }); await wait(250); await p.on('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k }); assert.equal(await p.run(`${w}.you.yaw`), yaw, k); }
      const unmet = await p.run(`(async () => { const w = ${w}, missed = []; for (const c of w.crowd) { let ok = false; for (let k = 0; k < 8 && !ok; k++) { const a = c.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.7; Object.assign(w.you, { x: c.x + Math.cos(a) * 2.4, z: c.z - Math.sin(a) * 2.4, yaw: a + Math.PI / 2 }); const end = performance.now() + 2500, was = w.renderer.info.render.frame; while (performance.now() < end && (w.renderer.info.render.frame < was + 5 || performance.now() < end - 2150)) { await new Promise(r => setTimeout(r, 30)); if (w.here?.other === c) { ok = true; break; } } } if (!ok) missed.push(c.name + ' at the ' + c.kind); } return missed; })()`);
      assert.deepEqual(unmet, [], 'every fan can be met'); await picture('fan');
      // The wizard: advice on this race, a piece at a time.
      await p.run(`(c => Object.assign(${w}.you, { x: c.x - 3.1, z: c.z + 1.7, yaw: Math.atan2(-3.1, 1.7), tilt: 0 }))(${w}.crowd.find(c => c.kind === 'wizard'))`); await p.until(`${w}.here?.other?.kind === 'wizard'`, 'the wizard');
      const tip = `document.querySelector('.found .tip').textContent`, first = await p.run(tip); const tips = [first]; for (let k = 0; k < 7; k++) { await p.run(`document.querySelector('.found .does button').click()`); tips.push(await p.run(tip)); } assert.equal(new Set(tips).size, 8); assert.ok(await p.run(`${JSON.stringify(tips)}.some(t => ${D}.now.horses.some(h => t.includes(h.name)))`), tips.join(' ')); await wait(500); await picture('wizard');
      await p.run(`(s => Object.assign(${w}.you, { x: s.x + 9, z: -11, yaw: Math.PI }))(${w}.course.stand.group.position)`); await p.until(`${w}.here?.kind === 'fan'`, 'a family'); await picture('family');
      await p.run(`Object.assign(${w}.you, { x: -40, z: -20 }); document.querySelector('.cart').click()`); // from anywhere
      await p.run(`document.getElementById('start').click()`); assert.equal(await p.run(`${D}.save.carrots`), before - 50);
      await p.until(`${D}.steps > 20`, 'the race'); await p.run(`for (let i = 0; i < 200 && ${D}.mode !== 'funeral'; i++) ${D}.tick(0.05)`); await p.until(`Math.abs(${w}.show.focus.x - ${w}.you.x) < 40`, 'the stand keeps up'); await wait(1500);
      assert.ok(await p.run(`${w}.you.riding && ${w}.show.horses.every(h => !h.home)`), 'the stand goes along'); await picture('race'); assert.ok(await p.run(`(w => { for (const way of [-1, 0, 1]) for (let x = -3; x < 40; x += 0.05) { const at = w.seat(x, way); if (at < 0.8 || at > 35.2 || Math.abs(at - Math.round(at / 6) * 6) < 0.8) return false; } return w.seat(w.you.slide) === w.you.slide; })(${w})`), 'a place in the cart with no post in the way'); assert.ok(await p.run(`document.querySelector('.found').hidden`), 'nothing in front of the race');
      await p.run(`for (let i = 0; i < 9000 && ${D}.mode !== 'result'; i++) ${D}.tick(0.05)`); await wait(1500); await p.until(`!document.getElementById('result').hidden`); await picture('result');
      await p.run(`document.querySelector('#result .primary').click()`); await p.until(`${w}.show.horses[0].home`, 'home again'); await p.run(`document.querySelector('.cart').click()`); assert.ok(await p.run(`!${w}.you.riding && ${w}.you.z < -9`));
      if (phone) assert.deepEqual(await p.run(`[...document.querySelectorAll('button')].filter(b => b.checkVisibility()).filter(b => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > 376 || r.height < 32; }).map(b => b.textContent)`), [], 'every button is on the screen, and large enough');
      const held = await p.run(`JSON.stringify([${w}.renderer.info.memory, ${w}.renderer.info.render.calls, ${w}.renderer.info.render.triangles])`); console.log(`    ${name}: ${held}`);
      await p.on('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Escape', key: 'Escape' }); await wait(200); assert.ok(await p.run(`Boolean(${w})`), 'Escape does not leave'); await p.run(`document.getElementById('walk').click()`); await p.until(`!${w} && !document.getElementById('yard') && document.getElementById('course').checkVisibility()`, 'out again');
    }));
    step('Dead Cert in 3D: horses, fans, bets and a race from the stand, on a computer and a phone, and nothing fetched before');
  }
  if (part === 'all' || part === 'yard') {
    // The same place with two people in it, on a computer and a phone: each sees the other, with their face, walking, in the cart and gone again; and yourself in the mirror.
    const a = await device(), b = await device(), D = 'window.DeadCert', w = `${D}.walk`, wait = ms => new Promise(r => setTimeout(r, ms));
    const picture = async (d, what) => { if (shots) writeFileSync(join(shots, `yard-${what}.png`), Buffer.from((await d.on('Page.captureScreenshot')).data, 'base64')); }, put = (d, x, z, yaw) => d.run(`Object.assign(${w}.you, { x: ${x}, z: ${z}, yaw: ${yaw}, tilt: 0 })`);
    await a.on('Emulation.setDeviceMetricsOverride', { width: 1000, height: 640, deviceScaleFactor: 1, mobile: false }); await b.on('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: true }); await b.on('Emulation.setTouchEmulationEnabled', { enabled: true });
    await Promise.all([[a, 'eva'], [b, 'fred']].map(async ([d, name]) => {
      await d.on('Emulation.setFocusEmulationEnabled', { enabled: true }); await d.go(`/dev/sign-in?user=${name}`); await d.go('/dead-cert/', `document.querySelector('#runners button:not(:disabled)')`);
      await d.run(`document.getElementById('walk').click()`); await d.until(`Boolean(${w}?.people.me)`, 'yourself'); assert.equal(await d.run(`${w}.people.others.length`), 0);
      await d.run(`window.__old = true; document.querySelector('.join').click()`); await d.until(`!window.__old && Boolean(${w}?.people.me)`, 'in again at the shared course'); assert.ok(await d.run(`document.querySelector('.join').hidden`));
    }));
    await a.until(`${w}.people.others[0]?.name === 'fred'`, 'the other on the computer'); await b.until(`${w}.people.others[0]?.name === 'eva'`, 'the other on the phone');
    await a.until(`/^Here with you: fred$/.test(document.querySelector('.company').textContent)`);
    // Face to face, and a wave.
    await put(b, -46, -14, -Math.PI / 2); await put(a, -43, -14, Math.PI / 2); await a.until(`${w}.here?.kind === 'person' && document.querySelector('.found h3').textContent === 'fred' && /carrots/.test(document.querySelector('.found p').textContent)`, 'who it is'); await b.until(`${w}.here?.person?.name === 'eva'`); await wait(700);
    await a.run(`[...document.querySelectorAll('.found button')].find(b => /^Wave/.test(b.textContent)).click()`); await b.until(`${D}.house.walkers.values().next().value.waved`, 'the wave'); await wait(300); await picture(a, 'met'); await picture(b, 'met-phone');
    // Standing still costs nothing.
    await wait(800); const sent = await b.run(`(() => { window.__heard = 0; const h = ${D}.house, was = h.send; h.send = m => { if (m.at) window.__heard++; was(m); }; return 0; })()`); await wait(1500); assert.equal(await b.run('window.__heard'), sent, 'nothing is sent while standing still');
    // The mirror: you are in it, and out of the picture itself; far away it is not drawn.
    for (const [d, name] of [[a, 'mirror'], [b, 'mirror-phone']]) {
      await d.run(`(m => Object.assign(${w}.you, { x: m.x + Math.sin(m.turn) * 2.3, z: m.z + Math.cos(m.turn) * 2.3, yaw: m.turn, tilt: -0.1 }))(${w}.course.mirror)`); await d.until(`${w}.here?.kind === 'mirror'`, 'the mirror'); await wait(700);
      assert.equal(await d.run(`${w}.mirror.glass.material.uniforms.on.value`), 1); assert.equal(await d.run(`${w}.people.me.group.visible`), false); await picture(d, name);
    }
    await a.run(`[...document.querySelectorAll('.found button')].find(b => /^Turn/.test(b.textContent)).click()`); await wait(2000); await picture(a, 'mirror-back');
    await put(a, 0, -20, 0); await a.until(`${w}.mirror.glass.material.uniforms.on.value === 0`, 'no mirror from afar');
    // Both in the cart, wherever it is on each screen.
    for (const d of [a, b]) await d.run(`document.querySelector('.cart').click()`); await a.run(`${w}.you.slide = 21; ${w}.you.yaw = Math.PI / 2 + 0.3`); await b.run(`${w}.you.slide = 17`);
    await a.until(`(o => o.cart && Math.abs(o.group.position.x - ${w}.course.stand.group.position.x - 17) < 0.1 && o.group.position.y > 1)(${w}.people.others[0])`, 'the other in the cart'); await wait(500); await picture(a, 'cart-both');
    const drawn = await b.run(`${w}.renderer.info.render.calls`); assert.ok(drawn < 150, `${drawn} things drawn`);
    await b.run(`document.getElementById('walk').click()`); await a.until(`${w}.people.others.length === 0`, 'gone again'); await a.until(`/^Nobody else/.test(document.querySelector('.company').textContent)`);
    step('Dead Cert in 3D together: others with their own faces, a wave, the cart, and yourself in the mirror');
  }
  if (part === 'all' || part === 'toys') {
    // Prizes: one for a win, shown and tried; every one of them on a figure or on the ground; and the tools, with somebody else there.
    const a = await device(), b = await device(), D = 'window.DeadCert', w = `${D}.walk`, wait = ms => new Promise(r => setTimeout(r, ms));
    const picture = async (d, what) => { if (shots) writeFileSync(join(shots, `toys-${what}.png`), Buffer.from((await d.on('Page.captureScreenshot')).data, 'base64')); }, put = (d, x, z, yaw, tilt = 0) => d.run(`Object.assign(${w}.you, { x: ${x}, z: ${z}, yaw: ${yaw}, tilt: ${tilt}, vx: 0, vz: 0, down: 0, safe: 0 })`);
    const press = async (d, code, key) => { for (const type of ['keyDown', 'keyUp']) await d.on('Input.dispatchKeyEvent', { type, code, key }); };
    await a.on('Emulation.setDeviceMetricsOverride', { width: 1000, height: 640, deviceScaleFactor: 1, mobile: false }); await b.on('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: true }); await b.on('Emulation.setTouchEmulationEnabled', { enabled: true });
    for (const [d, name] of [[a, 'gus'], [b, 'hal']]) { await d.on('Emulation.setFocusEmulationEnabled', { enabled: true }); await d.go(`/dev/sign-in?user=${name}`); await d.go('/dead-cert/', `document.querySelector('#runners button:not(:disabled)')`); }
    // Alone: a bet on whatever is going to win, which is found out by running the race first.
    await a.run(`(D => { const { horses, graves, seed } = D.now, r = Race.run(horses, graves, seed, []); document.querySelector('#runners [data-bet="' + r.order[0] + ' win"]').click(); document.getElementById('start').click(); for (let i = 0; i < 12000 && D.mode !== 'result'; i++) D.tick(0.05); })(${D})`);
    await a.until(`document.querySelector('#result .prize h3')`, 'a prize'); await a.run(`document.querySelector('#result .prize').scrollIntoView({ block: 'center' })`); await wait(200); await picture(a, 'prize');
    const won = await a.run(`Prizes.owned(JSON.parse(localStorage.getItem('dead-cert.prizes.v1')))`); assert.equal(won.length, 1); assert.equal(await a.run(`Prizes.BY_ID.get('${won[0]}').slot + Bag.worn().tool`), `tool${won[0]}`);
    await a.run(`document.querySelector('#result .prize button').click()`); await a.until(`Boolean(${w}?.people.me)`, 'in 3D'); await a.until(`${w}.toys.held === '${won[0]}'`, 'with it in the hand');
    // All of them, as if won, and both at the shared course.
    const all = `localStorage.setItem('dead-cert.prizes.v1', JSON.stringify({ items: Object.fromEntries(Prizes.ITEMS.map(x => [x.id, 1])), worn: { tool: 'pan' }, updated: Date.now() }))`;
    for (const d of [a, b]) { await d.run(all); await d.go('/dead-cert/?#together', `document.querySelector('#runners button:not(:disabled)')`); await d.run(`document.getElementById('walk').click()`); await d.until(`Boolean(${w}?.people.me)`, 'the shared course'); }
    await a.until(`${w}.people.others[0]?.name === 'hal'`); await b.until(`${w}.people.others[0]?.name === 'gus'`);
    // What can be worn, seen on the other.
    await put(b, -46, -14, -Math.PI / 2); await put(a, -43.4, -14, Math.PI / 2); const looks = await a.run(`(() => { const of = s => Prizes.ITEMS.filter(x => x.slot === s).map(x => x.id), all = ['hat', 'face', 'back', 'body', 'tool'].map(s => [s, of(s)]); return Array.from({ length: 8 }, (_, k) => Object.fromEntries(all.map(([s, ids]) => [s, ids[k % ids.length]]))); })()`);
    for (const [k, worn] of looks.entries()) {
      await b.run(`(() => { const s = JSON.parse(localStorage.getItem('dead-cert.prizes.v1')); s.worn = {}; localStorage.setItem('dead-cert.prizes.v1', JSON.stringify(s)); for (const id of ${JSON.stringify(Object.values(worn))}) Bag.wear(id, true); })()`);
      await a.until(`JSON.stringify(${D}.house.walkers.values().next().value.worn.hat) === '"${worn.hat}"'`, `${worn.hat} is seen`); await b.run(`${w}.you.yaw = ${-Math.PI / 2 + (k % 2 ? 0.7 : 2.6)}`); await wait(500); await picture(a, `look-${k}`);
    }
    // The bag: everything in it, and something out of it.
    await press(a, 'KeyQ', 'q'); await a.until(`document.querySelectorAll('.bag [data-prize]').length === ${await a.run('Prizes.ITEMS.length + Prizes.FREE.length')}`, 'the bag'); await picture(a, 'bag'); await b.run(`document.querySelector('.things').click()`); await wait(200); await picture(b, 'bag-phone'); await b.run(`document.querySelector('.bag .top button').click()`);
    await put(b, -30, -16, 0); const things = await a.run(`[...Prizes.FREE, ...Prizes.ITEMS.filter(x => x.slot === 'thing')].map(x => x.id)`);
    for (const [k, id] of things.entries()) { await put(a, -40 + (k % 6) * 2.6, k < 6 ? -14 : -16.6, 0); await a.run(`document.querySelector('.bag [data-prize="${id}"]').click()`); await wait(120); }
    await press(a, 'Escape', 'Escape'); assert.ok(await a.run(`!document.querySelector('.bag') && Boolean(${w})`), 'Escape closes the bag first'); await b.until(`${w}.toys.world.all.size === ${things.length}`, 'the other sees them all'); await put(a, -33.5, -11.2, 0, -0.12); await wait(1500); await picture(a, 'things');
    const place = d => d.run(`JSON.stringify([...${w}.toys.world.all.values()].map(t => [t.kind, ...t.p.map(n => Math.round(n * 4))]).sort())`); await a.until(`[...${w}.toys.world.all.values()].every(t => t.still)`, 'all at rest'); await wait(400); assert.equal(await place(a), await place(b), 'in the same places for both');
    // The pan: away it goes, for both. The beam: held up, left hanging. Balloons on a piano.
    const only = async kind => { await a.run(`${w}.toys.clear()`); await put(a, -34, -13, 0); await a.run(`${w}.toys.spawn('${kind}')`); await a.until(`[...${w}.toys.world.all.values()].every(t => t.still)`); await a.run(`(t => { const y = ${w}.you; y.tilt = Math.atan2(t.p[1] - 1.7, Math.hypot(t.p[0] - y.x, t.p[2] - y.z)); })(${thing})`); await wait(150); }, thing = `${w}.toys.world.all.values().next().value`, tool = id => a.run(`Bag.wear('${id}', true)`);
    await tool('pan'); await only('crate'); const z = await a.run(`${thing}.p[2]`); await press(a, 'KeyF', 'f'); await wait(120); await picture(a, 'pan'); await a.until(`${thing}.p[2] < ${z} - 1.5`, 'hit'); await b.until(`${thing}?.p[2] < ${z} - 1.5`, 'and seen to be hit');
    // With the mouse: a click hits what is under it, off to the side as well; dragging only looks.
    await only('crate'); await a.run(`${w}.you.yaw += 0.35`); await wait(150); const on = JSON.parse(await a.run(`(v => JSON.stringify({ x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }))(new THREE.Vector3(...${thing}.p).project(${w}.camera))`)), mouse = (type, x, y) => a.on('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }), stood = await a.run(`${thing}.p[2]`), faced = await a.run(`${w}.you.yaw`);
    await mouse('mousePressed', on.x, on.y); await mouse('mouseMoved', on.x - 40, on.y); await mouse('mouseMoved', on.x, on.y + 1); await mouse('mouseReleased', on.x, on.y + 1); await wait(200); assert.equal(await a.run(`${thing}.p[2]`), stood, 'a drag is no click'); assert.ok(Math.abs(await a.run(`${w}.you.yaw`) - faced) < 0.02);
    await mouse('mousePressed', on.x, on.y); await mouse('mouseReleased', on.x, on.y); await a.until(`${thing}.p[2] < ${stood} - 1`, 'hit with the mouse'); assert.equal(await a.run('document.pointerLockElement'), null); await mouse('mouseMoved', 60, 600);
    await tool('beam'); await only('duck'); await press(a, 'KeyF', 'f'); await a.run(`${w}.you.tilt = 0.35`); await a.until(`${thing}.p[1] > 2`, 'lifted'); await wait(400); await picture(a, 'beam'); await b.until(`${thing}?.held && ${thing}.p[1] > 1.9`, 'lifted for both').catch(async e => { throw new Error(e.message + ' ' + await b.run(`JSON.stringify([...${w}.toys.world.all.values()].map(t => [t.id, t.kind, t.p, t.held]))`)); }); await press(a, 'KeyG', 'g'); await wait(900); assert.ok(await a.run(`${thing}.fixed && ${thing}.p[1] > 2`)); await b.until(`${thing}.fixed`);
    await tool('balloons'); await only('piano'); for (let k = 0; k < 3; k++) { await press(a, 'KeyF', 'f'); await wait(450); await a.run(`(t => { ${w}.you.tilt = Math.atan2(t.p[1] - 1.7, Math.hypot(t.p[0] - ${w}.you.x, t.p[2] - ${w}.you.z)); })(${thing})`); } await a.until(`${thing}.p[1] > 1.6`, 'a piano in the air'); await picture(a, 'balloons');
    // Standing on things, a bounce off the duck, and a carrot at one's own feet.
    await a.run(`${w}.toys.clear()`); await a.run(`${w}.toys.world.put('zz-1', 'duck', [-34, 0.75, -16])`); await a.run(`Object.assign(${w}.you, { x: -34, z: -16, up: 3, rise: 0, vx: 0, vz: 0, down: 0 })`); await a.until(`${w}.you.rise > 3 && ${w}.you.up > 1.4`, 'a bounce'); await a.run(`${w}.toys.world.remove('zz-1')`); await a.until(`${w}.you.up === 0`, 'down again');
    await tool('launcher'); await put(a, -34, -14, 0, -0.9); await wait(300); await a.run(`(y => { const was = y.fling; window.__flung = []; y.fling = (v, soft) => { window.__flung.push([v.map(n => Math.round(n * 10) / 10), soft, y.safe, y.up]); was(v, soft); }; })(${w}.you)`); await press(a, 'KeyF', 'f'); await a.until(`${w}.you.up > 1.5`, 'up on a carrot').catch(async e => { throw new Error(e.message + await a.run(`JSON.stringify([window.__flung, ${w}.you, ${w}.toys.held, ${w}.you.up, [...${w}.toys.world.all.values()].map(t => [t.kind, t.p])])`)); }); await picture(a, 'launcher'); await a.until(`${w}.you.up === 0 && !${w}.you.down`, 'up on one\'s feet again');
    // Somebody else, hit: off their feet, on both screens, and up again.
    await tool('glove'); await put(b, -34, -17.5, Math.PI); await put(a, -34, -14, 0, -0.15); await a.until(`Math.abs(${w}.people.others[0].group.position.z + 17.5) < 0.1`); await press(a, 'KeyF', 'f'); await b.until(`${w}.you.down > 0`, 'knocked over'); await wait(450); await picture(b, 'down-phone'); await a.until(`${D}.house.walkers.values().next().value.down === true`, 'seen lying'); await wait(200); await picture(a, 'down'); await b.until(`!${w}.you.down && ${w}.you.up === 0`, 'up again');
    // A fan, who minds; and yourself in the mirror with it all on.
    await a.run(`(c => { Object.assign(${w}.you, { x: c.x + Math.sin(c.yaw + Math.PI / 2) * 2.4, z: c.z + Math.cos(c.yaw + Math.PI / 2) * 2.4 }); ${w}.you.yaw = Math.atan2(${w}.you.x - c.x, ${w}.you.z - c.z); ${w}.you.tilt = -0.15; })(${w}.crowd.find(c => c.kind === 'path') || ${w}.crowd[3])`); await wait(700); await press(a, 'KeyF', 'f'); await a.until(`${w}.crowd.some(c => c.jolt > 0) || [...document.querySelectorAll('.bubbles p')].some(p => !p.hidden && Words.ouch.includes(p.textContent))`, 'a fan who minds');
    await a.run(`(m => Object.assign(${w}.you, { x: m.x + Math.sin(m.turn) * 2.6, z: m.z + Math.cos(m.turn) * 2.6, yaw: m.turn, tilt: -0.05 }))(${w}.course.mirror); for (const id of ['tiny-horse', 'moustache', 'gold-wings', 'silks']) Bag.wear(id, true)`); await wait(800); await picture(a, 'mirror');
    // On a phone the tool is a button, and nothing lies over anything else.
    await b.run(`Bag.wear('cannon', true)`); await put(b, -30, -15, 0.4); await wait(500); await picture(b, 'phone'); assert.deepEqual(await b.run(`(() => { const all = [...document.querySelectorAll('#stage > button, .using button, .joystick, #card')].filter(e => e.checkVisibility()).map(e => [e.id || e.className || e.textContent, e.getBoundingClientRect()]); return all.flatMap(([n, p], i) => [...(p.left < 0 || p.right > 375 ? [n + ' off the side'] : []), ...all.slice(i + 1).filter(([, q]) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom).map(([m]) => n + ' on ' + m)]); })()`), []);
    const spot = await b.run(`(r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }))(document.querySelector('.using button:last-child').getBoundingClientRect())`); await b.tap(spot.x, spot.y); await b.until(`${w}.toys.world.all.size === 1`, 'a shot from the button'); await b.until(`${w}.toys.world.all.size === 0`, 'the shot has burst');
    // Whoever leaves takes their things along.
    await b.run(`${w}.toys.spawn('cone')`); await a.until(`[...${w}.toys.world.all.values()].some(t => t.kind === 'cone')`); await b.run(`document.getElementById('walk').click()`); await a.until(`${w}.toys.world.all.size === 0`, 'gone with them');
    step('Dead Cert prizes: won, worn and seen, things put down and thrown about, and people off their feet');
  }
  if (part === 'all' || part === 'phone') {
    const q = await device(), wait = ms => new Promise(r => setTimeout(r, ms));
    await q.on('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: true }); await q.on('Emulation.setTouchEmulationEnabled', { enabled: true });
    const look = async name => {
      await wait(200);
      if (shots) writeFileSync(join(shots, `phone-${name}.png`), Buffer.from((await q.on('Page.captureScreenshot')).data, 'base64'));
      const bad = await q.run(`(() => {
        const box = e => e.getBoundingClientRect(), seen = [...document.body.querySelectorAll('*')].filter(e => box(e).width && box(e).height && getComputedStyle(e).visibility !== 'hidden'), name = e => (e.id || e.className || e.tagName) + ' ' + (e.textContent || e.type || '').trim().slice(0, 20);
        const slides = e => { for (let p = e; p && p !== document.body; p = p.parentElement) if ((/auto|scroll/.test(getComputedStyle(p).overflowX) && p.tagName !== 'MAIN') || /hidden|clip/.test(getComputedStyle(p).overflowX)) return true; /* it slides, or is cut off */ return false; };
        return [...(document.documentElement.scrollWidth > 375 ? ['the page is ' + document.documentElement.scrollWidth + ' wide'] : []),
          ...seen.filter(e => box(e).right > 377 && !e.ownerSVGElement && !slides(e)).map(e => 'off the side: ' + name(e)),
          ...seen.filter(e => e.matches('button, a, summary, select, input:not([type=checkbox]):not([type=radio])') && !e.closest('#chaos') && box(e).height < 32).map(e => 'too small (' + Math.round(box(e).height) + '): ' + name(e)),
          ...seen.filter(e => e.matches('input:not([type=checkbox]):not([type=radio]):not([type=color]):not([type=file]), select, [contenteditable]') && parseFloat(getComputedStyle(e).fontSize) < 16).map(e => 'zooms in: ' + name(e)),
          ...seen.filter(e => e.tagName === 'KBD').map(e => 'a key: ' + name(e))].slice(0, 8); })()`);
      assert.deepEqual(bad, [], `${name} on a phone`);
    };
    const tab = async (t, name) => { await q.run(`document.querySelector('[data-go=${t}]').click()`); await look(name); }, tapOn = text => q.run(`[...document.querySelectorAll('main:not([hidden]) button')].find(b => b.checkVisibility() && b.textContent.startsWith('${text}')).click()`);
    await q.go('/dev/sign-in?user=amy', `document.getElementById('username').textContent === 'amy'`); await look('home');
    await q.run(`document.querySelectorAll('details').forEach(d => { d.open = true; })`); await look('home-open');
    await q.go('/kana-trainer/', synced); await look('kana');
    // Turkish is a choice, kept on this device, and back again.
    await q.run(`document.getElementById('language').click()`); await q.until(`document.title === 'Türkçe' && document.getElementById('language').textContent === '日本語'`, 'Turkish'); await look('kana-turkish');
    await q.run(`document.getElementById('language').click()`); await q.until(`document.title === 'Kana' && document.getElementById('language').textContent === 'Türkçe'`, 'back to Japanese'); await q.run(`document.querySelector('.actions button').click()`); await look('kana-run'); await q.run('KanaApp.finish()'); await look('kana-end');
    for (const t of ['speak', 'chart', 'talk']) await tab(t, `kana-${t}`);
    await q.run(`document.querySelector('#talk [data-act=begin]').click()`); await look('kana-talking');
    const letter = await q.run(`(() => { const b = document.querySelector('#talk .said .sound').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
    await q.tap(letter.x, letter.y); await q.until(`getComputedStyle(document.querySelector('#talk .said .sound'), '::after').content !== 'none'`, 'the tapped word says how it is read'); await look('kana-tap');
    await q.go('/kana-trainer/', `[...document.querySelectorAll('main')].some(m => !m.hidden)`); await q.run(`document.querySelector('nav [data-go=grammar]').click()`); await look('kana-grammar-list');
    await q.run(`document.querySelector('#grammar [data-lesson=desu-masu]').click()`); await look('kana-grammar');
    await q.go('/math-trainer/', synced); await look('maths'); await tab('tables', 'maths-tables'); await tapOn('Practise'); await look('maths-tables-run'); await tapOn('End'); await tab('progress', 'maths-progress');
    await tab('setup', 'maths'); await q.run(`document.getElementById('config').requestSubmit()`); await look('maths-run'); await q.run(`document.querySelector('#choices button')?.click()`); await tapOn('End'); await look('maths-end');
    await q.go('/dead-cert/', `document.querySelector('#runners button:not(:disabled)')`); await look('races');
    await q.go('/dead-cert/?#together', `document.querySelector('#players li') && document.querySelector('#runners button:not(:disabled)')`); await look('races-together');
    await q.go('/faces/', `document.querySelector('.tiles, .swatches')`); await look('faces'); await q.run(`document.querySelectorAll('#tabs button')[1].click(); scrollTo(0, 400)`); // Hair: a tab long enough to scroll
    await look('faces-down');
    assert.equal(await q.run(`Math.round(document.querySelector('.stage').getBoundingClientRect().top)`), 0);
    for (const t of await q.run(`[...document.querySelectorAll('#tabs button')].map((_, i) => i)`)) { await q.run(`document.querySelectorAll('#tabs button')[${t}].click()`); await look(`faces-${t}`); }
    await q.run('window.onbeforeunload = null');
    // Requests: what someone who may not ask sees, and then asking, in the light and in the dark.
    await q.go('/requests/', `document.getElementById('says').textContent`); assert.equal(await q.run(`document.getElementById('ask').checkVisibility()`), false); await look('requests-closed');
    Object.assign(env, { GITHUB_TOKEN: 'none', REQUESTS_KEY: 'sesame', REQUESTS_PAID: 'yes' }); const reach = globalThis.fetch; globalThis.fetch = async (url, o) => (String(url).startsWith('https://api.github.com/') ? new Response(null, { status: 204 }) : reach(url, o));
    await env.DB.prepare('UPDATE users SET owner = 1 WHERE username = (SELECT username FROM users WHERE id = ?)').bind(await q.run(`fetch('/api/me').then(r => r.json()).then(d => d.id)`)).run();
    await q.go('/requests/?again', `document.getElementById('ask').checkVisibility()`); await q.run(`document.getElementById('text').value = 'A hat shop in Watashiwa, with a very small hat for the cat'; document.getElementById('ask').requestSubmit()`);
    await q.until(`document.querySelector('#list .state')?.dataset.state === 'waiting' && document.getElementById('text').value === ''`, 'the request is in the list'); await q.run(`document.getElementById('who').open = true`);
    const built = await q.run(`fetch('/api/builder', { method: 'POST', headers: { Authorization: 'Bearer sesame' }, body: '{"act":"claim"}' }).then(r => r.json()).then(d => d.request.id)`);
    await q.run(`fetch('/api/builder', { method: 'POST', headers: { Authorization: 'Bearer sesame' }, body: JSON.stringify({ act: 'report', id: '${built}', state: 'live', pr: 12, sha: '${'a'.repeat(40)}', note: 'There is a hat shop by the harbour now. The hat for the cat costs 40 carrots.' }) })`);
    await q.go('/requests/?live', `document.querySelector('#list .state')?.dataset.state === 'live'`); await q.run(`document.getElementById('who').open = true`); assert.equal(await q.run(`document.querySelector('#list button').textContent`), 'Undo'); await look('requests');
    await q.run(`document.querySelector('#list button').click()`); await q.until(`document.querySelectorAll('#list li').length === 2`, 'the undo is asked for'); globalThis.fetch = reach;
    await q.go('/photos/'); await look('photos'); await q.go('/bingo/', `document.querySelector('#board button')`); await look('bingo'); await q.run(`location.hash = 'mine'`); await q.until(`!document.getElementById('edit').hidden`); await q.run(`document.getElementById('edit').click(); document.querySelector('#board button').click()`); await look('bingo-edit'); await q.go('/drinks/', `document.querySelector('#mine li')`); await look('drinks'); await q.run(`document.getElementById('edit').click(); document.querySelector('#mine .change').click()`); await look('drinks-edit'); await q.go('/larp/', `document.querySelector('#board tbody tr')`); await look('larp');

    // The notebook shows the list or a note, and the phone's way back leads to the list.
    const panes = () => q.run(`['list', 'editor'].filter(id => document.getElementById(id).checkVisibility()).join()`);
    await q.run(`fetch('/api/notes/phone', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: 'Shopping\\nmilk', base: null }) })`);
    await q.go('/notebook/', `document.querySelector('#list button')`); assert.equal(await panes(), 'list'); await look('notes');
    await q.run(`document.querySelector('#list button').click()`); assert.equal(await panes(), 'editor'); await look('note');
    await q.run(`document.getElementById('to-list').click()`); await q.until(`document.getElementById('list').checkVisibility()`); assert.equal(await panes(), 'list');
    await q.run(`document.getElementById('new').click()`); await q.until(`document.getElementById('editor').checkVisibility() && document.activeElement.id === 'editor'`); await q.on('Input.insertText', { text: 'From a phone' });
    await q.run(`document.getElementById('japanese').click()`); await look('note-japanese'); await q.run(`document.getElementById('japanese').click()`);
    await q.run('history.back()'); await q.until(`document.getElementById('list').checkVisibility() && /From a phone/.test(document.getElementById('list').textContent)`); assert.equal(await panes(), 'list');
    await q.until(`window.Notebook.notes.find(n => n.body === 'From a phone').updated`);
    await q.run(`[...document.querySelectorAll('#list button')].find(b => /From a phone/.test(b.textContent)).click()`); await q.until(`document.getElementById('editor').value === 'From a phone'`);
    await q.run(`document.getElementById('delete').click()`); await q.until(`document.getElementById('list').checkVisibility() && document.getElementById('restore').checkVisibility()`); assert.equal(await panes(), 'list'); await look('note-deleted');
    await q.run(`document.getElementById('restore').click()`); await q.until(`document.getElementById('editor').checkVisibility() && document.getElementById('editor').value === 'From a phone'`);
    await q.run(`document.getElementById('delete').click()`); await q.until(`window.Notebook.notes.every(n => n.body !== 'From a phone')`);
    // Watashiwa plays on a phone: the stick, a jump button and a pause button; the inventory; the duel box at the top.
    await q.on('Emulation.setFocusEmulationEnabled', { enabled: true }); // a tab behind another gets no animation frames: the game would stand still
    await q.go('/watashiwa/', `!!window.Watashiwa?.world`); await look('watashiwa-title');
    await q.run(`document.getElementById('play').click(); Watashiwa.world.enemies.forEach(e => { e.x += 100; })`);
    for (const id of ['jump-button', 'pause-button', 'inv-button']) assert.equal(await q.run(`document.getElementById('${id}').checkVisibility()`), true, id);
    assert.equal(await q.run(`document.querySelector('.joystick').checkVisibility()`), true, 'the stick');
    // The mouse lock turned on at a computer comes along with the save; a phone has no mouse, so no hint for it.
    await q.run(`Watashiwa.save.mouse = true`); await wait(400);
    assert.equal(await q.run(`document.getElementById('relock').checkVisibility()`), false, 'no mouse hint on a phone');
    await q.run(`Watashiwa.save.mouse = false`);
    await look('watashiwa');
    const jump = await q.run(`(r => [r.x + r.width / 2, r.y + r.height / 2])(document.getElementById('jump-button').getBoundingClientRect())`);
    await q.run(`window.__top = 0; (function high() { __top = Math.max(__top, Watashiwa.world.position().air); requestAnimationFrame(high); })()`);
    await q.tap(...jump);
    await q.until(`__top > 0.3`, 'the jump button jumps');
    await q.run(`document.getElementById('inv-button').click()`); await q.until(`!document.getElementById('inventory').hidden`); await look('watashiwa-inventory');
    await q.run(`document.getElementById('tab-wear').click()`); await q.until(`document.querySelector('#things button')`); await look('watashiwa-wardrobe');
    await q.run(`document.getElementById('inv-close').click()`);
    await q.run(`document.getElementById('pause-button').click()`); await q.until(`!document.getElementById('pause').hidden`); await look('watashiwa-pause');
    await q.run(`document.getElementById('resume').click()`);
    await q.run(`(() => { const p = Watashiwa.world.position(), e = Watashiwa.world.enemies.find(e => e.area === 'village' && e.mode === 'recall'); e.x = p.x + 0.6; e.z = p.z; })()`);
    await q.until(`Watashiwa.duel?.q && document.getElementById('duel').checkVisibility()`, 'a duel on a phone');
    assert.ok(await q.run(`document.getElementById('duel').getBoundingClientRect().top`) < 60, 'the duel box is at the top');
    await look('watashiwa-duel');
    await q.go('/login/'); await look('login');
  step('every page fits a phone, and the notebook shows the list or a note');
  }

  const real = problems.filter(p => !/ERR_BLOCKED_BY_CLIENT|ERR_FAILED/.test(p));
  assert.deepEqual(real, [], 'errors in the browser console');
  step('no errors in the browser console');
} finally {
  const gone = new Promise(r => chrome.once('exit', r));
  chrome.kill(); const force = setTimeout(() => chrome.kill('SIGKILL'), 3000); await gone; clearTimeout(force); // it does not always listen
  server.closeAllConnections(); server.close();
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
process.exit(0); // all passed; Chrome's helpers can outlive it and keep its output, and so this script, open
