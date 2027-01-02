/* The racecourse. It shows what the race (race.js) and the funeral (app.js) say, and decides nothing itself.
   The grandstand is on rails and keeps up with the race, so every family sees all of it. */
(root => {
  'use strict';
  const { TAU, shade, oval, shape, line, head, horse, vessel, pebble, missile, plane, bomb, stone, fence, carrot, duck, piano, flower } = root.Draw, { Rites } = root;
  const { LENGTH, FENCES, LEAP } = root.Race, Words = root.Words;
  const SKIES = [
    { top: '#6fb7e6', low: '#d8eef7', hill: '#8dbf86', hill2: '#6fa86c', turf: ['#5aa04e', '#529647'], cloud: 'rgba(255,255,255,.85)' },
    { top: '#5a4a8c', low: '#f3a06a', hill: '#7d6a86', hill2: '#5c5a6c', turf: ['#5c8a48', '#547f42'], cloud: 'rgba(255,214,190,.75)' },
    { top: '#8c9aa6', low: '#cdd5d9', hill: '#87a08a', hill2: '#6c8871', turf: ['#4f8a4a', '#488043'], cloud: 'rgba(240,243,245,.8)' },
  ];
  // The lit boards on the far side, and the painted ones in front. An ad stays for SHOWS seconds, and takes ROLLS to roll over.
  const LIT = 24, PAINTED = 28, SHOWS = 6, ROLLS = 0.5;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = t => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); }, lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function create(canvas) {
    const c = canvas.getContext('2d');
    let L = null, t = 0, cam = -8, field = [], graves = [], sky = SKIES[0], bits = [], bubbles = [], shake = 0, bars = [], strides = [], shoes = null, stops = [];

    // ---------- where things go ----------
    function layout() {
      const width = canvas.clientWidth || 960, wide = width >= 700, W = wide ? 960 : 480, H = (wide ? 540 : 610) + LIT + PAINTED - 19;
      const dpr = Math.min(2, root.devicePixelRatio || 1), scale = width / W;
      canvas.style.aspectRatio = `${W} / ${H}`;
      const pw = Math.round(width * dpr), ph = Math.round(width * dpr * H / W);
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
      const track = (wide ? 236 : 288) + LIT;
      L = { W, H, wide, k: scale * dpr, ppm: wide ? 11 : 7.6, track, lane: 44, end: track + 264,
        box: i => (wide ? { x: 12 + i * 156, y: 96, w: 152, h: 112 } : { x: 6 + (i % 3) * 157, y: i < 3 ? 58 : 166, w: 154, h: i < 3 ? 104 : 98 }) };
    }
    const X = m => (m - cam) * L.ppm, footing = lane => L.track + L.lane * (lane + 1) - 7;
    const visible = () => L.W / L.ppm;

    // ---------- behind the track ----------
    function drawSky() {
      const g = c.createLinearGradient(0, 0, 0, L.track); g.addColorStop(0, sky.top); g.addColorStop(1, sky.low); c.fillStyle = g; c.fillRect(0, 0, L.W, L.track);
      for (let i = 0; i < 6; i++) { const x = ((i * 233 - cam * 1.1 + t * 4) % (L.W + 240) + L.W + 240) % (L.W + 240) - 120, y = 20 + (i * 37) % 60; for (const [dx, dy, r] of [[0, 0, 20], [22, 4, 15], [-22, 5, 14]]) oval(c, x + dx, y + dy, r * 1.4, r * 0.6, sky.cloud); }
      for (const [colour, speed, high, step] of [[sky.hill, 1.6, 66, 210], [sky.hill2, 3, 40, 160]]) {
        c.fillStyle = colour; c.beginPath(); c.moveTo(0, L.track);
        for (let x = 0; x <= L.W + 20; x += 20) { const p = (x + cam * speed + 500) / step; c.lineTo(x, L.track - high - Math.sin(p * 2.1) * 16 - Math.sin(p * 0.9 + 1) * 20); }
        c.lineTo(L.W, L.track); c.fill();
      }
    }
    const jiggle = (i, k) => Math.abs(Math.sin(t * (5 + (k * 7 + i * 3) % 4) + k * 1.9 + i));
    function drawStand(view) {
      const railY = L.track - LIT - 12, turn = cam * L.ppm / 9;
      c.fillStyle = '#5b5148'; c.fillRect(0, railY + 4, L.W, 3); c.fillStyle = '#7d7165';
      for (let x = -((cam * L.ppm) % 26 + 26) % 26; x < L.W; x += 26) c.fillRect(x, railY + 7, 12, 3);
      field.forEach((h, i) => {
        const b = L.box(i), bar = bars[i], sad = bar.dead, low = L.wide || i > 2, y = b.y + (calm.matches ? 0 : Math.sin(cam * 0.9 + i) * 0.8);
        if (low) for (const wx of [24, b.w - 24]) { oval(c, b.x + wx, railY - 5, 9, 9, '#26262b'); oval(c, b.x + wx, railY - 5, 3.4, 3.4, '#a9a294'); line(c, '#a9a294', 1.6, [b.x + wx + Math.cos(turn) * 7, railY - 5 + Math.sin(turn) * 7, b.x + wx - Math.cos(turn) * 7, railY - 5 - Math.sin(turn) * 7]); }
        c.fillStyle = sad ? '#2a2a33' : '#51402f'; c.fillRect(b.x, y + 12, b.w, b.h - 12);
        c.fillStyle = sad ? '#363641' : '#6b543d'; c.fillRect(b.x + 4, y + 14, b.w - 8, b.h - 44);
        // The family
        if (view.away !== i) h.family.forEach((m, k) => {
          const mx = b.x + 20 + k * 32, size = (L.wide ? 1.02 : 0.88) * (0.35 + 0.65 * m.size), hop = bar.joy * jiggle(i, k) * 9, base = y + b.h - (sad ? 27 : 31);
          c.save(); c.translate(mx, base - hop); c.scale(size, size); if (k === 3) { c.scale(-1, 1); c.translate(-14, 0); }
          c.rotate(sad ? 0.35 : Math.sin(t * 3 + k + i) * 0.05);
          oval(c, 0, 11, 15, 13, shade(m.coat[0], sad ? 0.6 : 0.88));
          head(c, { coat: m.coat, t: t + k, hat: sad && k === 0 ? 'none' : m.hat, veil: sad && k === 0, scarf: sad ? '#15151a' : h.cloth.back, tears: sad, seed: k * 0.3, eyes: sad && k !== 1 ? 'shut' : 'open', mouth: !sad && bar.joy > 0.55 && Math.sin(t * 9 + k * 2) > -0.2, wind: 0.2 });
          c.restore();
          if (!sad && bar.joy > 0.5 && !m.sign) for (const s of [-1, 1]) { const up = 20 + jiggle(i, k + s) * 14; line(c, shade(m.coat[0], 0.85), 5 * size, [mx + s * 9, base + 6 - hop, mx + s * 13, base + 4 - hop - up * size]); oval(c, mx + s * 13, base + 2 - hop - up * size, 3.4, 2.8, '#1f1815'); }
        });
        // The front of the box
        c.fillStyle = sad ? '#1d1d24' : '#f3ecd9'; c.fillRect(b.x, y + b.h - 28, b.w, 28);
        c.fillStyle = h.cloth.back; c.fillRect(b.x + 5, y + b.h - 23, 18, 18); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1; c.strokeRect(b.x + 5, y + b.h - 23, 18, 18);
        c.fillStyle = h.cloth.ink; c.font = '800 13px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(h.number, b.x + 14, y + b.h - 13.5);
        c.fillStyle = sad ? '#c9c9d4' : '#2b2118'; c.font = `700 ${L.wide ? 12 : 13.5}px system-ui, sans-serif`; c.textAlign = 'left'; c.fillText(h.name, b.x + 29, y + b.h - 13.5, b.w - 34);
        // Awning
        const n = 8, s = b.w / n; for (let a = 0; a < n; a++) { c.fillStyle = sad ? (a % 2 ? '#2c2c35' : '#15151a') : a % 2 ? '#f6f1e2' : h.cloth.back === '#f6f4ec' ? '#a9a9ad' : h.cloth.back; c.beginPath(); c.moveTo(b.x + a * s, y); c.lineTo(b.x + (a + 1) * s, y); c.lineTo(b.x + (a + 1) * s, y + 12); c.arc(b.x + (a + 0.5) * s, y + 12, s / 2, 0, Math.PI); c.fill(); }
        // The child's sign: up on the roof, or under it where there are two rows of boxes.
        const sign = h.family.find(m => m.sign)?.sign;
        if (sign && !sad && view.away !== i) {
          c.save(); c.translate(b.x + (L.wide ? 108 : 54), y + (L.wide ? -11 : 33) - bar.joy * 5 * jiggle(i, 1)); c.rotate(Math.sin(t * 4 + i) * 0.05); c.font = `800 ${L.wide ? 12 : 11}px system-ui, sans-serif`;
          const tw = Math.min(b.w - 66, c.measureText(sign).width + 12); if (L.wide) line(c, '#8b6b45', 3, [0, 0, 0, 14]);
          c.fillStyle = '#fffdf4'; c.fillRect(-tw / 2, -9, tw, 18); c.strokeStyle = '#333'; c.lineWidth = 1; c.strokeRect(-tw / 2, -9, tw, 18); c.fillStyle = '#b3141c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sign, 0, 0.5, tw - 8); c.restore();
        }
        if (L.wide && i < 5) { c.fillStyle = '#26262b'; c.fillRect(b.x + b.w, y + b.h - 8, 5, 4); }
      });
    }
    /** One sponsor at a time on every board, as at a football match. They stand still beside the track, so they go by with it. */
    function drawLit() {
      const w = L.wide ? 300 : 196, y = L.track - LIT - 4, h = LIT, n = Words.sponsors.length, turn = Math.floor(t / SHOWS), late = t - turn * SHOWS - (SHOWS - ROLLS);
      const roll = late > 0 && !calm.matches ? ease(late / ROLLS) : 0, shift = cam * L.ppm;
      const board = (ad, i, x, top) => {
        c.fillStyle = ad.back; c.fillRect(x, top, w - 3, h); c.fillStyle = ad.ink; c.textBaseline = 'middle';
        // A phone has room for one of the two on a board, so they take turns along the track.
        if (!L.wide) { const small = i % 2 !== 0; c.textAlign = 'center'; c.font = `${small ? '700 12' : '900 17'}px system-ui, sans-serif`; c.fillText(small ? ad.small : ad.text, x + w / 2 - 1.5, top + h / 2 + 1, w - 18); return; }
        c.textAlign = 'left'; c.font = '900 17px system-ui, sans-serif'; c.fillText(ad.text, x + 10, top + h / 2 + 1, w * 0.52);
        c.textAlign = 'right'; c.font = '700 10px system-ui, sans-serif'; c.fillText(ad.small, x + w - 13, top + h / 2 + 1, w * 0.38);
      };
      c.save(); c.fillStyle = '#0c0c10'; c.fillRect(0, y - 2, L.W, h + 4); c.beginPath(); c.rect(0, y, L.W, h); c.clip();
      for (let i = Math.floor(shift / w); i * w - shift < L.W; i++) { const x = i * w - shift; board(Words.sponsors[turn % n], i, x, y - roll * h); if (roll) board(Words.sponsors[(turn + 1) % n], i, x, y + (1 - roll) * h); }
      c.restore();
    }
    function drawTrack() {
      const stripe = 10 * L.ppm, shift = ((cam % 20) + 20) % 20 * L.ppm;
      for (let x = -shift, i = 0; x < L.W + stripe; x += stripe, i++) { c.fillStyle = sky.turf[i % 2]; c.fillRect(x, L.track, stripe + 1, L.end - L.track); }
      c.fillStyle = 'rgba(255,255,255,.28)'; for (let i = 1; i < 6; i++) c.fillRect(0, L.track + i * L.lane, L.W, 1.2);
      const rail = y => { c.fillStyle = '#fff'; c.fillRect(0, y, L.W, 4); for (let x = -((cam * L.ppm) % 70 + 70) % 70; x < L.W; x += 70) c.fillRect(x, y, 4, 12); };
      rail(L.track - 4);
      // Start and finish
      const sx = X(1.5); if (sx > -60 && sx < L.W + 60) { c.fillStyle = '#fff'; c.fillRect(sx, L.track, 4, L.end - L.track); }
      const fx = X(LENGTH); if (fx > -40 && fx < L.W + 40) for (let y = L.track, i = 0; y < L.end; y += 11, i++) for (let k = 0; k < 2; k++) { c.fillStyle = (i + k) % 2 ? '#fff' : '#17171c'; c.fillRect(fx + k * 11, y, 11, 11); }
    }
    function drawFront() {
      const fx = X(LENGTH) + 11;
      if (fx > -80 && fx < L.W + 80) { c.fillStyle = '#d3222a'; c.fillRect(fx - 4, L.track - 26, 6, 26); c.fillRect(fx - 46, L.track - 44, 90, 22); c.fillStyle = '#fff'; c.font = '800 15px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('FINISH', fx - 1, L.track - 32.5); }
      const y = L.end, w = 236; c.fillStyle = '#2d4a2a'; c.fillRect(0, y, L.W, L.H - y); const from = Math.floor(cam * L.ppm / w);
      for (let i = from; i * w - cam * L.ppm < L.W; i++) { const x = i * w - cam * L.ppm, text = Words.boards[((i % Words.boards.length) + Words.boards.length) % Words.boards.length]; c.fillStyle = i % 2 ? '#f6f1e2' : '#16533a'; c.fillRect(x, y + 1, w - 4, PAINTED); c.fillStyle = i % 2 ? '#16533a' : '#f6f1e2'; c.font = '800 14px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x + w / 2 - 2, y + 1.5 + PAINTED / 2, w - 16); }
    }
    /** The whole course in one strip: who is where, the fences and the graves. */
    function drawMap(view) {
      const y = L.H - 9, a = 14, b = L.W - 14, at = m => lerp(a, b, clamp(m / LENGTH, 0, 1)); c.fillStyle = '#101a12'; c.fillRect(0, L.H - 19, L.W, 19); c.fillStyle = '#43604a'; c.fillRect(a, y - 1, b - a, 2);
      for (const f of FENCES) { c.fillStyle = '#7da884'; c.fillRect(at(f) - 1, y - 6, 2, 12); }
      for (const g of graves) { c.fillStyle = '#a3aab1'; c.fillRect(at(g.x) - 2, y - 7, 4, 6); }
      c.fillStyle = '#fff'; c.fillRect(b - 1, y - 8, 3, 16);
      const order = field.map((_, i) => i).sort((p, q) => (p === view.mine) - (q === view.mine));
      for (const i of order) { const r = view.race?.runners[i]; if (r && r.state === 'exploded' && view.suii?.i !== i) continue; const x = at(r ? r.x : 0), dead = r?.state === 'dead'; if (i === view.mine && !dead) { oval(c, x, y, 9, 9, '#fff'); } oval(c, x, y, 7, 7, dead ? '#555' : field[i].cloth.back); c.fillStyle = dead ? '#ccc' : field[i].cloth.ink; c.font = '800 10px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(dead ? '✕' : i + 1, x, y + 0.5); }
    }

    // ---------- horses on the track ----------
    /** How a horse goes down, from 0 to 1. */
    function drawDying(i, k, x, y, how, look) {
      const go = clamp(k, 0, 1), still = { ...look, gallop: 0, eyes: 'dead', stiff: true, turn: Math.PI };
      if (how === 'piano') { if (go < 0.33) horse(c, x, y, 1, { ...look, gallop: 0, look: -1 }); else horse(c, x, y, 1, { ...look, gallop: 0, eyes: 'dead', squash: 0.62 }); piano(c, x, go < 0.33 ? lerp(-60, y - 14, (go / 0.33) ** 2) : y - 14 - Math.max(0, Math.sin((go - 0.33) * 16)) * 7 * (1 - go)); return; }
      if (how === 'ufo') {
        const lift = ease((go - 0.25) / 0.5), away = ease((go - 0.78) / 0.22), sx = x + away * 500, sy = y - 128 - away * 200; if (go > 0.12 && go < 0.8) { c.save(); c.globalAlpha *= 0.4; shape(c, '#b6ffc9', [sx - 10, sy, sx + 10, sy, x + 44, y, x - 44, y]); c.restore(); }
        if (lift < 1) horse(c, x, y - lift * 110, 1 - lift * 0.8, { ...look, gallop: 0.6, phase: t * 14, turn: lift * 2.4 });
        if (go < 0.999) { oval(c, sx, sy - 8, 15, 12, '#bfe8f5'); oval(c, sx, sy, 38, 9, '#8d95a3'); for (const d of [-22, 0, 22]) oval(c, sx + d, sy + 2, 3, 3, Math.sin(t * 12 + d) > 0 ? '#f4c61e' : '#d3222a'); } return;
      }
      if (how === 'hole') { oval(c, x, y - 4, 40, 10, '#1a130d'); if (go < 0.75) { c.save(); c.beginPath(); c.rect(x - 90, 0, 180, y - 3); c.clip(); horse(c, x, y + ease((go - 0.2) / 0.5) * 80, 1, { ...look, gallop: go < 0.2 ? 0 : 0.7, phase: t * 16 }); c.restore(); } return; }
      if (how === 'lightning' || how === 'meteor' || how === 'missile') {
        const hit = go > 0.22, burnt = { ...still, coat: ['#2b2727', '#141212'], cloth: look.cloth, quirk: look.quirk === 'guys' ? 'guys' : 'plain', turn: Math.PI * ease((go - 0.35) / 0.35) };
        if (how === 'meteor' && !hit) { const p = go / 0.22; for (let q = 0; q < 5; q++) oval(c, x + 220 * (1 - p) + q * 9, y - 30 - 260 * (1 - p) - q * 10, 13 - q * 2, 13 - q * 2, ['#5b4a40', '#e8551e', '#f4a01e', '#f8d060', '#fff0b0'][q]); }
        // It comes in low from behind, and turns up at the last moment to look where it is.
        if (how === 'missile' && !hit) { const p = 1 - go / 0.22; missile(c, x - 24 - 430 * p, y - 44 - 120 * p * p, 1, 0.5 * p, t); }
        if (how === 'missile' && hit && go < 0.5) { const b = (go - 0.22) / 0.28; c.save(); c.globalAlpha *= 1 - b; oval(c, x, y - 30 - b * 24, 30 + b * 70, 26 + b * 56, '#e8551e'); oval(c, x, y - 30 - b * 24, 22 + b * 46, 19 + b * 38, '#f8d060'); c.restore(); }
        if (how !== 'lightning' && hit) oval(c, x, y - 2, 46, 10, '#3b2c20'); if (hit) horse(c, x, y - (burnt.turn > 2.4 ? 0 : 0), 1, burnt); else horse(c, x, y, 1, { ...look, gallop: 0, look: how === 'missile' ? -2 : 0 });
        if (how === 'lightning' && go > 0.14 && go < 0.36) { line(c, '#fff6b0', 7, [x + 30, -10, x - 14, y - 190, x + 22, y - 150, x, y - 40]); line(c, '#fff', 3, [x + 30, -10, x - 14, y - 190, x + 22, y - 150, x, y - 40]); } if (hit && Math.random() < 0.3) puff(x / L.ppm + cam, y - 40, '#55504c'); return;
      }
      if (how === 'bomb') {
        // All of them at about the same time. Only the middle one brings the planes: drawn once, in drawPlanes.
        const at = 0.34 + (i * 7 % 6) * 0.03; if (go < at) { const p = 1 - go / at; horse(c, x, y, 1, { ...look, gallop: 0, look: -2 }); if (p < 0.5) bomb(c, x - 40 * p, y - 50 - 420 * p, 1); return; }
        const b = clamp((go - at) / 0.22, 0, 1); oval(c, x, y - 2, 46, 10, '#3b2c20'); horse(c, x, y - Math.sin(clamp((go - at) / 0.4, 0, 1) * Math.PI) * 70, 1, { ...still, coat: ['#2b2727', '#141212'], quirk: look.quirk === 'guys' ? 'guys' : 'plain', turn: ease((go - at) / 0.4) * Math.PI * 3 });
        if (b < 1) { c.save(); c.globalAlpha *= 1 - b; oval(c, x, y - 30 - b * 24, 30 + b * 64, 26 + b * 52, '#e8551e'); oval(c, x, y - 30 - b * 24, 22 + b * 42, 19 + b * 36, '#f8d060'); c.restore(); } if (Math.random() < 0.3) puff(x / L.ppm + cam, y - 40, '#55504c'); return;
      }
      // Head over hooves, and to rest with the legs in the air.
      const spin = ease(go / 0.7) * Math.PI * 3, bounce = Math.abs(Math.sin(go * 9)) * 46 * (1 - ease(go / 0.8)); horse(c, x, y - bounce, 1, { ...still, turn: spin, eyes: go > 0.3 ? 'dead' : 'open' });
    }
    const lookOf = (h, i) => ({ hat: Rites.of(h.name).hat, coat: h.quirk === 'ghost' ? ['#dfe9f5', '#b8c8de'] : h.coat, quirk: h.quirk, cloth: h.cloth, number: h.number, t: t + i, alpha: h.quirk === 'ghost' ? 0.62 : 1 });
    function drawRunner(i, view, dt) {
      const h = field[i], r = view.race?.runners[i], y = footing(i), look = lookOf(h, i);
      if (!r) { const x = X(0); shadow(x, y); horse(c, x, y, 1, { ...look, gallop: 0.05 + 0.05 * Math.sin(t * 2 + i), phase: t * 6 + i, bow: Math.max(0, Math.sin(t * 0.7 + i * 2)) * 0.35 }); return; }
      if (r.state === 'exploded') return; // before that it is in front of everything: drawSuii
      const d = view.death, mine = d && (d.i === i ? d : d.also.find(o => o.i === i));
      if (mine) { drawDying(i, d.k, X(lerp(r.x, mine.spot, ease(d.k / 0.7))), y, d.how, look); return; }
      if (r.state === 'dead' && (view.stops[i] !== undefined || view.away === i)) return; // otherwise its turn has not come yet, and it stands there
      let lift = 0, tuck = 0, turn = 0;
      if (r.jump) { const p = clamp((r.x - r.jump.from) / LEAP, 0, 1); lift = Math.sin(p * Math.PI) * 34; tuck = Math.sin(p * Math.PI); }
      if (r.thrown > 0) { const p = 1 - r.thrown / 0.9; lift = Math.sin(p * Math.PI) * 60; turn = p * TAU; tuck = 0.8; }
      if (r.trip > 0) { turn = Math.min(0.5, r.trip) * Math.sin(t * 13) * 0.7; lift = Math.abs(Math.sin(t * 11)) * 5; }
      const pace = clamp(Math.abs(r.v) / 18, 0, 1.15), back = r.v < -0.5, x = X(r.x);
      if (!view.frozen) strides[i] += dt * (4 + pace * 13) * (pace > 0.04 ? 1 : 0);
      if (x < -120 || x > L.W + 120) return;
      shadow(x, y, 1 - lift / 90);
      const mourning = view.funeral && view.dim > 0.3;
      horse(c, x, y - lift, 1, { ...look, gallop: view.frozen ? 0 : pace, phase: strides[i], tuck, turn, flip: back, flame: r.mood?.id === 'rocket', bow: mourning ? 0.75 : r.mood?.id === 'phone' ? 0.4 : 0, eyes: mourning ? 'shut' : undefined, mouth: r.trip > 0 || r.thrown > 0 });
      if (!view.frozen) {
        if (r.mood?.id === 'butterfly') { const f = Math.abs(Math.sin(t * 14)); for (const s of [-1, 1]) oval(c, x + 56 + s * 4 * f, y - 74 + Math.sin(t * 5) * 7, 5 * f + 1, 6, '#8a52c9', s * 0.4); }
        if (r.mood?.id === 'phone') { c.fillStyle = '#17171c'; c.fillRect(x + 36, y - 46, 8, 14); c.fillStyle = '#8fd3f0'; c.fillRect(x + 37, y - 44, 6, 9); }
        if (r.mood?.id === 'beans' && Math.random() < 0.6) puff(r.x - 3.5, y - 32, '#9fbf4a'); if (r.mood?.id === 'rocket') puff(r.x - 4.5, y - 50, '#d8d2c8');
        if (r.boost > 0) for (let k = 0; k < 3; k++) line(c, 'rgba(255,255,255,.75)', 2.5, [x - 44 - k * 9, y - 44 + k * 13, x - 70 - k * 9, y - 44 + k * 13]);
        if (pace > 0.6 && !lift && Math.random() < 0.18) puff(r.x - 2, y - 2, 'rgba(120,92,58,.8)', 0.6);
      }
      if (!view.frozen) tag(i, x, y - lift, view);
    }
    /** The winner, before it explodes: a jump, once round, and down with its forelegs out. */
    function drawSuii(s) {
      const h = field[s.i], y = footing(s.i), look = lookOf(h, s.i), x = X(LENGTH), round = Math.cos(s.turn * TAU), lift = s.lift * 62, shiver = s.swell * Math.sin(t * 70) * 3; shadow(x, y, 1 - lift / 110);
      c.save(); c.translate(x + shiver, y - lift); c.scale(Math.max(0.3, Math.abs(round)), 1);
      horse(c, 0, 0, 1 + s.swell * 0.3, { ...look, gallop: s.run, phase: t * 17, flip: round < 0, squash: s.crouch * 0.2, rear: s.rear, fling: s.fling, bow: s.rear * (0.95 - s.fling * 0.35), mouth: s.fling > 0.3 }); c.restore();
      if (s.fling <= 0.3) return;
      const size = (L.wide ? 34 : 28) * (0.6 + 0.4 * s.fling + 0.06 * Math.sin(t * 24)); c.save(); c.translate(x, y - 126 - s.swell * 28); c.rotate(-0.06); c.font = `900 ${size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.lineWidth = 7; c.strokeStyle = '#17171c'; c.strokeText(s.text, 0, 0); c.fillStyle = '#f4c61e'; c.fillText(s.text, 0, 0); c.restore();
    }
    const shadow = (x, y, k = 1) => oval(c, x, y, 30 * Math.max(0.4, k), 5 * Math.max(0.4, k), 'rgba(0,0,0,.22)');
    function tag(i, x, y, view) {
      if (view.mine !== i) return;
      const text = field[i].name; c.font = '800 13px system-ui, sans-serif'; const w = c.measureText(text).width + 14, px = Math.max(w / 2 + 4, x - 62 - w / 2), ty = y - 16; // behind the horse, so it hides nobody in the next lane
      c.fillStyle = '#17171c'; c.fillRect(px - w / 2, ty - 9, w, 18); shape(c, '#17171c', [px + w / 2 - 1, ty - 5, px + w / 2 - 1, ty + 5, px + w / 2 + 7, ty]); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, px, ty + 0.5);
    }

    // ---------- bits that fly ----------
    function puff(m, y, colour, size = 1) { if (bits.length < 420) bits.push({ kind: 'puff', m, y, vx: (Math.random() - 0.5) * 3, vy: -14 - Math.random() * 22, g: 0, life: 0.7, age: 0, size: (5 + Math.random() * 5) * size, colour }); }
    function explode(i, into) {
      const y = footing(i) - 30, many = { confetti: 170, carrots: 90, ponies: 24, popcorn: 150, ducks: 40 }[into]; shake = 1; shoes = { m: LENGTH, y: footing(i), at: t };
      for (let k = 0; k < many; k++) { const a = -Math.PI * Math.random(), v = 120 + Math.random() * 480; bits.push({ kind: into, m: LENGTH, y: y + (Math.random() - 0.5) * 10, floor: L.track + 20 + Math.random() * 240, vx: Math.cos(a) * v / L.ppm, vy: Math.sin(a) * v, g: into === 'ducks' ? 130 : 520, life: into === 'ponies' || into === 'ducks' ? 7 : 5 + Math.random() * 2, age: 0, turn: Math.random() * TAU, spin: (Math.random() - 0.5) * 14, size: 0.7 + Math.random() * 0.6, colour: `hsl(${Math.random() * 360} 80% 58%)`, coat: field[i].coat, way: Math.random() < 0.5 ? -1 : 1 }); }
      for (let k = 0; k < 40; k++) puff(LENGTH + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 50, k % 3 ? '#f4a01e' : '#fff0b0', 2.6);
      bits.push({ kind: 'ring', m: LENGTH, y, vx: 0, vy: 0, g: 0, life: 0.8, age: 0 });
    }
    function drawBits(dt) {
      bits = bits.filter(b => (b.age += dt) < b.life);
      for (const b of bits) {
        b.m += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; b.turn += (b.spin || 0) * dt;
        const landed = b.floor && b.vy > 0 && b.y >= b.floor; if (landed) { b.y = b.floor; b.vy = b.kind === 'popcorn' && b.age < 2 ? -b.vy * 0.4 : 0; b.vx *= 0.8; b.spin = 0; if (b.kind === 'ponies') { b.g = 0; b.vx = b.way * 17; b.turn = 0; } }
        const x = X(b.m), left = b.life - b.age; if (x < -60 || x > L.W + 60) continue; c.save(); c.globalAlpha = clamp(left * 2, 0, 1);
        if (b.kind === 'puff') { c.globalAlpha *= 0.6 * (left / b.life); oval(c, x, b.y, b.size * (1 + b.age * 2), b.size * (1 + b.age * 2), b.colour); }
        else if (b.kind === 'ring') { c.strokeStyle = '#fff'; c.lineWidth = 14 * left / b.life; c.globalAlpha = left / b.life; c.beginPath(); c.arc(x, b.y, 20 + b.age * 520, 0, TAU); c.stroke(); }
        else if (b.kind === 'confetti') { c.translate(x, b.y); c.rotate(b.turn); c.scale(1, landed ? 0.5 : Math.cos(b.age * 9 + b.turn)); c.fillStyle = b.colour; c.fillRect(-5, -3, 10, 6); }
        else if (b.kind === 'carrots') carrot(c, x, b.y, b.size, b.turn);
        else if (b.kind === 'ponies') horse(c, x, b.y, 0.3 * b.size, { coat: b.coat, t: t + b.size, gallop: 1, phase: t * 24 + b.size * 9, flip: b.way < 0, turn: b.g ? b.turn : 0 });
        else if (b.kind === 'popcorn') for (const [dx, dy] of [[0, 0], [4, 2], [-3, 3]]) oval(c, x + dx * b.size, b.y + dy * b.size, 4.4 * b.size, 4 * b.size, dx ? '#fff3cf' : '#ffe08a');
        else { if (b.vy > 40) b.vy = -90; duck(c, x, b.y, b.size, Math.sin(t * 22 + b.size * 9)); }
        c.restore();
      }
      if (shoes) for (let k = 0; k < 4; k++) { const x = X(shoes.m) - 18 + k * 12, y = shoes.y - (k % 2) * 5; c.strokeStyle = '#8d95a3'; c.lineWidth = 3; c.beginPath(); c.arc(x, y - 4, 4.4, Math.PI * 0.85, Math.PI * 2.15); c.stroke(); if (Math.random() < 0.1) puff(shoes.m + (k * 12 - 18) / L.ppm, y - 8, '#8b8680', 0.6); }
    }

    // ---------- the funeral ----------
    function drawFire(x, y, k) {
      if (k <= 0) return; c.save(); c.globalAlpha *= Math.min(1, k * 1.5);
      for (const [hex, wide, high] of [['#e8551e', 1, 1], ['#f4a01e', 0.72, 0.74], ['#fff0a8', 0.42, 0.45]]) for (let i = 0; i < 6; i++) { const fx = x + (i - 2.5) * 14 * wide, top = (46 + Math.sin(t * 13 + i * 2.3) * 14) * high * k; shape(c, hex, [fx - 11 * wide, y, fx + Math.sin(t * 9 + i) * 5, y - top, fx + 11 * wide, y]); }
      c.restore();
    }
    /** A soft light that rises, and small ones after it. */
    function drawLight(x, y, up, hex) {
      c.save(); const ly = lerp(y - 20, L.track - 150, up), k = Math.min(1, up * 5) * Math.min(1, (1 - up) * 2.5), g = c.createRadialGradient(x, ly, 2, x, ly, 46); g.addColorStop(0, hex); g.addColorStop(0.25, hex); g.addColorStop(1, `${hex}00`); c.globalAlpha = k; c.fillStyle = g; c.fillRect(x - 50, ly - 50, 100, 100);
      for (let i = 0; i < 12; i++) { const at = clamp(up * 1.5 - i * 0.045, 0, 1); if (at > 0 && at < 1) { c.globalAlpha = k * (1 - at); oval(c, x + Math.sin(i * 2.4 + up * 6) * (14 + i * 3), lerp(y - 14, L.track - 120, at), 3.4, 2.4, hex, i + up * 5); } }
      c.restore();
    }
    function drawFuneral(f) {
      const h = field[f.i], y = footing(f.i), x = X(f.spot), s = f.t, b = L.box(f.i), quick = L.wide ? 1 : 0.8, rite = Rites.of(h.name), { leader, way } = rite; c.save(); c.fillStyle = `rgba(9,10,30,${0.6 * f.dim})`; c.fillRect(0, 0, L.W, L.H - 19);
      const g = c.createRadialGradient(x, y - 24, 20, x, y - 24, 190); g.addColorStop(0, `rgba(255,244,205,${0.42 * f.dim})`); g.addColorStop(1, 'rgba(255,244,205,0)'); c.fillStyle = g; c.fillRect(0, 0, L.W, L.H - 19);
      const lower = ease((s - f.bury) / 1.1), coffinX = x - 6, black = '#15151a', gone = ease((s - f.leave) / 1.5), come = ease(s / 1.7), k = come * (1 - gone), going = (s < 1.7 || s > f.leave) ? 1 : 0;
      const places = [[-78, 0], [-112, 5], [74, 2], [108, -3]].map(([dx, dy]) => [dx * quick, dy]);
      if (f.corpse && s < 1.5) drawDying(f.i, 1, x, y, f.how, f.look = f.look || { hat: rite.hat, coat: h.coat, quirk: h.quirk, cloth: h.cloth, number: h.number });
      if (s > 2.2) for (let q = 0; q < f.flowers.length; q++) { const w = f.flowers[q]; if (w.y < y + 8) w.y = Math.min(y + 4 + (q % 3) * 3, w.y + 7); }
      // Whoever leads it stands at the back.
      const px = x + lerp(L.W, 34, ease(s / 1.8)) + gone * L.W; horse(c, px, y - 12, 0.92, { ...leader, t, flip: s <= f.leave, gallop: s < 1.8 || gone > 0 ? 0.9 : 0, phase: t * 17, mouth: s > 1.8 && s < f.bury && Math.sin(t * 11) > 0, bow: 0.12 });
      if (s > 1.5 && lower < 1) { const drop = clamp((s - 1.5) / 0.3, 0, 1); const fall = y - (1 - drop * drop) * 240, size = 1.15; c.save();
        if (way === 'science') vessel(c, coffinX + lower * lower * L.W, fall, size, rite, h.cloth, h.number); // off it rolls
        else if (way === 'cremation') { c.globalAlpha = 1 - ease((lower - 0.5) * 2); vessel(c, coffinX, fall, size, rite, h.cloth, h.number); }
        else { c.beginPath(); c.rect(0, 0, L.W, y + 1); c.clip(); vessel(c, coffinX, fall + lower * 46, size, rite, h.cloth, h.number); } c.restore();
      }
      if (way === 'cremation') drawFire(coffinX, y, ease((s - f.bury + 0.5) / 0.5) * (1 - ease((s - f.bury - 0.7) / 0.7)));
      if (lower > 0) { if (way !== 'science') oval(c, coffinX, y + 1, 42, 6, way === 'burial' ? '#3b2c20' : '#57524e'); stone(c, coffinX, y, 1.15, h.name, ease((s - f.bury - 0.6) / 0.7)); }
      for (const w of f.flowers) rite.tribute === 'stone' ? pebble(c, x + w.dx, w.y, 1.5) : flower(c, x + w.dx, w.y, w.colour);
      h.family.forEach((m, q) => { const [dx, dy] = places[q], fromX = b.x + 22 + q * 32, fromY = b.y + b.h, hx = lerp(fromX, x + dx, k), hy = lerp(fromY, y + dy, k), hop = going ? Math.abs(Math.sin(t * 9 + q)) * 8 : 0; horse(c, hx, hy - hop, 0.86 * m.size, { coat: m.coat, t: t + q, hat: q === 0 ? 'none' : m.hat, veil: q === 0, scarf: black, tears: k > 0.9, seed: q * 0.27, gallop: going ? 1 : 0, phase: t * 18 + q, flip: gone > 0 ? fromX < x + dx : k > 0.98 ? dx > 0 : fromX > x + dx, bow: going ? 0 : 0.5 + Math.sin(t * 1.6 + q) * 0.12, eyes: going ? 'open' : 'shut' }); });
      // Up it goes: with a harp, with a degree, as it was, or as a light.
      const up = clamp((s - f.bury - 1) / 3, 0, 1); if (up > 0 && up < 1 && rite.rise[0] === '#') drawLight(coffinX, y, up, rite.rise);
      else if (up > 0 && up < 1) { const angelic = rite.rise === 'angel'; const gx = coffinX + Math.sin(up * 7) * 16, gy = lerp(y - 20, L.track - 190, up); c.save(); c.globalAlpha = Math.min(1, up * 5) * (1 - up) * 1.1; const flap = Math.sin(t * 9) * 0.4; if (angelic) for (const w of [-0.5, 0.2]) { c.save(); c.translate(gx - 4, gy - 44); c.rotate(w + flap - 0.8); oval(c, -4, -18, 8, 20, '#fff'); c.restore(); } horse(c, gx, gy, 0.95, { coat: ['#eef4ff', '#cfdcf2'], t, gallop: 0.25, phase: t * 4, eyes: 'shut', hat: rite.rise === 'scholar' ? 'scholar' : undefined }); if (angelic) { c.strokeStyle = '#ffd95a'; c.lineWidth = 3; c.beginPath(); c.ellipse(gx + 30, gy - 78, 13, 4, 0, 0, TAU); c.stroke(); line(c, '#e2b84d', 3, [gx + 38, gy - 14, gx + 38, gy - 40, gx + 56, gy - 34, gx + 50, gy - 14, gx + 38, gy - 14]); for (const d of [42, 46, 50]) line(c, '#fff', 1, [gx + d, gy - 15, gx + d, gy - 37]); } c.restore(); }
      c.restore();
    }

    // ---------- speech ----------
    /** Someone in box i says something. */
    function say(i, text, seconds = 1.9) { bubbles = bubbles.filter(b => b.i !== i); if (bubbles.length > (L.wide ? 2 : 1)) bubbles.shift(); bubbles.push({ i, text, left: seconds, age: 0, k: Math.floor(Math.random() * 4) }); }
    function drawBubbles(dt, view) {
      bubbles = bubbles.filter(b => (b.age += dt) && (b.left -= dt) > 0 && view.away !== b.i);
      for (const b of bubbles) { const box = L.box(b.i), size = L.wide ? 14 : 16; c.font = `800 ${size}px system-ui, sans-serif`; const w = c.measureText(b.text).width + 20, tip = box.x + 26 + b.k * 32, x = clamp(tip - w / 2, 4, L.W - w - 4), y = box.y - (L.wide ? 60 : 34) + Math.max(0, 0.15 - b.age) * 40; c.fillStyle = '#fff'; c.strokeStyle = '#17171c'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + size + 11); c.lineTo(clamp(tip + 7, x + 14, x + w - 4), y + size + 11); c.lineTo(clamp(tip, x + 8, x + w - 8), y + size + (L.wide ? 40 : 22)); c.lineTo(clamp(tip - 7, x + 4, x + w - 14), y + size + 11); c.lineTo(x, y + size + 11); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#17171c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.text, x + w / 2, y + (size + 12) / 2); }
    }

    /** view: { race, mine, frozen, suii: { i, text, ...Clock.suii(t) }, death: { i, how, spot, k }, funeral, stops, dim, away, focus } */
    function frame(dt, view) {
      layout(); t += dt; c.setTransform(L.k, 0, 0, L.k, 0, 0);
      const see = visible(); let want = -0.12 * see;
      if (view.race) {
        let lead = 0; for (const r of view.race.runners) if (r.state !== 'dead' && r.state !== 'exploded') lead = Math.max(lead, r.x);
        if (view.race.order.length) lead = LENGTH + 4;
        const mine = view.race.runners[view.mine]; let at = Math.min(lead, LENGTH + 4); if (mine && mine.state === 'running') at = Math.max(at - 0.3 * see, Math.min(at, mine.x + 0.45 * see));
        want = Math.max(want, at - 0.7 * see); if (view.focus !== undefined) want = view.focus - 0.5 * see;
      }
      cam += clamp((want - cam) * Math.min(1, dt * (view.focus !== undefined ? 3.2 : 4.5)), -90 * dt, 90 * dt); if (!view.race) cam = want;
      if (shake > 0) { shake = Math.max(0, shake - dt * 1.3); if (!calm.matches) c.translate((Math.random() - 0.5) * 16 * shake, (Math.random() - 0.5) * 16 * shake); }
      bars.forEach((b, i) => { b.burst = Math.max(0, b.burst - dt); const aim = b.dead ? 0 : view.funeral ? 0 : b.burst > 0 ? 1 : b.hope; b.joy += (aim - b.joy) * Math.min(1, dt * 5); });
      drawSky(); drawStand(view); drawLit(); drawTrack();
      for (let i = 0; i < field.length; i++) {
        const y = footing(i); for (const f of FENCES) { const x = X(f); if (x > -30 && x < L.W + 30) fence(c, x, y + 4, 23); }
        for (const g of graves) if (g.lane === i) { const x = X(g.x); if (x > -40 && x < L.W + 40) stone(c, x, y + 2, 1, g.name); }
        drawRunner(i, view, dt);
      }
      if (view.death?.how === 'bomb') for (let q = 0; q < 3; q++) plane(c, lerp(-140, L.W + 500, view.death.k / 0.6) - q * 110, L.track - 74 + q * 24, L.wide ? 1.1 : 0.8);
      drawBits(view.frozen ? dt * 0.5 : dt); drawFront(); if (view.suii) drawSuii(view.suii); if (view.funeral) drawFuneral({ ...view.funeral, dim: view.dim, flowers: view.funeral.flowers }); drawBubbles(dt, view); drawMap(view);
    }
    function set(horses, stones, skyNumber) {
      field = horses; graves = [...stones]; sky = SKIES[skyNumber % SKIES.length]; bits = []; bubbles = []; shoes = null; shake = 0; strides = horses.map((_, i) => i * 1.7); bars = horses.map(() => ({ joy: 0.3, hope: 0.3, burst: 0, dead: false })); layout(); cam = -0.12 * visible();
    }
    return {
      set, frame, say, explode,
      hush() { bubbles = []; },
      /** How a family feels: hope 0 to 1; burst: seconds of going wild; dead: in mourning from now on. */
      mood(i, change) { Object.assign(bars[i], change); },
      bury(grave) { graves.push(grave); },
      dust(m, lane) { for (let k = 0; k < 14; k++) puff(m + (Math.random() - 0.5) * 4, footing(lane) - Math.random() * 24, 'rgba(130,100,64,.9)', 1.5); },
    };
  }

  /** One horse, still, for the race card. */
  function portrait(canvas, h) {
    const c = canvas.getContext('2d'), k = canvas.width / 92; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 92, 80);
    horse(c, 39, 75, 1, { coat: h.quirk === 'ghost' ? ['#dfe9f5', '#b8c8de'] : h.coat, quirk: h.quirk, cloth: h.cloth, number: h.number, hat: Rites.of(h.name).hat, t: 0.4 });
  }
  root.Scene = { create, portrait };
})(window);
