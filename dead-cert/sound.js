/* Every sound, made on the spot: hooves, the crowd, the bugle, a funeral march on the organ, and explosions. */
(root => {
  'use strict';
  let ctx = null, out = null, crowd = null, noise = null, on = true;
  const NOTE = { A3: 220, Bb3: 233.08, C4: 261.63, Db4: 277.18, F3: 174.61, Bb2: 116.54, Db3: 138.59, G4: 392, C5: 523.25, E5: 659.25, G5: 783.99 };

  /** Browsers only allow sound after a click, so this is called from one. */
  function wake() {
    if (!on) return;
    if (!ctx) {
      const Kind = root.AudioContext || root.webkitAudioContext;
      if (!Kind) return;
      ctx = new Kind(); out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(), band = ctx.createBiquadFilter();
      crowd = ctx.createGain(); crowd.gain.value = 0;
      src.buffer = noise; src.loop = true; band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 0.7;
      src.connect(band).connect(crowd).connect(out); src.start();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  const ready = () => on && ctx && ctx.state === 'running';
  function tone(freq, at, length, { type = 'triangle', volume = 0.2, to = freq, attack = 0.01 } = {}) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(volume, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(out); o.start(t); o.stop(t + length + 0.02);
    return g;
  }
  function burst(at, length, { from = 1200, to = 100, volume = 0.5 } = {}) {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + length);
  }
  let march = [];
  const SOUNDS = {
    bugle() { let t = 0; for (const [n, l] of [['G4', 1], ['C5', 1], ['E5', 1], ['G5', 1], ['G5', 1], ['G5', 1], ['E5', 1], ['E5', 1], ['E5', 1], ['C5', 1], ['E5', 1], ['C5', 1], ['G4', 3]]) { tone(NOTE[n], t, l * 0.13, { type: 'square', volume: 0.07 }); t += l * 0.12; } },
    hoof() { tone(90 + Math.random() * 50, 0, 0.07, { type: 'sine', volume: 0.16, to: 45 }); },
    trip() { burst(0, 0.25, { from: 900, volume: 0.4 }); tone(300, 0.03, 0.25, { type: 'sawtooth', volume: 0.08, to: 120 }); },
    crash() { burst(0, 0.7, { from: 2500, to: 80, volume: 0.8 }); tone(500, 0.05, 0.7, { type: 'sawtooth', volume: 0.12, to: 60 }); },
    piano() { for (const f of [110, 116, 155, 208, 277, 370, 494, 660]) tone(f, 0.45, 1.6, { volume: 0.12 }); burst(0.45, 0.6, { volume: 0.7 }); },
    zap() { burst(0, 0.5, { from: 9000, to: 300, volume: 0.8 }); tone(1400, 0, 0.35, { type: 'square', volume: 0.1, to: 60 }); },
    ufo() { for (let i = 0; i < 6; i++) tone(500 + (i % 2) * 260, i * 0.2, 0.22, { type: 'sine', volume: 0.14, to: 760 - (i % 2) * 260 }); },
    fall() { tone(900, 0, 1.2, { type: 'sine', volume: 0.16, to: 90 }); burst(1.25, 0.3, { from: 500, volume: 0.4 }); },
    missile() { tone(1500, 0, 0.42, { type: 'sine', volume: 0.15, to: 420 }); burst(0, 0.42, { from: 700, to: 3000, volume: 0.22 }); burst(0.44, 1.2, { from: 3000, to: 50, volume: 0.9 }); tone(110, 0.44, 0.9, { type: 'sine', volume: 0.5, to: 30 }); },
    neigh() { for (let i = 0; i < 9; i++) tone(900 - i * 55 + (i % 2) * 130, i * 0.06, 0.08, { type: 'sawtooth', volume: 0.07 }); },
    snort() { burst(0, 0.16, { from: 900, to: 250, volume: 0.3 }); burst(0.2, 0.3, { from: 700, to: 160, volume: 0.35 }); },
    gasp() { burst(0, 0.5, { from: 500, to: 4000, volume: 0.25 }); },
    thud() { tone(80, 0, 0.3, { type: 'sine', volume: 0.5, to: 35 }); burst(0, 0.12, { from: 700, volume: 0.3 }); },
    boom() { burst(0, 1.8, { from: 3500, to: 40, volume: 1 }); tone(120, 0, 1.2, { type: 'sine', volume: 0.6, to: 28 }); for (let i = 0; i < 14; i++) tone(600 + Math.random() * 1500, 0.25 + i * 0.07, 0.12, { volume: 0.06 }); },
    /** A whole stand, and one horse: a hiss, then "ee" sliding into "oo". */
    suii() {
      burst(0, 0.18, { from: 9000, to: 5000, volume: 0.25 });
      const t = ctx.currentTime + 0.1, long = 1.35, g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.55, t + 0.08); g.gain.setValueAtTime(0.55, t + long * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + long); g.connect(out);
      const mouths = [[320, 340, 1], [2300, 760, 0.7]].map(([ee, oo, volume]) => {
        const f = ctx.createBiquadFilter(), v = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 5; v.gain.value = volume;
        f.frequency.setValueAtTime(ee, t); f.frequency.setValueAtTime(ee, t + 0.3); f.frequency.exponentialRampToValueAtTime(oo, t + 0.65); f.connect(v).connect(g); return f;
      });
      for (const by of [0.5, 0.98, 1, 1.03, 1.49]) {
        const o = ctx.createOscillator(), v = ctx.createGain(); o.type = 'sawtooth'; v.gain.value = 0.22;
        o.frequency.setValueAtTime(190 * by, t); o.frequency.linearRampToValueAtTime(270 * by, t + 0.3); o.frequency.exponentialRampToValueAtTime(150 * by, t + long);
        o.connect(v); for (const f of mouths) v.connect(f); o.start(t); o.stop(t + long + 0.02);
      }
    },
    horn() { tone(330, 0, 0.55, { type: 'sawtooth', volume: 0.09 }); tone(415, 0, 0.55, { type: 'sawtooth', volume: 0.08 }); },
    gong() { for (const [f, v] of [[523, 0.14], [1319, 0.08], [2217, 0.05]]) tone(f, 0, 0.9, { type: 'triangle', volume: v, to: f * 0.985 }); burst(0, 0.06, { from: 5000, volume: 0.3 }); },
    knock() { tone(170, 0, 0.09, { type: 'square', volume: 0.09, to: 70 }); burst(0, 0.07, { from: 1400, volume: 0.22 }); },
    boing() { for (let i = 0; i < 5; i++) tone(260 + (i % 2) * 190 - i * 18, i * 0.055, 0.07, { type: 'triangle', volume: 0.14, to: 420 - (i % 2) * 170 }); },
    pop() { burst(0, 0.08, { from: 6000, to: 700, volume: 0.5 }); tone(420, 0, 0.09, { type: 'sine', volume: 0.2, to: 1100 }); },
    wind() { burst(0, 0.22, { from: 1500, to: 900, volume: 0.13 }); },
    flower() { tone(880, 0, 0.12, { type: 'sine', volume: 0.08, to: 1175 }); },
    coins() { for (let i = 0; i < 8; i++) tone(1050 + i * 90, i * 0.06, 0.1, { type: 'square', volume: 0.04 }); },
    quiet() { march = []; },
    planes() { burst(0, 1.3, { from: 200, to: 1600, volume: 0.45 }); tone(90, 0, 1.3, { type: 'sawtooth', volume: 0.12, to: 200 }); for (let i = 0; i < 6; i++) { burst(0.68 + i * 0.13, 0.8, { from: 2400, to: 50, volume: 0.6 }); tone(100, 0.68 + i * 0.13, 0.5, { type: 'sine', volume: 0.3, to: 30 }); } },
    fire() { burst(0, 1.6, { from: 900, to: 300, volume: 0.35 }); for (let i = 0; i < 9; i++) burst(0.1 + i * 0.15 + Math.random() * 0.1, 0.05, { from: 4000, to: 900, volume: 0.25 }); },
    wheels() { for (let i = 0; i < 9; i++) tone(620 + (i % 2) * 190, i * 0.14, 0.1, { type: 'triangle', volume: 0.05 }); burst(0, 1.3, { from: 400, to: 250, volume: 0.25 }); },
    /** Slow and quiet, each its own; hush() stops these as well. */
    bowl() { march = []; for (const at of [0.3, 3.1, 5.9]) for (const [f, v] of [[196, 0.16], [392, 0.07], [587, 0.04]]) march.push(tone(f, at, 2.7, { type: 'sine', volume: v, attack: 0.02 })); },
    flute() { march = []; let t = 0.4; for (const [f, l] of [[440, 1.3], [466, 0.5], [587, 1.4], [523, 0.4], [466, 0.5], [440, 1.6], [349, 1.5]]) { march.push(tone(f, t, l * 1.05, { type: 'sine', volume: 0.1, attack: 0.12 })); t += l; } },
    fiddle() { march = []; let t = 0.4; for (const [f, l] of [[293.7, 0.9], [311.1, 0.45], [370, 0.9], [392, 0.45], [440, 1.3], [392, 0.45], [370, 0.45], [311.1, 0.9], [293.7, 1.6]]) { march.push(tone(f, t, l * 1.08, { type: 'triangle', volume: 0.12, attack: 0.09 }), tone(f / 2, t, l, { type: 'sine', volume: 0.06, attack: 0.09 })); t += l; } },
    /** Chopin's, for organ and horse. */
    march() {
      let t = 0.3; const beat = 0.72; march = [];
      for (const [n, l] of [['Bb3', 1], ['Bb3', 0.75], ['Bb3', 0.25], ['Bb3', 1], ['Db4', 0.75], ['C4', 0.25], ['C4', 0.75], ['Bb3', 0.25], ['Bb3', 0.75], ['A3', 0.25], ['Bb3', 2]]) {
        march.push(tone(NOTE[n], t, l * beat * 1.05, { type: 'square', volume: 0.07, attack: 0.03 }), tone(NOTE[n] * 2, t, l * beat, { type: 'sine', volume: 0.05, attack: 0.03 }));
        t += l * beat;
      }
      for (let i = 0; i < 9; i++) march.push(tone(i % 2 ? NOTE.Db3 : NOTE.Bb2, 0.3 + i * beat, beat, { volume: 0.13, attack: 0.05 }), tone(NOTE.F3, 0.3 + i * beat, beat, { volume: 0.06, attack: 0.05 }));
    },
  };
  root.Sound = {
    wake,
    play(name) { if (ready()) SOUNDS[name](); },
    /** How loud the crowd is, 0 to 1. */
    crowd(level) { if (ctx) crowd.gain.setTargetAtTime(on ? level * 0.22 : 0, ctx.currentTime, 0.25); },
    hush() { if (ctx) for (const g of march) { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08); } march = []; },
    set(value) { on = value; if (!on && ctx) ctx.suspend(); else if (on) wake(); },
  };
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume(); });
})(window);
