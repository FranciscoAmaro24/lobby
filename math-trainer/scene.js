/* The 3D scene behind the page: floating toy blocks, turning 4D cubes, and Robaki the robot, who stands over the visible .robot-spot.
   Plain WebGL, no libraries. Without WebGL the page works the same, only flat. */
(function () {
  'use strict';
  window.Scene = { react() {} };
  const canvas = document.createElement('canvas');
  canvas.id = 'scene';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
  document.body.prepend(canvas);
  let gl = null;
  try { gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true }); } catch { /* no WebGL */ }
  if (!gl) { canvas.style.display = 'none'; return; }

  // ---------- matrices, column by column ----------
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return o;
  };
  const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  const size = (x, y = x, z = x) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
  const turnX = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
  const turnY = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
  const turnZ = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  const chain = (...all) => all.reduce(mul);

  // ---------- shaders ----------
  const VERTEX = `attribute vec3 at; attribute vec3 normal; uniform mat4 view, model; varying vec3 n, p;
    void main() { vec4 w = model * vec4(at, 1.0); p = w.xyz; n = mat3(model) * normal; gl_Position = view * w; }`;
  const FRAGMENT = `precision mediump float; varying vec3 n, p; uniform vec3 color, sky; uniform float glow, haze;
    void main() {
      vec3 N = normalize(n), V = normalize(vec3(0.0, 0.0, 10.0) - p), L = normalize(vec3(-0.45, 0.8, 0.6));
      float up = N.y * 0.5 + 0.5, lit = max(dot(N, L), 0.0);
      float shine = pow(max(dot(N, normalize(L + V)), 0.0), 40.0), rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      vec3 c = color * (mix(0.42, 0.72, up) + 0.5 * lit) + vec3(0.4 * shine) + mix(color, vec3(1.0), 0.5) * rim * 0.22;
      gl_FragColor = vec4(mix(mix(c, color, glow), sky, haze), 1.0);
    }`;
  let program, where, meshes;
  function build() {
    const shader = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; };
    program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.bindAttribLocation(program, 0, 'at'); gl.bindAttribLocation(program, 1, 'normal');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    where = Object.fromEntries(['view', 'model', 'color', 'sky', 'glow', 'haze'].map(k => [k, gl.getUniformLocation(program, k)]));
    gl.enable(gl.DEPTH_TEST); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
    meshes = new Map();
    return true;
  }

  /** A w × h × d box with corners of radius r. When every side is 2r it is a ball. */
  function roundedBox(w, h, d, r) {
    const key = `${w} ${h} ${d} ${r}`;
    if (meshes.has(key)) return meshes.get(key);
    const STEPS = 7, half = [w / 2, h / 2, d / 2], data = [], index = [];
    // Along an edge: a few steps round each corner, and one stretch across the flat middle.
    const line = a => {
      const bend = Array.from({ length: STEPS }, (_, i) => a - r + r * Math.tan(Math.PI / 4 * i / (STEPS - 1)));
      return [...bend.map(v => -v).reverse(), ...bend];
    };
    for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
      const u = (axis + 1) % 3, v = (axis + 2) % 3, us = line(half[u]), vs = line(half[v]), first = data.length / 6;
      for (const a of us) for (const b of vs) {
        const p = [0, 0, 0]; p[axis] = side * half[axis]; p[u] = a; p[v] = b;
        const core = p.map((x, i) => Math.max(r - half[i], Math.min(half[i] - r, x)));
        const out = p.map((x, i) => x - core[i]), len = Math.hypot(...out) || 1;
        const n = out.map(x => x / len);
        data.push(...core.map((x, i) => x + r * n[i]), ...n);
      }
      const m = vs.length;
      for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < m - 1; j++) {
        const k = first + i * m + j;
        index.push(k, k + 1, k + m, k + 1, k + m + 1, k + m);
      }
    }
    const mesh = { points: gl.createBuffer(), index: gl.createBuffer(), count: index.length };
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.points); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    meshes.set(key, mesh);
    return mesh;
  }
  function draw(box, model, color, { glow = 0, haze = 0 } = {}) {
    const mesh = roundedBox(...box);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.points); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.uniformMatrix4fv(where.model, false, model);
    gl.uniform3fv(where.color, color); gl.uniform1f(where.glow, glow); gl.uniform1f(where.haze, haze);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  // ---------- colours ----------
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const RED = rgb('#f0443e'), YELLOW = rgb('#ffc928'), GREEN = rgb('#2fbf5b'), BLUE = rgb('#2f86f0'), PINK = rgb('#f25fa8'), ORANGE = rgb('#ff8a2b'), PURPLE = rgb('#8f55e8'), TEAL = rgb('#19b5b5');
  const DARK = rgb('#17203a'), CYAN = rgb('#7df3ff'), PALE = rgb('#dfeaf8');
  const BRIGHT = [RED, YELLOW, GREEN, BLUE, PINK, ORANGE, PURPLE, TEAL];
  let sky;
  function readSky() {
    let v = getComputedStyle(document.documentElement).getPropertyValue('--sky').trim();
    if (/^#[0-9a-f]{3}$/i.test(v)) v = `#${[...v.slice(1)].map(c => c + c).join('')}`;
    sky = rgb(/^#[0-9a-f]{6}$/i.test(v) ? v : dark.matches ? '#14183a' : '#bfe6ff');
  }

  // ---------- floating blocks: each shape is a list of [box, x, y, turn] ----------
  const BAR = [1.5, 0.46, 0.46, 0.14], DOT = [0.5, 0.5, 0.5, 0.25];
  const SHAPES = [
    [[BAR, 0, 0, 0], [BAR, 0, 0, Math.PI / 2]],
    [[BAR, 0, 0, 0]],
    [[BAR, 0, 0, Math.PI / 4], [BAR, 0, 0, -Math.PI / 4]],
    [[BAR, 0, 0, 0], [DOT, 0, 0.56, 0], [DOT, 0, -0.56, 0]],
    [[BAR, 0, 0.34, 0], [BAR, 0, -0.34, 0]],
    [[[1, 1, 1, 0.18], 0, 0, 0]],
    [[[1.1, 1.1, 1.1, 0.55], 0, 0, 0]],
  ];
  let seed = 11;
  const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647; // the same scene every time
  const blocks = Array.from({ length: 22 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    return { parts: SHAPES[i % SHAPES.length], color: BRIGHT[(i * 3 + Math.floor(i / 8)) % BRIGHT.length],
      x: side * (i % 5 === 4 ? chance() * 0.6 : 0.68 + chance() * 0.32), y: -1 + 2 * ((Math.floor(i / 2) + chance()) / 11), z: -2 - chance() * 11,
      scale: 0.6 + chance() * 0.45, turn: [chance() * 0.8 - 0.4, chance() * 6, chance() * 0.8 - 0.4], speed: 0.12 + chance() * 0.22, phase: chance() * 6 };
  });

  // ---------- 4D cubes ----------
  // A tesseract has 16 corners (every mix of ±1 in x, y, z and w) and 32 edges, between corners that differ in one place.
  const CORNERS = Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].map(bit => (i >> bit & 1 ? 1 : -1)));
  const EDGES = CORNERS.flatMap((_, i) => [1, 2, 4, 8].filter(bit => !(i & bit)).map(bit => [i, i | bit]));
  // Places are fractions of the window, r is in half-heights.
  const HYPER = [{ x: 0.84, y: -0.12, r: 0.3, phase: 0 }, { x: -0.84, y: 0.1, r: 0.3, phase: 2 }, { x: 0, y: -0.74, r: 0.24, phase: 4 }];
  const LEAP = { right: Math.PI, wrong: -Math.PI / 2, skipped: Math.PI / 4, next: Math.PI / 2 }; // the extra 4D turn after an answer
  let leap = 0, leapTo = 0;
  const hyperSize = h => h.r * Math.min(1, 0.4 + 0.6 * width / 1200);
  /** The corners after turning through the fourth dimension, seen in perspective from along w: [x, y, z, w], within about 1. */
  function shadow(a, b) {
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    return CORNERS.map(([x, y, z, w]) => {
      const x1 = x * ca - w * sa, w1 = x * sa + w * ca, z1 = z * cb - w1 * sb, w2 = z * sb + w1 * cb;
      const k = 3 / (3 - w2) / 2.6;
      return [x1 * k, y * k, z1 * k, w2];
    });
  }
  /** Turns and stretches a bar of length 1 along x so that it joins two points. */
  function between(a, b, thick) {
    const d = b.map((v, i) => v - a[i]), long = Math.hypot(...d) || 1e-6, u = d.map(v => v / long);
    const side = Math.abs(u[1]) < 0.9 ? [u[2], 0, -u[0]] : [0, -u[2], u[1]], n = Math.hypot(...side), v = side.map(q => q / n);
    const t = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    return new Float32Array([...d, 0, ...v.map(q => q * thick), 0, ...t.map(q => q * thick), 0, ...a.map((q, i) => (q + b[i]) / 2), 1]);
  }
  function drawHyper() {
    const half = EYE * TAN, tint = w => { const k = Math.max(0, Math.min(1, w / 3.4 + 0.5)); return PURPLE.map((c, i) => c * (1 - k) + (k > 0.5 ? CYAN : PINK)[i] * k); };
    for (const h of HYPER) {
      const r = hyperSize(h) * half, t = time * 0.45 + h.phase + 0.4, points = shadow(t + leap, t * 0.6);
      const base = chain(move(h.x * half * width / height, h.y * half, 0), turnX(0.35), turnY(0.5 + t * 0.3), size(r));
      for (const p of points) draw([1, 1, 1, 0.5], chain(base, move(p[0], p[1], p[2]), size(0.13 + 0.025 * p[3])), tint(p[3]), { glow: 0.35 });
      for (const [i, j] of EDGES) draw([1, 1, 1, 0.3], chain(base, between(points[i].slice(0, 3), points[j].slice(0, 3), 0.045)), tint((points[i][3] + points[j][3]) / 2), { glow: 0.35 });
    }
  }

  // ---------- drawing ----------
  const EYE = 10, TAN = Math.tan(20 * Math.PI / 180);
  const still = matchMedia('(prefers-reduced-motion: reduce)'), dark = matchMedia('(prefers-color-scheme: dark)');
  let width = 1, height = 1, alive = true, asked = 0, last = 0, time = 0;
  let mood = null, bits = [], home = null;
  const look = { x: 0, y: 0, toX: 0, toY: 0 };
  const LENGTH = { right: 1, wrong: 0.9, skipped: 0.8, next: 0.4 };

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    width = canvas.clientWidth || innerWidth || 1; height = canvas.clientHeight || innerHeight || 1;
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  /** Where the robot stands: the middle of the visible spot, in the scene's units at z = 0. */
  function findHome() {
    for (const spot of document.querySelectorAll('.robot-spot')) {
      const b = spot.getBoundingClientRect();
      if (!b.width || !b.height) continue;
      const unit = 2 * EYE * TAN / height;
      return { x: (b.left + b.width / 2 - width / 2) * unit, y: (height / 2 - b.top - b.height / 2) * unit, scale: Math.min(b.height / 3.3, b.width / 2.5) * unit };
    }
    return null;
  }

  /** 1 for a block clear of the robot and the 4D cubes, shrinking to 0 as it gets behind one. In half-heights of the window. */
  function roomBeside(b, tall) {
    const half = EYE * TAN, wide = width / height, taken = HYPER.map(h => [h.x * wide, h.y, hyperSize(h)]);
    if (home) taken.push([home.x / half, home.y / half, 1.5 * home.scale / half]);
    return Math.max(0, Math.min(1, ...taken.map(([x, y, r]) => (Math.hypot(b.x * wide - x, b.y - y) - r - 0.4 * b.scale / tall) / 0.12)));
  }
  function drawBlocks() {
    for (const b of blocks) {
      const tall = (EYE - b.z) * TAN, wide = tall * width / height, t = time * b.speed;
      // On a narrow screen the same blocks would fill the view, so they shrink with it.
      const s = b.scale * Math.min(1, 0.45 + 0.55 * width / 1100) * roomBeside(b, tall);
      if (!s) continue;
      const base = chain(move(b.x * wide, b.y * tall + 0.3 * Math.sin(t * 2 + b.phase), b.z), turnY(Math.sin(t + b.turn[1]) * 0.9), turnX(b.turn[0] + 0.35 * Math.sin(t * 1.3 + b.phase)), turnZ(b.turn[2] + 0.2 * Math.sin(t)), size(s));
      const haze = Math.min(0.72, 0.08 + (-b.z - 2) * 0.058);
      for (const [box, x, y, a] of b.parts) draw(box, chain(base, move(x, y, 0), turnZ(a)), b.color, { haze });
    }
  }

  function drawRobot() {
    const kind = mood && mood.kind, k = mood ? Math.min(1, mood.age / LENGTH[kind]) : 0, moving = !still.matches;
    const arc = moving ? Math.sin(Math.PI * k) : 0;
    let hop = 0, spin = 0, shake = 0, shrug = 0, wave = 0;
    if (kind === 'right') { hop = 0.55 * arc; spin = moving ? 2 * Math.PI * k * k * (3 - 2 * k) : 0; wave = arc; }
    if (kind === 'next') hop = 0.16 * arc;
    if (kind === 'wrong') shake = 0.38 * arc * Math.sin(k * Math.PI * 5);
    if (kind === 'skipped') shrug = arc;
    const breath = 0.03 * Math.sin(time * 2.2), blink = moving && time % 3.7 < 0.13;
    const body = chain(move(home.x, home.y, 0), size(home.scale), turnY(Math.atan2(-home.x, EYE)), turnX(Math.atan2(home.y, EYE)),
      move(0, hop - 0.12 + breath, 0), turnY(spin + 0.12 * Math.sin(time * 0.8)));
    const part = (from, box, x, y, z, color, more, ...then) => draw(box, chain(from, move(x, y, z), ...then), color, more);
    const LIT = { glow: 0.9 };

    part(body, [0.95, 0.8, 0.7, 0.24], 0, -0.52, 0, BLUE);
    part(body, [0.52, 0.36, 0.14, 0.06], 0, -0.5, 0.33, PALE);
    [RED, YELLOW, GREEN].forEach((c, i) => part(body, [0.11, 0.11, 0.11, 0.055], -0.15 + 0.15 * i, -0.5, 0.41, c, { glow: 0.4 }));
    for (const s of [-1, 1]) {
      const arm = chain(body, move(s * 0.5, -0.3 + 0.12 * shrug, 0), turnZ(s * (0.32 + 0.08 * Math.sin(time * 1.7 + s) + 2.1 * wave + 0.75 * shrug)));
      part(arm, [0.2, 0.56, 0.22, 0.1], 0, -0.24, 0, ORANGE);
      part(arm, [0.28, 0.28, 0.28, 0.14], 0, -0.55, 0, YELLOW);
      part(body, [0.36, 0.24, 0.5, 0.11], s * 0.25, -1.03 - (hop ? 0 : breath), 0.06, RED);
    }
    const head = chain(body, move(0, 0.45, 0), turnY(shake + look.x * 0.4), turnX(-look.y * 0.25 + (kind === 'wrong' ? 0.12 * arc : 0)), turnZ(0.2 * shrug));
    part(head, [1.45, 1.05, 1.0, 0.32], 0, 0, 0, BLUE);
    part(head, [1.14, 0.7, 0.16, 0.08], 0, -0.02, 0.45, DARK);
    for (const s of [-1, 1]) {
      part(head, [0.2, 0.42, 0.42, 0.1], s * 0.76, 0, 0, RED);
      if (kind === 'right') for (const t of [-1, 1]) part(head, [0.2, 0.07, 0.07, 0.035], s * 0.26 + t * 0.055, 0.09, 0.55, CYAN, LIT, turnZ(-t * 0.8)); // two strokes, ^
      else part(head, [0.22, 0.22, 0.12, 0.06], s * 0.26, 0.07, 0.52, CYAN, LIT, size(1, blink ? 0.12 : 1, 1));
    }
    if (kind === 'wrong') part(head, [0.24, 0.06, 0.06, 0.03], 0, -0.19, 0.55, CYAN, LIT);
    else {
      part(head, [0.2, 0.06, 0.06, 0.03], 0, -0.21, 0.55, CYAN, LIT);
      for (const s of [-1, 1]) part(head, [0.14, 0.06, 0.06, 0.03], s * 0.12, -0.18, 0.55, CYAN, LIT, turnZ(s * 0.7));
    }
    part(head, [0.07, 0.34, 0.07, 0.035], 0, 0.64, 0, PALE);
    part(head, [0.26, 0.26, 0.26, 0.13], 0, 0.86, 0, kind === 'right' ? GREEN : kind === 'wrong' ? RED : YELLOW, { glow: mood && kind !== 'next' ? 0.6 : 0.2 });
  }

  function frame(now) {
    asked = 0;
    if (!alive || document.hidden) return;
    const step = Math.min(0.05, Math.max(0, (now - last) / 1000)), moving = !still.matches;
    last = now;
    if (moving) {
      time += step;
      const ease = 1 - Math.exp(-step * 5);
      look.x += (look.toX - look.x) * ease; look.y += (look.toY - look.y) * ease;
      leap += (leapTo - leap) * (1 - Math.exp(-step * 4));
      if (mood && (mood.age += step) >= LENGTH[mood.kind]) mood = null;
      for (const b of bits) { b.age += step; b.vy -= 9 * step; b.x += b.vx * step; b.y += b.vy * step; b.z += b.vz * step; }
      bits = bits.filter(b => b.age < b.life);
    }
    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const near = 1, far = 40, f = 1 / TAN;
    gl.uniformMatrix4fv(where.view, false, mul(new Float32Array([f * height / width, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]), move(0, 0, -EYE)));
    gl.uniform3fv(where.sky, sky);
    home = findHome();
    drawBlocks();
    drawHyper();
    if (home) {
      drawRobot();
      for (const b of bits) draw([1, 1, 1, 0.2], chain(move(home.x + b.x * home.scale, home.y + b.y * home.scale, b.z * home.scale), turnY(b.age * b.spin), turnX(b.age * b.spin * 0.7), size(home.scale * 0.17 * (1 - b.age / b.life))), b.color, { glow: 0.2 });
    }
    if (moving) ask();
  }
  function ask() { if (!asked && alive && !document.hidden) asked = requestAnimationFrame(frame); }

  // ---------- reactions ----------
  let calm = 0;
  function react(kind) {
    if (!alive || !Object.hasOwn(LENGTH, kind)) return;
    mood = { kind, age: 0 };
    if (!still.matches) leapTo += LEAP[kind];
    if (still.matches) {
      clearTimeout(calm);
      calm = setTimeout(() => { mood = null; ask(); }, 900);
    } else if (kind === 'right') {
      bits = Array.from({ length: 28 }, (_, i) => {
        const a = Math.random() * 2 * Math.PI, v = 1 + Math.random() * 2;
        return { x: 0, y: 0.4, z: 0.4, vx: Math.cos(a) * v, vy: 2 + Math.random() * 3, vz: Math.sin(a) * v, age: 0, life: 0.7 + Math.random() * 0.4, spin: 4 + Math.random() * 8, color: BRIGHT[i % BRIGHT.length] };
      });
    }
    ask();
  }

  // ---------- starting ----------
  readSky();
  if (!build()) { canvas.style.display = 'none'; return; }
  window.Scene = { react };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); alive = false; canvas.style.display = 'none'; });
  canvas.addEventListener('webglcontextrestored', () => { alive = build(); if (alive) { canvas.style.display = ''; ask(); } });
  addEventListener('pointermove', e => { look.toX = 2 * e.clientX / innerWidth - 1; look.toY = 1 - 2 * e.clientY / innerHeight; }, { passive: true });
  addEventListener('scroll', ask, { passive: true, capture: true });
  addEventListener('resize', ask);
  addEventListener('load', () => { readSky(); ask(); });
  document.addEventListener('visibilitychange', () => { last = performance.now(); ask(); });
  dark.addEventListener('change', () => { readSky(); ask(); });
  still.addEventListener('change', () => { mood = null; bits = []; look.x = look.y = 0; ask(); });
  if (window.ResizeObserver) {
    const watch = new ResizeObserver(ask);
    watch.observe(document.body);
    for (const spot of document.querySelectorAll('.robot-spot')) watch.observe(spot);
  }
  ask();
})();
