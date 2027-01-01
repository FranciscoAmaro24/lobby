/* The court's sounds, made on the spot: babble as the horses talk, shouts, the gavel, and music. The tunes were written for this. */
(root => {
  'use strict';
  let ctx = null, out = null, tune = null, noise = null, on = true, wanted = '', step = 0, due = 0;
  /** Browsers only allow sound after a click, so this is called from one. */
  function wake() {
    if (!on) return;
    if (!ctx) {
      const Kind = root.AudioContext || root.webkitAudioContext; if (!Kind) return;
      ctx = new Kind(); out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination); tune = ctx.createGain(); tune.gain.value = 0.5; tune.connect(out);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      setInterval(score, 60);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  const ready = () => on && ctx && ctx.state === 'running';
  function tone(freq, t, length, { type = 'square', volume = 0.1, to = freq, into = out } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(volume, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + length); o.connect(g).connect(into); o.start(t); o.stop(t + length + 0.02);
  }
  function burst(t, length, { from = 1200, to = 100, volume = 0.5, into = out } = {}) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length); s.connect(f).connect(g).connect(into); s.start(t, Math.random() * 0.4); s.stop(t + length);
  }
  const SOUNDS = {
    gavel(t) { for (const at of [0, 0.22]) { tone(190, t + at, 0.1, { type: 'triangle', volume: 0.5, to: 70 }); burst(t + at, 0.09, { from: 2600, volume: 0.6 }); } },
    slam(t) { tone(95, t, 0.28, { type: 'sine', volume: 0.7, to: 38 }); burst(t, 0.16, { from: 1500, volume: 0.6 }); },
    /** A horse that means it: a hit, and a neigh on top. */
    shout(t, pitch) { burst(t, 0.5, { from: 5000, volume: 0.7 }); tone(70, t, 0.5, { type: 'sine', volume: 0.7, to: 34 }); for (let i = 0; i < 9; i++) tone(pitch * 4 - i * pitch * 0.22 + (i % 2) * pitch * 0.55, t + 0.02 + i * 0.055, 0.08, { type: 'sawtooth', volume: 0.13 }); },
    wrong(t) { for (const [i, f] of [330, 311, 294, 220].entries()) tone(f, t + i * 0.16, i === 3 ? 0.6 : 0.16, { type: 'sawtooth', volume: 0.08 }); },
    evidence(t) { for (const [i, f] of [523, 659, 784, 1047].entries()) tone(f, t + i * 0.07, 0.18, { type: 'triangle', volume: 0.16 }); },
    won(t) { for (const [i, f] of [392, 523, 659, 784, 659, 784, 1047].entries()) { tone(f, t + i * 0.12, i === 6 ? 0.9 : 0.16, { volume: 0.09 }); tone(f / 2, t + i * 0.12, 0.2, { type: 'triangle', volume: 0.14 }); } },
    coins(t) { for (let i = 0; i < 8; i++) tone(1050 + i * 90, t + i * 0.06, 0.1, { volume: 0.05 }); },
  };
  /** Each is 32 sixteenths of bass and tune, in half notes above A; '.' is a rest. heat is for when somebody has been caught. */
  const TUNES = {
    court: { pace: 0.19, bass: '0...7...0...7...5...0...7...2...', lead: '0...3.5.7.......8.7.5...3.......' },
    cross: { pace: 0.135, bass: '0.0.7.0.0.0.7.0.8.8.3.8.a.a.5.7.', lead: '7.c.a.7.3...5...8.7.5.3.2...5...' },
    heat: { pace: 0.108, bass: '0000c0007000a0008888c888aaaa7777', lead: 'c...f.e.c.a.c...8.a.c.f.e...b...' },
  };
  function score() {
    if (!ready() || !wanted) return;
    const { pace, bass, lead } = TUNES[wanted]; if (due < ctx.currentTime) due = ctx.currentTime + 0.05;
    while (due < ctx.currentTime + 0.2) {
      const i = step++ % 32, low = parseInt(bass[i], 16), high = parseInt(lead[i], 16), hz = n => 110 * 2 ** (n / 12);
      if (!Number.isNaN(low)) tone(hz(low), due, pace * 1.3, { type: 'triangle', volume: 0.2, into: tune }); if (!Number.isNaN(high)) tone(hz(high + 24), due, pace * 1.9, { volume: 0.035, into: tune });
      if (wanted !== 'court' && i % 4 === 2) burst(due, 0.04, { from: 7000, to: 3000, volume: 0.07, into: tune }); due += pace;
    }
  }
  root.CourtSound = {
    wake, play(name, pitch = 200) { if (ready()) SOUNDS[name](ctx.currentTime, pitch); },
    babble(pitch) { if (ready()) tone(pitch * (0.94 + Math.random() * 0.12) * 1.5, ctx.currentTime, 0.045, { volume: 0.045 }); },
    /** '' for none. */
    music(name) { if (wanted !== name) { wanted = name; step = 0; } },
    set(value) { on = value; if (!on && ctx) ctx.suspend(); else if (on) wake(); },
  };
  document.addEventListener('visibilitychange', () => { if (ctx) { if (document.hidden) ctx.suspend(); else if (on) ctx.resume(); } });
})(window);
