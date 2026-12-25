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

  const HATS = {
    none() {},
    bowler(c) { oval(c, 0, 0, 11, 2.6, '#1d1d22'); c.fillStyle = '#1d1d22'; c.beginPath(); c.arc(0, -1, 7, Math.PI, 0); c.fill(); c.fillStyle = '#6b6b75'; c.fillRect(-7, -3, 14, 1.8); },
    cap(c) { shape(c, '#6f6a58', [-8, 0, -7, -6, 2, -8, 9, -3, 14, 0]); },
    fascinator(c) { oval(c, 0, -1, 9, 3, '#c4457a'); line(c, '#e88fb4', 2, [0, -2, -4, -12, -11, -15]); line(c, '#c4457a', 2, [1, -2, 3, -13, -2, -19]); oval(c, 3, -4, 3.6, 3.6, '#f3c5d8'); },
    bonnet(c) { oval(c, -2, 0, 10, 7, '#cfd8ee'); oval(c, 4, 1, 4, 8, '#f3f6ff'); },
    party(c) { shape(c, '#e8a020', [-6, 0, 1, -17, 7, 0]); oval(c, 1, -17, 2.6, 2.6, '#d3222a'); line(c, '#fff', 1.6, [-3, -6, 4, -5]); },
    propeller(c, t) { c.fillStyle = '#d3222a'; c.beginPath(); c.arc(0, 0, 7, Math.PI, 0); c.fill(); c.fillStyle = '#f4c61e'; c.beginPath(); c.arc(0, 0, 7, Math.PI * 1.35, Math.PI * 1.65); c.lineTo(0, 0); c.fill(); const w = 9 * Math.cos(t * 17); line(c, '#1f4fb4', 2.4, [-w, -9, w, -9]); line(c, '#333', 1.4, [0, -7, 0, -9]); },
    priest(c) { c.fillStyle = '#1d1d22'; c.fillRect(-6, -13, 12, 13); oval(c, 0, 0, 12, 2.6, '#1d1d22'); },
  };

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
    if (o.collar) line(c, '#fff', 4.5, [-5, 2, 9, 7]);
    if (o.scarf) line(c, o.scarf, 6.5, [-7, 0, 10, 5]);
    if (o.hat) { c.save(); c.translate(14, -33); c.rotate(0.12); HATS[o.hat](c, t); c.restore(); }
    if (o.veil) { c.fillStyle = 'rgba(15,15,22,.55)'; c.beginPath(); c.moveTo(6, -36); c.lineTo(34, -30); c.lineTo(37, -11); c.lineTo(13, -10); c.closePath(); c.fill(); oval(c, 14, -35, 11, 3, '#15151a'); }
  }

  /** gallop: 0 stands, 1 runs flat out. phase: where in the stride. tuck: 0 to 1, legs out for a jump. */
  function horse(c, x, y, size, o) {
    const [coat, mane] = o.coat, dark = shade(coat, 0.7), t = o.t || 0, g = o.gallop || 0, ph = o.phase || 0, tuck = o.tuck || 0, zebra = o.quirk === 'zebra', skin = zebra ? '#f2f0ea' : coat;
    c.save(); c.translate(x, y); c.scale(size * (o.flip ? -1 : 1), size); c.globalAlpha *= o.alpha ?? 1;
    if (o.turn) { c.translate(0, -26); c.rotate(o.turn); c.translate(0, 26); }
    if (o.squash) c.scale(1 + o.squash * 0.35, 1 - o.squash);
    const rise = g * Math.abs(Math.sin(ph)) * 3.5; c.translate(0, -rise); c.rotate(g * Math.sin(ph) * 0.05 - tuck * 0.12);
    const leg = (hx, off, front, colour) => {
      let a = g * 0.85 * Math.sin(ph + off), b = a - g * 1.15 * Math.max(0, Math.cos(ph + off));
      if (tuck) { a += (front ? 1.1 - a : -0.9 - a) * tuck; b += (front ? 0.1 - b : -1.7 - b) * tuck; }
      if (o.stiff) { a = (front ? 0.22 : -0.22) + (off % 1) * 0.1; b = a; }
      const kx = hx + Math.sin(a) * 13, ky = -26 + Math.cos(a) * 13 + 0, fx = kx + Math.sin(b) * 13, fy = ky + Math.cos(b) * 12;
      line(c, colour, 6, [hx, -27, kx, ky]); line(c, colour, 4.4, [kx, ky, fx, fy]);
      oval(c, fx + 1, fy + 0.5, 3.4, 2.2, '#1f1815', b * -0.5);
      if (o.quirk === 'skates') { c.fillStyle = '#e8e4da'; c.fillRect(fx - 4, fy + 1, 10, 2); oval(c, fx - 2, fy + 4.4, 2, 2, '#d3222a'); oval(c, fx + 4, fy + 4.4, 2, 2, '#d3222a'); }
    };
    leg(-15, 2.6, false, zebra ? '#bdbab2' : dark); leg(15, 0.6, true, zebra ? '#bdbab2' : dark);
    // Tail
    const w = Math.sin(t * 8) * 3; line(c, mane, 5, [-22, -39, -31 - g * 6, -38 + w * 0.4 - g * 3, -35 - g * 11, -25 + w - g * 8]);
    oval(c, 0, -34, 25, 11.5, skin); oval(c, -15, -35, 11, 11.5, skin); oval(c, 15, -35, 10.5, 11.5, skin);
    c.save(); c.globalAlpha *= 0.16; oval(c, 0, -27, 23, 5, '#000'); c.restore();
    if (zebra) for (const sx of [-21, -14, 12, 19]) line(c, '#1c1c1c', 3, [sx, -44, sx + 2.5, -35, sx - 1, -26]);
    leg(-17, 2.0, false, skin); leg(17, 0, true, skin);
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
    c.save(); c.translate(18, -36); c.rotate((o.bow || 0) * 0.95 + g * Math.sin(ph + 0.8) * 0.09); head(c, { ...o, wind: g, eyes: o.eyes || (o.quirk === 'blind' ? 'shut' : 'open') }); c.restore();
    c.restore();
  }

  function coffin(c, x, y, size, cloth, number) {
    c.save(); c.translate(x, y); c.scale(size, size);
    shape(c, '#6a4325', [-34, 0, -38, -14, -24, -27, 34, -23, 34, 0]); shape(c, '#8a5a34', [-38, -14, -24, -27, 34, -23, 34, -17]); line(c, '#e2b84d', 2.4, [-20, -8, -10, -8]); line(c, '#e2b84d', 2.4, [10, -8, 20, -8]);
    c.fillStyle = cloth.back; c.fillRect(-7, -15, 14, 13); c.fillStyle = cloth.ink; c.font = '800 11px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(number, 0, -8);
    c.restore();
  }
  function stone(c, x, y, size, name, up = 1) {
    c.save(); c.translate(x, y); c.beginPath(); c.rect(-40 * size, -60 * size, 80 * size, 60 * size + 2); c.clip(); c.scale(size, size); c.translate(0, (1 - up) * 36);
    c.fillStyle = '#7f858c'; c.beginPath(); c.moveTo(-13, 2); c.lineTo(-13, -20); c.arc(0, -20, 13, Math.PI, 0); c.lineTo(13, 2); c.fill();
    c.fillStyle = '#a3aab1'; c.beginPath(); c.moveTo(-14.5, 2); c.lineTo(-14.5, -20); c.arc(-2, -20, 12.5, Math.PI, 0); c.lineTo(10.5, 2); c.fill();
    c.fillStyle = '#40464d'; c.font = '700 8px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('RIP', -2, -20); c.font = '600 5px system-ui, sans-serif'; c.fillText(name.length > 9 ? `${name.slice(0, 8)}.` : name, -2, -12);
    line(c, '#4c8f45', 2, [-16, 1, -18, -5]); line(c, '#4c8f45', 2, [13, 1, 15, -6]);
    c.restore();
  }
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

  root.Draw = { TAU, shade, oval, shape, line, head, horse, coffin, stone, fence, carrot, duck, piano, flower };
})(window);
