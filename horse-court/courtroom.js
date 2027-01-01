/* The courtroom on a canvas: two benches with the witness stand between them, and the judge above. Heads and hats are Dead Cert's (its draw.js). */
(root => {
  'use strict';
  const { oval, shape, line, shade, head, carrot, TAU } = root.Draw, { CAST } = root.Cases;
  const W = 640, H = 400, AT = { defence: 0, stand: 1, prosecution: 2 }, DESK = 318;
  const MIDDLE = { defence: 300, stand: 335, prosecution: 340, judge: 320 }; // what stays in sight on a narrow screen
  const INK = '#1b1412', still = root.matchMedia?.('(prefers-reduced-motion: reduce)');

  // ---------- rooms ----------
  function panels(c, x, wood) {
    c.fillStyle = wood; c.fillRect(x, 0, W, H);
    for (let i = 0; i < 5; i++) {
      const px = x + 14 + i * 126; c.fillStyle = shade(wood, 0.82); c.fillRect(px, 34, 106, 250); c.fillStyle = shade(wood, 1.14); c.fillRect(px + 6, 40, 94, 238); c.fillStyle = shade(wood, 0.95); c.fillRect(px + 11, 45, 84, 228);
    }
    c.fillStyle = shade(wood, 0.6); c.fillRect(x, 0, W, 20); c.fillStyle = '#c9a24a'; c.fillRect(x, 20, W, 3);
  }
  function desk(c, x, wood, left, right) {
    c.fillStyle = shade(wood, 1.3); c.fillRect(x + left, DESK, right - left, 12); c.fillStyle = wood; c.fillRect(x + left + 8, DESK + 12, right - left - 16, H);
    for (let px = left + 24; px + 70 < right; px += 92) { c.fillStyle = shade(wood, 0.78); c.fillRect(x + px, DESK + 26, 76, 60); }
  }
  const ROOMS = {
    defence: c => panels(c, 0, '#6b4426'),
    stand(c) {
      const x = W; c.fillStyle = '#37513f'; c.fillRect(x, 0, W, H); c.fillStyle = '#2b4032'; c.fillRect(x, 230, W, H);
      for (const wx of [70, 250, 430]) { c.fillStyle = '#e9dfc4'; c.fillRect(x + wx - 6, 24, 152, 172); c.fillStyle = '#9fc7dd'; c.fillRect(x + wx, 30, 140, 160); c.fillStyle = '#8cb56c'; c.fillRect(x + wx, 150, 140, 40); c.fillStyle = '#e9dfc4'; c.fillRect(x + wx + 67, 30, 6, 160); c.fillRect(x + wx, 104, 140, 6); }
      for (let i = 0; i < 9; i++) oval(c, x + 36 + i * 72, 262 + (i % 2) * 8, 24, 26, ['#22352a', '#283d30'][i % 2]); // the public
      c.fillStyle = '#4b3120'; c.fillRect(x, 282, W, H);
    },
    prosecution: c => panels(c, 2 * W, '#54392f'),
  };
  const DESKS = { defence: c => desk(c, 0, '#8a5a30', 30, 610), stand(c) { desk(c, W, '#9a6a3a', 150, 490); }, prosecution: c => desk(c, 2 * W, '#7a4a33', 30, 610) };
  function high(c) { // the judge's
    c.fillStyle = '#4a2f1d'; c.fillRect(0, 0, W, H); c.fillStyle = '#5d3c25'; for (let i = 0; i < 8; i++) c.fillRect(8 + i * 80, 0, 64, H);
    c.fillStyle = '#7a1f2b'; c.fillRect(190, 0, 260, H); c.fillStyle = '#c9a24a'; c.fillRect(184, 0, 6, H); c.fillRect(450, 0, 6, H);
    // A horseshoe, for justice and luck
    c.strokeStyle = '#c9a24a'; c.lineWidth = 11; c.beginPath(); c.arc(320, 56, 32, 0.25 * Math.PI + Math.PI / 2, 0.25 * Math.PI, false); c.stroke();
  }

  // ---------- who is there ----------
  const ARM = { point: [[62, 6], [128, -14], [214, -34]], slam: [[66, 8], [112, 2], [146, -6]], think: [[58, 46], [124, 22], [112, -62]] };
  function arm(c, who, points, hoofTurn = 0) {
    const flat = points.flat(), [ex, ey] = points.at(-1), [mx, my] = points.at(-2), long = Math.hypot(ex - mx, ey - my), ux = (ex - mx) / long, uy = (ey - my) / long;
    line(c, shade(who.suit, 0.78), 42, flat.slice(0, -2).concat([ex - ux * 26, ey - uy * 26])); line(c, who.suit, 36, flat.slice(0, -2).concat([ex - ux * 26, ey - uy * 26]));
    if (!who.quirk || who.quirk === 'old') line(c, '#f6f4ec', 32, [ex - ux * 22, ey - uy * 22, ex - ux * 18, ey - uy * 18]);
    line(c, who.coat[0], 28, [ex - ux * 14, ey - uy * 14, ex, ey]); oval(c, ex + ux * 15, ey + uy * 15, 13, 17, '#2a201c', Math.atan2(uy, ux) + hoofTurn);
  }
  const CURLS = [[14, -37], [6, -35], [0, -29], [-4, -22], [-7, -15], [-10, -8], [-12, 0], [-13, 8]];
  /** From the waist up, looking right; the desk hides the rest. */
  function bust(c, id, mood, t, talking) {
    const who = CAST[id], k = 4.7, move = still?.matches ? 0 : 1;
    const lean = { slam: 0.1, point: 0.07, shock: -0.16, laugh: -0.08, sad: 0.14, think: 0.05 }[mood] || 0, shiver = move * ({ shock: Math.sin(t * 50) * 3, angry: Math.sin(t * 38) * 1.4 }[mood] || 0);
    const bob = move * (mood === 'laugh' ? Math.abs(Math.sin(t * 9)) * -9 : Math.sin(t * 2.1) * 2);
    c.save(); if (who.ghost) { c.globalAlpha *= 0.72; c.translate(0, move * Math.sin(t * 1.7) * 9 - 8); }
    c.translate(shiver, bob);
    // Body
    shape(c, shade(who.suit, 0.82), [-118, 120, -104, 12, -74, -26, 60, -32, 92, 6, 108, 120]); shape(c, who.suit, [-108, 120, -95, 16, -66, -22, 50, -28, 80, 8, 96, 120]);
    if (who.quirk === 'guys') { for (const y of [14, 44, 74]) line(c, '#3a2a20', 2.5, [-52, y, -34, y + 4]); line(c, '#3a2a20', 2.5, [-44, 0, -42, 96]); }
    else {
      shape(c, '#f6f4ec', [-14, -30, 50, -32, 34, 78]); shape(c, shade(who.suit, 1.28), [-18, -30, -34, 2, 32, 86, 2, 10]); shape(c, shade(who.suit, 1.28), [54, -32, 70, 0, 34, 86, 42, 10]);
      if (who.tie) shape(c, who.tie, [20, -14, 34, -14, 38, 44, 31, 62, 23, 44]);
    }
    if (id === 'felix') { oval(c, -44, 30, 9, 9, '#8d6b1c'); oval(c, -45, 29, 7, 7, '#e8c34a'); } // the badge
    // Head
    c.save(); c.translate(0, -34); c.rotate(lean); c.scale(k, k);
    if (who.hair) shape(c, who.coat[1], [17, -30, 20, -42, 9, -36, 2, -47, 0, -35, -12, -41, -7, -29, -21, -30, -12, -20, -23, -16, -12, -11, -20, -3, -6, -3, 8, -22]);
    if (who.wig) for (const [x, y] of CURLS) oval(c, x - 2, y, 6.6, 5.4, '#dcd8cc');
    const eyes = { smug: 'shut', laugh: 'shut', sad: 'shut' }[mood] || 'open', open = mood === 'shock' || mood === 'laugh' || (talking && Math.sin(t * 24) > -0.2);
    head(c, { coat: who.coat, quirk: who.quirk, hat: who.hat, eyes, mouth: open, t, tears: mood === 'sad', wind: 0.2 });
    if (who.wig) for (const [x, y] of CURLS) { oval(c, x, y, 5.6, 4.6, '#f3f0e6'); oval(c, x, y, 2.4, 1.9, '#d8d3c4'); }
    if (who.cravat) { for (const [x, y, r] of [[-4, 4, 6], [3, 7, 6.5], [9, 9, 6], [3, 13, 5.5], [5, 18, 4.5]]) oval(c, x, y, r + 0.8, r * 0.75 + 0.8, '#cfc9d6'); for (const [x, y, r] of [[-4, 4, 6], [3, 7, 6.5], [9, 9, 6], [3, 13, 5.5], [5, 18, 4.5]]) oval(c, x, y, r, r * 0.75, '#fbf9ff'); oval(c, 4, 8, 2, 2, '#b3202a'); }
    // Dead Cert's horses have no eyebrows, and a court needs them.
    if (mood === 'shock') { oval(c, 19.5, -26.5, 6.2, 6.8, '#fff'); oval(c, 20.5, -26.5, 1.3, 1.5, INK); line(c, INK, 1.5, [14, -35.5, 20, -37.5, 25, -35]); }
    else if (['point', 'slam', 'angry'].includes(mood)) line(c, INK, 2.2, [13.5, -33.5, 25.5, -29]);
    else if (['sad', 'sweat'].includes(mood)) line(c, INK, 1.7, [14, -30.5, 23, -34]);
    else if (mood === 'think') line(c, INK, 1.7, [14, -32, 24, -32]);
    else if (mood === 'smug') { line(c, INK, 1.6, [14, -32, 19, -34.5, 24.5, -32]); line(c, INK, 1.1, [25, -15, 29, -13.6, 32.5, -16.5]); }
    if (who.monocle) { c.strokeStyle = '#d6ad3c'; c.lineWidth = 1.3; c.beginPath(); c.arc(20, -26, 6.3, 0, TAU); c.stroke(); line(c, '#d6ad3c', 0.6, [17, -20.5, 11, -8, 4, 2]); }
    if (mood === 'angry') for (const a of [0, 1, 2, 3]) { c.save(); c.translate(6, -22); c.rotate(a * TAU / 4); line(c, '#d3222a', 1, [1, 3.6, 1, 1, 3.6, 1]); c.restore(); }
    if (mood === 'sweat' || mood === 'shock') for (let i = 0; i < 3; i++) { const f = (t * 0.7 * move + i * 0.37) % 1; oval(c, 9 - i * 5, -34 + f * 16 + i * 5, 1.2, 1.9, `rgba(120,190,245,${1 - f * 0.8})`); }
    if (who.cone) { c.save(); c.globalAlpha *= 0.42; shape(c, '#dfeaf2', [-9, 6, 9, 12, 46, -16, 26, -54]); c.restore(); line(c, '#b9cbd6', 1, [-9, 6, 26, -54]); line(c, '#b9cbd6', 1, [9, 12, 46, -16]); line(c, '#f6fbff', 1.6, [26, -54, 46, -16]); line(c, '#1f4fb4', 2.2, [-9, 5, 9, 11]); }
    c.restore();
    c.restore();
  }
  function arms(c, id, mood, t, since) {
    const who = CAST[id], k = still?.matches ? 1 : Math.min(1, since * 7), points = ARM[mood]; if (!points) return;
    c.save(); if (who.ghost) c.globalAlpha *= 0.72;
    const ease = 1 - (1 - k) ** 3, from = points[0], out = points.map(([x, y]) => [from[0] + (x - from[0]) * (0.35 + 0.65 * ease), from[1] + (y - from[1]) * (0.35 + 0.65 * ease)]);
    if (mood === 'slam') { const far = out.map(([x, y]) => [x - 120, y + 4]); arm(c, who, far); }
    arm(c, who, out, mood === 'think' ? 0.5 : 0); c.restore();
  }

  function create(canvas) {
    const c = canvas.getContext('2d'); let now = { place: 'defence', who: 'felix', mood: 'calm' }, cam = 0, goal = 0, view = W, turned = true, t = 0, since = 0, rain = [], talking = false;
    const here = {}; // who was last seen in each place
    function fit() {
      const by = Math.min(2, root.devicePixelRatio || 1), wide = Math.round(canvas.clientWidth * by), high = Math.round(canvas.clientHeight * by); if (!wide || !high) return false;
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; turned = true; } return true;
    }
    /** On a phone the stage is narrower than the room, so the sides are left out: where the picture starts. */
    const left = place => Math.max(0, Math.min(W - view, MIDDLE[place] - view / 2));
    function streaks(colour) {
      c.fillStyle = colour; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 26; i++) { const y = (i * 53) % H, long = 160 + (i * 97) % 260, x = still?.matches ? (i * 131) % W : ((i * 131 + t * (900 + (i % 5) * 260)) % (W + long)) - long; c.fillStyle = `rgba(255,255,255,${0.1 + (i % 4) * 0.08})`; c.fillRect(now.place === 'prosecution' ? x : W - x - long, y, long, 2 + (i % 3) * 3); }
    }
    /** A horse behind its desk, in the middle of the screen from x. */
    function person(id, mood, place, x, hot) {
      const flip = place === 'prosecution', at = { defence: 250, stand: 300, prosecution: 390, judge: 296 }[place];
      const spot = f => { c.save(); c.translate(x + at, DESK - 28); if (flip) c.scale(-1, 1); f(); c.restore(); };
      spot(() => bust(c, id, mood, t, talking && id === now.who));
      if (place === 'judge') { c.fillStyle = '#3a2416'; c.fillRect(60, DESK, 520, H); c.fillStyle = '#6b452b'; c.fillRect(50, DESK - 4, 540, 14); } else if (!hot) { c.save(); c.translate(x - AT[place] * W, 0); DESKS[place](c); c.restore(); }
      spot(() => arms(c, id, mood, t, id === now.who ? since : 1));
    }
    return {
      /** Turns to someone. */
      show(next) {
        const same = next.who === now.who && next.place === now.place && next.mood === now.mood;
        if (next.place !== 'judge') { if (now.place === 'judge' || still?.matches) turned = true; here[next.place] = { who: next.who, mood: next.mood }; }
        now = { ...next }; if (!same) since = 0;
      },
      /** A new case: nobody has come in yet. */
      clear(defendant) { for (const k of Object.keys(here)) delete here[k]; here.defence = { who: defendant, mood: 'calm' }; rain = []; },
      talk(on) { talking = on; },
      carrots() { rain = Array.from({ length: still?.matches ? 14 : 60 }, (_, i) => ({ x: Math.random() * W, y: still?.matches ? Math.random() * H : -20 - i * 12, turn: Math.random() * TAU, spin: Math.random() * 4 - 2, v: 130 + Math.random() * 90 })); },
      frame(dt) {
        if (!fit()) return;
        t += dt; since += dt;
        const k = Math.max(canvas.height / H, canvas.width / W); view = canvas.width / k; c.setTransform(k, 0, 0, k, 0, 0);
        if (now.place !== 'judge') { goal = AT[now.place] * W + left(now.place); if (turned) cam = goal; turned = false; }
        const gap = goal - cam; cam = Math.abs(gap) < 5 ? goal : cam + gap * Math.min(1, dt * 13);
        const hot = now.place !== 'judge' && cam === goal && (now.mood === 'point' || now.mood === 'slam') && now.hot;
        if (now.place === 'judge') { c.save(); c.translate(-left('judge'), 0); high(c); person(now.who, now.mood, 'judge', 0); c.restore(); }
        else if (hot) { streaks(now.place === 'prosecution' ? '#8c1f34' : now.place === 'stand' ? '#35523f' : '#1f4a9c'); c.save(); c.translate(-left(now.place), 0); person(now.who, now.mood, now.place, 0, true); c.restore(); }
        else {
          c.save(); c.translate(-cam, 0);
          for (const [place, i] of Object.entries(AT)) if (i * W < cam + view && (i + 1) * W > cam) { ROOMS[place](c); const p = here[place]; if (p) person(p.who, p.mood, place, i * W); else DESKS[place](c); }
          c.restore();
          if (cam !== goal) for (let i = 0; i < 12; i++) { c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(0, (i * 71 + 13) % H, W, 2 + i % 3); }
        }
        for (const r of rain) { if (!still?.matches) { r.y += r.v * dt; r.turn += r.spin * dt; } carrot(c, r.x, r.y, 1.5, r.turn); }
      },
    };
  }
  root.Courtroom = { create };
})(window);
