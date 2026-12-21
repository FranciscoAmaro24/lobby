/* The Speak tab: hear a word, say it, hear yourself, and see whether you were understood.
   Being listened to needs the website, which provides window.Lobby.hear. Elsewhere the tab only says the words. */
(function () {
  'use strict';
  const W = window.KanaWords, { el, figures } = window.UI;
  const RATE = 16000, LONGEST = 5000, QUIET = 800;
  const site = 'https://kiko-lobby.dev/kana-trainer/';

  let sound = null;
  /** One audio context, made at a click because browsers refuse it before. */
  function audio() { sound ||= new AudioContext(); sound.resume(); return sound; }

  /** The recording as 16,000 samples a second, cut to the part with sound and made louder. Null if there was none. */
  async function clean(blob) {
    const whole = await audio().decodeAudioData(await blob.arrayBuffer());
    const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(whole.duration * RATE)), RATE), from = offline.createBufferSource();
    from.buffer = whole; from.connect(offline.destination); from.start();
    const all = (await offline.startRendering()).getChannelData(0), FRAME = 320, loud = [];
    for (let i = 0; i < all.length; i += FRAME) loud.push(Math.sqrt(all.subarray(i, i + FRAME).reduce((t, x) => t + x * x, 0) / FRAME));
    const top = Math.max(0, ...loud);
    if (top < 0.005) return null;
    const on = l => l > top * 0.06, margin = RATE / 5;
    const cut = all.slice(Math.max(0, loud.findIndex(on) * FRAME - margin), Math.min(all.length, (loud.findLastIndex(on) + 1) * FRAME + margin));
    const peak = cut.reduce((t, x) => Math.max(t, Math.abs(x)), 0);
    return cut.map(x => x * 0.9 / peak);
  }
  const samples = floats => Int16Array.from(floats, x => Math.round(Math.max(-1, Math.min(1, x)) * 32767));

  function create({ node, results, save, say, hush, hasVoice }) {
    let word = null, recent = [], phase = 'idle', mine = null, message = null, stopRecording = null, turn = 0, playing = null;
    const can = () => !!window.Lobby?.hear && !!navigator.mediaDevices?.getUserMedia && !!window.MediaRecorder;
    const jp = text => el('span', { lang: 'ja' }, text);

    function set(id) {
      word = W.BY_ID.get(id); recent = [...recent, id].slice(-12);
      mine = null; message = null;
    }
    function next() { if (phase !== 'idle') return; set(W.pick(results(), recent).id); render(); }
    function hear() { if (phase !== 'idle') return; quiet(); say(word.id); }
    function quiet() { hush(); try { playing?.stop(); } catch { /* already over */ } playing = null; }
    function hearMine() {
      if (!mine || phase !== 'idle') return;
      quiet();
      const context = audio(), buffer = context.createBuffer(1, mine.length, RATE);
      buffer.copyToChannel(mine, 0);
      playing = context.createBufferSource(); playing.buffer = buffer; playing.connect(context.destination); playing.start();
    }

    /** Records until you stop speaking, press again, or five seconds pass. The microphone is only on during this. */
    function capture(stream) {
      return new Promise((ok, no) => {
        const recorder = new MediaRecorder(stream), parts = [], context = audio(), input = context.createMediaStreamSource(stream), meter = context.createAnalyser();
        const wave = new Float32Array(meter.fftSize), began = performance.now();
        let floor = Infinity, heardAt = 0;
        input.connect(meter);
        const timer = setInterval(() => {
          meter.getFloatTimeDomainData(wave);
          const level = Math.sqrt(wave.reduce((t, x) => t + x * x, 0) / wave.length), now = performance.now();
          const bar = node.querySelector('.level div'); if (bar) bar.style.width = `${Math.min(100, level * 500)}%`;
          if (level > 0) floor = Math.min(floor, level);
          if (level > Math.max(0.012, Math.min(floor * 3, 0.05))) heardAt = now;
          if ((heardAt && now - heardAt > QUIET) || now - began > LONGEST) stopRecording();
        }, 50);
        const end = () => { clearInterval(timer); input.disconnect(); for (const t of stream.getTracks()) t.stop(); stopRecording = null; };
        recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
        recorder.onstop = () => { end(); ok(new Blob(parts, { type: recorder.mimeType })); };
        recorder.onerror = e => { end(); no(e.error || new Error('The recording stopped.')); };
        stopRecording = () => { if (recorder.state !== 'inactive') recorder.stop(); };
        recorder.start();
      });
    }
    async function speak() {
      if (phase === 'recording') return stopRecording?.();
      if (phase !== 'idle' || !can()) return;
      quiet(); audio();
      const t = ++turn, said = word, here = () => t === turn;
      const to = (p, m = null) => { phase = p; message = m; render(); };
      to('opening');
      try {
        let stream;
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
        catch (e) { throw new Error(e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this site in your browser, then try again.' : 'No microphone could be opened.'); }
        if (!here()) { for (const track of stream.getTracks()) track.stop(); return; }
        to('recording');
        const blob = await capture(stream);
        if (!here()) return;
        to('checking');
        const cut = await clean(blob);
        if (!here()) return;
        if (!cut) return to('idle', ['wrong', 'Nothing was heard. Check that the right microphone is on.']);
        mine = cut;
        const { heard, understood } = await window.Lobby.hear(said.id, samples(cut).buffer);
        // The answer counts even if you have moved to another tab.
        if (heard) { W.record(results(), said.id, understood); save(); }
        if (!here()) return;
        to('idle', !heard ? ['wrong', 'No word was made out. Try again, a little louder.']
          : understood ? ['right', 'Understood: ', jp(said.id)] : ['wrong', 'It sounded like ', jp(heard), '. Listen again and compare.']);
      } catch (e) {
        if (here()) to('idle', ['wrong', e.name === 'TimeoutError' ? 'That took too long. Try again.' : e instanceof TypeError ? 'The site could not be reached.' : e.message]);
      }
    }
    /** Another tab was opened: the microphone goes off and nothing more is said. */
    function leave() { if (phase === 'idle' && !playing) return; turn++; stopRecording?.(); phase = 'idle'; message = null; quiet(); }

    function render() {
      if (!word) set(W.pick(results()).id);
      const had = document.activeElement?.dataset?.act, idle = phase === 'idle', all = Object.entries(results());
      const again = all.filter(([, r]) => !r.ok).sort((a, b) => b[1].last - a[1].last).slice(0, 12);
      const button = (act, text, kbd, onclick, props = {}) => el('button', { type: 'button', 'data-act': act, onclick, ...props }, text, kbd && el('kbd', {}, kbd));
      const status = { opening: ['', 'Opening the microphone'], recording: ['', 'Say it now. It stops when you do.'], checking: ['', 'Checking'] }[phase] || message || ['', ''];
      node.replaceChildren(...[
        el('h1', { tabindex: '-1' }, 'Speak'),
        el('p', { class: 'soft' }, can() ? 'Listen to the word, then say it. You see what it sounded like, and you can play yourself back.' : 'Listen to the word and repeat it.'),
        el('p', { class: 'said-word', lang: 'ja' }, word.id),
        el('p', {}, word.romaji, el('span', { class: 'soft' }, ` · ${word.meaning}`)),
        el('div', { class: 'actions' },
          button('hear', 'Listen', 'L', hear, { disabled: !hasVoice() || !idle }),
          can() && button('speak', phase === 'recording' ? 'Stop' : 'Speak', 'Space', speak, { class: 'primary', disabled: !['idle', 'recording'].includes(phase) }),
          can() && button('mine', 'Play mine', 'M', hearMine, { disabled: !mine || !idle }),
          button('next', 'Next word', 'Enter', next, { disabled: !idle })),
        can() && el('div', { class: 'level', 'aria-hidden': 'true' }, el('div')),
        el('p', { class: `feedback ${status[0]}`, role: 'status' }, ...status.slice(1)),
        !hasVoice() && el('p', { class: 'soft' }, 'Listen needs a Japanese voice on this device.'),
        window.Lobby?.hear ? !can() && el('p', { class: 'soft' }, 'This browser cannot record, so you can only listen here.')
          : el('p', { class: 'soft' }, 'To have your own voice checked, open Kana on ', el('a', { href: site, target: '_blank', rel: 'noopener' }, 'the website'), '.'),
        can() && figures([['Words understood', `${all.filter(([, r]) => r.right).length} of ${W.WORDS.length}`], ['Times said', String(all.reduce((t, [, r]) => t + r.said, 0))]]),
        again.length > 0 && el('p', {}, el('span', { class: 'soft' }, 'To try again: '), ...again.flatMap(([id], i) => [i ? ' · ' : '',
          el('button', { type: 'button', class: 'link', lang: 'ja', disabled: !idle, onclick: () => { set(id); render(); } }, id)])),
        can() && el('p', { class: 'soft' }, 'It checks whether the word can be recognised, not your accent. Your recording is sent to Cloudflare to be recognised; the lobby does not keep it.'),
      ].filter(Boolean));
      if (had) node.querySelector(`[data-act="${had}"]:not(:disabled)`)?.focus({ preventScroll: true });
    }
    function key(e) {
      // A focused button or link keeps its own Enter and Space.
      if ([' ', 'Enter'].includes(e.key) && e.target.closest('button, a')) return;
      const act = { ' ': speak, Enter: next, l: hear, m: hearMine }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (act) { e.preventDefault(); act(); }
    }
    return { render, key, leave, set: id => { set(id); render(); }, get phase() { return phase; } };
  }
  window.KanaSpeak = { create };
})();
