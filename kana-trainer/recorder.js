/* Records one thing said, for the Speak and Talk tabs, and plays it back. */
(function () {
  'use strict';
  const RATE = 16000;
  let sound = null, playing = null;
  /** One audio context, made at a click because browsers refuse it before. */
  function audio() { sound ||= new AudioContext(); sound.resume(); return sound; }
  const can = () => !!navigator.mediaDevices?.getUserMedia && !!window.MediaRecorder;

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
  /** What is sent to the site: 16-bit samples. */
  const bytes = floats => Int16Array.from(floats, x => Math.round(Math.max(-1, Math.min(1, x)) * 32767)).buffer;

  /**
   * Records until there has been `quiet` ms of silence after speech, stop() is called, or `longest` ms pass. The microphone is
   * only on during this. done gives the samples, null if nothing was heard, or undefined after cancel().
   */
  function start({ longest, quiet, onstart, onlevel, onstop }) {
    let cancelled = false, recorder = null;
    const stop = () => { if (recorder && recorder.state !== 'inactive') recorder.stop(); };
    async function record() {
      const context = audio();
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
      catch (e) { throw new Error(e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this site in your browser, then try again.' : 'No microphone could be opened.'); }
      const off = () => { for (const t of stream.getTracks()) t.stop(); };
      if (cancelled) { off(); return undefined; }
      const blob = await new Promise((ok, no) => {
        recorder = new MediaRecorder(stream);
        const parts = [], input = context.createMediaStreamSource(stream), meter = context.createAnalyser(), wave = new Float32Array(meter.fftSize), began = performance.now();
        let floor = Infinity, heardAt = 0;
        input.connect(meter);
        const timer = setInterval(() => {
          meter.getFloatTimeDomainData(wave);
          const level = Math.sqrt(wave.reduce((t, x) => t + x * x, 0) / wave.length), now = performance.now();
          onlevel?.(Math.min(1, level * 5));
          if (level > 0) floor = Math.min(floor, level);
          if (level > Math.max(0.012, Math.min(floor * 3, 0.05))) heardAt = now;
          if ((heardAt && now - heardAt > quiet) || now - began > longest) stop();
        }, 50);
        const end = () => { clearInterval(timer); input.disconnect(); off(); };
        recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
        recorder.onstop = () => { end(); ok(new Blob(parts, { type: recorder.mimeType })); };
        recorder.onerror = e => { end(); no(e.error || new Error('The recording stopped.')); };
        recorder.start();
        onstart?.();
      });
      if (cancelled) return undefined;
      onstop?.();
      const cut = await clean(blob);
      return cancelled ? undefined : cut;
    }
    return { done: record(), stop, cancel() { cancelled = true; stop(); } };
  }

  function silence() { try { playing?.stop(); } catch { /* already over */ } playing = null; }
  function play(floats) {
    silence();
    const context = audio(), buffer = context.createBuffer(1, floats.length, RATE);
    buffer.copyToChannel(floats, 0);
    playing = context.createBufferSource(); playing.buffer = buffer; playing.connect(context.destination); playing.start();
  }
  const problem = e => (e.name === 'TimeoutError' ? 'That took too long. Try again.' : e instanceof TypeError ? 'The site could not be reached.' : e.message);
  window.KanaRecorder = { can, start, bytes, play, silence, problem };
})();
