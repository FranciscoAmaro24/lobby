/* The horses in 3D, and what falls on them. Same coats, quirks and hats as draw.js, all made from code: nothing is downloaded.
   A horse is one mesh with bones inside (a skin), so a phone draws it in one go and the neck and knees bend softly. It faces +x,
   its hooves are on y=0, its left is -z. Things that show only now and then (tears, a flame, a veil) are made when first asked for. */
(root => {
  'use strict';
  const T = root.THREE, K = root.Kit3D, { shade } = K, TAU = Math.PI * 2, { sin, cos, max, min, abs, PI } = Math;
  const INK = '#17120f', WHITE = '#fbfaf5', WOOD = '#8a5a34', GOLD = '#e2b84d', HIDDEN = 1e-4;
  const lerp = (a, b, k) => a + (b - a) * k, clamp = k => max(0, min(1, k)), ease = k => k * k * (3 - 2 * k), SIDES = [-1, 1];
  const colours = new Map(), colour = hex => { if (!colours.has(hex)) colours.set(hex, new T.Color(hex)); return colours.get(hex); };

  // ---------- shapes ----------
  /** A sheet bent into any shape: at(u, v) gives the point, paint is a colour or (u, v, point) => colour.
      round: v closes into a ring. both: a second sheet behind it, a centimetre apart so that it throws no shadow on the first. crisp: one colour a tile, for stripes. chain: the bones it bends with, along(i) says where on the chain. */
  function surf(parent, nu, nv, at, paint, { round = false, both = false, crisp = false, chain = null, along = null } = {}) {
    const wide = round ? nv : nv + 1, points = [], normals = [], tint = typeof paint === 'function' ? paint : () => paint, a = new T.Vector3(), b = new T.Vector3(), n = new T.Vector3();
    for (let i = 0; i <= nu; i++) for (let j = 0; j < wide; j++) { points.push(new T.Vector3(...at(i / nu, j / nv))); normals.push(new T.Vector3()); }
    const id = (i, j) => i * wide + (round ? j % nv : j), tiles = [];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) for (const three of [[[i, j], [i, j + 1], [i + 1, j]], [[i + 1, j], [i, j + 1], [i + 1, j + 1]]]) {
      const [p, q, r] = three.map(([x, y]) => id(x, y)); n.crossVectors(a.subVectors(points[q], points[p]), b.subVectors(points[r], points[p]));
      if (n.lengthSq() > 1e-14) { for (const k of [p, q, r]) normals[k].add(n); tiles.push([three, i, j]); }
    }
    for (const m of normals) m.normalize();
    const pos = [], nor = [], col = [], way = [];
    for (const [three, i, j] of tiles) { const flatTint = crisp && colour(tint((i + 0.5) / nu, (j + 0.5) / nv, a.copy(points[id(i, j)]).add(points[id(i + 1, j)]).add(points[id(i, j + 1)]).add(points[id(i + 1, j + 1)]).multiplyScalar(0.25))); for (const back of both ? [false, true] : [false]) for (const [x, y] of back ? [three[0], three[2], three[1]] : three) {
      const k = id(x, y), p = points[k], m = normals[k], s = back ? -1 : 1, inset = back ? 0.012 : 0, c = flatTint || colour(tint(x / nu, y / nv, p));
      pos.push(p.x - m.x * inset, p.y - m.y * inset, p.z - m.z * inset); nor.push(m.x * s, m.y * s, m.z * s); col.push(c.r, c.g, c.b); if (along) way.push(along(x));
    } }
    const g = new T.BufferGeometry(); for (const [name, list, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ...(along ? [['along', way, 1]] : [])]) g.setAttribute(name, new T.Float32BufferAttribute(list, size));
    g.userData.chain = chain; const m = new T.Mesh(g, K.mat('#ffffff')); parent.add(m); return m;
  }
  /** A soft tube through rings of [x, y, z, half height, half width, place on the chain]. */
  function loft(parent, rings, sides, paint, more = {}) {
    const at = i => new T.Vector3(rings[i][0], rings[i][1], rings[i][2]), last = rings.length - 1;
    const frames = rings.map((_, i) => { const t = at(min(last, i + 1)).sub(at(max(0, i - 1))).normalize(), side = new T.Vector3(0, 0, 1).addScaledVector(t, -t.z).normalize(); return [side, new T.Vector3().crossVectors(side, t)]; });
    return surf(parent, last, sides, (u, v) => { const i = Math.round(u * last), [x, y, z, h, w] = rings[i], [side, up] = frames[i], a = cos(v * TAU) * h, b = sin(v * TAU) * w; return [x + up.x * a + side.x * b, y + up.y * a + side.y * b, z + up.z * a + side.z * b]; },
      paint, { round: true, along: more.chain ? i => rings[i][5] || 0 : null, ...more });
  }
  /** A lock of hair: a fat start, a thin end. */
  const lock = (parent, from, mid, to, thick, paint, sides = 5) => loft(parent, [[0, 0.35], [0.3, 0.9], [0.62, 0.85], [1, 0.05]].map(([k, r]) => [...from.map((p, i) => (1 - k) ** 2 * p + 2 * k * (1 - k) * mid[i] + k * k * to[i]), thick * r, thick * r * 0.75]), sides, paint);
  const ring = (parent, big, thin, at, paint, turn, across = 14, round = 6) => K.solid(parent, new T.TorusGeometry(big, thin, round, across), at, paint, turn);
  const dome = (parent, radii, at, paint, turn, sides = 12) => K.solid(parent, new T.SphereGeometry(1, sides, 5, 0, TAU, 0, PI / 2), at, paint, turn, radii);
  /** A picture drawn on a small canvas and laid on sheets: each face is (u to the right, v up) => point. */
  function picture(parent, wide, high, draw, faces, { nu = 1, nv = 1, clear = false } = {}) {
    const c = document.createElement('canvas'); c.width = wide; c.height = high; draw(c.getContext('2d'), wide, high);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; const p = [], uv = [], index = [];
    for (const f of faces) { const from = p.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { p.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = from + i * (nv + 1) + j, b = a + nv + 1; index.push(a, b, b + 1, a, b + 1, a + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ map, transparent: clear })); m.userData.own = true; parent.add(m); return m;
  }
  /** A flat face by its bottom left corner, its way right and its height. */
  const flat = (from, right, up) => (u, v) => [from[0] + right[0] * u + up[0] * v, from[1] + right[1] * u + up[1] * v, from[2] + right[2] * u + up[2] * v];
  /** Words in the middle of a canvas, in as many lines as it takes to keep them big. */
  function write(g, text, x, y, wide, high, ink, most = 200) {
    const all = String(text).split(' '); let best = { size: 0 };
    for (let n = 1; n <= min(4, all.length); n++) {
      const lines = [], goal = all.join(' ').length / n; let now = ''; for (const w of all) { if (now && lines.length < n - 1 && now.length + w.length / 2 > goal) { lines.push(now); now = w; } else now = now ? `${now} ${w}` : w; } lines.push(now);
      g.font = '800 100px system-ui, sans-serif'; const size = min(most, high / lines.length / 1.08, wide / max(...lines.map(l => g.measureText(l).width)) * 100); if (size > best.size) best = { size, lines };
    }
    g.font = `800 ${best.size}px system-ui, sans-serif`; g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; best.lines.forEach((l, i) => g.fillText(l, x, y + (i - (best.lines.length - 1) / 2) * best.size * 1.08 + best.size * 0.05));
  }

  // ---------- skin and bones ----------
  const solidSkin = new T.MeshLambertMaterial({ vertexColors: true });
  const paleSkin = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.68, emissive: '#a9b8d8', emissiveIntensity: 0.3 });
  // A ghost is drawn first as depth only: then you see the grass through it, but not its own far legs.
  const paleFirst = new T.MeshBasicMaterial({ transparent: true, colorWrite: false }), veilCloth = new T.MeshLambertMaterial({ color: '#0f0f16', transparent: true, opacity: 0.58, side: T.DoubleSide, depthWrite: false });
  const bone = (parent, at = [0, 0, 0], order = 'XYZ') => { const b = new T.Bone(); b.position.set(...at); b.rotation.order = order; parent.add(b); return b; };
  /** Makes one skin of all the plain meshes under top; each point follows the bone it was built in, or two of a chain. */
  function skin(top, ghost) {
    top.updateMatrixWorld(true); const bones = [], out = { p: [], n: [], c: [], i: [], w: [] }, gone = [], v = new T.Vector3(), n = new T.Vector3(), m3 = new T.Matrix3();
    top.traverse(o => { if (o.isBone) { o.userData.index = bones.length; bones.push(o); } });
    top.traverse(o => {
      if (!o.isMesh || o.material.map || o.material.transparent) return;
      let mine = o; while (!mine.isBone) mine = mine.parent;
      const g = o.geometry, { position: p, normal: q, color: old, along } = g.attributes, c = o.material.color, count = g.index ? g.index.count : p.count, chain = g.userData.chain; m3.getNormalMatrix(o.matrixWorld);
      for (let k = 0; k < count; k++) {
        const i = g.index ? g.index.getX(k) : k; v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(q, i).applyMatrix3(m3).normalize(); out.p.push(v.x, v.y, v.z); out.n.push(n.x, n.y, n.z);
        if (old) out.c.push(old.getX(i) * c.r, old.getY(i) * c.g, old.getZ(i) * c.b); else out.c.push(c.r, c.g, c.b);
        if (chain) { const s = along.getX(i), a = min(chain.length - 1, Math.floor(s)), b = min(chain.length - 1, a + 1); out.i.push(chain[a].userData.index, chain[b].userData.index, 0, 0); out.w.push(1 - (s - a), s - a, 0, 0); } else { out.i.push(mine.userData.index, 0, 0, 0); out.w.push(1, 0, 0, 0); }
      }
      gone.push(o);
    });
    for (const o of gone) { o.geometry.dispose(); o.removeFromParent(); }
    const g = new T.BufferGeometry(); for (const [name, list] of [['position', out.p], ['normal', out.n], ['color', out.c]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3));
    g.setAttribute('skinIndex', new T.Uint8BufferAttribute(out.i, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(out.w, 4));
    const frame = new T.Skeleton(bones); g.addEventListener('dispose', () => frame.dispose());
    (ghost ? [paleFirst, paleSkin] : [solidSkin]).forEach((m, k) => {
      const s = new T.SkinnedMesh(g, m); s.boundingSphere = new T.Sphere(new T.Vector3(0, 1.2, 0), 2.7); s.castShadow = !ghost; s.receiveShadow = !ghost; if (ghost) s.renderOrder = k + 1; top.add(s); s.bind(frame);
    });
  }

  // ---------- the parts of a horse ----------
  // The trunk from tail to chest: where, middle height, half height, half width.
  const TRUNK = [[-0.8, 1.17, 0.001, 0.001], [-0.775, 1.17, 0.15, 0.13], [-0.7, 1.175, 0.27, 0.225], [-0.55, 1.185, 0.35, 0.29], [-0.32, 1.16, 0.345, 0.312], [0, 1.115, 0.335, 0.33], [0.25, 1.13, 0.35, 0.315], [0.45, 1.17, 0.37, 0.28], [0.62, 1.18, 0.315, 0.225], [0.74, 1.17, 0.2, 0.15], [0.79, 1.16, 0.001, 0.001]];
  function girthAt(x) {
    let i = 0; while (i < TRUNK.length - 2 && x > TRUNK[i + 1][0]) i++;
    const a = TRUNK[max(0, i - 1)], b = TRUNK[i], c = TRUNK[i + 1], d = TRUNK[min(TRUNK.length - 1, i + 2)], w = c[0] - b[0], k = clamp((x - b[0]) / w);
    return [1, 2, 3].map(n => { const s = (c[n] - a[n]) / (c[0] - a[0]) * w, e = (d[n] - b[n]) / (d[0] - b[0] || 1) * w; return (2 * k ** 3 - 3 * k * k + 1) * b[n] + (k ** 3 - 2 * k * k + k) * s + (3 * k * k - 2 * k ** 3) * c[n] + (k ** 3 - k * k) * e; });
  }
  /** A point on the trunk (angle 0 is the spine, a quarter turn is the side at +z), or a little off it. sag: a back that has carried 31 years. */
  function hide(x, angle, off = 0, sag = 0) { const [y, h, w] = girthAt(x), up = cos(angle); return [x, y + up * (h + off) - sag * max(0, up) * max(0, 1 - (x + 0.05) ** 2 * 7), sin(angle) * (w + off) * (1 - 0.13 * up)]; }

  const NECK = [[0.36, 1.12, 0, 0.3, 0.22, 0], [0.43, 1.26, 0, 0.3, 0.22, 0.15], [0.53, 1.39, 0, 0.272, 0.175, 0.5], [0.625, 1.57, 0, 0.225, 0.138, 1], [0.7, 1.77, 0, 0.175, 0.115, 1], [0.765, 1.93, 0, 0.15, 0.108, 1.25], [0.82, 2.04, 0, 0.1, 0.09, 1.7]];
  const SKULL = [[-0.1, -0.02, 0, 0.03, 0.03], [-0.075, -0.02, 0, 0.115, 0.095], [0.02, -0.025, 0, 0.165, 0.13], [0.15, -0.03, 0, 0.165, 0.138], [0.28, -0.022, 0, 0.13, 0.112], [0.42, -0.01, 0, 0.098, 0.084], [0.54, -0.01, 0, 0.098, 0.09], [0.64, -0.015, 0, 0.102, 0.102], [0.71, -0.022, 0, 0.08, 0.086], [0.752, -0.03, 0, 0.001, 0.001]];
  const JAW = [[0.16, -0.12, 0, 0.03, 0.05], [0.3, -0.115, 0, 0.045, 0.07], [0.46, -0.1, 0, 0.042, 0.066], [0.6, -0.1, 0, 0.045, 0.074], [0.67, -0.1, 0, 0.001, 0.001]];
  const LEG = { front: { x: 0.47, z: 0.165, knee: [0.47, 0.52], ankle: [0.465, 0.14], rings: [[0.47, 1.34, 0.14, 0.03, 0], [0.47, 1.12, 0.165, 0.092, 0], [0.475, 0.86, 0.12, 0.085, 0], [0.47, 0.67, 0.078, 0.064, 0], [0.473, 0.56, 0.074, 0.066, 0.35], [0.47, 0.48, 0.064, 0.056, 0.8], [0.465, 0.35, 0.046, 0.043, 1], [0.462, 0.21, 0.049, 0.046, 1], [0.462, 0.15, 0.06, 0.054, 1.4], [0.485, 0.08, 0.05, 0.047, 2]] },
    hind: { x: -0.5, z: 0.175, knee: [-0.585, 0.54], ankle: [-0.558, 0.14], rings: [[-0.5, 1.36, 0.17, 0.03, 0], [-0.49, 1.12, 0.235, 0.122, 0], [-0.49, 0.89, 0.19, 0.118, 0], [-0.535, 0.71, 0.115, 0.082, 0], [-0.59, 0.57, 0.082, 0.064, 0.35], [-0.587, 0.47, 0.066, 0.054, 0.8], [-0.572, 0.33, 0.05, 0.045, 1], [-0.562, 0.21, 0.051, 0.047, 1], [-0.558, 0.15, 0.061, 0.054, 1.4], [-0.535, 0.08, 0.051, 0.047, 2]] } };
  /** The three guys in the costume: whose legs they are, and how they look. The same ones as in draw.js. */
  const GUYS = [{ x: 0.47, off: [0.6, 0], front: true, skin: '#f0c09a', hair: '#5a3620', trousers: '#3f62a8', shoe: '#f6f4ec', beard: true }, { x: 0, off: [4.6, 4], skin: '#8a5636', hair: '#1c1512', trousers: '#54565e', shoe: '#1b1b1f', glasses: true }, { x: -0.5, off: [2.6, 2], skin: '#f3cdb0', hair: '#c8642a', trousers: '#e0a02a', shorts: true, shoe: '#d3222a', cap: '#16844a' }];
  /** One head, facing +x, its middle at 0,0. */
  function guy(parent, at, turn, size, { skin: tone, hair, beard, glasses, cap }) {
    const g = K.joint(parent, at); g.rotation.set(...turn); g.scale.setScalar(size); K.ball(g, [0.15, 0.185, 0.145], [0, 0, 0], tone, null, 14); K.limb(g, [-0.02, -0.1, 0], [-0.05, -0.34, 0], 0.075, 0.09, shade(tone, 0.9), 9);
    dome(g, [0.162, 0.17, 0.158], [-0.022, 0.045, 0], cap || hair, [0, 0, 0.32], 14); K.ball(g, [0.1, 0.13, 0.14], [-0.07, -0.01, 0], hair, null, 10); if (cap) K.ball(g, [0.13, 0.014, 0.1], [0.17, 0.085, 0], cap, [0, 0, -0.12], 10);
    K.ball(g, [0.04, 0.036, 0.032], [0.158, -0.02, 0], shade(tone, 0.86), null, 8); K.box(g, [0.02, 0.016, 0.075], [0.136, -0.095, 0], '#5b1620', [0, 0, 0.25]);
    if (beard) { K.ball(g, [0.1, 0.085, 0.118], [0.055, -0.125, 0], hair, null, 10); K.box(g, [0.03, 0.022, 0.1], [0.146, -0.068, 0], hair); K.box(g, [0.02, 0.016, 0.06], [0.15, -0.1, 0], '#f3d9c8'); }
    for (const s of SIDES) {
      K.ball(g, [0.026, 0.044, 0.02], [-0.005, -0.01, s * 0.148], shade(tone, 0.86), null, 7); K.ball(g, [0.028, 0.036, 0.034], [0.12, 0.03, s * 0.056], '#ffffff', null, 8); K.ball(g, [0.014, 0.018, 0.018], [0.143, 0.03, s * 0.053], INK, null, 7);
      K.box(g, [0.02, 0.014, 0.06], [0.135, 0.083, s * 0.057], hair, [s * 0.2, 0, 0]); if (glasses) { ring(g, 0.046, 0.007, [0.153, 0.03, s * 0.056], '#111111', [0, PI / 2, 0], 14, 4); K.limb(g, [0.145, 0.035, s * 0.1], [0, 0.03, s * 0.15], 0.006, 0.006, '#111111', 4); }
    }
  }
  /** The hole a head comes out of, facing +x. */
  function hole(parent, at, turn, r, paint) { const g = K.joint(parent, at); g.rotation.set(...turn); K.ball(g, [0.02, r, r], [0, 0, 0], '#1d1512', null, 14); ring(g, r, 0.024, [0.012, 0, 0], paint, [0, PI / 2, 0], 18, 6); }
  const few = (list, keep) => keep.map(i => list[i]);

  /** What the coat adds of its own: a blaze, white socks, dark legs. Steady: the same coat and number always look the same. */
  function marks(look) {
    let h = 2166136261; for (const ch of `${look.coat.join()}${look.number || 0}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h = (h ^ (h >>> 13)) >>> 0;
    const plain = ['zebra', 'ghost'].includes(look.quirk); return { h, blaze: plain ? 0 : [0, 1, 2, 2][h % 4], socks: SIDES.concat(SIDES).map((_, i) => !plain && ((h >>> (4 + i * 2)) & 3) === 0), dark: !plain && ((h >>> 3) & 1) === 0 };
  }

  /** The head, along +x from the back of the skull. Gives back the bones that move, if there are bones. */
  function face(parent, look, paint, { plain = false, pony = false } = {}) {
    const { coat: [coat, mane], quirk } = look, zebra = quirk === 'zebra', skinned = zebra ? '#f2f0ea' : coat, muzzle = zebra ? '#33302e' : quirk === 'old' ? '#d9d5cc' : shade(coat, 1.22), { blaze } = marks(look), hatted = look.hat && look.hat !== 'none', parts = { ears: [], lids: [] }, sides = 10;
    const tint = (u, v, p) => { if (p.x > 0.5) return muzzle; if (zebra) return paint(p.x * 1.1, v); const top = min(v, 1 - v); if (blaze && !pony && top < (blaze === 2 ? 0.09 : 0.05) && p.x > (blaze === 2 ? 0.02 : 0.1)) return '#f7f3ea'; return quirk === 'old' && p.x > 0.33 ? shade(coat, 1.35) : skinned; };
    loft(parent, plain || pony ? few(SKULL, [0, 2, 3, 5, 8, 9]) : SKULL.flatMap((r, i) => (i ? [r.map((n, k) => (n + SKULL[i - 1][k]) / 2), r] : [r])), plain ? 7 : sides, tint, { crisp: true });
    const j = parts.jaw = bone(parent, [0.12, -0.09, 0]), jaw = JAW.map(([x, y, ...rest]) => [x - 0.12, y + 0.09, ...rest]);
    loft(j, plain || pony ? few(jaw, [0, 2, 4]) : jaw, plain ? 4 : 8, (u, v, p) => (p.x > 0.36 ? shade(muzzle, 0.92) : shade(skinned, 0.9)));
    if (!plain) { K.ball(j, [0.17, 0.022, 0.058], [0.33, 0.028, 0], '#5b1620', null, 8); if (!pony) { K.ball(j, [0.11, 0.014, 0.034], [0.36, 0.046, 0], '#e0708a', null, 7); for (const s of SIDES) K.box(parent, [0.02, 0.05, 0.032], [0.6, -0.084, s * 0.018], '#fffdf0'); } }
    for (const s of SIDES) {
      if (!plain) { K.ball(parent, [0.02, 0.026, 0.014], [0.69, 0.022, s * 0.062], INK, [0, s * -0.7, 0.4], 7); }
      const e = bone(parent, [-0.03, 0.105, s * 0.075]); parts.ears.push(e); e.rotation.x = s * 0.22;
      loft(e, plain ? [[0, 0, 0, 0.045, 0.045], [0.02, 0.19, 0, 0.003, 0.003]] : [[-0.005, -0.02, 0, 0.04, 0.035], [0, 0.07, 0, 0.036, 0.055], [0.012, 0.14, 0, 0.026, 0.042], [0.03, 0.225, 0, 0.003, 0.004]], plain ? 4 : 7, (u, v) => (!plain && abs(v - 0.5) > 0.36 ? shade(skinned, 0.62) : skinned), { crisp: true });
    }
    // Eyes: big, white and a little mad.
    const lidded = !plain && !pony, r = 0.09, pupils = parts.pupils = bone(parent), eyes = parts.eyes = bone(parent, [0.15, 0.075, 0]);
    for (const s of SIDES) {
      const at = [0.15, 0.075, s * 0.098], d = new T.Vector3(0.78, 0.04, s * 0.62).normalize();
      const egg = (g, radii, at, paint, across) => (plain ? K.solid(g, new T.SphereGeometry(1, across, 4), at, paint, null, radii) : K.ball(g, radii, at, paint, null, across));
      egg(eyes, [r, r * 1.04, r], [0, 0, at[2]], '#ffffff', plain ? 6 : 11);
      const p = new T.Vector3(...at).addScaledVector(d, plain ? 0.056 : 0.05); egg(pupils, [0.049, 0.054, 0.049], p.toArray(), '#14100f', plain ? 5 : 9);
      if (plain) { K.box(parent, [0.1, 0.018, 0.02], [0.17, 0.07, s * 0.128], INK, [0, s * -0.2, 0]); continue; }
      const shine = new T.Vector3(...at).addScaledVector(d, 0.084).add(new T.Vector3(0.004, 0.026, 0)); K.ball(pupils, [0.013, 0.013, 0.013], shine.toArray(), '#ffffff', null, 5);
      if (!lidded) continue;
      const lid = bone(parent, at, 'YXZ'); lid.rotation.y = -Math.atan2(d.z, d.x); parts.lids.push(lid);
      K.ball(parent, [r * 0.88, r * 0.9, r * 0.88], at, zebra ? '#d9d6cc' : shade(coat, 0.88), null, 8); // what is under the white when the lid is down
      dome(lid, [r * 1.12, r * 1.14, r * 1.12], [0, 0, 0], zebra ? '#d9d6cc' : shade(coat, 0.8), null, 12); ring(lid, r * 1.1, 0.012, [0, 0, 0], INK, [PI / 2, 0, 0], 10, 3);
    }
    // The forelock falls between the eyes.
    if (plain) lock(parent, [-0.1, 0.12, 0], [0.02, 0.2, 0], [0.16, 0.13, 0], 0.05, mane, 3);
    else for (const [z, long, thick] of pony ? [[0, 0.2, 0.05]] : [[0, 0.27, 0.05], [-0.05, 0.2, 0.04], [0.055, 0.22, 0.04]]) lock(parent, hatted ? [0.05, 0.115, z] : [-0.09, 0.12, z * 0.5], [hatted ? 0.13 : 0.05, hatted ? 0.165 : 0.19, z], [long, 0.125, z * 1.3], thick, z ? shade(mane, 1.12) : mane);
    return parts;
  }

  /** Hats sit on y=0 between the ears. The bone, if any, is what spins. */
  const HATS = {
    none() {},
    bowler(g, n) { K.post(g, 0.215, 0.215, 0.02, [0, 0.015, 0], '#1d1d22', null, n); if (n > 9) ring(g, 0.212, 0.016, [0, 0.022, 0], '#26262c', [PI / 2, 0, 0], 16, 5); dome(g, [0.145, 0.17, 0.14], [0, 0.02, 0], '#1d1d22', null, n); K.post(g, 0.146, 0.148, 0.035, [0, 0.045, 0], '#6b6b75', null, n); },
    cap(g, n) { dome(g, [0.18, 0.11, 0.165], [-0.02, 0.01, 0], '#6f6a58', [0, 0, -0.08], n); K.ball(g, [0.12, 0.018, 0.12], [0.15, 0.012, 0], '#5b5748', [0, 0, -0.18], n); if (n > 9) { K.ball(g, [0.02, 0.014, 0.02], [-0.02, 0.12, 0], '#5b5748', null, 6); for (const z of [-0.07, 0, 0.07]) K.box(g, [0.24, 0.006, 0.006], [-0.02, 0.113 - z * z * 4, z], '#8b8570', [0, 0, -0.05]); } },
    fascinator(g, n) {
      K.ball(g, [0.19, 0.035, 0.17], [0, 0.02, 0.02], '#c4457a', [0.15, 0, 0], n); lock(g, [0, 0.03, 0.04], [-0.1, 0.3, 0.06], [-0.3, 0.38, 0.04], 0.04, '#e88fb4', n > 9 ? 5 : 3); lock(g, [0, 0.03, 0], [0.03, 0.32, -0.02], [-0.12, 0.5, -0.05], 0.035, '#c4457a', n > 9 ? 5 : 3);
      if (n > 9) { for (let i = 0; i < 6; i++) K.ball(g, [0.045, 0.03, 0.045], [0.07 + cos(i * TAU / 6) * 0.045, 0.075, 0.06 + sin(i * TAU / 6) * 0.045], '#f3c5d8', null, 6); K.ball(g, [0.03, 0.03, 0.03], [0.07, 0.095, 0.06], '#fff3a8', null, 6); } else K.ball(g, [0.075, 0.06, 0.075], [0.07, 0.08, 0.05], '#f3c5d8', null, 5);
    },
    bonnet(g, n) { K.ball(g, [0.2, 0.16, 0.19], [-0.05, 0.0, 0], '#cfd8ee', null, n); surf(g, n > 9 ? 2 : 1, n, (u, v) => { const a = (v - 0.5) * 3.9, r = lerp(0.155, 0.24, u); return [0.0 + u * 0.13, -0.01 + cos(a) * r, sin(a) * r]; }, (u, v) => ((v * n) % 2 < 1 ? '#ffffff' : '#e6ecfb'), { both: true, crisp: true }); if (n > 9) for (const s of SIDES) lock(g, [0.04, -0.08, s * 0.19], [0.03, -0.26, s * 0.19], [0.05, -0.4, s * 0.02], 0.025, '#e0567f', 4); },
    party(g, n) { surf(g, 4, n, (u, v) => [cos(v * TAU) * lerp(0.002, 0.14, u) + 0.02 * (1 - u), 0.38 * (1 - u), sin(v * TAU) * lerp(0.002, 0.14, u)], (u, v) => ((u * 4 + v * 4) % 2 < 1 ? '#e8a020' : '#fff6df'), { round: true, crisp: true }); K.ball(g, [0.045, 0.045, 0.045], [0.02, 0.38, 0], '#d3222a', null, n > 9 ? 8 : 5); },
    /** A tall hat that has been sat on, and the beard that goes with it. */
    wizard(g, n) {
      const blue = '#33308c', gold = '#f4c61e'; K.post(g, 0.27, 0.27, 0.02, [0, 0.015, 0], blue, null, n); K.post(g, 0.148, 0.152, 0.045, [0, 0.045, 0], gold, null, n);
      K.limb(g, [0, 0.05, 0], [-0.03, 0.36, 0], 0.145, 0.075, blue, n); K.limb(g, [-0.03, 0.35, 0], [-0.13, 0.58, 0.02], 0.076, 0.012, blue, n);
      for (const [x, y, z] of [[0.09, 0.18, 0.09], [0.1, 0.17, -0.08], [0.02, 0.27, 0.105], [0.05, 0.31, -0.08], [-0.09, 0.2, 0.09], [-0.08, 0.2, -0.1]]) K.box(g, [0.035, 0.035, 0.035], [x, y, z], gold, [0.8, 0.6, 0.8]);
      for (const [x, y, z, r] of [[0.26, -0.42, 0, 0.13], [0.25, -0.55, 0.05, 0.11], [0.25, -0.57, -0.05, 0.11], [0.23, -0.7, 0, 0.09], [0.21, -0.85, 0.01, 0.055]]) K.ball(g, [r * 0.8, r * 1.5, r], [x, y, z], '#f3f1ea', null, 8);
    },
    propeller(g, n) { surf(g, n > 9 ? 4 : 3, 12, (u, v) => { const a = u * PI / 2; return [cos(v * TAU) * sin(a) * 0.16, cos(a) * 0.15, sin(v * TAU) * sin(a) * 0.155]; }, (u, v) => ['#d3222a', '#f4c61e', '#1f4fb4'][Math.floor(v * 6) % 3], { round: true, crisp: true }); K.ball(g, [0.1, 0.014, 0.1], [0.15, 0.01, 0], '#d3222a', [0, 0, -0.1], n > 9 ? 10 : 6); K.post(g, 0.01, 0.01, 0.08, [0, 0.18, 0], '#333333', null, 4); const b = bone(g, [0, 0.21, 0]); for (const s of SIDES) K.ball(b, [0.11, 0.01, 0.035], [s * 0.1, 0, 0], '#1f4fb4', [s * 0.5, 0, 0], n > 9 ? 7 : 5); return b; },
    /** A small round cap, flat on the crown. */
    kippah(g, n) { dome(g, [0.125, 0.06, 0.125], [-0.04, 0.012, 0], '#2f5fb3', [0, 0, 0.12], n); ring(g, 0.122, 0.01, [-0.04, 0.016, 0], '#f6f4ec', [PI / 2, 0.12, 0], 16, 5); },
    /** Hair with a great deal of gel in it, and a band in red and green. */
    cr7(g, n) { const ink = '#17120f'; K.ball(g, [0.17, 0.11, 0.15], [-0.02, 0.06, 0], ink, [0, 0, 0.15], n); for (const z of [-0.08, -0.027, 0.027, 0.08]) lock(g, [0.1, 0.09, z], [0.05, 0.25, z], [-0.14, 0.17, z * 1.1], 0.045, n > 9 && Math.abs(z) < 0.05 ? '#33261f' : ink, 5); K.post(g, 0.162, 0.166, 0.055, [0, 0.02, 0], '#16743a', null, n); surf(g, 1, 8, (u, v) => { const a = (v - 0.5) * PI; return [cos(a) * 0.169, -0.008 + u * 0.056, sin(a) * 0.169]; }, '#d3222a', { both: true }); for (const s of SIDES) K.ball(g, [0.03, 0.03, 0.012], [0, 0.02, s * 0.168], GOLD, null, 7); },
    unclesam(g, n) { const blue = '#1f3f8f'; K.post(g, 0.26, 0.26, 0.02, [0, 0.015, 0], blue, null, n); surf(g, 1, 24, (u, v) => [cos(v * TAU) * 0.15, 0.03 + u * 0.4, sin(v * TAU) * 0.15], (u, v) => (Math.floor(v * 12) % 2 ? '#d3222a' : '#f6f4ec'), { round: true, crisp: true }); K.post(g, 0.152, 0.152, 0.02, [0, 0.43, 0], '#f6f4ec', null, n); K.post(g, 0.158, 0.16, 0.1, [0, 0.08, 0], blue, null, n); for (let i = 0; i < 8; i++) K.ball(g, [0.02, 0.02, 0.02], [cos(i * TAU / 8) * 0.16, 0.08, sin(i * TAU / 8) * 0.16], '#ffffff', null, 5); for (const [y, r] of [[-0.44, 0.09], [-0.55, 0.07], [-0.64, 0.035]]) K.ball(g, [r * 0.8, r * 1.3, r], [0.25, y, 0], '#f3f1ea', null, 8); },
    rabbi(g, n) { const black = '#17171c'; K.post(g, 0.27, 0.27, 0.02, [0, 0.015, 0], black, null, n); K.post(g, 0.125, 0.15, 0.17, [0, 0.1, 0], black, null, n); K.post(g, 0.151, 0.153, 0.035, [0, 0.042, 0], '#3a3a44', null, n); for (const [y, r] of [[-0.42, 0.12], [-0.54, 0.1], [-0.65, 0.06]]) K.ball(g, [r * 0.8, r * 1.3, r], [0.24, y, 0], '#4a3324', null, 8); },
    kufi(g, n) { K.post(g, 0.14, 0.152, 0.13, [0, 0.07, 0], '#f6f4ec', null, n); K.post(g, 0.149, 0.151, 0.025, [0, 0.05, 0], '#c9b98c', null, n); },
    eboshi(g, n) { const black = '#17171c'; K.limb(g, [0, 0, 0], [-0.02, 0.24, 0], 0.145, 0.125, black, n); K.limb(g, [-0.02, 0.23, 0], [-0.07, 0.4, 0], 0.125, 0.06, black, n); K.post(g, 0.15, 0.152, 0.025, [0, 0.04, 0], '#3a3a44', null, n); },
    scholar(g, n) { K.post(g, 0.14, 0.15, 0.1, [0, 0.06, 0], '#26262f', null, n); K.box(g, [0.4, 0.02, 0.4], [0, 0.12, 0], '#17171c', [0, PI / 4, 0]); K.limb(g, [0, 0.135, 0], [0.2, 0.135, 0.06], 0.008, 0.008, '#f4c61e', 4); K.limb(g, [0.2, 0.135, 0.06], [0.22, -0.02, 0.065], 0.012, 0.02, '#f4c61e', 5); },
    priest(g, n) { K.post(g, 0.24, 0.24, 0.02, [0, 0.015, 0], '#1d1d22', null, n); K.post(g, 0.125, 0.135, 0.25, [0, 0.14, 0], '#1d1d22', null, n); K.post(g, 0.138, 0.14, 0.03, [0, 0.045, 0], '#5a3a7a', null, n); },
  };

  /** Everything a quirk straps on. h: the bones and helpers of the horse. */
  const EXTRAS = {
    ghost() {}, plain() {}, zebra() {}, skates() {},
    rocket({ trunk, drape }) {
      const g = K.joint(trunk, [-0.12, 1.72, 0]), red = '#d3222a'; loft(g, [[-0.52, 0, 0, 0.1, 0.1], [-0.5, 0, 0, 0.15, 0.15], [-0.1, 0, 0, 0.175, 0.175], [0.32, 0, 0, 0.165, 0.165], [0.33, 0, 0, 0.165, 0.165], [0.5, 0, 0, 0.11, 0.11], [0.64, 0, 0, 0.01, 0.01]], 14, (u, v, p) => (p.x > 0.325 ? '#f6f4ec' : p.x < -0.45 ? '#5a5a62' : p.x > 0.15 && p.x < 0.3 ? '#ffffff' : red));
      K.post(g, 0.09, 0.15, 0.12, [-0.57, 0, 0], '#3b3b42', [0, 0, -PI / 2], 12); ring(g, 0.055, 0.014, [0.12, 0.09, 0.145], '#c9ccd2', [-0.55, 0, 0], 12, 5); K.ball(g, [0.05, 0.05, 0.02], [0.12, 0.09, 0.14], '#8fd3f0', [-0.55, 0, 0], 8);
      for (let i = 0; i < 4; i++) { const f = K.joint(g); f.rotation.x = PI / 4 + i * PI / 2; surf(f, 1, 1, (u, v) => [lerp(-0.2, -0.5, u) - v * u * 0.16 - v * (1 - u) * 0.22, lerp(0.14, 0.34, v), 0], '#8c1218', { both: true }); }
      for (const x of [-0.42, 0.1]) { drape(x - 0.03, x + 0.03, -PI, PI, 0.022, '#5a4a30', 2, 22); ring(g, 0.18, 0.016, [x + 0.12, 0, 0], '#5a4a30', [0, PI / 2, 0], 16, 5); for (const s of SIDES) K.box(g, [0.05, 0.16, 0.03], [x + 0.12, -0.2, s * 0.09], '#7a6440'); }
    },
    beans({ trunk, drape }) {
      const g = K.joint(trunk, [-0.46, 1.53, 0]); g.rotation.z = 0.1; K.post(g, 0.19, 0.19, 0.42, [0, 0.2, 0], '#c4c9cf', null, 16); for (const y of [0.0, 0.41]) ring(g, 0.19, 0.012, [0, y, 0], '#e4e7ea', [PI / 2, 0, 0], 16, 4);
      K.post(g, 0.17, 0.17, 0.01, [0, 0.415, 0], '#c8561c', null, 14); for (let i = 0; i < 9; i++) K.ball(g, [0.045, 0.032, 0.032], [cos(i * 2.4) * 0.036 * Math.sqrt(i) * 1.15, 0.43 + (i < 3 ? 0.02 : 0), sin(i * 2.4) * 0.042 * Math.sqrt(i)], i % 2 ? '#e2752a' : '#d4631f', [0, i, 0], 6);
      K.post(g, 0.18, 0.18, 0.012, [-0.24, 0.52, 0], '#dfe3e6', [0, 0, 1.1], 14); K.limb(g, [0.05, 0.4, 0.05], [0.17, 0.68, 0.1], 0.012, 0.012, '#e4e7ea', 5);
      picture(g, 256, 64, c => { c.fillStyle = '#1b8f96'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#f4c61e'; c.fillRect(0, 0, 256, 6); c.fillRect(0, 58, 256, 6); write(c, 'BEANS', 64, 32, 112, 46, '#fff'); write(c, 'BEANS', 192, 32, 112, 46, '#fff'); }, [(u, v) => { const a = u * TAU + PI; return [sin(a) * 0.194, 0.05 + v * 0.31, cos(a) * 0.194]; }], { nu: 16 });
      for (const x of [-0.5, -0.38]) drape(x - 0.02, x + 0.02, -PI, PI, 0.012, '#6b4a2a', 1, 20); for (const s of SIDES) K.limb(g, [0.04, 0, s * 0.27], [0, 0.2, s * 0.195], 0.014, 0.014, '#6b4a2a', 5);
    },
    coat({ trunk, look, plain }) {
      const cloth = '#c2a26a', n = plain ? 10 : 18;
      surf(trunk, plain ? 5 : 9, n, (u, v) => { const x = lerp(-0.84, 0.66, u), a = (v - 0.5) * 2, s = Math.sign(a), k = abs(a), p = hide(max(-0.74, x), min(k, 0.62) / 0.62 * 1.75 * s, 0.05); if (k > 0.62) { const d = (k - 0.62) / 0.38; p[1] -= d * 0.52; p[2] = s * (abs(p[2]) + d * (0.05 + 0.02 * sin(u * 25))); } p[0] = x; return p; }, (u, v) => (min(v, 1 - v) < 0.06 ? shade(cloth, 0.8) : cloth), { both: true });
      surf(trunk, 4, 8, (u, v) => { const a = lerp(-1.75, 1.75, v), p = hide(-0.74, a, 0.05); return [-0.84 - sin(u * PI) * 0.02, lerp(p[1], 0.62, u), lerp(p[2], sin(a) * 0.34, u)]; }, shade(cloth, 0.92), { both: true });
      surf(trunk, 1, plain ? 8 : 16, (u, v) => { const a = (v - 0.5) * 5.2; return [0.44 + 0.13 * u + cos(a) * -0.23, 1.5 + u * 0.13 + cos(a) * 0.12, sin(a) * (0.23 + u * 0.09)]; }, shade(cloth, 0.86), { both: true }); // the collar, turned up
      if (!plain) { for (const s of SIDES) { for (const y of [1.32, 1.1, 0.88]) K.ball(trunk, [0.028, 0.028, 0.016], [0.55, y, s * (y > 1.2 ? 0.292 : 0.335)], '#4a3819', null, 7); K.box(trunk, [0.2, 0.05, 0.03], [-0.4, 0.98, s * 0.395], shade(cloth, 0.8)); } }
      // The second pony is trying to look like part of the first.
      const p = K.joint(trunk, [-0.72, 1.5, 0]); p.rotation.set(0, PI, 0); loft(p, [[-0.14, -0.2, 0, 0.15, 0.13], [0, 0.06, 0, 0.13, 0.11], [0.08, 0.2, 0, 0.09, 0.08]], 8, shade(look.coat[0], 0.72)); const f = K.joint(p, [0.05, 0.2, 0]); f.rotation.z = -0.3; f.scale.setScalar(0.72); face(f, { coat: [shade(look.coat[0], 0.72), look.coat[1]] }, null, { pony: true });
    },
    guys({ trunk, neck, barrel, drape, look }) {
      const cloth = look.coat[0], hem = shade(cloth, 0.72), thread = '#3a2a20';
      hole(neck, [0.36, 0.16, 0], [0, 0, 0.42], 0.17, hem); guy(neck, [0.42, 0.2, 0], [0, 0, 0.1], 0.95, GUYS[0]);
      hole(trunk, [-0.05, 1.47, 0], [0, 0, PI / 2], 0.19, hem); K.ball(trunk, [0.15, 0.12, 0.19], [-0.05, 1.49, 0], '#e6e9ee', null, 12); K.box(trunk, [0.02, 0.13, 0.04], [0.095, 1.5, 0], '#b01a22', [0, 0, 0.2]); guy(trunk, [-0.03, 1.8, 0], [0, 0, 0], 1.12, GUYS[1]);
      hole(trunk, [-0.76, 1.36, 0], [0, PI, 0.5], 0.17, hem); guy(trunk, [-0.86, 1.5, 0], [0, PI, 0.1], 1, GUYS[2]);
      // Seams between the three of them, sewn in a hurry, and a patch.
      for (const x of [-0.42, 0.33]) { drape(x - 0.008, x + 0.008, -PI, PI, 0.012, thread, 1, 24); for (let a = -2.8; a < 2.9; a += 0.35) { const p = hide(x - 0.045, a, 0.014), q = hide(x + 0.045, a + 0.05, 0.014); K.limb(barrel, p, q, 0.008, 0.008, thread, 4); } }
      for (const s of SIDES) drape(-0.66, -0.5, s * 1.35, s * 1.9, 0.02, '#7fa3c7', 3, 3, true);
    },
    dreamer({ crown }) { const g = K.joint(crown, [-0.02, 0.04, 0.17]); g.rotation.set(0.9, 0, 0); blossom(g, '#f08bb0', 0.075); const h = K.joint(crown, [0.07, 0.03, 0.12]); h.rotation.set(0.7, 0, -0.3); blossom(h, '#ffffff', 0.05); },
    mummy({ neck, trunk, plain }) {
      const g = K.joint(neck, [0.4, 0.13, 0]); g.rotation.set(0, PI / 2, 0); g.rotation.z = 0.12; const pink = '#e0567f';
      for (const s of SIDES) { loft(g, [[s * 0.02, 0, 0, 0.03, 0.03], [s * 0.1, 0.03, 0.02, 0.085, 0.05], [s * 0.2, 0.04, 0.02, 0.11, 0.055], [s * 0.25, 0.03, 0.01, 0.07, 0.03], [s * 0.26, 0.03, 0.01, 0.005, 0.005]], 8, pink); surf(g, 3, 1, (u, v) => [s * (0.02 + u * 0.13 + v * 0.07), -0.02 - u * 0.28 + v * 0.03 * u, 0.03 + sin(u * 5) * 0.015], shade(pink, 0.85), { both: true }); }
      K.ball(g, [0.05, 0.055, 0.05], [0, 0.01, 0.03], '#a62d54', null, 9); strap(neck, pink, 0.02, plain);
    },
    old({ mug, crown }) {
      for (const [x, y, z, long] of [[0.54, -0.13, 0, 0.3], [0.48, -0.12, 0.035, 0.2], [0.48, -0.12, -0.035, 0.2], [0.6, -0.12, 0.02, 0.17], [0.6, -0.12, -0.02, 0.16]]) lock(mug.jaw, [x - 0.12, y + 0.09, z], [x - 0.14 + long * 0.1, y + 0.09 - long * 0.5, z * 1.4], [x - 0.12 + long * 0.45, y + 0.09 - long, z], 0.05, '#eeeeee');
      const gold = '#b98f2e'; for (const s of SIDES) { const l = K.joint(crown, [0, 0, 0]); l.position.set(0.225, 0.065, s * 0.125); l.rotation.y = s * -0.9 + PI / 2; ring(l, 0.1, 0.009, [0, 0, 0], gold, null, 18, 5); lock(crown, [0.12, 0.19, s * 0.05], [0.16, 0.2, s * 0.12], [0.12, 0.16, s * 0.2], 0.03, '#f4f2ec', 4); K.limb(crown, [0.16, 0.07, s * 0.205], [-0.05, 0.1, s * 0.12], 0.007, 0.007, gold, 4); }
      K.limb(crown, [0.285, 0.09, 0.055], [0.285, 0.09, -0.055], 0.008, 0.008, gold, 4);
    },
    blind({ crown }) { // a sleeping mask, pushed up: it runs better without looking anyway
      const g = K.joint(crown, [0.05, 0.155, 0]); g.rotation.z = -1.15; for (const s of SIDES) K.ball(g, [0.022, 0.062, 0.085], [0.03, 0, s * 0.075], '#6a4bb0', null, 10); for (const s of SIDES) K.box(g, [0.01, 0.01, 0.09], [0.054, 0, s * 0.075], '#e9ddff'); band(crown, 0.05, 0.02, '#4a3190');
    },
    unicorn({ crown }) {
      const g = K.joint(crown, [0.06, 0.13, 0]); g.rotation.set(0.1, 0, -0.08); surf(g, 14, 9, (u, v) => { const r = lerp(0.052, 0.003, u) * (1 + 0.16 * cos(v * TAU * 2 - u * 26)); return [cos(v * TAU) * r, u * 0.52, -sin(v * TAU) * r]; }, (u, v) => ((v * 2 + u * 4.1) % 1 < 0.28 ? '#d3a640' : '#f7e2a0'), { round: true, crisp: true });
      for (const [a, y] of [[0.5, 0.03], [-0.6, 0.035]]) { const b = K.joint(g, [0, y, 0]); b.rotation.set(a, 0, a * 0.4); K.box(b, [0.075, 0.045, 0.2], [0, 0, 0], '#d8d8d0'); K.box(b, [0.2, 0.04, 0.07], [0.0, -0.01, 0], '#c9c9c0'); }
    },
    revenge({ crown }) {
      band(crown, 0.03, 0.045, '#d3222a'); K.ball(crown, [0.035, 0.04, 0.04], [-0.1, 0.06, 0], '#b01a22', null, 7); lock(crown, [-0.1, 0.06, 0], [-0.26, 0.1, 0.06], [-0.42, 0.02, 0.05], 0.035, '#d3222a', 4); lock(crown, [-0.1, 0.05, 0], [-0.24, 0.0, -0.06], [-0.36, -0.12, -0.05], 0.035, '#d3222a', 4);
      for (const s of SIDES) K.limb(crown, [0.25, 0.115, s * 0.05], [0.14, 0.185, s * 0.17], 0.024, 0.016, INK, 6); // eyebrows that mean it
    },
  };
  function blossom(g, paint, r = 0.06, middle = '#fff3a8') { for (let i = 0; i < 5; i++) K.ball(g, [r * 0.62, r * 0.3, r * 0.62], [cos(i * TAU / 5) * r * 0.75, 0, sin(i * TAU / 5) * r * 0.75], paint, null, 6); K.ball(g, [r * 0.42, r * 0.4, r * 0.42], [0, r * 0.18, 0], middle, null, 6); }
  /** A band round the skull at x. */
  function band(g, x, wide, paint) { surf(g, 2, 18, (u, v) => { const a = v * TAU, k = 0.014 * sin(u * PI) + 0.004; return [x + (u - 0.5) * wide * 1.6 - cos(a) * 0.05, -0.025 + cos(a) * (0.165 + k), sin(a) * (0.133 + k)]; }, paint, { round: true }); }
  /** A ring of cloth round the bottom of the neck; the neck bone is at 0,0. */
  function strap(neck, paint, thick, plain, tall = thick * 1.3) { surf(neck, plain ? 8 : 16, plain ? 3 : 6, (u, v) => { const t = u * TAU, r = v * TAU, far = 0.248 + cos(r) * thick, up = -sin(r) * tall; return [0.125 + cos(t) * far * 0.95 + up * 0.32, 0.225 - cos(t) * far * 0.32 + up * 0.95, -sin(t) * (0.168 + cos(r) * thick)]; }, paint, { round: true }); }

  const NOTHING = {};
  function make(look) {
    const plain = Boolean(look.simple), { quirk } = look, zebra = quirk === 'zebra', ghost = quirk === 'ghost', coat = ghost ? ['#dfe9f5', '#b8c8de'] : zebra ? ['#f2f0ea', '#1c1c1c'] : look.coat, [main, mane] = coat, kind = { ...look, coat }, { h: seed, socks, dark } = marks(look), later = (seed % 1000) / 37;
    const group = new T.Group(), top = new T.Group(); top.scale.setScalar(look.size || 1); group.userData.keep = true; group.add(top);
    const stripe = (x, v = 0) => ((((x + abs(v - 0.5) * 0.16) * 6.2) % 1 + 1) % 1 < 0.42 ? '#1c1c1c' : '#f2f0ea'), low = shade(main, 0.74), sag = quirk === 'old' ? 0.09 : 0;
    const ground = bone(top), spin = bone(ground, [0, 1.05, 0]), trunk = bone(spin, [0, -1.05, 0]), barrel = bone(trunk), neck = bone(trunk, [0.46, 1.28, 0], 'YZX'), head = bone(neck, [0.34, 0.7, 0], 'YZX');
    // Trunk
    const steps = plain ? 8 : zebra ? 34 : 20, ends = u => (u === 0 ? -0.8 : u === 1 ? 0.79 : lerp(-0.785, 0.775, ease(u) * 0.35 + u * 0.65));
    surf(barrel, steps, plain ? 7 : 14, (u, v) => hide(ends(u), v * TAU, 0, sag), (u, v) => (zebra ? (abs(v - 0.5) < 0.12 ? '#f2f0ea' : stripe(ends(u), v)) : abs(v - 0.5) < 0.17 ? low : main), { round: true, crisp: zebra });
    // Neck; its rings are given standing, so take the bones' own places off again by building in the trunk
    loft(trunk, plain ? few(NECK, [0, 2, 4, 6]) : zebra ? NECK.flatMap((r, i) => (i ? [1, 2, 3].map(k => r.map((n, q) => lerp(NECK[i - 1][q], n, k / 3))) : [r])) : NECK, plain ? 6 : 12, (u, v, p) => (zebra ? stripe(p.y * 0.95, 0.5) : main), { chain: [trunk, neck, head], crisp: zebra });
    // Legs: 0 and 1 in front, 2 and 3 behind; even ones at -z.
    const legs = quirk === 'guys' ? GUYS.flatMap((man, m) => SIDES.map((side, i) => { // six of them, in trousers and shoes
      const { x, trousers, shorts, skin: bare, shoe } = man, z = side * 0.15, hip = bone(trunk, [x, 1.05, z], 'ZXY'), knee = bone(hip, [0.015, -0.53, 0]), hoof = bone(knee, [-0.015, -0.4, 0]);
      const rings = [[x, 1.3, z, 0.1, 0.09, 0], [x, 1.05, z, 0.125, 0.115, 0], [x + 0.01, 0.8, z, 0.108, 0.1, 0], [x + 0.015, 0.6, z, 0.092, 0.086, 0.2], [x + 0.015, 0.48, z, 0.088, 0.082, 0.8], [x + 0.005, 0.3, z, 0.082, 0.076, 1], [x, 0.12, z, 0.082, 0.076, 1.1], [x, 0.1, z, 0.002, 0.002, 1.1]];
      if (shorts) for (const [k, thick] of [[3, 0.066], [4, 0.066], [5, 0.06], [6, 0.05]]) rings[k][3] = rings[k][4] = thick;
      loft(trunk, rings, plain ? 5 : 10, (u, v, p) => (!shorts || p.y > 0.66 ? trousers : p.y < 0.36 ? '#ffffff' : bare), { chain: [hip, knee, hoof], crisp: true });
      const g = K.joint(hoof, [-x, -0.12, -z]); K.ball(g, [0.15, 0.062, 0.072], [x + 0.055, 0.062, z], shoe, null, 11); K.box(g, [0.27, 0.028, 0.125], [x + 0.055, 0.014, z], '#e9e9e4'); K.ball(g, [0.06, 0.05, 0.06], [x - 0.02, 0.1, z], shoe, null, 8);
      return { hip, knee, hoof, front: Boolean(man.front), hangs: m === 1, off: man.off[i], side };
    })) : [0, 1, 2, 3].map(i => {
      const front = i < 2, L = front ? LEG.front : LEG.hind, z = L.z * SIDES[i % 2], hip = bone(trunk, [L.x, 1.05, z], 'ZXY'), knee = bone(hip, [L.knee[0] - L.x, L.knee[1] - 1.05, 0]), hoof = bone(knee, [L.ankle[0] - L.knee[0], L.ankle[1] - L.knee[1], 0]);
      const rings = L.rings.map(([x, y, a, b, k]) => [x, y, z, a, b, k]), sock = socks[i] ? 0.36 : 0, tint = (u, v, p) => (zebra ? stripe(p.y * 1.25, 0.5) : p.y < sock ? '#f7f3ea' : dark && p.y < 0.5 ? shade(mane, 0.9) : main);
      loft(trunk, plain ? few(rings, [0, 2, 4, 6, 9]) : zebra ? rings.flatMap((r, q) => (q ? [r.map((n, w) => (n + rings[q - 1][w]) / 2), r] : [r])) : rings, plain ? 4 : 9, tint, { chain: [hip, knee, hoof], crisp: !plain });
      const g = K.joint(hoof, [-L.ankle[0], -L.ankle[1], -z]), hx = L.rings[9][0]; loft(g, plain ? [[hx, 0.1, z, 0.052, 0.05], [hx + 0.025, 0, z, 0.08, 0.07]] : [[hx - 0.002, 0.105, z, 0.05, 0.048], [hx, 0.095, z, 0.06, 0.056], [hx + 0.022, 0.01, z, 0.084, 0.074], [hx + 0.022, 0, z, 0.078, 0.069], [hx + 0.022, 0, z, 0.002, 0.002]], plain ? 5 : 8, '#1f1815');
      if (!plain) lock(g, [hx - 0.06, 0.17, z], [hx - 0.095, 0.11, z], [hx - 0.09, 0.05, z], 0.03, socks[i] ? '#f7f3ea' : zebra ? '#1c1c1c' : dark ? mane : shade(main, 0.75), 5);
      if (quirk === 'skates') { K.box(g, [0.24, 0.025, 0.12], [hx + 0.02, -0.015, z], '#e8e4da'); K.ball(g, [0.045, 0.04, 0.05], [hx + 0.13, -0.01, z], '#d3222a', null, 7); for (const x of [-0.06, 0.1]) { K.box(g, [0.03, 0.04, 0.08], [hx + x, -0.04, z], '#9aa0a8'); for (const s of SIDES) K.post(g, 0.045, 0.045, 0.035, [hx + x, -0.055, z + s * 0.055], '#d3222a', [PI / 2, 0, 0], 10); } surf(g, 1, 9, (u, v) => [hx + 0.01 + cos(v * TAU) * 0.075, 0.03 + u * 0.035, z - sin(v * TAU) * 0.07], '#f4c61e', { round: true }); }
      return { hip, knee, hoof, front, off: [0.6, 0, 2.6, 2][i], side: SIDES[i % 2] };
    });
    // Head
    const mug = K.joint(head); mug.rotation.z = -0.6; mug.scale.setScalar(1.14); const parts = face(mug, kind, (x, v) => stripe(x, v), { plain }); parts.jawRest = 0; mug.jaw = parts.jaw;
    // Mane: a ridge down the neck, and locks falling off it to both sides.
    const crest = k => { const q = k * (NECK.length - 1), i = min(NECK.length - 2, Math.floor(q)), a = NECK[i], b = NECK[i + 1], w = q - i, x = lerp(a[0], b[0], w), y = lerp(a[1], b[1], w), big = lerp(a[3], b[3], w); return [x - big * 0.92 - 0.46, y + big * 0.36 - 1.28]; };
    const ridge = [0.2, 0.36, 0.52, 0.68, 0.84, 1].map((k, i) => { const [x, y] = crest(k); return [x + 0.01, y, 0, i === 0 ? 0.03 : 0.065, 0.04]; }); loft(neck, plain ? few(ridge, [0, 2, 5]) : ridge, plain ? 4 : 6, mane);
    for (let i = 0, n = plain ? 3 : 9; i < n; i++) { const [x, y] = crest(lerp(0.26, 0.98, i / (n - 1))), s = i % 2 ? 1 : -1, big = plain ? 0.08 : 0.075; lock(neck, [x + 0.05, y + 0.0, s * -0.01], [x - 0.05, y + 0.1, s * 0.17], [x + 0.02 - (i % 3) * 0.03, y - 0.27 - (i % 2) * 0.05, s * (0.16 + (1 - i / n) * 0.05)], big, zebra && i % 4 > 1 ? '#f2f0ea' : i % 3 ? mane : shade(mane, 1.15), plain ? 3 : 5); }
    // Tail
    const t1 = bone(trunk, [-0.765, 1.39, 0]), t2 = bone(t1, [-0.165, -0.19, 0]), t3 = bone(t2, [-0.05, -0.3, 0]), hair = [[-0.7, 1.4, 0, 0.045, 0.04, 0], [-0.83, 1.415, 0, 0.055, 0.05, 0.2], [-0.92, 1.29, 0, 0.075, 0.07, 0.8], [-0.965, 1.09, 0, 0.095, 0.085, 1.4], [-0.98, 0.87, 0, 0.092, 0.08, 2], [-0.985, 0.68, 0, 0.06, 0.05, 2], [-1.02, 0.52, 0, 0.004, 0.004, 2]];
    loft(trunk, plain ? few(hair, [0, 2, 4, 6]) : hair, plain ? 4 : 8, zebra ? (u, v, p) => (p.y > 0.95 ? stripe(p.y * 1.4, 0.5) : mane) : mane, { chain: [t1, t2, t3], crisp: zebra });
    if (!plain) for (const [x, z, y] of [[-0.05, 0.05, 0.6], [0.06, -0.05, 0.56], [-0.08, -0.03, 0.66]]) loft(trunk, [[-0.93, 1.2, z * 0.4, 0.03, 0.03, 1], [-0.965 + x, 1.0, z, 0.05, 0.04, 1.6], [-0.985 + x, 0.8, z * 1.4, 0.04, 0.035, 2], [-1.03 + x, y, z * 1.6, 0.003, 0.003, 2]], 5, shade(mane, 1.14), { chain: [t1, t2, t3] });

    // Tack. It lies a little off the skin, so off a coat if there is one.
    const over = quirk === 'coat' ? 0.055 : 0, drape = (x0, x1, a0, a1, off, paint, nu, nv, both = false) => surf(barrel, nu, nv, (u, v) => { const a = lerp(a0, a1, v); return hide(lerp(x0, x1, u), a, over + (typeof off === 'function' ? off(u, v) : off), sag); }, paint, { both });
    if (look.cloth) {
      const { back, ink } = look.cloth, edge = (u, v) => (min(u, 1 - u) < 0.01 || min(v, 1 - v) < 0.01 ? shade(back, back === '#1b1b1b' ? 1.9 : 0.72) : back); drape(-0.37, 0.27, -1.85, 1.85, (u, v) => 0.018 + 0.012 * max(0, abs(v - 0.5) * 2 - 0.6) * (1 + sin(u * 14)), edge, plain ? 2 : 8, plain ? 8 : 18, !plain);
      picture(barrel, 64, 64, g => { if (!ghost) { g.fillStyle = back; g.fillRect(0, 0, 64, 64); } write(g, look.number ?? '', 32, 33, 60, 66, ink, 66); }, SIDES.map(s => (u, v) => hide(-0.13 + s * (u - 0.5) * 0.4, s * lerp(1.68, 0.8, v), over + 0.03, sag)), { nu: plain ? 1 : 4, nv: plain ? 2 : 6 });
      if (quirk !== 'rocket' && quirk !== 'guys' && !plain) {
        const leather = '#5b3418'; drape(-0.18, 0.22, -0.78, 0.78, (u, v) => { const k = 1 - (abs(v - 0.5) * 2) ** 4; return 0.022 + k * (0.035 + 0.075 * (abs(u - 0.5) * 2) ** 2.5); }, (u, v) => (u < 0.08 || u > 0.92 ? shade(leather, 0.7) : leather), 8, 10, true);
        if (!over) drape(0.12, 0.19, 1.8, TAU - 1.8, 0.012, '#3a2a1c', 1, 12, true);
        for (const s of SIDES) { const p = hide(0.14, s * 0.75, over + 0.04, sag), q = hide(0.17, s * 1.5, over + 0.05, sag); K.limb(barrel, p, [q[0], q[1] + 0.05, q[2]], 0.012, 0.012, '#3a2a1c', 4); ring(barrel, 0.045, 0.009, [q[0], q[1], q[2] + s * 0.012], '#c9ccd2', null, 9, 3); }
      }
    }
    if (!plain && look.cloth) { // a bridle: a noseband, a cheek strap and reins in the colour of the cloth
      const strapping = '#2a1c14'; surf(mug, 1, 12, (u, v) => [0.44 + u * 0.028, -0.012 + cos(v * TAU) * 0.106, sin(v * TAU) * 0.094], strapping, { round: true }); for (const s of SIDES) { K.limb(mug, [0.45, 0.0, s * 0.092], [-0.02, 0.1, s * 0.125], 0.009, 0.009, strapping, 4); ring(mug, 0.024, 0.007, [0.455, -0.035, s * 0.095], GOLD, null, 8, 3); }
    }
    const crown = K.joint(mug), tools = { trunk, barrel, neck, head, crown, mug, drape, look: kind, plain }; if (EXTRAS[quirk] && (!plain || quirk === 'coat')) EXTRAS[quirk](tools);
    let whirl = null, scarf = null; if (look.hat && HATS[look.hat]) { const g = K.joint(head, [0.05, 0.155, 0]); g.rotation.z = -0.22; g.scale.setScalar(1.12); whirl = HATS[look.hat](g, plain ? 7 : 14) || null; }
    if (look.collar) { strap(neck, '#1d1d22', 0.03, plain, 0.08); const g = K.joint(neck, [0.02, 0.06, 0]); strap(g, '#ffffff', 0.032, plain, 0.03); }
    const wrap = (g, paint) => { strap(g, paint, 0.045, plain, 0.075); if (!plain) { surf(g, 4, 2, (u, v) => [0.4 - u * 0.005 + sin(v * PI) * 0.02, 0.14 - u * 0.32, 0.05 + (v - 0.5) * 0.12 + u * 0.03], (u, v) => (u > 0.8 ? shade(paint, 1.35) : paint), { both: true }); K.ball(g, [0.055, 0.06, 0.06], [0.395, 0.14, 0.05], shade(paint, 0.85), null, 7); } };
    if (look.scarf) { scarf = bone(neck); wrap(scarf, look.scarf); }
    let board = null;
    if (look.sign) {
      board = bone(trunk, [1.17, 1.2, 0.33]); K.box(board, [0.035, 1.85, 0.035], [0, 0.4, 0], '#b98a55'); K.box(board, [0.025, 0.66, 1.3], [0.03, 1.5, 0], '#c79f6b');
      picture(board, 256, 128, (g, w, high) => { g.fillStyle = '#fffdf2'; g.fillRect(0, 0, w, high); g.strokeStyle = look.cloth?.back || (look.scarf ? look.scarf : '#d3222a'); g.lineWidth = 8; g.strokeRect(5, 5, w - 10, high - 10); write(g, look.sign, w / 2, high / 2, w - 34, high - 30, '#17171c'); }, [flat([0.047, 1.18, 0.64], [0, 0, -1.28], [0, 0.64, 0]), flat([0.012, 1.18, -0.64], [0, 0, 1.28], [0, 0.64, 0])]);
    }
    skin(top, ghost);
    if (ghost) top.traverse(o => { if (o.material?.map) { o.material.transparent = true; o.material.opacity = 0.75; o.renderOrder = 3; } });

    /** Things for now and then. They hang on a bone and are made the first time they are wanted. */
    const kept = {}, extra = (name, want, parent, build) => { if (!kept[name]) { if (!want) return null; const g = kept[name] = new T.Group(); build(g); parent.add(g); } kept[name].visible = Boolean(want); return want ? kept[name] : null; };
    const show = (b, on) => b.scale.setScalar(on ? 1 : HIDDEN);

    function pose(o = NOTHING) {
      const t = o.t ?? performance.now() / 1000, own = t + later, g = o.gallop || 0, ph = o.phase || 0, tuck = o.tuck || 0, joy = clamp(o.joy || 0), up = ease(joy) * 0.92, still = max(0, 1 - g * 4) * (o.stiff ? 0 : 1), bow = o.bow || 0, fling = o.fling || 0, wild = joy * (1 - fling), dead = o.eyes === 'dead', holding = o.phone || (board ? 1 : 0), idle = still * (1 - joy);
      ground.scale.set(1 + (o.squash || 0) * 0.35, max(0.02, 1 - (o.squash || 0)), 1 + (o.squash || 0) * 0.35); spin.rotation.z = -(o.turn || 0);
      // Legs, and how high the trunk must be for the lowest hoof to touch the grass
      let lowest = 9; const tilt = o.upright ? up : 0, rest = ease(clamp(sin(own * 0.31) * 4 - 2)) * idle, which = sin(own * 0.155) > 0 ? 2 : 3;
      for (let i = 0; i < legs.length; i++) {
        const l = legs[i], f = l.front, w = ph + l.off; let a = g * 0.85 * sin(w), b = a - g * 1.15 * max(0, cos(w)), c = -0.5 * g * max(0, cos(w)), out = 0;
        if (!f) { a += g * 0.1; if (i === which) { a += rest * 0.16; b += rest * -0.2; c -= rest * 0.7; } }
        if (tuck) { a += ((f ? 1.15 : -0.9) - a) * tuck; b += ((f ? 0.15 : -1.65) - b) * tuck; c += (-0.45 - c) * tuck; }
        if (o.stiff) { a = (f ? 0.22 : -0.22) + (l.off % 1) * 0.1; b = a; c = 0; }
        if (up) { if (f) { const k = min(1, joy * 1.3); a = lerp(a, 0.75 + 0.45 * sin(t * 8 + l.off * 5 + later), k); b = lerp(b, a - 1.25 + 0.35 * sin(t * 8 + l.off * 5 + 1 + later), k); c = lerp(c, -0.4, k); } else { a -= up * 0.95; b -= up * 0.95; } }
        else if (f && !g && !tuck && idle > 0.9) { const paw = max(0, sin(own * 0.9 + i * 3) - 0.94) * 16; a += paw * 0.4; b -= paw * 0.35; } // scrapes the ground a little
        if (f && fling) { a = lerp(a, -0.55, fling); b = lerp(b, -0.55, fling); c *= 1 - fling; out = 1.1 * fling; } // both down and out to the sides
        if (f && l.side > 0 && holding && !o.stiff) { a = 1.2 - up; b = 2.55 - up; c = 0.25; out = 0.22; }
        l.hip.rotation.set(-l.side * (out + (f ? 0 : up * 0.12 + fling * 0.2)), 0, a); l.knee.rotation.z = b - a; l.hoof.rotation.z = c; if (!(f && (l.side > 0 && holding || up)) && !(l.hangs && up)) lowest = min(lowest, 0.91 - (f ? 0.53 : 0.52) * cos(a + tilt) - 0.38 * cos(b + tilt));
      }
      const nod = g * sin(ph + 0.8) * 0.09, pitch = up + tuck * 0.14 - g * sin(ph) * 0.05, shy = (quirk === 'skates' ? 0.1 : 0) + (1 - tuck) * (o.stiff ? 0 : g * abs(sin(ph)) * 0.09 - lowest) + wild * abs(sin(t * 7 + later)) * 0.16;
      trunk.rotation.z = pitch; const hx = -0.5, hy = 1.05; trunk.position.set((hx - (hx * cos(pitch) - hy * sin(pitch))) * (up ? 1 : 0.3) - up * 0.1, -1.05 + (up ? hy - (hx * sin(pitch) + hy * cos(pitch)) : 0) + shy, 0); trunk.rotation.x = wild * sin(t * 3.5 + later) * 0.06 + (quirk === 'skates' && g ? sin(ph * 0.5) * 0.05 : 0);
      const breath = 1 + (0.012 + g * 0.012) * sin(own * (1.9 + g * 5)); barrel.scale.set(1, 1 + (breath - 1) * 0.5, breath);
      // Neck and head
      const turn = (o.look || 0) + idle * (sin(own * 0.37) * 0.12 + sin(own * 0.83) * 0.05) * (o.look === undefined ? 1 : 0.2), reach = g * 0.28 * (1 - joy);
      const na = -bow * 1.28 - nod - reach - up * 0.42 + idle * sin(own * 0.95) * 0.018 + tuck * 0.05, ha = bow * 0.12 + reach * 0.75 - up * 0.35 + nod * 0.4 + joy * sin(t * 9 + later) * 0.08 + (dead ? 0.15 : 0);
      neck.rotation.set(0, turn * 0.45, na); head.rotation.set(quirk === 'dreamer' ? 0.14 : 0, turn * 0.55, ha);
      const mouth = o.mouth || (dead && !plain); parts.jaw.rotation.z = mouth ? -0.34 - (dead ? 0 : 0.08 * sin(t * 14)) : idle * -0.035 * max(0, sin(own * 5)) * (sin(own * 0.4) > 0.3 ? 1 : 0);
      parts.ears.forEach((e, i) => { const flick = max(0, sin(own * 1.3 + i * 2.1) - 0.9) * 9; e.rotation.z = 0.12 + g * 0.75 + bow * 0.25 + (dead ? 0.7 : 0) + (o.stiff ? 0 : flick * 0.35 * sin(own * 30)); });
      // Eyes. 0 is open, 1 is shut.
      const want = o.eyes || (quirk === 'blind' ? 'shut' : 'open'), wink = (own % 4.3) < 0.14 || (own % 11.9) < 0.12, shut = want === 'shut' ? 1 : want === 'dead' ? 0 : wink ? 1 : quirk === 'dreamer' ? 0.78 : quirk === 'old' ? 0.5 : 0;
      show(parts.pupils, want !== 'dead' && !(plain && shut === 1) && shut < 0.95); show(parts.eyes, shut < 1); for (const l of parts.lids) l.rotation.z = lerp(1.5, -0.08, shut);
      extra('cross', dead, mug, g3 => { for (const s of SIDES) { const x = K.joint(g3, [0.15, 0.075, s * 0.098]); x.rotation.y = -Math.atan2(s * 0.62, 0.78); for (const q of SIDES) K.box(x, [0.03, 0.15, 0.024], [0.082, 0, 0], INK, [q * PI / 4, 0, 0]); } K.fuse(g3); });
      // Tail: hangs, or streams out behind
      const wag = o.stiff ? 0 : 1, sweep = sin(own * (1.7 + g * 6 + joy * 7)) * (0.2 + max(0, sin(own * 0.6)) * 0.35 + joy * 0.4) * wag, flow = max(g, tuck * 0.8);
      t1.rotation.set(sweep * 0.6, 0, -flow * 0.85 - joy * 0.3 - pitch * 0.4 * (up ? 1 : 0)); t2.rotation.set(sweep * 0.7, 0, -flow * 0.4 + g * sin(ph - 1) * 0.14); t3.rotation.set(sweep * 0.8, 0, flow * 0.25 + g * sin(ph - 2) * 0.22 + (o.stiff ? 0.1 : 0));
      if (whirl) whirl.rotation.y = t * (6 + joy * 14); if (board) { board.rotation.z = -pitch + sin(t * 4 + later) * 0.03; board.rotation.x = sin(t * (2 + joy * 6) + later) * (0.03 + joy * 0.13); }
      if (scarf) show(scarf, !o.black); extra('black', o.black, neck, g3 => { wrap(g3, '#15151a'); K.fuse(g3); });
      const fire = extra('flame', o.flame, trunk, g3 => { g3.position.set(-0.76, 1.72, 0); for (const [r, long, c] of [[0.095, 0.95, '#e8551e'], [0.115, 0.66, '#f4a01e'], [0.13, 0.36, '#fff0a8']]) loft(g3, [[0.02, 0, 0, r * 0.7, r * 0.7], [-long * 0.25, 0, 0, r * 1.15, r * 1.15], [-long * 0.6, 0, 0, r * 0.7, r * 0.7], [-long, 0, 0, 0.004, 0.004]], 8, '#ffffff').material = K.glow(c); K.fuse(g3); }); if (fire) fire.scale.set(1.1 + sin(t * 60) * 0.25 + sin(t * 37) * 0.15, 1 + sin(t * 47) * 0.12, 1 + sin(t * 53) * 0.12);
      for (let k = 0; k < 2; k++) { const d = extra(`tear${k}`, o.tears, mug, g3 => { for (const s of SIDES) loft(g3, [[0.23, 0.05, s * 0.16, 0.003, 0.003], [0.23, 0.015, s * 0.16, 0.018, 0.018], [0.23, -0.01, s * 0.16, 0.024, 0.024], [0.23, -0.03, s * 0.16, 0.003, 0.003]], 6, '#5aaaf0'); K.fuse(g3); }); if (d) { const f = (own * 0.9 + k * 0.5) % 1, a = na + ha - 0.6 + pitch; d.position.set(-sin(a) * f * 0.5, -cos(a) * f * 0.5, 0); } }
      extra('veil', o.veil, head, g3 => { surf(g3, 5, 14, (u, v) => { const a = v * TAU, r = lerp(0.12, 0.3, Math.sqrt(u)); return [0.13 + cos(a) * r * (1 + u * 0.55) + u * 0.12, 0.19 - u * 0.62 + (u === 1 ? 0.02 * cos(v * TAU * 7) : 0), -sin(a) * r * 0.85]; }, '#ffffff', { round: true }).material = veilCloth; g3.children[0].renderOrder = 4; K.ball(g3, [0.2, 0.03, 0.17], [0.09, 0.19, 0], '#15151a', [0, 0, -0.15], 12); K.ball(g3, [0.05, 0.05, 0.05], [0.12, 0.22, 0.1], '#2b2b33', null, 7); K.fuse(g3); });
      const flier = extra('butterfly', o.butterfly, trunk, g3 => { for (const s of SIDES) { const w = K.joint(g3); K.ball(w, [0.075, 0.006, 0.1], [0.06, 0, s * 0.1], '#8a52c9', [0, s * -0.5, 0], 9); K.ball(w, [0.055, 0.006, 0.07], [-0.055, 0, s * 0.075], '#8a52c9', [0, s * 0.5, 0], 8); K.ball(w, [0.035, 0.01, 0.045], [0.065, 0, s * 0.11], '#d3a8f5', [0, s * -0.5, 0], 7); K.ball(w, [0.07, 0.012, 0.012], [0.02, 0, 0], INK, null, 5); K.fuse(w); } });
      if (flier) { flier.position.set(1.62 + sin(t * 1.7) * 0.12, 2.05 + sin(t * 5) * 0.14, sin(t * 2.3) * 0.2); flier.rotation.set(0, sin(t * 1.3) * 0.6 + PI, 0.4); flier.children.forEach((w, i) => { w.rotation.x = SIDES[i] * -(0.2 + abs(sin(t * 14)) * 1.1); }); }
      extra('phone', o.phone, trunk, g3 => { g3.position.set(1.36, 1.32, 0.12); g3.rotation.z = 0.35; K.box(g3, [0.03, 0.34, 0.18], [0, 0, 0], '#17171c'); K.solid(g3, new T.BoxGeometry(0.006, 0.28, 0.15), [-0.017, 0, 0], K.glow('#8fd3f0')); K.ball(g3, [0.01, 0.02, 0.02], [0.016, 0.12, 0.05], '#5a5a66', null, 6); K.fuse(g3); });
    }
    pose({ t: 0 }); return { group, pose };
  }

  // ---------- things ----------
  const number = (g, text, w, h, { back, ink }) => { g.fillStyle = back; g.fillRect(0, 0, w, h); g.strokeStyle = shade(back, back === '#1b1b1b' ? 2 : 0.7); g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); write(g, text, w / 2, h / 2 + 2, w - 12, h - 10, ink); };
  /** A flat shape pushed out along z: points go anticlockwise. */
  function slab(parent, points, deep, at, paint, turn) { const s = new T.Shape(points.map(p => new T.Vector2(...p))); return K.solid(parent, new T.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2), at, paint, turn); }
  /** The sign of the faith over the name, on both faces of a stone whose front is at x = deep: from z = half to -half, and from low up to high. */
  function engrave(g, { deep, half, low, high }, back, name, kind, ink = '#40464d') {
    const w = 256, h = Math.round(w * (high - low) / (half * 2));
    picture(g, w, h, c => { c.fillStyle = back; c.fillRect(0, 0, w, h); const r = Math.min(w * 0.3, h * 0.27); root.Draw.symbol(c, kind, w / 2, h * 0.06 + r, r, ink); write(c, name, w / 2, h * 0.8, w - 16, h * 0.34, '#40464d', 58); },
      [flat([deep, low, half], [0, 0, -2 * half], [0, high - low, 0]), flat([-deep, low, -half], [0, 0, 2 * half], [0, high - low, 0])]);
  }
  /** A flat stone: points [z, y] of its outline, with a darker, larger one behind. */
  function standing(g, points, hex, dark, deep = 0.2) { const turn = [0, PI / 2, 0]; slab(g, points, deep, [0, 0.08, 0], hex, turn); slab(g, points.map(([x, y]) => [x * 1.09, y * 1.03]), deep * 0.6, [0, 0.08, 0], dark, turn); K.box(g, [0.42, 0.14, 1.3], [0, 0.07, 0], dark); }
  const rounded = (w, y) => { const out = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * PI; out.push([cos(a) * w, y + sin(a) * w]); } return [...out, [-w, 0], [w, 0]]; };
  const STONES = {
    christian(g, name) { const grey = '#a3aab1'; standing(g, rounded(0.52, 0.8), grey, '#7f858c'); K.box(g, [0.14, 0.75, 0.14], [0, 1.68, 0], grey); K.box(g, [0.14, 0.14, 0.5], [0, 1.8, 0], grey); engrave(g, { deep: 0.103, half: 0.42, low: 0.3, high: 1.12 }, grey, name, 'cross'); },
    jewish(g, name) { const sand = '#c4bca9'; standing(g, rounded(0.54, 1), sand, '#9a9382'); engrave(g, { deep: 0.103, half: 0.43, low: 0.3, high: 1.36 }, sand, name, 'star'); [[-0.2, 1.57, 1], [0.02, 1.63, 1.2], [0.22, 1.56, 0.9], [0.1, 1.72, 0.7]].forEach(([z, y, k], i) => K.ball(g, [0.08 * k, 0.05 * k, 0.07 * k], [0, y, z], ['#8b9198', '#a89c88', '#6f757c'][i % 3], null, 7)); },
    muslim(g, name) { const pale = '#dfe3df'; standing(g, [[0.46, 0], [0.46, 1.1], [0.36, 1.35], [0.17, 1.5], [0.08, 1.6], [0, 1.85], [-0.08, 1.6], [-0.17, 1.5], [-0.36, 1.35], [-0.46, 1.1], [-0.46, 0]], pale, '#aeb5ae'); engrave(g, { deep: 0.103, half: 0.35, low: 0.3, high: 1.32 }, pale, name, 'crescent', '#2f6b4a'); },
    buddhist(g, name) { const s = '#b6b2a6', d = '#938f83'; K.box(g, [0.95, 0.2, 1.2], [0, 0.1, 0], d); K.box(g, [0.7, 0.75, 0.94], [0, 0.57, 0], s); K.box(g, [0.82, 0.1, 1.06], [0, 0.98, 0], d); K.ball(g, [0.33, 0.36, 0.4], [0, 1.1, 0], s, null, 14); K.box(g, [0.24, 0.12, 0.28], [0, 1.5, 0], d); for (let i = 0; i < 4; i++) K.post(g, 0.11 - i * 0.024, 0.13 - i * 0.024, 0.07, [0, 1.61 + i * 0.09, 0], s, null, 12); K.ball(g, [0.04, 0.07, 0.04], [0, 1.98, 0], GOLD, null, 7); engrave(g, { deep: 0.354, half: 0.42, low: 0.22, high: 0.92 }, s, name, 'wheel', '#7a3a14'); },
    shinto(g, name) { const s = '#b9bec2', d = '#90969b', red = '#c8402c'; K.box(g, [0.95, 0.16, 1.1], [0, 0.08, 0], d); K.box(g, [0.72, 0.16, 0.84], [0, 0.24, 0], s); K.box(g, [0.44, 1.2, 0.6], [0, 0.9, 0], s); K.solid(g, new T.ConeGeometry(0.37, 0.3, 4).rotateY(PI / 4), [0, 1.65, 0], s, null, [0.84, 1, 1.15]); engrave(g, { deep: 0.224, half: 0.28, low: 0.36, high: 1.44 }, s, name, 'torii', red); },
  };
  /** Nobody is under it. */
  function plaque(g, name) { const blue = '#1f4fb4'; K.post(g, 0.05, 0.05, 0.7, [0, 0.35, 0], '#6a7077'); K.box(g, [0.1, 0.92, 1.16], [0, 1.1, 0], blue); engrave(g, { deep: 0.054, half: 0.53, low: 0.69, high: 1.51 }, '#f6f8fc', name, 'flask', blue); }
  const PROPS = {
    piano(g) {
      const black = '#17171c', soft = '#2b2b33'; K.box(g, [2.1, 1.25, 0.6], [0, 0.85, -0.15], black); K.box(g, [2.2, 0.06, 0.7], [0, 1.5, -0.15], soft); K.box(g, [2.2, 0.12, 0.52], [0, 0.78, 0.36], soft); K.box(g, [1.96, 0.05, 0.36], [0, 0.86, 0.42], '#fffdf4');
      for (let i = 1; i < 28; i++) K.box(g, [0.006, 0.052, 0.36], [-0.98 + i * 0.07, 0.862, 0.42], '#8d8a80'); for (let i = 1; i < 28; i++) if (![0, 3].includes(i % 7)) K.box(g, [0.04, 0.05, 0.21], [-0.98 + i * 0.07, 0.905, 0.345], '#111111');
      for (const x of [-1.03, 1.03]) { K.box(g, [0.1, 0.24, 0.5], [x, 0.87, 0.38], black); K.post(g, 0.07, 0.045, 0.72, [x * 0.97, 0.36, 0.5], black); K.box(g, [0.14, 0.22, 0.7], [x * 0.95, 0.12, -0.12], black); } K.box(g, [0.7, 0.36, 0.02], [0, 1.18, 0.19], '#fffdf4', [-0.2, 0, 0]); for (let i = 0; i < 4; i++) K.box(g, [0.6, 0.008, 0.012], [0, 1.08 + i * 0.065, 0.225 - i * 0.013], '#555555');
      for (const x of [-0.07, 0.07]) K.ball(g, [0.05, 0.02, 0.09], [x, 0.14, 0.25], GOLD, null, 7); for (const x of [-0.75, 0.75]) { K.post(g, 0.03, 0.08, 0.05, [x, 1.55, -0.1], GOLD); K.post(g, 0.03, 0.03, 0.24, [x, 1.68, -0.1], '#f7f3ea'); K.solid(g, new T.ConeGeometry(0.03, 0.09, 7), [x, 1.85, -0.1], K.glow('#ffc94a')); }
    },
    coffin(g, { cloth = { back: '#d3222a', ink: '#fff' }, number: n = '' } = {}) {
      const out = [[-1.3, 0], [-0.72, -0.52], [1.3, -0.36], [1.3, 0.36], [-0.72, 0.52]], lid = k => out.map(([x, z]) => [x * k, z * k]), up = [-PI / 2, 0, 0]; slab(g, lid(1), 0.62, [0, 0.37, 0], '#6a4325', up); slab(g, lid(1.05), 0.06, [0, 0.7, 0], WOOD, up); slab(g, lid(0.86), 0.06, [0, 0.76, 0], shade(WOOD, 1.15), up); slab(g, lid(1.04), 0.06, [0, 0.03, 0], WOOD, up);
      for (const s of SIDES) for (const x of [-0.42, 0.95]) { const z = s * (0.52 - (x + 0.72) * 0.08 + 0.05), h = K.joint(g, [x, 0.42, z]); h.rotation.y = s * 0.08; K.limb(h, [-0.16, 0, 0.03 * s], [0.16, 0, 0.03 * s], 0.022, 0.022, GOLD, 7); for (const q of SIDES) K.ball(h, [0.035, 0.05, 0.035], [q * 0.16, 0.02, 0], GOLD, null, 7); }
      const w = 0.62, a = 0.02, side = s => (u, v) => { const x = 0.27 + s * (u - 0.5) * w; return [x, 0.16 + v * 0.58, s * (0.52 - (x + 0.72) * 0.08 + 0.04)]; }; picture(g, 64, 64, (c, x, y) => number(c, n, x, y, cloth), [side(1), side(-1)]); surf(g, 1, 1, (u, v) => { const x = 0.27 + (u - 0.5) * w; return [x, 0.797, (v * 2 - 1) * (0.52 - (x + 0.72) * 0.08 + 0.04)]; }, cloth.back); for (const s of SIDES) surf(g, 1, 1, (u, v) => { const x = 0.27 + s * (u - 0.5) * w; return [x, 0.797 - v * (0.057 + a), s * (0.52 - (x + 0.72) * 0.08 + 0.04)]; }, cloth.back, { both: true });
      for (let i = 0; i < 7; i++) { const b = K.joint(g, [-0.55 + cos(i * 0.9) * 0.16 * (i ? 1 : 0), 0.83, sin(i * 0.9) * 0.16 * (i ? 1 : 0)]); b.rotation.set(sin(i) * 0.4, 0, cos(i) * 0.4); blossom(b, ['#ffffff', '#f3c5d8', '#e8a0b8'][i % 3], 0.085); }
    },
    /** What the dead are carried in, by faith and wish (rites.js): the coffin above for some, and these for the others. */
    vessel(g, { rite, cloth, number: n } = {}) {
      if (rite.way !== 'science' && (rite.faith === 'christian' || rite.faith === 'none')) return PROPS.coffin(g, { cloth, number: n });
      const sign = (draw, x, y, z, w, h) => picture(g, 128, 128, draw, [flat([x - w / 2, y, z], [w, 0, 0], [0, h, 0]), flat([x + w / 2, y, -z], [-w, 0, 0], [0, h, 0])]);
      const painted = (kind, back, ink) => c => { c.fillStyle = back; c.fillRect(0, 0, 128, 128); root.Draw.symbol(c, kind, 64, 64, 50, ink); };
      if (rite.way === 'science') {
        for (let i = 0; i < 4; i++) K.box(g, [2.5, 0.22, 1], [0, 0.36 + i * 0.24, 0], i % 2 ? '#c79a5e' : '#dcb277'); for (const x of [-1.15, 1.15]) for (const z of SIDES) K.box(g, [0.14, 1, 0.06], [x, 0.72, z * 0.52], '#a87c44'); for (const x of [-0.9, 0.9]) for (const z of SIDES) K.post(g, 0.15, 0.15, 0.1, [x, 0.15, z * 0.42], '#26262b', [PI / 2, 0, 0], 12);
        picture(g, 256, 128, (c, w, h) => { c.fillStyle = '#f6f8fc'; c.fillRect(0, 0, w, h); root.Draw.symbol(c, 'flask', 44, 64, 34, '#1f4fb4'); write(c, 'SCIENCE', 162, 66, 150, 60, '#17171c'); }, [flat([-0.65, 0.42, 0.545], [1.3, 0, 0], [0, 0.62, 0]), flat([0.65, 0.42, -0.545], [-1.3, 0, 0], [0, 0.62, 0])]); return;
      }
      if (rite.faith === 'muslim') { // white cloth, tied in three places, on a bier
        K.box(g, [2.9, 0.08, 0.95], [0, 0.34, 0], WOOD); for (const z of SIDES) K.limb(g, [-1.75, 0.34, z * 0.42], [1.75, 0.34, z * 0.42], 0.045, 0.045, '#6a4325', 7); for (const x of [-1.2, 1.2]) for (const z of SIDES) K.post(g, 0.04, 0.04, 0.32, [x, 0.16, z * 0.42], '#6a4325', null, 7);
        loft(g, [[-1.28, 0.58, 0, 0.03, 0.05], [-1.12, 0.6, 0, 0.16, 0.2], [-0.5, 0.66, 0, 0.27, 0.37], [0.35, 0.66, 0, 0.27, 0.37], [0.8, 0.62, 0, 0.17, 0.22], [1.08, 0.62, 0, 0.19, 0.22], [1.25, 0.6, 0, 0.05, 0.06]], 14, WHITE); for (const [x, r] of [[-1.02, 0.2], [0, 0.36], [0.8, 0.2]]) { const t = ring(g, r, 0.022, [x, 0.64, 0], '#d8d1bf', [0, PI / 2, 0], 16, 5); t.scale.y = 0.78; } return;
      }
      const [body, lid] = { jewish: ['#c99f66', '#d9b27c'], buddhist: ['#e4d8bc', '#f3ead6'], shinto: ['#e6d2a6', '#f0dfb8'] }[rite.faith]; K.box(g, [2.5, 0.62, 0.95], [0, 0.34, 0], body); K.box(g, [2.6, 0.1, 1.04], [0, 0.7, 0], lid);
      if (rite.faith === 'jewish') sign(painted('star', '#c99f66', '#6a4325'), 0, 0.1, 0.48, 0.5, 0.5);
      else if (rite.faith === 'buddhist') { K.box(g, [0.85, 0.02, 1.08], [0, 0.765, 0], '#d9a72e'); for (const z of SIDES) K.box(g, [0.85, 0.6, 0.02], [0, 0.46, z * 0.53], '#d9a72e'); sign(painted('wheel', '#d9a72e', '#7a3a14'), 0, 0.2, 0.545, 0.46, 0.46); for (const x of [-0.95, 0.95]) blossom(K.joint(g, [x, 0.78, 0]), '#f3c5d8', 0.13); }
      else { for (const z of SIDES) { K.limb(g, [-1.28, 0.5, z * 0.5], [1.28, 0.5, z * 0.5], 0.03, 0.03, WHITE, 6); for (const x of [-0.8, 0, 0.8]) for (let i = 0; i < 3; i++) K.box(g, [0.12, 0.12, 0.012], [x + (i % 2 ? 0.05 : -0.05), 0.42 - i * 0.11, z * 0.51], WHITE, [0, 0, 0.5]); } }
    },
    cap(g) { HATS.scholar(g, 14); },
    urn(g) { const violet = '#7c5a8f'; surf(g, 6, 14, (u, v) => { const [r, y] = [[0.11, 0], [0.12, 0.03], [0.21, 0.24], [0.2, 0.34], [0.11, 0.43], [0.13, 0.46], [0.01, 0.47]][Math.round(u * 6)]; return [cos(v * TAU) * r, y, sin(v * TAU) * r]; }, violet, { round: true, both: true }); ring(g, 0.2, 0.014, [0, 0.2, 0], GOLD, [PI / 2, 0, 0], 16, 5); K.post(g, 0.13, 0.145, 0.05, [0, 0.48, 0], GOLD, null, 12); K.ball(g, [0.04, 0.05, 0.04], [0, 0.53, 0], GOLD, null, 7); },
    bomb(g) { K.ball(g, [0.28, 0.62, 0.28], [0, 0, 0], '#33382f', null, 10); K.post(g, 0.26, 0.08, 0.3, [0, 0.7, 0], '#46523f', null, 6); },
    plane(g) {
      const green = '#5d6b58', dark = '#46523f'; loft(g, [[-4.6, 0, 0, 0.3, 0.3], [-2, 0, 0, 0.7, 0.7], [2, 0, 0, 0.75, 0.75], [3.6, -0.1, 0, 0.5, 0.5], [4.8, -0.2, 0, 0.03, 0.03]], 12, green); K.ball(g, [1, 0.45, 0.42], [2.1, 0.6, 0], '#8fd3f0', null, 9);
      for (const s of SIDES) { surf(g, 1, 1, (u, v) => [lerp(1.4, -1.6, u) - v * 2.2, -0.1, s * (0.5 + v * 4.4)], dark, { both: true }); surf(g, 1, 1, (u, v) => [lerp(-3.2, -4.4, u) - v * 0.9, 0.1, s * (0.2 + v * 1.7)], dark, { both: true }); K.ball(g, [0.5, 0.03, 0.5], [-1.2, -0.16, s * 3], '#1f3f8f', null, 10); K.ball(g, [0.25, 0.04, 0.25], [-1.2, -0.17, s * 3], '#ffffff', null, 5); } surf(g, 1, 1, (u, v) => [lerp(-2.9, -4.4, u) - v * 1, 0.2 + v * 1.9, 0], dark, { both: true });
    },
    pebble(g) { K.ball(g, [0.1, 0.065, 0.085], [0, 0.05, 0], '#9aa1a8', null, 7); },
    missile(g) {
      const red = '#d3222a'; loft(g, [[-1.1, 0, 0, 0.14, 0.14], [-1, 0, 0, 0.2, 0.2], [0.55, 0, 0, 0.2, 0.2], [0.8, 0, 0, 0.16, 0.16], [1.15, 0, 0, 0.01, 0.01]], 14, (u, v, p) => (p.x > 0.5 ? red : '#d9dde2')); K.post(g, 0.206, 0.206, 0.12, [0.3, 0, 0], red, [0, 0, PI / 2], 14);
      for (let i = 0; i < 4; i++) { const f = K.joint(g); f.rotation.x = PI / 4 + i * PI / 2; surf(f, 1, 1, (u, v) => [lerp(-0.6, -1.05, u) - v * 0.18, lerp(0.17, 0.5, v), 0], '#8c1218', { both: true }); }
      for (const [r, long, hex] of [[0.17, 1.5, '#e8551e'], [0.13, 1.05, '#f4a01e'], [0.08, 0.6, '#fff0a8']]) loft(g, [[-1.08, 0, 0, r, r], [-1.1 - long * 0.3, 0, 0, r * 1.2, r * 1.2], [-1.1 - long, 0, 0, 0.01, 0.01]], 9, '#ffffff').material = K.glow(hex);
    },
    /** A grave: the stone its faith has, a plaque if the rest went to science, and the urn beside it if there are ashes. */
    stone(g, { name = '', words = '' } = {}) {
      const rite = root.Rites.of(name), science = rite.way === 'science';
      if (science || rite.faith !== 'none') (science ? plaque : STONES[rite.faith])(g, name, rite);
      if (rite.way === 'cremation') { const u = K.joint(g, [0.5, 0, 0.72]); PROPS.urn(u); }
      if (!science && rite.faith === 'none') return PROPS.plain(g, { name, words });
      for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, z = -0.62 + i * 0.113; lock(g, [s * 0.3, 0, z], [s * 0.32, 0.1, z], [s * 0.36, 0.16 + (i % 4) * 0.04, z + 0.05], 0.022, i % 3 ? '#4c8f45' : '#5ea355', 3); }
      if (rite.tribute === 'flower' && !science) { const f = K.joint(g, [0.42, 0, 0.4]); PROPS.flower(f, { colour: rite.faith === 'shinto' ? '#f6f4ec' : rite.faith === 'buddhist' ? '#e8a0b8' : '#d3222a' }); f.scale.setScalar(0.9); }
    },
    plain(g, { name = '', words = '' } = {}) {
      const w = 0.52, arch = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * PI; arch.push([cos(a) * w, 0.95 + sin(a) * w]); } arch.push([-w, 0], [w, 0]); slab(g, arch, 0.2, [0, 0.08, 0], '#a3aab1', [0, PI / 2, 0]); slab(g, arch.map(([x, y]) => [x * 1.09, y * 1.03]), 0.12, [0, 0.08, 0], '#7f858c', [0, PI / 2, 0]); K.box(g, [0.42, 0.14, 1.3], [0, 0.07, 0], '#8b9198');
      picture(g, 256, 256, c => { c.fillStyle = '#a3aab1'; c.fillRect(0, 0, 256, 256); write(c, 'RIP', 128, 46, 150, 74, '#40464d'); c.fillStyle = '#6a7077'; c.fillRect(58, 88, 140, 4); write(c, name, 128, words ? 136 : 160, 236, words ? 82 : 120, '#40464d', 58); if (words) write(c, words, 128, 216, 232, 66, '#565c63', 30); }, [flat([0.103, 0.3, 0.46], [0, 0, -0.92], [0, 0.98, 0]), flat([-0.103, 0.3, -0.46], [0, 0, 0.92], [0, 0.98, 0])]);
      for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, z = -0.62 + i * 0.113; lock(g, [s * 0.24, 0, z], [s * 0.26, 0.1, z], [s * 0.3, 0.16 + (i % 4) * 0.04, z + 0.05], 0.022, i % 3 ? '#4c8f45' : '#5ea355', 3); } const f = K.joint(g, [0.33, 0, 0.4]); PROPS.flower(f, { colour: '#d3222a' }); f.scale.setScalar(0.9);
    },
    ufo(g) {
      const turned = (list, paint, n = 28) => surf(g, list.length - 1, n, (u, v) => { const [r, y] = list[Math.round(u * (list.length - 1))]; return [cos(v * TAU) * r, y, sin(v * TAU) * r]; }, paint, { round: true, crisp: true });
      turned([[0.62, 0.3], [0.8, 0.27], [1.35, 0.1], [1.75, 0], [1.78, -0.05], [1.4, -0.16], [0.7, -0.27], [0.5, -0.3]], (u, v) => (u > 0.42 && u < 0.6 ? '#6f7885' : u > 0.6 ? '#8a93a0' : Math.floor(v * 14) % 2 ? '#c5ccd6' : '#b4bcc8')); K.post(g, 0.5, 0.42, 0.06, [0, -0.32, 0], K.glow('#c9ffd8'), null, 18);
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12; K.ball(g, [0.075, 0.075, 0.075], [cos(a) * 1.45, 0.1, sin(a) * 1.45], K.glow(['#ffe35a', '#ff6a6a', '#7dffb0'][i % 3]), null, 7); }
      const green = '#7fd36b'; K.ball(g, [0.2, 0.17, 0.17], [0, 0.55, 0], green, null, 10); K.ball(g, [0.2, 0.1, 0.11], [0.2, 0.47, 0], shade(green, 1.15), [0, 0, -0.35], 9); for (const s of SIDES) { K.ball(g, [0.075, 0.085, 0.075], [0.09, 0.6, s * 0.11], '#ffffff', null, 8); K.ball(g, [0.04, 0.045, 0.04], [0.145, 0.605, s * 0.135], INK, null, 7); K.limb(g, [-0.05, 0.68, s * 0.06], [-0.08, 0.86, s * 0.14], 0.012, 0.008, green, 5); K.ball(g, [0.03, 0.03, 0.03], [-0.08, 0.87, s * 0.14], K.glow('#ffe35a'), null, 6); }
      const seeThrough = (geometry, at, hex, opacity, make = T.MeshLambertMaterial) => { const m = new T.Mesh(geometry, new make({ color: hex, transparent: true, opacity, depthWrite: false, side: T.DoubleSide })); m.position.set(...at); m.userData.own = true; g.add(m); return m; };
      seeThrough(new T.SphereGeometry(0.68, 20, 8, 0, TAU, 0, PI / 2), [0, 0.28, 0], '#bfeaff', 0.3).scale.y = 1.05; const beam = seeThrough(new T.CylinderGeometry(0.45, 1.5, 5, 24, 1, true), [0, -2.83, 0], '#b8ffcb', 0.32, T.MeshBasicMaterial); beam.visible = false; g.userData.beam = beam;
    },
    meteor(g) {
      surf(g, 9, 13, (u, v) => { const a = u * PI, b = v * TAU, r = 0.55 * (1 + 0.1 * sin(b * 3 + a * 4) + 0.08 * cos(a * 7 + b * 2)); return [sin(a) * cos(b) * r, cos(a) * r, sin(a) * sin(b) * r]; }, (u, v) => (sin(v * 40 + u * 17) > 0.72 ? '#8a5a40' : sin(u * 23 + v * 12) > 0.6 ? '#43362f' : '#5b4a40'), { round: true, crisp: true });
      const way = new T.Vector3(0.66, 0.75, 0); for (const [r, long, hex, wide] of [[0.62, 2.9, '#e8551e', 0], [0.5, 2.2, '#f4a01e', 0.16], [0.36, 1.6, '#fff0b0', 0.3]]) for (const s of wide ? SIDES : [0]) { const p = k => way.clone().multiplyScalar(long * k); const a = p(0.03), b = p(0.25), c = p(0.6), d = p(1); loft(g, [[a.x, a.y, s * wide, r * 0.9, r * 0.9], [b.x, b.y, s * wide * 1.2, r, r], [c.x, c.y, s * wide * 1.3, r * 0.55, r * 0.55], [d.x, d.y, s * wide, 0.01, 0.01]], 9, '#ffffff').material = K.glow(hex); }
    },
    flower(g, { colour: hex = '#e0567f' } = {}) { K.limb(g, [0, 0, 0], [0.02, 0.34, 0], 0.013, 0.01, '#3f8a3a', 5); for (const s of SIDES) lock(g, [0.005, 0.08, 0], [s * 0.06, 0.15, s * 0.03], [s * 0.11, 0.17, s * 0.05], 0.022, '#4c9a45', 4); const b = K.joint(g, [0.02, 0.35, 0]); b.rotation.z = -0.45; blossom(b, hex, 0.075); },
    fence(g) {
      K.box(g, [0.42, 0.8, 3.12], [0, 0.42, 0], '#2f5a2a'); for (let i = 0; i < 48; i++) { const z = -1.53 + i * 0.0652, k = (i * 7) % 5, x = ((i * 3) % 4 - 1.5) * 0.11; lock(g, [x, 0.62, z], [x * 1.2, 0.86, z + (k - 2) * 0.012], [x * 1.4 + (k - 2) * 0.02, 1.0 + k * 0.025, z + (k - 2) * 0.025], 0.07, ['#3f7436', '#35662f', '#4c8540'][i % 3], 4); }
      for (let i = 0; i < 22; i++) for (const s of SIDES) { const z = -1.5 + i * 0.143; lock(g, [s * 0.2, 0.25 + (i % 3) * 0.03, z], [s * 0.27, 0.5, z], [s * 0.24, 0.8 + (i % 4) * 0.04, z + 0.02], 0.055, i % 2 ? '#3f7436' : '#2c5527', 4); }
      for (const s of SIDES) { K.box(g, [0.05, 0.13, 3.18], [s * 0.27, 0.24, 0], '#f6f4ec'); K.box(g, [0.05, 0.1, 3.18], [s * 0.27, 0.05, 0], '#d98324'); for (const z of SIDES) K.post(g, 0.035, 0.035, 1.02, [s * 0.24, 0.51, z * 1.56], '#f6f4ec', null, 7); }
    },
    halo(g) { K.solid(g, new T.TorusGeometry(0.25, 0.03, 7, 24), [0, 0, 0], K.glow('#ffd95a'), [PI / 2, 0, 0]); },
    /** Middle between the shoulder blades; userData.wings are the two that flap about x. */
    wings(g) { g.userData.wings = SIDES.map(s => { const w = K.joint(g, [0, 0, s * 0.08]); for (let i = 0; i < 7; i++) { const k = i / 6, long = 0.6 + 0.55 * sin(k * 2.2 + 0.5); loft(w, [[0.16 - k * 0.26, 0, s * 0.02, 0.02, 0.05], [0.12 - k * 0.42, 0.24 + long * 0.22, s * (0.12 + long * 0.32), 0.022, 0.1], [0.04 - k * 0.72, 0.28 + long * 0.34 - k * 0.1, s * long * 0.86, 0.02, 0.09], [-0.04 - k * 0.92, 0.26 + long * 0.32 - k * 0.2, s * long * 1.12, 0.004, 0.01]], 6, i % 2 ? '#ffffff' : '#e6eefb'); } K.limb(w, [0.18, 0, 0], [0.16, 0.42, s * 0.42], 0.06, 0.05, '#ffffff', 7); K.limb(w, [0.16, 0.42, s * 0.42], [0.04, 0.5, s * 0.95], 0.05, 0.015, '#ffffff', 7); return w; }); g.userData.fused = g.userData.wings; },
    harp(g) {
      loft(g, [[-0.42, 0.14, 0, 0.09, 0.12], [-0.2, 0.5, 0, 0.075, 0.1], [0.05, 0.9, 0, 0.055, 0.07], [0.22, 1.2, 0, 0.04, 0.05]], 8, GOLD); loft(g, [[0.2, 1.19, 0, 0.05, 0.045], [0.05, 1.32, 0, 0.05, 0.04], [-0.12, 1.24, 0, 0.045, 0.04], [-0.3, 1.24, 0, 0.05, 0.045], [-0.44, 1.38, 0, 0.055, 0.05], [-0.52, 1.36, 0, 0.01, 0.01]], 8, shade(GOLD, 1.1)); K.limb(g, [-0.46, 0.1, 0], [-0.46, 1.36, 0], 0.045, 0.035, GOLD, 9); K.ball(g, [0.09, 0.09, 0.06], [-0.46, 1.42, 0], '#f3d98b', null, 9); K.box(g, [0.34, 0.08, 0.3], [-0.42, 0.04, 0], shade(GOLD, 0.8));
      for (let i = 1; i < 8; i++) { const k = i / 8, x = lerp(-0.42, 0.2, k); K.limb(g, [x, 0.14 + k * 1.05, 0], [x - 0.02, 1.25, 0], 0.005, 0.005, '#ffffff', 3); }
    },
    carrot(g) { loft(g, [[0, 0.17, 0, 0.02, 0.02], [0, 0.16, 0, 0.055, 0.055], [0, 0.08, 0, 0.06, 0.06], [0, -0.08, 0, 0.038, 0.038], [0.01, -0.24, 0, 0.003, 0.003]], 8, (u, v, p) => (Math.round(p.y * 25) % 3 ? '#ee7a1d' : '#dc6a12')); for (const [x, z] of [[-0.05, 0], [0.05, 0.02], [0, -0.05]]) lock(g, [0, 0.16, 0], [x * 0.8, 0.25, z], [x * 1.8, 0.34, z * 1.8], 0.02, '#3f8a3a', 4); },
    /** userData.wings flap about x. */
    duck(g) { const y = '#f4c61e'; loft(g, [[-0.34, 0.12, 0, 0.01, 0.02], [-0.24, 0.04, 0, 0.08, 0.1], [-0.05, 0, 0, 0.145, 0.15], [0.12, 0, 0, 0.135, 0.13], [0.23, 0.02, 0, 0.02, 0.02]], 10, y); K.ball(g, [0.12, 0.12, 0.11], [0.19, 0.18, 0], y, null, 10); K.ball(g, [0.075, 0.022, 0.055], [0.32, 0.15, 0], '#e07a1f', null, 8); for (const s of SIDES) { K.ball(g, [0.03, 0.034, 0.02], [0.25, 0.215, s * 0.085], '#ffffff', null, 7); K.ball(g, [0.016, 0.02, 0.012], [0.265, 0.218, s * 0.099], INK, null, 6); } g.userData.wings = SIDES.map(s => { const w = K.joint(g, [0, 0.05, s * 0.12]); K.ball(w, [0.13, 0.022, 0.11], [-0.04, 0, s * 0.09], '#d9a800', null, 8); return w; }); g.userData.fused = g.userData.wings; },
    popcorn(g) { [[0, 0, 0, 0.075], [0.065, 0.03, 0.02, 0.055], [-0.055, 0.035, 0.025, 0.055], [0.01, 0.065, -0.03, 0.05], [0.005, 0.01, 0.065, 0.05]].forEach(([x, y, z, r], i) => K.ball(g, [r, r * 0.9, r], [x, y, z], i ? '#fff3cf' : '#ffe08a', null, 7)); K.ball(g, [0.025, 0.02, 0.025], [0, -0.065, 0], '#b8772a', null, 5); },
    jar(g, { colour: hex = '#d3222a' } = {}) { surf(g, 5, 14, (u, v) => { const [r, y] = [[0.1, 0.3], [0.11, 0.27], [0.15, 0.22], [0.155, 0.06], [0.145, 0.015], [0.01, 0.005]][Math.round(u * 5)]; return [cos(v * TAU) * r, y, sin(v * TAU) * r]; }, (u, v) => (u < 0.25 ? '#dff0f4' : [hex, shade(hex, 1.25), shade(hex, 0.82)][(Math.floor(u * 5) * 5 + Math.floor(v * 14) * 2) % 3]), { round: true, crisp: true }); K.post(g, 0.115, 0.115, 0.055, [0, 0.32, 0], '#e2b84d', null, 14); K.post(g, 0.1, 0.112, 0.012, [0, 0.352, 0], '#f0cd70', null, 14); K.ball(g, [0.012, 0.08, 0.02], [0.115, 0.17, 0.09], '#ffffff', null, 6); },
  };
  /** A thing by name. Parts that move are kept apart and listed in userData. */
  function prop(name, data = {}) { const g = new T.Group(); PROPS[name](g, data); const moving = g.userData.fused || []; delete g.userData.fused; for (const m of moving) { m.userData.keep = true; } K.fuse(g); for (const m of moving) K.fuse(m); return g; }

  root.Horse3D = { make, prop };
})(window);
