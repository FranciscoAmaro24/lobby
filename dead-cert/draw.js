/* Drawing one thing at a time on a canvas: horses, hats, coffins, fences. Every horse faces right, feet at 0,0. */
(root => {
  'use strict';
  const TAU = Math.PI * 2;
  function shade(hex, by) {
    const n = parseInt(hex.slice(1), 16), part = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * by)));
    return `rgb(${part(16)},${part(8)},${part(0)})`;
  }
  function oval(c, x, y, rx, ry, fill, turn = 0) { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); c.fill(); }
  function shape(c, fill, points) { c.fillStyle = fill; c.beginPath(); c.moveTo(points[0], points[1]); for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]); c.closePath(); c.fill(); }
  function line(c, colour, width, points) { c.strokeStyle = colour; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(points[0], points[1]); for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]); c.stroke(); }

  /** The sign of a faith, or of science, about r high and wide each way from the middle. Also painted on the stones in 3D. */
  function symbol(c, kind, x, y, r, colour) {
    const ray = (a, k) => [Math.sin(a) * r * k, -Math.cos(a) * r * k], w = r * 0.24; c.save(); c.translate(x, y); c.fillStyle = c.strokeStyle = colour; c.lineWidth = w; c.lineJoin = 'miter'; c.lineCap = 'butt';
    if (kind === 'cross') { c.fillRect(-w * 0.6, -r, w * 1.2, r * 2); c.fillRect(-r * 0.62, -r * 0.5, r * 1.24, w * 1.2); }
    else if (kind === 'star') for (const turn of [0, Math.PI]) { c.lineWidth = w * 0.7; c.beginPath(); for (let i = 0; i < 3; i++) c.lineTo(...ray(turn + i * TAU / 3, 0.95)); c.closePath(); c.stroke(); }
    else if (kind === 'crescent') { c.beginPath(); c.arc(-r * 0.1, 0, r * 0.9, 0.62, TAU - 0.62); c.arc(r * 0.2, 0, r * 0.68, TAU - 0.88, 0.88, true); c.closePath(); c.fill(); c.translate(r * 0.5, 0); c.beginPath(); for (let i = 0; i < 10; i++) c.lineTo(...ray(i * TAU / 10, i % 2 ? 0.15 : 0.36)); c.closePath(); c.fill(); }
    else if (kind === 'wheel') { c.lineWidth = w * 0.75; c.beginPath(); c.arc(0, 0, r * 0.85, 0, TAU); c.stroke(); c.lineWidth = w * 0.5; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(...ray(i * TAU / 8, 0.85)); c.lineTo(...ray(i * TAU / 8 + Math.PI, 0.85)); c.stroke(); } c.beginPath(); c.arc(0, 0, r * 0.24, 0, TAU); c.fill(); }
    else if (kind === 'torii') { c.beginPath(); c.moveTo(-r, -r * 0.9); c.quadraticCurveTo(0, -r * 0.6, r, -r * 0.9); c.lineTo(r * 0.92, -r * 0.5); c.quadraticCurveTo(0, -r * 0.28, -r * 0.92, -r * 0.5); c.closePath(); c.fill(); c.fillRect(-r * 0.78, -r * 0.12, r * 1.56, w * 0.8); for (const s of [-1, 1]) c.fillRect(s * r * 0.52 - w * 0.45, -r * 0.5, w * 0.9, r * 1.5); }
    else if (kind === 'flask') { c.beginPath(); for (const p of [[-0.24, -0.95], [0.24, -0.95], [0.24, -0.25], [0.8, 0.9], [-0.8, 0.9], [-0.24, -0.25]]) c.lineTo(p[0] * r, p[1] * r); c.closePath(); c.lineWidth = w * 0.6; c.stroke(); c.beginPath(); for (const p of [[-0.48, 0.25], [0.48, 0.25], [0.8, 0.9], [-0.8, 0.9]]) c.lineTo(p[0] * r, p[1] * r); c.closePath(); c.fill(); }
    c.restore();
  }

  const HATS = {
    cr7(c) { shape(c, '#17120f', [-8, 1, -9, -5, -3, -10, 5, -11, 11, -7, 9, 0]); line(c, '#4a3a30', 1.2, [-6, -5, 0, -8, 7, -7]); c.fillStyle = '#16743a'; c.fillRect(-9, -1, 8, 3.4); c.fillStyle = '#d3222a'; c.fillRect(-1, -1, 10, 3.4); oval(c, -1, 0.7, 1.9, 1.9, '#f4c61e'); },
    unclesam(c) { c.fillStyle = '#f6f4ec'; c.fillRect(-7, -19, 14, 19); c.fillStyle = '#d3222a'; for (const hx of [-7, -2, 3]) c.fillRect(hx, -19, 2.4, 14); c.fillStyle = '#1f3f8f'; c.fillRect(-7, -6, 14, 5); for (const hx of [-4, 0, 4]) oval(c, hx, -3.5, 1, 1, '#fff'); oval(c, 0, 0, 13, 2.6, '#1f3f8f'); },
    kippah(c) { c.fillStyle = '#2f5fb3'; c.beginPath(); c.ellipse(-2, 1, 8, 5.5, 0, Math.PI, 0); c.fill(); line(c, '#f6f4ec', 1.4, [-9, 0.4, 5, 0.4]); },
    rabbi(c) { oval(c, 0, 0, 14, 2.8, '#17171c'); shape(c, '#17171c', [-7, 0, -6, -10, 0, -8.4, 6, -10, 7, 0]); c.fillStyle = '#3a3a44'; c.fillRect(-7, -3, 14, 1.8); },
    kufi(c) { shape(c, '#f6f4ec', [-8, 1, -7, -7, 7, -7, 8, 1]); line(c, '#c9b98c', 1.3, [-7, -3, 7, -3]); },
    eboshi(c) { shape(c, '#17171c', [-7, 1, -8, -12, -3, -20, 5, -17, 7, 1]); line(c, '#3a3a44', 1.2, [-7, -5, 7, -5]); },
    scholar(c) { shape(c, '#26262f', [-7, 1, -7, -5, 7, -5, 7, 1]); shape(c, '#17171c', [-14, -6, 0, -10, 14, -6, 0, -2]); line(c, '#f4c61e', 1.4, [0, -6, 11, -4, 11, 4]); },
    none() {},
    bowler(c) { oval(c, 0, 0, 11, 2.6, '#1d1d22'); c.fillStyle = '#1d1d22'; c.beginPath(); c.arc(0, -1, 7, Math.PI, 0); c.fill(); c.fillStyle = '#6b6b75'; c.fillRect(-7, -3, 14, 1.8); },
    cap(c) { shape(c, '#6f6a58', [-8, 0, -7, -6, 2, -8, 9, -3, 14, 0]); },
    fascinator(c) { oval(c, 0, -1, 9, 3, '#c4457a'); line(c, '#e88fb4', 2, [0, -2, -4, -12, -11, -15]); line(c, '#c4457a', 2, [1, -2, 3, -13, -2, -19]); oval(c, 3, -4, 3.6, 3.6, '#f3c5d8'); },
    bonnet(c) { oval(c, -2, 0, 10, 7, '#cfd8ee'); oval(c, 4, 1, 4, 8, '#f3f6ff'); },
    party(c) { shape(c, '#e8a020', [-6, 0, 1, -17, 7, 0]); oval(c, 1, -17, 2.6, 2.6, '#d3222a'); line(c, '#fff', 1.6, [-3, -6, 4, -5]); },
    propeller(c, t) { c.fillStyle = '#d3222a'; c.beginPath(); c.arc(0, 0, 7, Math.PI, 0); c.fill(); c.fillStyle = '#f4c61e'; c.beginPath(); c.arc(0, 0, 7, Math.PI * 1.35, Math.PI * 1.65); c.lineTo(0, 0); c.fill(); const w = 9 * Math.cos(t * 17); line(c, '#1f4fb4', 2.4, [-w, -9, w, -9]); line(c, '#333', 1.4, [0, -7, 0, -9]); },
    priest(c) { c.fillStyle = '#1d1d22'; c.fillRect(-6, -13, 12, 13); oval(c, 0, 0, 12, 2.6, '#1d1d22'); },
  };

  /** The three guys in the costume, from the front: what they wear, and their faces. Everyone can see them. */
  const GUYS = [{ skin: '#f0c09a', hair: '#5a3620', trousers: '#3f62a8', shoe: '#f6f4ec', beard: true }, { skin: '#8a5636', hair: '#1c1512', trousers: '#54565e', shoe: '#1b1b1f', glasses: true }, { skin: '#f3cdb0', hair: '#c8642a', trousers: null, shoe: '#d3222a', cap: '#16844a' }];
  function guy(c, x, y, size, k, o) {
    const { skin, hair, beard, glasses, cap } = GUYS[k], ink = '#1b1412'; c.save(); c.translate(x, y); c.scale(size, size); c.lineCap = 'round';
    for (const s of [-1, 1]) oval(c, s * 7, 0.5, 1.8, 2.4, shade(skin, 0.86));
    oval(c, 0, -1.5, 7.2, 8, hair); oval(c, 0, 0.8, 6.6, 7.4, skin); if (beard) { c.fillStyle = hair; c.beginPath(); c.arc(0, 2, 6.7, 0.1, Math.PI - 0.1); c.fill(); }
    if (cap) { c.fillStyle = cap; c.beginPath(); c.arc(0, -2.4, 7.3, Math.PI, 0); c.fill(); c.fillRect(0, -3.8, 11.5, 2); }
    for (const s of [-1, 1]) {
      if (o.eyes === 'dead') { line(c, ink, 1.3, [s * 2.8 - 1.4, -1.9, s * 2.8 + 1.4, 0.9]); line(c, ink, 1.3, [s * 2.8 + 1.4, -1.9, s * 2.8 - 1.4, 0.9]); }
      else if (o.eyes === 'shut') line(c, ink, 1.2, [s * 2.8 - 1.5, -0.4, s * 2.8 + 1.5, -0.4]);
      else { oval(c, s * 2.8, -0.6, 1.9, 2, '#fff'); oval(c, s * 2.8 + 0.6, -0.4, 0.95, 1.1, ink); }
      if (glasses) { c.strokeStyle = '#111'; c.lineWidth = 1; c.beginPath(); c.arc(s * 2.8, -0.5, 2.7, 0, TAU); c.stroke(); }
    }
    oval(c, 0.4, 2, 1.3, 1.5, shade(skin, 0.82)); if (o.mouth) oval(c, 0, 5, 2.3, 2, '#5b1620'); else line(c, beard ? '#f3d9c8' : ink, 1.1, [-1.8, 4.9, 2, k === 2 ? 5.8 : 4.6]);
    c.restore();
  }
  /** A seam sewn in a hurry. */
  function stitches(c, points) { line(c, '#3a2a20', 1, points); for (let i = 0; i + 3 < points.length; i += 2) for (let k = 0.15; k < 1; k += 0.23) { const x = points[i] + (points[i + 2] - points[i]) * k, y = points[i + 1] + (points[i + 3] - points[i + 1]) * k; line(c, '#3a2a20', 1, [x - 2, y - 0.8, x + 2, y + 0.8]); } }

  /** Neck and head, from the bottom of the neck. eyes: open, shut, dead. */
  function head(c, o) {
    const [coat, mane] = o.coat, dark = shade(coat, 0.72), t = o.t || 0;
    if (o.quirk === 'zebra') { shape(c, '#f2f0ea', [-9, -4, 4, -27, 19, -24, 9, 10]); for (let i = 0; i < 4; i++) line(c, '#1c1c1c', 2.6, [-5 + i * 3.4, -6 - i * 6, 8 + i * 2.6, -1 - i * 6]); } else shape(c, coat, [-9, -4, 4, -27, 19, -24, 9, 10]);
    const skin = o.quirk === 'zebra' ? '#f2f0ea' : coat;
    shape(c, dark, [9, -27, 10, -37, 15, -28]);
    oval(c, 20, -23, 12.5, 7, skin, 0.42);
    oval(c, 29, -18.5, 6, 5.2, o.quirk === 'zebra' ? '#33302e' : shade(coat, 1.22), 0.3);
    shape(c, skin, [13, -28, 15, -38, 19, -28]);
    oval(c, 31.5, -20, 1.1, 1.5, '#1b1412');
    if (o.mouth) oval(c, 29, -14.6, 3.6, 2.8, '#5b1620'); else line(c, 'rgba(20,10,8,.6)', 1.2, [27, -14.8, 32, -15.6]);
    // Mane
    const w = Math.sin(t * 9) * 2 * (o.wind || 0.3);
    line(c, mane, 5.5, [12, -31, 4, -27, 0, -19, -5, -11, -9, -4]); line(c, mane, 4, [3, -25, -4 - w - 4 * (o.wind || 0), -21]); line(c, mane, 4, [-1, -16, -9 - w - 4 * (o.wind || 0), -12]);
    line(c, mane, 4.5, [12, -31, 18, -28]);
    if (o.eyes === 'dead') { line(c, '#fff', 3.6, [16.5, -29, 23, -22.5]); line(c, '#fff', 3.6, [23, -29, 16.5, -22.5]); line(c, '#1b1412', 1.7, [16.5, -29, 23, -22.5]); line(c, '#1b1412', 1.7, [23, -29, 16.5, -22.5]); }
    else if (o.eyes === 'shut') line(c, '#1b1412', 1.8, [16, -26, 19, -24, 23, -25]);
    else { oval(c, 19.5, -26, 4.4, 4.6, '#fff'); oval(c, 21 + (o.look || 0), -25.6, 2.1, 2.4, '#14100f'); if (o.quirk === 'dreamer') { c.fillStyle = dark; c.beginPath(); c.arc(19.5, -26, 4.8, Math.PI * 1.02, Math.PI * 1.98); c.fill(); } }
    if (o.tears) { const f = (t * 0.9 + (o.seed || 0)) % 1; oval(c, 20, -20 + f * 14, 1.7, 2.6, `rgba(90,170,240,${1 - f * 0.7})`); }
    if (o.quirk === 'unicorn') { shape(c, '#f3d98b', [18, -33, 30, -51, 23, -31]); line(c, '#b98f2e', 1.2, [21, -37, 25, -36]); line(c, '#b98f2e', 1.2, [23, -41, 27, -41]); c.save(); c.translate(20.5, -32.5); c.rotate(0.5); c.fillStyle = '#d8d8d0'; c.fillRect(-5, -2, 10, 4); c.restore(); }
    if (o.quirk === 'old') { line(c, '#eee', 4, [27, -13, 26, -6]); line(c, '#eee', 3, [30, -13, 30, -8]); c.strokeStyle = '#333'; c.lineWidth = 1.3; c.beginPath(); c.arc(20, -26, 5.8, 0, TAU); c.moveTo(14, -27); c.lineTo(6, -29); c.stroke(); }
    if (o.quirk === 'revenge') { line(c, '#d3222a', 3.6, [10, -30, 25, -31]); line(c, '#d3222a', 2.6, [10, -30, 0 - w, -33]); line(c, '#d3222a', 2.6, [10, -30, 1 - w, -27]); }
    if (o.quirk === 'mummy') { oval(c, 6, 5, 4.5, 3, '#e0567f', 0.5); oval(c, 14, 6, 4.5, 3, '#e0567f', -0.5); oval(c, 10, 5.5, 2, 2, '#a62d54'); }
    if (o.quirk === 'guys') { stitches(c, [13, -31, 15, -18]); oval(c, 6, -9.5, 8.6, 9.2, '#1d1512'); guy(c, 6.5, -9.5, 0.98, 0, o); }
    if (o.collar) line(c, '#fff', 4.5, [-5, 2, 9, 7]);
    if (o.scarf) line(c, o.scarf, 6.5, [-7, 0, 10, 5]);
    if (o.hat) { c.save(); c.translate(14, -33); c.rotate(0.12); HATS[o.hat](c, t); c.restore(); }
    if (o.veil) { c.fillStyle = 'rgba(15,15,22,.55)'; c.beginPath(); c.moveTo(6, -36); c.lineTo(34, -30); c.lineTo(37, -11); c.lineTo(13, -10); c.closePath(); c.fill(); oval(c, 14, -35, 11, 3, '#15151a'); }
  }

  /** gallop: 0 stands, 1 runs flat out. phase: where in the stride. tuck: 0 to 1, legs out for a jump.
   *  rear: 0 to 1, up on the hind legs with the forelegs in the air. fling: 0 to 1, those down and out. */
  function horse(c, x, y, size, o) {
    const [coat, mane] = o.coat, dark = shade(coat, 0.7), t = o.t || 0, g = o.gallop || 0, ph = o.phase || 0, tuck = o.tuck || 0, rear = o.rear || 0, up = rear * 1.15, zebra = o.quirk === 'zebra', guys = o.quirk === 'guys', skin = zebra ? '#f2f0ea' : coat;
    c.save(); c.translate(x, y); c.scale(size * (o.flip ? -1 : 1), size); c.globalAlpha *= o.alpha ?? 1;
    if (o.turn) { c.translate(0, -26); c.rotate(o.turn); c.translate(0, 26); }
    if (o.squash) c.scale(1 + o.squash * 0.35, 1 - o.squash);
    const rise = g * Math.abs(Math.sin(ph)) * 3.5; c.translate(0, -rise); c.rotate(g * Math.sin(ph) * 0.05 - tuck * 0.12);
    if (rear) { c.translate(-16 + rear * 12, -27 + rear * 2); c.rotate(-up); c.translate(16, 27); }
    const leg = (hx, off, front, colour, man) => {
      let a = g * 0.85 * Math.sin(ph + off), b = a - g * 1.15 * Math.max(0, Math.cos(ph + off));
      if (tuck) { a += (front ? 1.1 - a : -0.9 - a) * tuck; b += (front ? 0.1 - b : -1.7 - b) * tuck; }
      if (o.stiff) { a = (front ? 0.22 : -0.22) + (off % 1) * 0.1; b = a; }
      if (rear) { const far = off % 2 > 0.3, to = (front ? 2.3 + (far ? 0.4 : 0) + ((far ? -1.75 : 1.15) - 2.3 - (far ? 0.4 : 0)) * (o.fling || 0) : far ? 0.36 : -0.36) - up; a += (to - a) * rear; b += (to - b) * rear; }
      const kx = hx + Math.sin(a) * 13, ky = -26 + Math.cos(a) * 13 + 0, fx = kx + Math.sin(b) * 13, fy = ky + Math.cos(b) * 12;
      if (man) { // trousers and shoes; the last one came in shorts
        const { trousers, skin: bare, shoe } = man, far = off % 2 > 0.3, dim = hex => (far ? shade(hex, 0.72) : hex);
        line(c, dim(trousers || '#e0a02a'), 7, [hx, -27, kx, ky]); line(c, dim(trousers || bare), trousers ? 6 : 4.4, [kx, ky, fx, fy - 2]); if (!trousers) line(c, dim('#ffffff'), 4.8, [kx + (fx - kx) * 0.6, ky + (fy - ky) * 0.6, fx, fy - 1]);
        c.save(); c.translate(fx, fy); c.rotate(b * -0.7); oval(c, 2.4, -0.4, 5.6, 2.9, dim(shoe)); c.fillStyle = far ? '#888' : '#c9c9c9'; c.fillRect(-2.6, 1.2, 10, 1.4); c.restore(); return;
      }
      line(c, colour, 6, [hx, -27, kx, ky]); line(c, colour, 4.4, [kx, ky, fx, fy]);
      oval(c, fx + 1, fy + 0.5, 3.4, 2.2, '#1f1815', b * -0.5);
      if (o.quirk === 'skates') { c.fillStyle = '#e8e4da'; c.fillRect(fx - 4, fy + 1, 10, 2); oval(c, fx - 2, fy + 4.4, 2, 2, '#d3222a'); oval(c, fx + 4, fy + 4.4, 2, 2, '#d3222a'); }
    };
    if (guys) { leg(-16, 2.6, false, '', GUYS[2]); leg(1, 4.6, false, '', GUYS[1]); leg(15, 0.6, true, '', GUYS[0]); }
    else { leg(-15, 2.6, false, zebra ? '#bdbab2' : dark); leg(15, 0.6, true, zebra ? '#bdbab2' : dark); }
    // Tail
    const w = Math.sin(t * 8) * 3; line(c, mane, 5, [-22, -39, -31 - g * 6, -38 + w * 0.4 - g * 3, -35 - g * 11, -25 + w - g * 8]);
    oval(c, 0, -34, 25, 11.5, skin); oval(c, -15, -35, 11, 11.5, skin); oval(c, 15, -35, 10.5, 11.5, skin);
    c.save(); c.globalAlpha *= 0.16; oval(c, 0, -27, 23, 5, '#000'); c.restore();
    if (zebra) for (const sx of [-21, -14, 12, 19]) line(c, '#1c1c1c', 3, [sx, -44, sx + 2.5, -35, sx - 1, -26]);
    if (guys) {
      leg(-18, 2.0, false, '', GUYS[2]); leg(-1, 4.0, false, '', GUYS[1]); leg(17, 0, true, '', GUYS[0]);
      // Cloth hangs over the tops of the legs, sags between the three of them, and has been mended.
      shape(c, skin, [-27, -36, 26, -36, 25, -23, 20, -20, 13, -24, 8, -22, 2, -19, -5, -23, -10, -21, -17, -19, -25, -23]); for (const hump of [-17, 0, 16]) oval(c, hump, -38, 10.5, 9.5, skin);
      stitches(c, [-13, -45, -11, -23]); stitches(c, [12, -45, 11, -24]); c.save(); c.translate(-20, -30); c.rotate(0.2); c.fillStyle = '#7fa3c7'; c.fillRect(-4, -4, 8, 8); c.restore();
    } else { leg(-17, 2.0, false, skin); leg(17, 0, true, skin); }
    if (o.quirk === 'coat') { // the second pony is trying to look like part of the first
      shape(c, '#c2a26a', [-28, -45, 22, -46, 25, -20, -29, -17]); line(c, '#8f7443', 1.5, [16, -45, 18, -21]); for (const by of [-40, -33, -26]) oval(c, 14, by, 1.6, 1.6, '#4a3819');
      oval(c, -27, -41, 7, 5, dark, -0.4); oval(c, -30, -43, 2.4, 2.6, '#fff'); oval(c, -30.6, -43, 1.1, 1.3, '#111'); shape(c, dark, [-25, -45, -24, -52, -21, -45]);
    }
    if (o.quirk === 'rocket') {
      c.fillStyle = '#d3222a'; c.fillRect(-24, -55, 28, 9); shape(c, '#f6f4ec', [4, -55, 13, -50.5, 4, -46]); shape(c, '#8c1218', [-24, -55, -30, -59, -24, -50]); shape(c, '#8c1218', [-24, -46, -30, -42, -24, -51]); line(c, '#5a4a30', 2, [-14, -56, -14, -42]); line(c, '#5a4a30', 2, [-2, -56, -2, -42]);
      if (o.flame) { const f = 16 + Math.sin(t * 60) * 6; shape(c, '#f4a01e', [-25, -55, -30 - f * 1.5, -50.5, -25, -46]); shape(c, '#fff0a8', [-25, -53, -27 - f * 0.8, -50.5, -25, -48]); }
    }
    if (o.cloth) {
      shape(c, o.cloth.back, [-11, -46, 8, -46, 9, -27, -12, -27]); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.stroke();
      c.save(); c.translate(-1.5, -36); if (o.flip) c.scale(-1, 1); c.fillStyle = o.cloth.ink; c.font = '800 15px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.number, 0, 0); c.restore();
    }
    if (guys) { oval(c, -27, -41, 7.8, 8.4, '#1d1512'); guy(c, -27.5, -42, 0.95, 2, o); oval(c, -1, -47, 9, 3.4, '#1d1512'); c.save(); c.beginPath(); c.rect(-20, -80, 40, 33.5); c.clip(); shape(c, '#e6e9ee', [-8, -46, -5, -50, 4, -50, 7, -46]); guy(c, -0.5, -55, 1, 1, o); c.restore(); }
    c.save(); c.translate(18, -36); c.rotate((o.bow || 0) * 0.95 + g * Math.sin(ph + 0.8) * 0.09); head(c, { ...o, wind: g, eyes: o.eyes || (o.quirk === 'blind' ? 'shut' : 'open') }); c.restore();
    c.restore();
  }

  function coffin(c, x, y, size, cloth, number) {
    c.save(); c.translate(x, y); c.scale(size, size);
    shape(c, '#6a4325', [-34, 0, -38, -14, -24, -27, 34, -23, 34, 0]); shape(c, '#8a5a34', [-38, -14, -24, -27, 34, -23, 34, -17]); line(c, '#e2b84d', 2.4, [-20, -8, -10, -8]); line(c, '#e2b84d', 2.4, [10, -8, 20, -8]);
    c.fillStyle = cloth.back; c.fillRect(-7, -15, 14, 13); c.fillStyle = cloth.ink; c.font = '800 11px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(number, 0, -8);
    c.restore();
  }
  /** What the dead are carried in: a coffin; a plain box; white cloth on a bier; or a crate, if science is waiting for it. */
  function vessel(c, x, y, size, rite, cloth, number) {
    if (rite.way !== 'science' && (rite.faith === 'christian' || rite.faith === 'none')) return coffin(c, x, y, size, cloth, number);
    c.save(); c.translate(x, y); c.scale(size, size);
    if (rite.way === 'science') {
      for (const wx of [-24, 24]) { oval(c, wx, -4, 4.5, 4.5, '#26262b'); oval(c, wx, -4, 1.6, 1.6, '#c9ccd2'); }
      c.fillStyle = '#c79a5e'; c.fillRect(-36, -34, 72, 27); for (const by of [-34, -25, -16]) { c.fillStyle = '#dcb277'; c.fillRect(-36, by, 72, 7.5); }
      c.fillStyle = '#17171c'; c.font = '800 9px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SCIENCE', 7, -20); symbol(c, 'flask', -25, -20.5, 6.5, '#17171c');
    } else if (rite.faith === 'muslim') {
      for (const lx of [-30, 30]) line(c, '#6a4325', 3, [lx, -8, lx, 0]); c.fillStyle = '#8a5a34'; c.fillRect(-42, -10, 84, 4);
      oval(c, 0, -17, 35, 9, '#f6f4ec'); oval(c, 28, -18, 9, 8, '#ffffff'); for (const tx of [-27, -6, 17]) line(c, '#d5cfbf', 2, [tx, -25, tx - 2, -10]);
    } else {
      const pale = { jewish: ['#d9b27c', '#c0955c'], buddhist: ['#f3ead6', '#cdb98f'], shinto: ['#f0dfb8', '#d8c08c'] }[rite.faith];
      c.fillStyle = pale[1]; c.fillRect(-37, -25, 74, 25); c.fillStyle = pale[0]; c.fillRect(-39, -28, 78, 9);
      if (rite.faith === 'jewish') symbol(c, 'star', 0, -10, 7, '#6a4325');
      else if (rite.faith === 'buddhist') { c.fillStyle = '#d9a72e'; c.fillRect(-13, -28, 26, 28); symbol(c, 'wheel', 0, -12, 8, '#7a3a14'); }
      else { line(c, '#ffffff', 3, [-38, -15, 38, -15]); for (const px of [-22, 0, 22]) shape(c, '#ffffff', [px - 3, -14, px + 3, -14, px, -9, px + 4, -9, px - 2, -2, px, -7, px - 4, -7]); }
    }
    c.restore();
  }
  function urn(c, x, y, size) { c.save(); c.translate(x, y); c.scale(size, size); shape(c, '#7c5a8f', [-3.5, 0, -6.5, -9, -3, -13, 3, -13, 6.5, -9, 3.5, 0]); line(c, '#e2b84d', 1.6, [-5.6, -6.5, 5.6, -6.5]); oval(c, 0, -13.5, 4.6, 1.6, '#e2b84d'); oval(c, 0, -15.6, 1.5, 1.5, '#e2b84d'); c.restore(); }
  function pebble(c, x, y, size = 1, colour = '#8b9198') { oval(c, x, y, 3.4 * size, 2.3 * size, colour); oval(c, x - size, y - 0.7 * size, 1.2 * size, 0.7 * size, 'rgba(255,255,255,.45)'); }

  const SLATE = '#a3aab1', DARK = '#7f858c', CUT = '#40464d';
  /** Each faith has its own stone, in front and behind (the dark edge), and where the sign on it is: [x, y, r]. */
  const STONES = {
    christian(c) { c.fillStyle = DARK; c.fillRect(-1.6, -46, 4, 15); c.fillRect(-5.6, -42, 12, 4); arch(c); c.fillStyle = SLATE; c.fillRect(-4, -46, 4, 15); c.fillRect(-8, -42, 12, 4); return null; },
    none(c) { arch(c); return null; },
    jewish(c) { arch(c); for (const [px, py, k] of [[-7, -32, 0.9], [-1, -33.6, 1], [4, -32.3, 0.8]]) pebble(c, px, py, k, '#c9ced3'); return [-2, -23.5, 5.6]; },
    muslim(c) { for (const [by, hex] of [[2, DARK], [0, '#dfe3df']]) shape(c, hex, [by - 13, 2, by - 13, -24, by - 9, -31, by - 4, -34, by - 2, -41, by, -34, by + 5, -31, by + 9, -24, by + 9, 2]); return [-2, -24, 5.8]; },
    buddhist(c) { for (const [by, hex] of [[1.6, DARK], [0, '#b6b2a6']]) { c.fillStyle = hex; c.fillRect(by - 15, -7, 27, 9); c.fillRect(by - 12, -20, 21, 13); c.beginPath(); c.arc(by - 1.5, -20, 9.5, Math.PI, 0); c.fill(); c.fillRect(by - 5, -34, 7, 5); shape(c, hex, [by - 3.5, -34, by - 1.5, -46, by + 0.5, -34]); } return [-1.5, -23.5, 4.8]; },
    shinto(c) { for (const [by, hex] of [[2, DARK], [0, '#b9bec2']]) { c.fillStyle = hex; c.fillRect(by - 13, -5, 23, 7); shape(c, hex, [by - 9.5, -4, by - 9.5, -36, by - 1.5, -43, by + 6.5, -36, by + 6.5, -4]); } return [-1.5, -28, 5.4, '#c8402c']; },
    science(c) { line(c, '#6a7077', 3, [-2, 2, -2, -14]); c.fillStyle = '#1f4fb4'; c.fillRect(-16, -35, 29, 24); c.fillStyle = '#f6f8fc'; c.fillRect(-14.5, -33.5, 26, 21); return [-1.5, -26.5, 5.4, '#1f4fb4']; },
  };
  function arch(c) { for (const [by, hex] of [[1.5, DARK], [0, SLATE]]) { const w = by ? 13 : 12.5, mid = by ? 0 : -2; c.fillStyle = hex; c.beginPath(); c.moveTo(mid - w, 2); c.lineTo(mid - w, -20); c.arc(mid, -20, w, Math.PI, 0); c.lineTo(mid + w, 2); c.fill(); } }
  /** The grave of a horse, as its faith and its wishes have it (rites.js). */
  function stone(c, x, y, size, name, up = 1) {
    const rite = root.Rites.of(name), science = rite.way === 'science', low = science ? -15.5 : rite.faith === 'shinto' ? -14 : rite.faith === 'buddhist' ? -11 : -12;
    c.save(); c.translate(x, y); c.beginPath(); c.rect(-40 * size, -60 * size, 80 * size, 60 * size + 2); c.clip(); c.scale(size, size); c.translate(0, (1 - up) * 50);
    const mark = STONES[science ? 'science' : rite.faith](c); c.textBaseline = 'alphabetic';
    if (mark) symbol(c, science ? 'flask' : rite.symbol, mark[0], mark[1], mark[2], mark[3] || CUT); else { c.fillStyle = CUT; c.font = '700 8px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('RIP', -2, -20); }
    c.fillStyle = CUT; c.font = '600 5px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(name.length > 9 ? `${name.slice(0, 8)}.` : name, -2, low, rite.faith === 'shinto' && !science ? 14 : 24);
    if (rite.way === 'cremation') urn(c, 16, 2, 0.95);
    line(c, '#4c8f45', 2, [-16, 1, -18, -5]); line(c, '#4c8f45', 2, [23, 1, 25, -5]);
    c.restore();
  }
  /** Nose to the right. */
  function missile(c, x, y, size, turn, t) { c.save(); c.translate(x, y); c.rotate(turn); c.scale(size, size); const f = 20 + Math.sin(t * 60) * 7; shape(c, '#f4a01e', [-26, -5, -28 - f * 1.5, 0, -26, 5]); shape(c, '#fff0a8', [-26, -3, -27 - f * 0.8, 0, -26, 3]); shape(c, '#8c1218', [-27, -13, -14, -5, -14, 5, -27, 13]); c.fillStyle = '#d9dde2'; c.fillRect(-26, -6, 42, 12); c.fillStyle = '#d3222a'; c.fillRect(6, -6, 5, 12); shape(c, '#d3222a', [16, -6, 30, 0, 16, 6]); c.restore(); }
  /** Somebody's air force, nose to the right. */
  function plane(c, x, y, size) { c.save(); c.translate(x, y); c.scale(size, size); shape(c, '#5d6b58', [-46, -3, -58, -22, -46, -22, -30, -6, 24, -7, 46, 0, 24, 6, -44, 5]); shape(c, '#46523f', [-12, 0, -32, 14, -18, 14, 14, 1]); shape(c, '#8fd3f0', [14, -7, 20, -12, 30, -7, 30, -5]); oval(c, -4, -1, 5, 5, '#1f3f8f'); c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10, r = i % 2 ? 1.8 : 4.4; c.lineTo(-4 + Math.sin(a) * r, -1 - Math.cos(a) * r); } c.fill(); c.restore(); }
  function bomb(c, x, y, size) { c.save(); c.translate(x, y); c.scale(size, size); shape(c, '#46523f', [-6, -18, 6, -18, 3, -8, -3, -8]); oval(c, 0, 0, 6, 12, '#33382f'); c.restore(); }
  /** A brush fence, one lane of it. */
  function fence(c, x, y, height) {
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x - 5, y - 3, 20, 5);
    c.fillStyle = '#2f5a2a'; c.fillRect(x - 6, y - height, 12, height); c.fillStyle = '#3f7436';
    for (let i = 0; i < 5; i++) c.fillRect(x - 7 + i * 3, y - height - 3 - (i % 2) * 2, 2, 7);
    c.fillStyle = '#f6f4ec'; c.fillRect(x - 7, y - 9, 14, 4);
  }
  function carrot(c, x, y, size, turn) { c.save(); c.translate(x, y); c.rotate(turn); c.scale(size, size); shape(c, '#ee7a1d', [-4, -7, 4, -7, 0, 11]); line(c, '#3f8a3a', 2, [0, -7, -3, -13]); line(c, '#3f8a3a', 2, [0, -7, 3, -13]); c.restore(); }
  function duck(c, x, y, size, flap) { c.save(); c.translate(x, y); c.scale(size, size); oval(c, 0, 0, 9, 6, '#f4c61e'); oval(c, 8, -7, 5, 5, '#f4c61e'); shape(c, '#e07a1f', [12, -8, 18, -6, 12, -4]); oval(c, 9, -8, 1, 1, '#111'); shape(c, '#d9a800', [-4, -2, 4, -2, -3, -2 - 12 * flap]); c.restore(); }
  function piano(c, x, y) {
    c.save(); c.translate(x, y); c.fillStyle = '#17171c'; c.fillRect(-36, -52, 72, 44); c.fillStyle = '#2b2b33'; c.fillRect(-40, -26, 80, 8); c.fillStyle = '#fff'; c.fillRect(-34, -25, 68, 5); c.fillStyle = '#111';
    for (let i = 0; i < 13; i++) if (i % 7 !== 2 && i % 7 !== 6) c.fillRect(-31 + i * 5, -25, 2.6, 3); c.fillRect(-34, -8, 6, 8); c.fillRect(28, -8, 6, 8); c.restore();
  }
  function flower(c, x, y, colour) { line(c, '#3f8a3a', 2, [x, y, x + 2, y - 9]); for (let i = 0; i < 5; i++) oval(c, x + 2 + Math.cos(i * 1.26) * 3, y - 11 + Math.sin(i * 1.26) * 3, 2.3, 2.3, colour); oval(c, x + 2, y - 11, 1.8, 1.8, '#fff3a8'); }

  root.Draw = { TAU, shade, oval, shape, line, symbol, head, horse, vessel, urn, pebble, missile, plane, bomb, stone, fence, carrot, duck, piano, flower };
})(window);
