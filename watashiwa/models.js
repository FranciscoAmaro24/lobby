/* Watashiwa's characters, built from boxes: a model for every kind of enemy, and people whose head shape, hair style and
   colours come from their face in Faces (the front of the head carries the face itself, from faces.js).
   Models.make(kind, { face }) -> { group, head, hair, front, animate(time, moving) }. Every model faces +z. */
(root => {
  const T = root.THREE;
  const materials = new Map();
  const mat = color => { if (!materials.has(color)) materials.set(color, new T.MeshLambertMaterial({ color })); return materials.get(color); };
  const glow = color => { const k = `glow${color}`; if (!materials.has(k)) materials.set(k, new T.MeshBasicMaterial({ color })); return materials.get(k); };
  const hex = c => typeof c === 'string' ? parseInt(c.slice(1), 16) : c;
  const darker = (c, by) => [16, 8, 0].reduce((n, sh) => n | (Math.round(((c >> sh) & 255) * (1 - by)) << sh), 0);
  /** A box: size [w, h, d], centre [x, y, z], colour or material, turned by rot [x, y, z]. */
  function box(parent, size, at, color, rot) {
    const m = new T.Mesh(new T.BoxGeometry(...size), typeof color === 'object' ? color : mat(color));
    m.position.set(...at); if (rot) m.rotation.set(...rot);
    parent.add(m);
    return m;
  }
  /** A pivot to swing a limb from its top. */
  function joint(parent, at) { const g = new T.Group(); g.position.set(...at); parent.add(g); return g; }
  const eyes = (parent, y, z, gap, size = 0.1, color = 0xffffff, pupil = 0x111111) => [-1, 1].forEach(s => {
    box(parent, [size, size, 0.02], [s * gap, y, z], color);
    if (pupil !== null) box(parent, [size / 2, size / 2, 0.02], [s * gap, y - size / 6, z + 0.011], pupil);
  });

  // ---------- people ----------
  // A head is a box 0.62 across, shaped like the face's shape.
  const HEADS = { round: [1, 1, 1], oval: [0.92, 1.08, 0.95], square: [1.08, 0.96, 1.04], long: [0.9, 1.16, 0.95], wide: [1.16, 0.92, 1], pointed: [0.96, 1.02, 0.96] };
  const H = 0.31; // half a head
  // Hair pieces, in the head's own space, all in the hair's colour unless given another.
  const cap = (g, c, h = 0.12) => box(g, [0.66, h, 0.66], [0, H + h / 2 - 0.04, 0], c);
  const fringe = (g, c, len = 0.12, x = 0, w = 0.66) => box(g, [w, len, 0.06], [x, H - len / 2 + 0.02, H + 0.02], c);
  const back = (g, c, len) => box(g, [0.66, len, 0.08], [0, H - len / 2, -H - 0.04], c);
  const sides = (g, c, len, d = 0.5) => [-1, 1].forEach(s => box(g, [0.06, len, d], [s * (H + 0.03), H - len / 2, -0.06], c));
  const tail = (g, c, x = 0, y = 0, len = 0.45, w = 0.16) => box(g, [w, len, w], [x, y - len / 2 + 0.1, -H - 0.1], c, [-0.25, 0, 0]);
  const bun = (g, c, x = 0, y = H + 0.1, z = -0.12, s = 0.22) => box(g, [s, s, s], [x, y, z], c);
  const ridge = (g, c, h = 0.24, w = 0.14) => box(g, [w, h, 0.62], [0, H + h / 2 - 0.04, 0], c);
  const block = (g, c, w, h, d = w, z = 0) => box(g, [w, h, d], [0, H + h / 2 - 0.04, z], c);
  const spikes = (g, c, n = 5) => { for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 1.4; box(g, [0.14, 0.24, 0.14], [Math.sin(a) * 0.22, H + 0.12, Math.cos(a) * 0.1 - 0.05], c, [0.3, 0, -a * 0.6]); } };
  const bump = (g, c, w = 0.5, h = 0.18, d = 0.26) => box(g, [w, h, d], [0, H + h / 2, 0.2], c);
  const strands = (g, c, n, len) => { for (let i = 0; i < n; i++) box(g, [0.08, len, 0.08], [(i / (n - 1) - 0.5) * 0.5, H - len / 2, -H - 0.06], c); };
  const tufts = (g, c, n = 3) => { for (let i = 0; i < n; i++) box(g, [0.14, 0.14, 0.14], [(i - (n - 1) / 2) * 0.18, H + 0.1, (i % 2) * 0.12 - 0.06], c, [0, 0, (i - 1) * 0.4]); };
  const GOLD = 0xe2b33a, RED = 0xc8323f, BLUE = 0x4a8fe0;
  const HAIR = {
    none: () => {},
    crop: (g, c) => cap(g, c),
    side: (g, c) => { cap(g, c); fringe(g, c, 0.14, 0.12, 0.42); },
    buzz: (g, c) => cap(g, c, 0.06),
    bob: (g, c) => { cap(g, c); sides(g, c, 0.4); back(g, c, 0.4); fringe(g, c, 0.1); },
    long: (g, c) => { cap(g, c); back(g, c, 0.8); sides(g, c, 0.6); },
    ponytail: (g, c) => { cap(g, c); tail(g, c, 0, 0.1); },
    bun: (g, c) => { cap(g, c); bun(g, c); },
    curly: (g, c) => { cap(g, c); box(g, [0.78, 0.32, 0.78], [0, H + 0.06, -0.04], c); },
    afro: (g, c) => box(g, [0.9, 0.52, 0.9], [0, H + 0.1, -0.06], c),
    spiky: (g, c) => { cap(g, c, 0.08); spikes(g, c); },
    mohawk: (g, c) => ridge(g, c),
    receding: (g, c) => box(g, [0.66, 0.08, 0.4], [0, H, -0.14], c),
    bangs: (g, c) => { cap(g, c); fringe(g, c, 0.2); },
    pixie: (g, c) => { cap(g, c, 0.1); fringe(g, c, 0.16, -0.1, 0.4); },
    bowl: (g, c) => { cap(g, c); fringe(g, c, 0.16); sides(g, c, 0.24); back(g, c, 0.24); },
    quiff: (g, c) => { cap(g, c, 0.08); bump(g, c); },
    curtains: (g, c) => { cap(g, c); [-1, 1].forEach(s => box(g, [0.3, 0.18, 0.06], [s * 0.17, H - 0.06, H + 0.02], c, [0, 0, s * 0.25])); },
    wavy: (g, c) => { cap(g, c); back(g, c, 0.55); sides(g, c, 0.45, 0.4); },
    mullet: (g, c) => { cap(g, c); box(g, [0.5, 0.55, 0.08], [0, H - 0.27, -H - 0.04], c); },
    pigtails: (g, c) => { cap(g, c); [-1, 1].forEach(s => box(g, [0.14, 0.42, 0.14], [s * 0.4, 0, -0.1], c)); },
    braids: (g, c) => { cap(g, c); [-1, 1].forEach(s => box(g, [0.1, 0.7, 0.1], [s * 0.16, H - 0.4, -H - 0.06], c)); },
    dreads: (g, c) => { cap(g, c); strands(g, c, 5, 0.6); },
    cornrows: (g, c) => { cap(g, c, 0.05); for (const x of [-0.18, 0, 0.18]) box(g, [0.06, 0.05, 0.64], [x, H + 0.04, 0], c); },
    undercut: (g, c) => block(g, c, 0.48, 0.14, 0.6),
    crewcut: (g, c) => cap(g, c, 0.09),
    fade: (g, c) => { cap(g, c, 0.05); block(g, c, 0.5, 0.1, 0.56); },
    hightop: (g, c) => block(g, c, 0.6, 0.5, 0.6),
    flattop: (g, c) => block(g, c, 0.66, 0.3, 0.66),
    caesar: (g, c) => { cap(g, c, 0.09); fringe(g, c, 0.07); },
    waves: (g, c) => { cap(g, c, 0.07); box(g, [0.6, 0.04, 0.6], [0, H + 0.06, 0], c); },
    slickback: (g, c) => { cap(g, c); box(g, [0.62, 0.12, 0.3], [0, H + 0.02, -0.28], c, [-0.4, 0, 0]); },
    pompadour: (g, c) => { cap(g, c, 0.08); bump(g, c, 0.6, 0.26, 0.36); },
    combover: (g, c) => { cap(g, c); box(g, [0.5, 0.1, 0.66], [0.06, H + 0.1, 0], c, [0, 0, -0.12]); },
    fauxhawk: (g, c) => { cap(g, c, 0.06); ridge(g, c, 0.16, 0.22); },
    messy: (g, c) => { cap(g, c); tufts(g, c, 3); },
    curlytop: (g, c) => { cap(g, c, 0.05); box(g, [0.62, 0.3, 0.6], [0, H + 0.12, 0], c); },
    twists: (g, c) => { cap(g, c, 0.06); for (let i = 0; i < 6; i++) box(g, [0.1, 0.2, 0.1], [((i % 3) - 1) * 0.2, H + 0.1, Math.floor(i / 3) * 0.24 - 0.12], c); },
    manbun: (g, c) => { cap(g, c, 0.1); bun(g, c, 0, H + 0.08, -0.22, 0.2); },
    flow: (g, c) => { cap(g, c); back(g, c, 0.45); sides(g, c, 0.3, 0.45); fringe(g, c, 0.1, 0.1, 0.5); },
    fin: (g, c) => ridge(g, c, 0.34, 0.08),
    arrow: g => box(g, [0.12, 0.02, 0.5], [0, H + 0.01, 0.04], BLUE),
    loops: (g, c) => { cap(g, c); [-1, 1].forEach(s => box(g, [0.08, 0.3, 0.2], [s * 0.36, 0.02, 0.04], c)); },
    wolftail: (g, c) => { block(g, c, 0.4, 0.1, 0.6); tail(g, c, 0, H, 0.3, 0.12); },
    headband: (g, c) => { cap(g, c); box(g, [0.68, 0.08, 0.68], [0, H - 0.1, 0], RED); },
    shaggy: (g, c) => { cap(g, c); back(g, c, 0.35); sides(g, c, 0.35); fringe(g, c, 0.16); },
    phoenix: (g, c) => { ridge(g, c, 0.2, 0.16); box(g, [0.16, 0.3, 0.16], [0, H + 0.25, -0.24], c, [-0.6, 0, 0]); },
    royal: (g, c) => { cap(g, c); bun(g, c, 0, H + 0.12, 0, 0.18); box(g, [0.1, 0.14, 0.14], [0, H + 0.26, 0], GOLD); },
    longbraid: (g, c) => { cap(g, c); box(g, [0.12, 0.85, 0.12], [0, H - 0.5, -H - 0.06], c); },
    twinbuns: (g, c) => { cap(g, c); [-1, 1].forEach(s => bun(g, c, s * 0.22, H + 0.08, -0.06, 0.18)); },
    threetails: (g, c) => { cap(g, c); [-0.18, 0, 0.18].forEach(x => tail(g, c, x, 0.05, 0.4, 0.1)); },
    general: (g, c) => { cap(g, c); bun(g, c, 0, H + 0.1, -0.04, 0.16); },
    firelord: (g, c) => { cap(g, c); bun(g, c, 0, H + 0.1, -0.04, 0.16); box(g, [0.06, 0.18, 0.1], [0, H + 0.22, 0.02], GOLD); },
    rebel: (g, c) => { cap(g, c, 0.08); spikes(g, c, 4); fringe(g, c, 0.14, -0.12, 0.4); },
  };

  // ---------- eyes, mouths and glasses ----------
  // Built from the same choices the Faces app draws them from, on the 200 by 200 square: P() turns a point of that square into
  // the head's front. The face picture (faces.js) leaves these three out, so they are not drawn twice.
  // BIG: eyes and mouths are a little larger than in the picture, each around its own middle, so they read from a distance.
  const PX = 0.62 / 144, FRONT = H + 0.004, BIG = 1.3;
  const P = (x, y) => [(x - 100) * PX, (94 - y) * PX];
  // A flat block w by h square-pixels, its middle at (x, y) of the feature's own square (y downwards, as in the picture).
  const bit = (g, w, h, x, y, color, layer = 0, turn = 0) =>
    box(g, [Math.max(w, 2.6) * PX, Math.max(h, 2.6) * PX, 0.008], [x * PX, -y * PX, layer * 0.006], color, turn ? [0, 0, -turn] : null);
  const INK = 0x2b2220, WHITE = 0xf4f4f0, DARK = 0x4a1f1c;
  function eye(g, style, iris, lid) {
    const look = r => { bit(g, r * 2, r * 2, 1, 0.5, iris, 1); bit(g, r * 0.9, r * 0.9, 1, 0.5, 0x111111, 2); bit(g, r * 0.6, r * 0.6, 2.8, -1.6, 0xffffff, 3); };
    const white = (w, h) => { bit(g, w + 2.4, h + 2.4, 0, 0, INK, -1); bit(g, w, h, 0, 0, WHITE, 0); };
    switch (style) {
      case 'dot': bit(g, 9, 9, 0, 0, INK); break;
      case 'oval': white(20, 14); look(4.6); break;
      case 'almond': white(22, 9); look(4); break;
      case 'sleepy': white(22, 9); look(4); bit(g, 24, 5, 0, -3, lid, 4); bit(g, 24, 1.6, 0, -0.6, INK, 4); break;
      case 'lashes': white(18, 17); look(5); for (const [x, y, t] of [[8, -8, 0.8], [11, -4.5, 0.5], [3, -10, 1.2]]) bit(g, 5, 1.6, x, y, INK, 1, t); break;
      case 'happy': bit(g, 8, 2.6, 0, -3.5, INK); for (const x of [-1, 1]) bit(g, 7, 2.6, x * 6, -0.5, INK, 0, -x * 0.7); break;
      case 'wide': white(22, 22); look(6); break;
      default: white(18, 18); look(5.4);
    }
  }
  function mouth(g, style, lip) {
    const curve = (up, c) => { bit(g, 11, 3, 0, up * 4, c); for (const x of [-1, 1]) bit(g, 8, 3, x * 9.5, up * 1, c, 0, x * up * 0.5); };
    switch (style) {
      case 'grin': bit(g, 30, 10, 0, 3, DARK); bit(g, 25, 3, 0, -1, WHITE, 1); break;
      case 'flat': bit(g, 22, 3, 0, 0, lip); break;
      case 'small': bit(g, 8, 10, 0, 0, DARK); break;
      case 'smirk': bit(g, 14, 3, -4, 2.5, lip); bit(g, 11, 3, 7.5, -1, lip, 0, 0.55); break;
      case 'laugh': bit(g, 30, 13, 0, 4, DARK); bit(g, 14, 5, 0, 7.5, 0xe27a8c, 1); break;
      case 'frown': curve(-1, lip); break;
      case 'lips': bit(g, 28, 8, 0, 1, lip); bit(g, 26, 1.6, 0, 0.5, darker(lip, 0.35), 1); break;
      default: curve(1, lip);
    }
  }
  function glasses(g, style, c, l, size) {
    const s = 1 + 0.05 * size, half = l.gap / 2, w = 13 * s, h = 11 * s, t = 2.6, y = l.eyeY;
    const at = (x, yy) => P(x, yy);
    const piece = (pw, ph, x, yy, color = c, z = 0) => { const [px, py] = at(x, yy); box(g, [pw * PX, ph * PX, 0.012], [px, py, z], color); };
    for (const cx of [100 - half, 100 + half]) {
      if (style === 'half') { piece(2 * w, 3.6, cx, y - 2); continue; }
      if (style === 'sun') piece(2 * w - 1, 2 * h - 1, cx, y, 0x1d1d1f, -0.003);
      const r = style === 'round', inset = r ? 3.5 : 0;
      piece(2 * w - 2 * inset, t, cx, y - h); piece(2 * w - 2 * inset, t, cx, y + h);
      piece(t, 2 * h - 2 * inset, cx - w, y); piece(t, 2 * h - 2 * inset, cx + w, y);
      if (r) for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) piece(5, t, cx + dx * (w - 1.8), y + dy * (h - 1.8));
    }
    piece(2 * (half - w) + 2, 2.2, 100, y - 3); // the bridge
    // The arms go back along the sides of the head to the ears.
    for (const x of [-1, 1]) { const [, py] = at(0, y - 3); box(g, [0.012, 2.2 * PX, H], [x * (H + 0.008), py, -H / 2 + 0.004], c); piece(4, 2.2, 100 + x * (half + w + 1), y - 3); }
  }
  function features(head, a) {
    const F = root.Face, l = F.layout(a), skin = F.SKIN[a.face.skin] || F.SKIN[1];
    const eyes = joint(head, [0, 0, FRONT]); eyes.name = 'eyes';
    for (const side of [-1, 1]) {
      const [x, y] = P(100 + side * l.gap / 2, l.eyeY), one = joint(eyes, [x, y, 0]);
      // The right eye is the left one mirrored, so tilts and shapes stay even.
      one.scale.set(BIG * l.eyeSize * (side < 0 ? 1 : -1), BIG * l.eyeSize, 1); one.rotation.z = -side * l.eyeTilt * Math.PI / 180;
      eye(one, a.eyes.style, hex(F.EYE_COLORS[a.eyes.color] || F.EYE_COLORS[0]), darker(hex(skin), 0.06));
    }
    const [mx, my] = P(100, l.mouthY), m = joint(head, [mx, my, FRONT]); m.name = 'mouth';
    m.scale.set(BIG * l.mouthSize, BIG * l.mouthSize, 1);
    mouth(m, a.mouth.style, hex(F.LIP_COLORS[a.mouth.color] || F.LIP_COLORS[0]));
    if (a.extras.glasses !== 'none') {
      const gl = joint(head, [0, 0, FRONT + 0.02]); gl.name = 'glasses';
      glasses(gl, a.extras.glasses, hex(F.GLASS_COLORS[a.extras.glassesColor] || F.GLASS_COLORS[0]), l, a.eyes.size);
    }
  }

  function person({ face = null, clothes = null } = {}) {
    const F = root.Face, a = face ? F.sanitize(face) : null;
    const skin = a ? hex(F.SKIN[a.face.skin] || F.SKIN[1]) : 0xf1c7a0;
    const hairColor = a ? hex(F.HAIR_COLORS[a.hair.color] || F.HAIR_COLORS[1]) : 0x3b2a20;
    const shirt = clothes ?? (a ? hex(F.FAVOURITE[a.color] ?? 0x3b6fd1) : 0x3b6fd1);
    const g = new T.Group(), swing = [];
    for (const s of [-1, 1]) { const j = joint(g, [s * 0.17, 0.5, 0]); box(j, [0.26, 0.5, 0.26], [0, -0.25, 0], 0x333344); swing.push({ part: j, amp: 0.6, speed: 10, phase: s > 0 ? Math.PI : 0, walking: true }); }
    const shirts = [box(g, [0.72, 0.72, 0.42], [0, 0.86, 0], shirt)];
    for (const s of [-1, 1]) { const j = joint(g, [s * 0.47, 1.18, 0]); shirts.push(box(j, [0.2, 0.62, 0.22], [0, -0.28, 0], shirt)); box(j, [0.18, 0.12, 0.2], [0, -0.64, 0], skin); swing.push({ part: j, amp: 0.5, speed: 10, phase: s > 0 ? 0 : Math.PI, walking: true }); }
    const head = joint(g, [0, 1.53, 0]);
    head.scale.set(...(HEADS[a?.face.shape] || HEADS.round));
    const front = new T.MeshLambertMaterial({ color: 0xffffff });
    const skinM = mat(skin);
    box(head, [0.62, 0.62, 0.62], [0, 0, 0], skinM).material = [skinM, skinM, skinM, skinM, front, skinM];
    if (a?.face.shape === 'pointed') box(head, [0.36, 0.12, 0.4], [0, -H - 0.05, 0.08], skin);
    for (const s of [-1, 1]) box(head, [0.06, 0.14, 0.1], [s * (H + 0.03), 0, 0], skin); // ears
    const hair = joint(head, [0, 0, 0]);
    (HAIR[a?.hair.style] || HAIR.crop)(hair, hairColor);
    if (a) features(head, a);
    for (const m of shirts) m.userData.own = m.material;
    return { group: g, head, hair, front, swing, shirts, legs: swing.slice(0, 2).map(x => x.part), arms: swing.slice(2, 4).map(x => x.part) };
  }

  // ---------- enemies ----------
  const KINDS = {
    slime(g, s) {
      const body = joint(g, [0, 0, 0]);
      box(body, [0.9, 0.62, 0.9], [0, 0.31, 0], 0x5ed46a); box(body, [0.62, 0.2, 0.62], [0, 0.72, 0], 0x7ee88a);
      box(body, [0.28, 0.12, 0.28], [0.2, 0.62, 0.2], 0xb6f5bd);
      eyes(body, 0.46, 0.46, 0.18, 0.14); box(body, [0.22, 0.05, 0.02], [0, 0.28, 0.46], 0x1f5a28);
      s.push({ part: body, squash: true, speed: 4 });
    },
    crow(g, s) {
      for (const x of [-0.1, 0.1]) box(g, [0.05, 0.35, 0.05], [x, 0.18, 0], 0xe6a23c);
      box(g, [0.48, 0.45, 0.7], [0, 0.6, -0.05], 0x2a2a33); box(g, [0.4, 0.38, 0.38], [0, 0.98, 0.22], 0x2a2a33);
      box(g, [0.1, 0.08, 0.26], [0, 0.95, 0.52], 0xe6a23c); eyes(g, 1.02, 0.42, 0.12, 0.08, 0xffd34d);
      box(g, [0.3, 0.06, 0.3], [0, 0.6, -0.5], 0x1c1c24, [0.5, 0, 0]);
      for (const x of [-1, 1]) { const w = joint(g, [x * 0.25, 0.78, -0.05]); box(w, [0.06, 0.34, 0.56], [x * 0.03, -0.16, 0], 0x1c1c24); s.push({ part: w, axis: 'z', amp: 0.5 * x, speed: 9, always: true }); }
    },
    frog(g, s) {
      box(g, [0.82, 0.42, 0.78], [0, 0.3, 0], 0x49a84a); box(g, [0.72, 0.12, 0.6], [0, 0.12, 0.06], 0xc9e6a0);
      for (const x of [-1, 1]) {
        box(g, [0.24, 0.22, 0.24], [x * 0.24, 0.6, 0.24], 0x49a84a); box(g, [0.18, 0.16, 0.04], [x * 0.24, 0.62, 0.37], 0xffffff); box(g, [0.08, 0.1, 0.02], [x * 0.24, 0.6, 0.4], 0x111111);
        const leg = joint(g, [x * 0.45, 0.2, -0.2]); box(leg, [0.2, 0.18, 0.5], [0, -0.06, 0.1], 0x3f8f3a); s.push({ part: leg, amp: 0.5, speed: 8, walking: true });
        box(g, [0.12, 0.22, 0.12], [x * 0.3, 0.1, 0.32], 0x3f8f3a);
      }
      box(g, [0.5, 0.04, 0.02], [0, 0.32, 0.4], 0x1f4a20);
    },
    boar(g, s) {
      box(g, [0.72, 0.62, 1.2], [0, 0.72, 0], 0x7a5233); box(g, [0.2, 0.16, 1], [0, 1.08, -0.05], 0x4a3020);
      box(g, [0.58, 0.52, 0.46], [0, 0.78, 0.76], 0x8b6040); box(g, [0.32, 0.24, 0.16], [0, 0.66, 1.06], 0xd4908a);
      for (const x of [-1, 1]) { box(g, [0.06, 0.18, 0.06], [x * 0.2, 0.62, 1.1], 0xf2ecd8, [0.4, 0, 0]); box(g, [0.12, 0.16, 0.06], [x * 0.2, 1.1, 0.72], 0x6a4428); }
      eyes(g, 0.9, 1, 0.16, 0.08, 0x111111, null);
      for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const l = joint(g, [x * 0.24, 0.42, z * 0.4]); box(l, [0.18, 0.42, 0.18], [0, -0.21, 0], 0x5a3a22); s.push({ part: l, amp: 0.5, speed: 11, phase: x * z > 0 ? 0 : Math.PI, walking: true }); }
      box(g, [0.06, 0.3, 0.06], [0, 0.82, -0.66], 0x4a3020, [0.6, 0, 0]);
    },
    owl(g, s) {
      box(g, [0.62, 0.8, 0.5], [0, 0.62, 0], 0x9a7a55); box(g, [0.5, 0.42, 0.04], [0, 0.82, 0.26], 0xd9c09a); box(g, [0.4, 0.3, 0.04], [0, 0.4, 0.26], 0xc9a777);
      eyes(g, 0.86, 0.29, 0.12, 0.16, 0xffd34d); box(g, [0.08, 0.12, 0.08], [0, 0.72, 0.3], 0xe6a23c);
      for (const x of [-1, 1]) {
        box(g, [0.1, 0.2, 0.1], [x * 0.22, 1.1, 0], 0x7a5a3a, [0, 0, -x * 0.3]);
        const w = joint(g, [x * 0.33, 0.9, 0]); box(w, [0.08, 0.52, 0.42], [x * 0.02, -0.24, 0], 0x7a5a3a); s.push({ part: w, axis: 'z', amp: 0.3 * x, speed: 6, always: true });
        box(g, [0.14, 0.2, 0.14], [x * 0.14, 0.12, 0.08], 0xe6a23c);
      }
    },
    fox(g, s) {
      box(g, [0.46, 0.44, 1], [0, 0.62, 0], 0xe07a2f); box(g, [0.36, 0.1, 0.8], [0, 0.42, 0.02], 0xf6e6d4);
      box(g, [0.46, 0.42, 0.4], [0, 0.86, 0.64], 0xe07a2f); box(g, [0.24, 0.18, 0.24], [0, 0.78, 0.92], 0xf6e6d4); box(g, [0.08, 0.06, 0.04], [0, 0.82, 1.05], 0x111111);
      eyes(g, 0.94, 0.85, 0.12, 0.08, 0x111111, null);
      for (const x of [-1, 1]) box(g, [0.12, 0.22, 0.08], [x * 0.14, 1.16, 0.6], 0xc0602a);
      const t = joint(g, [0, 0.72, -0.5]); box(t, [0.24, 0.24, 0.62], [0, 0.06, -0.3], 0xe07a2f, [0.4, 0, 0]); box(t, [0.2, 0.2, 0.16], [0, 0.18, -0.6], 0xf6e6d4, [0.4, 0, 0]);
      s.push({ part: t, axis: 'y', amp: 0.4, speed: 5, always: true });
      for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const l = joint(g, [x * 0.15, 0.4, z * 0.36]); box(l, [0.12, 0.4, 0.12], [0, -0.2, 0], 0x3a2418); s.push({ part: l, amp: 0.6, speed: 12, phase: x * z > 0 ? 0 : Math.PI, walking: true }); }
    },
    bat(g, s) {
      const body = joint(g, [0, 1.1, 0]);
      box(body, [0.36, 0.44, 0.3], [0, 0, 0], 0x5a3b78); box(body, [0.34, 0.3, 0.3], [0, 0.34, 0.02], 0x6d4a90);
      for (const x of [-1, 1]) { box(body, [0.08, 0.2, 0.06], [x * 0.12, 0.56, 0], 0x5a3b78); box(body, [0.06, 0.06, 0.02], [x * 0.08, 0.38, 0.18], 0xff3b3b); }
      box(body, [0.04, 0.06, 0.02], [0.05, 0.24, 0.18], 0xffffff); box(body, [0.04, 0.06, 0.02], [-0.05, 0.24, 0.18], 0xffffff);
      for (const x of [-1, 1]) { const w = joint(body, [x * 0.18, 0.1, 0]); box(w, [0.7, 0.36, 0.04], [x * 0.36, -0.06, 0], 0x3e2856); box(w, [0.16, 0.2, 0.04], [x * 0.7, -0.24, 0], 0x3e2856); s.push({ part: w, axis: 'z', amp: 0.7 * x, speed: 14, always: true }); }
      s.push({ part: body, hover: true, speed: 3 });
    },
    golem(g, s) {
      for (const x of [-1, 1]) { const l = joint(g, [x * 0.3, 0.7, 0]); box(l, [0.42, 0.7, 0.42], [0, -0.35, 0], 0x6c6c72); s.push({ part: l, amp: 0.3, speed: 5, phase: x > 0 ? Math.PI : 0, walking: true }); }
      box(g, [1.3, 1.1, 0.8], [0, 1.25, 0], 0x7f7f86); box(g, [0.3, 0.2, 0.04], [-0.3, 1.4, 0.41], 0x5f8a4a); box(g, [0.2, 0.3, 0.04], [0.35, 1.0, 0.41], 0x5f8a4a);
      box(g, [0.5, 0.42, 0.46], [0, 2.0, 0.08], 0x95959c);
      for (const x of [-1, 1]) {
        box(g, [0.12, 0.06, 0.02], [x * 0.12, 2.04, 0.32], glow(0x55e6ff));
        const arm = joint(g, [x * 0.86, 1.7, 0]); box(arm, [0.44, 1.1, 0.46], [0, -0.5, 0], 0x6c6c72); box(arm, [0.52, 0.36, 0.52], [0, -1.15, 0], 0x58585e);
        s.push({ part: arm, amp: 0.25, speed: 5, phase: x > 0 ? 0 : Math.PI, walking: true });
      }
    },
    spider(g, s) {
      box(g, [0.82, 0.6, 0.9], [0, 0.6, -0.4], 0x222226); box(g, [0.3, 0.06, 0.4], [0, 0.92, -0.4], 0xb02a2a);
      box(g, [0.5, 0.38, 0.42], [0, 0.5, 0.2], 0x2e2a2a);
      for (const [x, y] of [[-0.1, 0.58], [0.1, 0.58], [-0.17, 0.5], [0.17, 0.5]]) box(g, [0.06, 0.06, 0.02], [x, y, 0.42], glow(0xff3030));
      for (const x of [-1, 1]) for (let i = 0; i < 4; i++) {
        const l = joint(g, [x * 0.24, 0.55, 0.32 - i * 0.18]);
        box(l, [0.5, 0.07, 0.07], [x * 0.25, 0.12, 0], 0x1a1a1e, [0, 0, x * 0.5]); box(l, [0.07, 0.6, 0.07], [x * 0.5, -0.15, 0], 0x1a1a1e);
        s.push({ part: l, axis: 'y', amp: 0.25, speed: 14, phase: i * 1.3 + (x > 0 ? 0 : Math.PI), walking: true });
      }
    },
    knight(g, s) {
      for (const x of [-1, 1]) { const l = joint(g, [x * 0.18, 0.55, 0]); box(l, [0.26, 0.55, 0.28], [0, -0.27, 0], 0x8f949e); s.push({ part: l, amp: 0.5, speed: 9, phase: x > 0 ? Math.PI : 0, walking: true }); }
      box(g, [0.76, 0.76, 0.46], [0, 0.92, 0], 0xc0c4cc); box(g, [0.78, 0.12, 0.48], [0, 0.6, 0], 0x6a4426); box(g, [0.1, 0.5, 0.02], [0, 0.98, 0.24], RED);
      box(g, [0.64, 0.64, 0.64], [0, 1.62, 0], 0xa0a6b0); box(g, [0.46, 0.06, 0.02], [0, 1.64, 0.33], 0x1d1d22); box(g, [0.1, 0.34, 0.5], [0, 2.06, -0.06], RED);
      const arm = joint(g, [0.5, 1.22, 0]); box(arm, [0.22, 0.6, 0.24], [0, -0.28, 0], 0xb0b4bc);
      box(arm, [0.08, 0.9, 0.04], [0, -0.48, 0.42], 0xe8ecf2, [Math.PI / 2, 0, 0]); box(arm, [0.3, 0.06, 0.08], [0, -0.58, 0.06], GOLD);
      s.push({ part: arm, amp: 0.4, speed: 4, always: true });
      box(g, [0.08, 0.7, 0.56], [-0.5, 0.92, 0.1], 0x2c4f9a); box(g, [0.02, 0.5, 0.1], [-0.55, 0.92, 0.1], GOLD); box(g, [0.02, 0.1, 0.36], [-0.55, 1.0, 0.1], GOLD);
    },
    salamander(g, s) {
      const body = joint(g, [0, 0, 0]);
      box(body, [0.5, 0.3, 1.1], [0, 0.25, 0], 0xe0461f); box(body, [0.42, 0.26, 0.4], [0, 0.3, 0.68], 0xe0461f);
      for (const z of [-0.3, 0.1, 0.45]) box(body, [0.12, 0.08, 0.14], [0, 0.43, z], 0xffb02e); // spots of fire
      eyes(body, 0.4, 0.88, 0.12, 0.08, 0xffe14d);
      const tail = joint(body, [0, 0.22, -0.55]); box(tail, [0.22, 0.16, 0.7], [0, 0, -0.35], 0xc8381a); box(tail, [0.16, 0.16, 0.18], [0, 0.1, -0.72], glow(0xffb02e));
      s.push({ part: tail, axis: 'y', amp: 0.5, speed: 7, always: true });
      for (const [x, z, ph] of [[-1, 0.35, 0], [1, 0.35, Math.PI], [-1, -0.3, Math.PI], [1, -0.3, 0]]) {
        const l = joint(body, [x * 0.3, 0.2, z]); box(l, [0.14, 0.2, 0.14], [x * 0.06, -0.1, 0], 0xa8301a);
        s.push({ part: l, amp: 0.6, speed: 12, phase: ph, walking: true });
      }
    },
    imp(g, s) {
      for (const x of [-1, 1]) { const l = joint(g, [x * 0.13, 0.36, 0]); box(l, [0.13, 0.36, 0.14], [0, -0.18, 0], 0x5a1520); s.push({ part: l, amp: 0.7, speed: 12, phase: x > 0 ? Math.PI : 0, walking: true }); }
      box(g, [0.46, 0.42, 0.32], [0, 0.56, 0], 0xa3242f); box(g, [0.5, 0.44, 0.44], [0, 1.0, 0.02], 0xb83040);
      for (const x of [-1, 1]) {
        box(g, [0.08, 0.24, 0.08], [x * 0.18, 1.3, 0], 0x2a1a1a, [0, 0, -x * 0.35]); // horns
        const arm = joint(g, [x * 0.3, 0.74, 0]); box(arm, [0.12, 0.34, 0.12], [0, -0.16, 0], 0xa3242f);
        s.push({ part: arm, amp: 0.8, speed: 9, phase: x > 0 ? 0 : Math.PI, always: true });
        const w = joint(g, [x * 0.2, 0.75, -0.17]); box(w, [0.45, 0.32, 0.03], [x * 0.24, 0.08, 0], 0x3a0f18);
        s.push({ part: w, axis: 'y', amp: 0.6 * x, speed: 14, always: true });
      }
      eyes(g, 1.04, 0.25, 0.11, 0.08, 0xffe14d); box(g, [0.18, 0.04, 0.02], [0, 0.88, 0.25], 0x2a0a0a);
      const tail = joint(g, [0, 0.45, -0.16]); box(tail, [0.05, 0.05, 0.45], [0, -0.05, -0.22], 0x5a1520); box(tail, [0.12, 0.12, 0.06], [0, -0.05, -0.46], 0x2a1a1a, [0, 0, 0.78]);
      s.push({ part: tail, axis: 'y', amp: 0.5, speed: 5, always: true });
    },
    phoenix(g, s) {
      const body = joint(g, [0, 1.1, 0]);
      box(body, [0.42, 0.42, 0.62], [0, 0, 0], 0xff8a1f); box(body, [0.34, 0.34, 0.34], [0, 0.3, 0.34], 0xffb02e);
      box(body, [0.1, 0.08, 0.2], [0, 0.26, 0.6], 0xffe14d); eyes(body, 0.36, 0.52, 0.1, 0.07, 0x2a0a0a, null);
      for (const [y, c] of [[0.55, 0xffe14d], [0.68, 0xff5a1a]]) box(body, [0.06, 0.18, 0.06], [0, y, 0.24], glow(c));
      for (const [i, c] of [[0, 0xff5a1a], [1, 0xffb02e], [2, 0xffe14d]]) box(body, [0.14, 0.06, 0.6], [(i - 1) * 0.12, -0.05 - i * 0.04, -0.55], glow(c), [0.3, 0, 0]);
      for (const x of [-1, 1]) {
        const w = joint(body, [x * 0.2, 0.08, 0]); box(w, [0.85, 0.05, 0.42], [x * 0.44, 0, 0], 0xff5a1a); box(w, [0.4, 0.05, 0.3], [x * 0.9, 0, -0.06], glow(0xffb02e));
        s.push({ part: w, axis: 'z', amp: 0.6 * x, speed: 8, always: true });
      }
      s.push({ part: body, hover: true, speed: 3 });
    },
    dragon(g, s) {
      const red = 0x8e1f1a, dark = 0x4a0f0c, belly = 0xe0a040;
      for (const [x, z, ph] of [[-1, 0.5, 0], [1, 0.5, Math.PI], [-1, -0.6, Math.PI], [1, -0.6, 0]]) {
        const l = joint(g, [x * 0.5, 0.7, z]); box(l, [0.34, 0.7, 0.38], [0, -0.35, 0], red); box(l, [0.4, 0.12, 0.5], [0, -0.68, 0.06], dark);
        s.push({ part: l, amp: 0.35, speed: 4, phase: ph, walking: true });
      }
      box(g, [1.1, 0.8, 1.8], [0, 1.1, 0], red); box(g, [0.8, 0.3, 1.4], [0, 0.76, 0.05], belly);
      for (const z of [-0.6, -0.2, 0.2, 0.6]) box(g, [0.12, 0.24, 0.2], [0, 1.6, z], dark);
      const neck = joint(g, [0, 1.4, 0.8]);
      box(neck, [0.46, 0.46, 0.7], [0, 0.3, 0.3], red); box(neck, [0.62, 0.5, 0.8], [0, 0.6, 0.8], red); box(neck, [0.5, 0.18, 0.5], [0, 0.42, 1.2], dark);
      for (const x of [-1, 1]) { box(neck, [0.14, 0.1, 0.04], [x * 0.18, 0.72, 1.21], glow(0xffe14d)); box(neck, [0.1, 0.36, 0.1], [x * 0.2, 1.0, 0.6], 0xf2ecd8, [-0.5, 0, 0]); }
      box(neck, [0.3, 0.1, 0.1], [0, 0.4, 1.48], glow(0xff8a1f)); // fire in its mouth
      s.push({ part: neck, amp: 0.12, speed: 2, always: true });
      const tail = joint(g, [0, 1.0, -0.9]); box(tail, [0.5, 0.4, 1.0], [0, -0.1, -0.5], red); box(tail, [0.3, 0.26, 0.8], [0, -0.2, -1.3], red); box(tail, [0.3, 0.3, 0.1], [0, 0, -1.7], dark);
      s.push({ part: tail, axis: 'y', amp: 0.35, speed: 2.5, always: true });
      for (const x of [-1, 1]) {
        const w = joint(g, [x * 0.5, 1.5, 0.1]); box(w, [1.6, 0.06, 1.1], [x * 0.85, 0.1, -0.2], dark); box(w, [0.1, 0.1, 1.2], [x * 1.6, 0.12, -0.2], red);
        s.push({ part: w, axis: 'z', amp: 0.35 * x, speed: 2.5, always: true });
      }
    },
    boss(g, s) {
      for (const x of [-1, 1]) { const l = joint(g, [x * 0.3, 0.8, 0]); box(l, [0.4, 0.8, 0.44], [0, -0.4, 0], 0x5a141c); s.push({ part: l, amp: 0.3, speed: 5, phase: x > 0 ? Math.PI : 0, walking: true }); }
      box(g, [1.2, 1.1, 0.7], [0, 1.35, 0], 0x8e1f2a); box(g, [0.8, 0.5, 0.04], [0, 1.4, 0.36], 0x5a141c);
      box(g, [1.3, 1.6, 0.06], [0, 1.2, -0.42], 0x2a0f22);
      box(g, [0.7, 0.62, 0.62], [0, 2.22, 0.05], 0xb02a35);
      for (const x of [-1, 1]) {
        box(g, [0.14, 0.1, 0.02], [x * 0.16, 2.26, 0.37], glow(0xffe14d));
        box(g, [0.12, 0.42, 0.12], [x * 0.3, 2.66, 0], 0xf2ecd8, [0, 0, -x * 0.4]);
        const arm = joint(g, [x * 0.74, 1.8, 0]); box(arm, [0.34, 0.9, 0.36], [0, -0.42, 0], 0x8e1f2a); box(arm, [0.4, 0.2, 0.4], [0, -0.92, 0], 0x5a141c);
        s.push({ part: arm, amp: 0.3, speed: 5, phase: x > 0 ? 0 : Math.PI, always: true });
        const w = joint(g, [x * 0.4, 1.8, -0.36]); box(w, [1.2, 0.9, 0.05], [x * 0.62, 0.2, -0.05], 0x3a0f18, [0, x * 0.3, 0]);
        s.push({ part: w, axis: 'y', amp: 0.35 * x, speed: 3, always: true });
      }
      for (const x of [-0.24, 0, 0.24]) box(g, [0.1, 0.18, 0.1], [x, 2.62, 0.1], GOLD);
      box(g, [0.56, 0.08, 0.56], [0, 2.55, 0.05], GOLD);
    },
  };
  const SIZE = { slime: 0.9, crow: 0.8, frog: 0.85, boar: 1, owl: 0.9, fox: 1, bat: 0.85, golem: 1.25, spider: 1, knight: 1.1, boss: 1.8, salamander: 1, imp: 1, phoenix: 1, dragon: 1.6, person: 1 };

  /** A character: kind is an enemy kind, or 'person' with { face, clothes }. */
  function make(kind, options = {}) {
    if (kind === 'person') return finish(person(options), 1);
    const g = new T.Group(), swing = [];
    (KINDS[kind] || KINDS.slime)(g, swing);
    return finish({ group: g, head: null, hair: null, front: null, swing }, SIZE[kind] || 1);
  }
  function finish(m, size) {
    const outer = new T.Group(); outer.add(m.group); m.group.scale.setScalar(size);
    m.inner = m.group; m.group = outer;
    m.animate = (time, moving, more = {}) => {
      for (const s of m.swing) {
        if (s.squash) { const k = 1 + Math.sin(time * s.speed) * 0.08; s.part.scale.set(1 + (1 - k) * 0.5, k, 1 + (1 - k) * 0.5); continue; }
        if (s.hover) { s.part.position.y = 1.1 + Math.sin(time * s.speed) * 0.12; continue; }
        const on = s.always || (s.walking && moving);
        s.part.rotation[s.axis || 'x'] = on ? Math.sin(time * s.speed + (s.phase || 0)) * s.amp : 0;
      }
      if (m.ride) m.ride.animate(time, moving, more);
      for (const w of m.worn || []) w(more.time ?? time, moving);
    };
    return m;
  }

  // ---------- rides ----------
  // A ride's boxes go in a group beside the person (so lifting the person to a seat does not lift the ride), or on the feet.
  // Every box a ride adds is marked userData.ride, so the next ride can take them all away. A person faces +z; hips are at
  // y 0.5, so sitting is the legs turned forward and the person lifted to the seat.
  const rbox = (parent, size, at, color, rot) => { const m = box(parent, size, at, color, rot); m.userData.ride = true; return m; };
  const WHEEL = 0x1d1d22, HUB = 0x9a9aa4;
  function wheel(parent, at, r, w = 0.08) {
    const g = joint(parent, at);
    if (r < 0.25) { rbox(g, [w, r * 2, r * 0.7], [0, 0, 0], WHEEL); rbox(g, [w, r * 0.7, r * 2], [0, 0, 0], WHEEL); } // small: two blocks
    else { // big: a rim of eight blocks and two spokes
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; rbox(g, [w, r * 0.85, 0.07], [0, Math.sin(a) * r, Math.cos(a) * r], WHEEL, [-a, 0, 0]); }
      rbox(g, [w * 0.5, r * 1.8, 0.03], [0, 0, 0], HUB); rbox(g, [w * 0.5, 0.03, r * 1.8], [0, 0, 0], HUB);
    }
    rbox(g, [w + 0.02, r * 0.35, r * 0.35], [0, 0, 0], HUB);
    return g;
  }
  const RIDES = {
    walk() { return {}; },
    drippy(g, m) {
      for (const leg of m.legs) {
        rbox(leg, [0.32, 0.16, 0.44], [0, -0.46, 0.06], 0xf4f4f0); rbox(leg, [0.34, 0.06, 0.46], [0, -0.53, 0.06], 0xe24b8a);
        rbox(leg, [0.33, 0.06, 0.12], [0, -0.4, 0.2], 0x38b2b8); rbox(leg, [0.06, 0.08, 0.2], [0.15, -0.42, 0.04], 0xe6c229);
      }
      const drops = [0, 1, 2].map(i => rbox(g, [0.06, 0.1, 0.06], [(i - 1) * 0.18, 0, -0.25 - i * 0.12], 0x5fc6ff));
      return { bounce: 0.09, animate(t, moving, { time = t }) {
        drops.forEach((d, i) => { const k = (time * 1.6 + i / 3) % 1; d.visible = moving; d.position.y = 0.3 * (1 - k); d.scale.setScalar(1 - k * 0.6); });
      } };
    },
    rollers(g, m) {
      for (const leg of m.legs) {
        rbox(leg, [0.3, 0.2, 0.42], [0, -0.42, 0.04], 0x2c3e8f);
        for (const z of [-0.14, 0, 0.14]) rbox(leg, [0.08, 0.1, 0.1], [0, -0.56, z + 0.04], 0xe6c229);
      }
      return { lift: 0.1, animate(t, moving) {
        // A glide: each leg pushes out to the side in turn, the arms swing wide.
        m.legs.forEach((l, i) => { l.rotation.x = 0; l.rotation.z = moving ? Math.max(0, Math.sin(t * 0.6 + i * Math.PI)) * 0.45 * (i ? 1 : -1) : 0; });
        m.arms.forEach((a, i) => { a.rotation.z = moving ? (i ? -1 : 1) * (0.3 + 0.2 * Math.sin(t * 0.6)) : 0; });
        m.inner.rotation.z = moving ? Math.sin(t * 0.6) * 0.06 : 0;
      } };
    },
    skate(g, m) {
      rbox(g, [0.4, 0.05, 1.05], [0, 0.13, 0], 0xd9453a); rbox(g, [0.36, 0.02, 0.9], [0, 0.165, 0], 0x2a2a33);
      for (const z of [-0.36, 0.36]) for (const x of [-0.14, 0.14]) rbox(g, [0.07, 0.08, 0.08], [x, 0.05, z], 0xf2f2f2);
      return { lift: 0.17, animate(t, moving) {
        // One foot pushes now and then; the other stands on the board.
        const push = moving ? Math.max(0, Math.sin(t * 0.35)) : 0;
        m.legs[0].rotation.x = 0; m.legs[1].rotation.x = -push * 0.7 + push * Math.sin(t * 1.2) * 0.4;
        m.legs[1].position.y = 0.5 - push * 0.12;
        m.arms.forEach((a, i) => { a.rotation.x = 0; a.rotation.z = (i ? -1 : 1) * 0.25; });
      } };
    },
    pogo(g, m) {
      const stick = joint(g, [0, 0, 0.28]);
      rbox(stick, [0.07, 1.25, 0.07], [0, 0.62, 0], 0x9a9aa4); rbox(stick, [0.1, 0.3, 0.1], [0, 0.2, 0], 0xd9453a); // the spring
      rbox(stick, [0.7, 0.07, 0.07], [0, 1.22, 0], 0x2a2a33);
      rbox(stick, [0.5, 0.05, 0.16], [0, 0.4, -0.08], 0x2a2a33); // the pegs
      return { lift: 0.4, animate(t, moving, { time = t }) {
        const up = Math.abs(Math.sin(time * 6)) * 0.3;
        g.position.y = up; m.inner.position.y = 0.4 + up;
        m.legs.forEach(l => { l.rotation.x = 0; l.rotation.z = 0; });
        m.arms.forEach(a => { a.rotation.x = -1.1; a.rotation.z = 0; });
      } };
    },
    scooter(g, m) {
      const red = 0x9c2f3a;
      rbox(g, [0.62, 0.16, 1.15], [0, 0.26, 0], red); rbox(g, [0.56, 0.12, 0.5], [0, 0.44, -0.18], 0x2a2a33);
      rbox(g, [0.6, 0.14, 0.46], [0, 0.63, -0.2], 0x3b3b3b); rbox(g, [0.56, 0.46, 0.1], [0, 0.9, -0.42], 0x3b3b3b); // seat and back
      rbox(g, [0.08, 0.7, 0.08], [0, 0.65, 0.48], red, [-0.3, 0, 0]); rbox(g, [0.5, 0.06, 0.06], [0, 1.0, 0.58], 0x2a2a33);
      // The basket, in wire.
      for (const [w, h, d, x, y, z] of [[0.42, 0.04, 0.04, 0, 0.62, 0.8], [0.42, 0.04, 0.04, 0, 0.88, 0.8], [0.42, 0.04, 0.04, 0, 0.88, 0.58],
        [0.04, 0.3, 0.26, -0.2, 0.75, 0.69], [0.04, 0.3, 0.26, 0.2, 0.75, 0.69], [0.42, 0.04, 0.26, 0, 0.62, 0.69]]) rbox(g, [w, h, d], [x, y, z], 0xc9c9cf);
      rbox(g, [0.16, 0.12, 0.12], [0.08, 0.72, 0.7], 0xe6c229); // something bought
      const wheels = [[-0.3, 0.42], [0.3, 0.42], [-0.3, -0.42], [0.3, -0.42]].map(([x, z]) => wheel(g, [x, 0.15, z], 0.15));
      return { lift: 0.21, z: -0.2, animate(t, moving) {
        wheels.forEach(w => { w.rotation.x = t * 0.9; });
        m.legs.forEach(l => { l.rotation.x = -1.45; l.rotation.z = 0; });
        m.arms.forEach(a => { a.rotation.x = -1.15; a.rotation.z = 0; });
      } };
    },
    bike(g, m) {
      const frame = 0x2f8f4e;
      const back = wheel(g, [0, 0.34, -0.5], 0.34, 0.06), front = wheel(g, [0, 0.34, 0.55], 0.34, 0.06);
      rbox(g, [0.06, 0.06, 0.85], [0, 0.62, 0.02], frame); rbox(g, [0.06, 0.55, 0.06], [0, 0.6, -0.22], frame, [0.35, 0, 0]);
      rbox(g, [0.06, 0.06, 0.6], [0, 0.4, -0.2], frame, [-0.5, 0, 0]); rbox(g, [0.06, 0.6, 0.06], [0, 0.7, 0.5], frame, [-0.3, 0, 0]);
      rbox(g, [0.2, 0.06, 0.3], [0, 0.88, -0.3], 0x2a2a33); rbox(g, [0.6, 0.05, 0.05], [0, 1.0, 0.6], 0x2a2a33);
      const crank = joint(g, [0, 0.36, -0.12]); rbox(crank, [0.04, 0.3, 0.05], [0, 0, 0], HUB);
      return { lift: 0.38, z: -0.25, animate(t, moving) {
        for (const w of [back, front]) w.rotation.x = t * 1.2;
        crank.rotation.x = t * 0.8;
        m.legs.forEach((l, i) => { l.rotation.z = 0; l.rotation.x = -0.85 + Math.sin(t * 0.8 + i * Math.PI) * 0.45; });
        m.arms.forEach(a => { a.rotation.x = -1.2; a.rotation.z = 0; });
        m.inner.rotation.x = 0.15;
      } };
    },
    car(g, m) {
      const paint = 0xe6c229;
      rbox(g, [0.95, 0.4, 1.5], [0, 0.42, 0], paint); rbox(g, [0.95, 0.18, 0.4], [0, 0.71, 0.55], paint); // body, bonnet
      rbox(g, [0.85, 0.3, 0.06], [0, 0.82, 0.38], 0x9fd3ff); // the windscreen
      rbox(g, [0.95, 0.2, 0.1], [0, 0.71, -0.72], paint);
      for (const x of [-0.3, 0.3]) rbox(g, [0.14, 0.1, 0.04], [x, 0.5, 0.76], 0xfff3b0); // lights
      rbox(g, [0.04, 0.24, 0.24], [0, 0.95, 0.2], 0x2a2a33, [-0.6, 0, 0]); // the wheel you steer with
      const wheels = [[-0.5, 0.48], [0.5, 0.48], [-0.5, -0.48], [0.5, -0.48]].map(([x, z]) => wheel(g, [x, 0.2, z], 0.2, 0.12));
      return { lift: 0.18, z: -0.15, animate(t, moving) {
        wheels.forEach(w => { w.rotation.x = t * 1.1; });
        g.rotation.z = moving ? Math.sin(t * 0.5) * 0.02 : 0;
        m.legs.forEach(l => { l.rotation.x = -1.45; l.rotation.z = 0; });
        m.arms.forEach(a => { a.rotation.x = -1.0; a.rotation.z = 0; });
      } };
    },
  };
  /** Puts a person (from make('person')) on a ride from rides.js, taking away the last one. Returns { id, group }. */
  function ride(m, id) {
    if (!m.legs) return null;
    const gone = []; m.group.traverse(o => { if (o.userData.ride) gone.push(o); });
    for (const o of gone) o.parent?.remove(o);
    m.group.getObjectByName('ride')?.removeFromParent();
    // Back to standing.
    m.inner.position.set(0, 0, 0); m.inner.rotation.set(0, 0, 0);
    for (const p of [...m.legs, ...m.arms]) { p.rotation.set(0, 0, 0); }
    m.legs.forEach(l => { l.position.y = 0.5; });
    const g = new T.Group(); g.name = 'ride'; m.group.add(g);
    const r = (RIDES[id] || RIDES.walk)(g, m) || {};
    const lift = r.lift || 0, back = r.z || 0, bounce = r.bounce || 0;
    m.ride = { id: RIDES[id] ? id : 'walk', group: g,
      animate(t, moving, more) {
        m.inner.position.set(0, lift + (moving && bounce ? Math.abs(Math.sin(t * 0.5)) * bounce : 0), back);
        r.animate?.(t, moving, more);
      } };
    if (id === 'walk' || !RIDES[id]) m.ride.animate = (t, moving, { air = 0 } = {}) => { if (air > 0.05) m.legs.forEach((l, i) => { l.rotation.x = i ? -0.5 : 0.3; }); };
    return { id: m.ride.id, group: g };
  }

  // ---------- things worn (loot.js) ----------
  // Every box worn is marked userData.worn, so wearing again takes them all away. Epic and legendary things glow a little,
  // and legendary ones pulse. Each part that moves gives a function of (time, moving), run by animate.
  const shine = new Map();
  function lit(color, rarity) {
    if (rarity !== 'epic' && rarity !== 'legendary') return mat(color);
    const k = `${rarity}${color}`;
    if (!shine.has(k)) shine.set(k, new T.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: rarity === 'legendary' ? 0.5 : 0.3 }));
    return shine.get(k);
  }
  const wbox = (parent, size, at, color, rot) => { const m = box(parent, size, at, color, rot); m.userData.worn = true; return m; };
  const wjoint = (parent, at) => { const g = joint(parent, at); g.userData.worn = true; return g; };
  const RAINBOW = [0xe8413c, 0xf29b30, 0xf2dc3a, 0x4fbf4a, 0x3b7dd8, 0x8a4fd1];
  const WEAR = {
    hat(m, { shape, color }, c) {
      const h = wjoint(m.head, [0, H, 0]), dark = mat(darker(color, 0.3));
      if (shape === 'brim') { wbox(h, [0.95, 0.05, 0.95], [0, 0.04, 0], c); wbox(h, [0.6, 0.2, 0.6], [0, 0.15, 0], c); wbox(h, [0.62, 0.05, 0.62], [0, 0.08, 0], 0xb32638); }
      else if (shape === 'cap') { wbox(h, [0.68, 0.2, 0.68], [0, 0.08, 0], c); wbox(h, [0.1, 0.12, 0.1], [0, 0.24, 0], dark); }
      else if (shape === 'helmet') { wbox(h, [0.72, 0.24, 0.72], [0, 0.08, 0], c); wbox(h, [0.16, 0.12, 0.06], [0, 0.06, 0.37], glow(0xfff6c0)); }
      else if (shape === 'helm') { wbox(h, [0.72, 0.22, 0.72], [0, 0.06, 0], c); for (const s of [-1, 1]) wbox(h, [0.06, 0.5, 0.6], [s * 0.36, -0.2, -0.04], c); wbox(h, [0.08, 0.24, 0.08], [0, 0.28, -0.1], 0xb32638); }
      else if (shape === 'horns') { wbox(h, [0.7, 0.08, 0.7], [0, 0.02, 0], dark); for (const s of [-1, 1]) { wbox(h, [0.12, 0.26, 0.12], [s * 0.26, 0.14, 0], c, [0, 0, -s * 0.5]); wbox(h, [0.09, 0.16, 0.09], [s * 0.36, 0.32, 0], c, [0, 0, -s * 0.9]); } }
      else if (shape === 'cone') { [[0.9, 0.05], [0.56, 0.18], [0.4, 0.18], [0.24, 0.16], [0.12, 0.12]].reduce((y, [w, hh]) => { wbox(h, [w, hh, w], [0, y + hh / 2, 0], c); return y + hh; }, 0.02); wbox(h, [0.58, 0.05, 0.58], [0, 0.12, 0], glow(0xffd24a)); }
      else if (shape === 'crown') { for (const [x, z, w, d] of [[0, 0.3, 0.64, 0.06], [0, -0.3, 0.64, 0.06], [0.3, 0, 0.06, 0.64], [-0.3, 0, 0.06, 0.64]]) wbox(h, [w, 0.16, d], [x, 0.08, z], c); for (const [x, z] of [[0, 0.3], [0.3, 0], [-0.3, 0], [0, -0.3]]) wbox(h, [0.08, 0.12, 0.08], [x, 0.22, z], c); wbox(h, [0.08, 0.08, 0.03], [0, 0.08, 0.33], glow(0xe8413c)); }
      return null;
    },
    glasses(m, { shape, color }, c) {
      const f = wjoint(m.head, [0, 0.03, H + 0.03]), lens = s => [s * 0.14, 0, 0];
      if (shape === 'round' || shape === 'shades') { for (const s of [-1, 1]) wbox(f, [0.18, 0.15, 0.03], lens(s), shape === 'shades' ? c : 0x2b2b30); if (shape === 'round') for (const s of [-1, 1]) wbox(f, [0.12, 0.09, 0.035], lens(s), 0xd8eef8); wbox(f, [0.1, 0.03, 0.03], [0, 0.03, 0], c); }
      else if (shape === 'goggles') { wbox(f, [0.7, 0.07, 0.05], [0, 0, -0.04], c); for (const s of [-1, 1]) { wbox(f, [0.19, 0.17, 0.06], lens(s), 0x3a3a40); wbox(f, [0.13, 0.11, 0.065], lens(s), 0x9fd8ff); } }
      else if (shape === 'monocle') { wbox(f, [0.16, 0.16, 0.03], lens(1), c); wbox(f, [0.11, 0.11, 0.035], lens(1), 0xd8eef8); wbox(f, [0.02, 0.3, 0.02], [0.2, -0.2, 0], c); }
      else if (shape === 'visor') { wbox(f, [0.58, 0.1, 0.04], [0, 0, 0], c); }
      else if (shape === 'stars') { for (const s of [-1, 1]) { wbox(f, [0.18, 0.08, 0.03], lens(s), c); wbox(f, [0.08, 0.18, 0.03], lens(s), c); } wbox(f, [0.1, 0.03, 0.03], [0, 0.02, 0], c); }
      return null;
    },
    beard(m, { shape }, c) {
      const b = wjoint(m.head, [0, -0.16, H + 0.02]);
      if (shape === 'stubble') { wbox(b, [0.5, 0.16, 0.02], [0, -0.04, 0], c); return null; }
      if (shape === 'goatee') { wbox(b, [0.16, 0.18, 0.06], [0, -0.12, 0.01], c); wbox(b, [0.3, 0.04, 0.03], [0, 0.06, 0], c); return null; }
      wbox(b, [0.58, 0.2, 0.08], [0, -0.06, 0], c); wbox(b, [0.42, 0.26, 0.08], [0, -0.28, 0.01], c); const tip = wbox(b, [0.22, 0.2, 0.08], [0, -0.5, 0.02], c);
      return t => { tip.rotation.z = Math.sin(t * 2) * 0.08; };
    },
    suit(m, { shape, color }, c) {
      for (const s of m.shirts) s.material = c;
      if (shape === 'metal') { const b = wjoint(m.inner, [0, 0.86, 0]); wbox(b, [0.76, 0.06, 0.46], [0, 0.2, 0], mat(darker(color, 0.25))); wbox(b, [0.76, 0.06, 0.46], [0, -0.2, 0], mat(darker(color, 0.25))); }
      if (shape === 'straps') { const b = wjoint(m.inner, [0, 0.86, 0]); for (const s of [-1, 1]) wbox(b, [0.08, 0.5, 0.44], [s * 0.2, 0.05, 0], mat(darker(color, 0.2))); }
      return null;
    },
    cape(m, { shape, color }, c) {
      const j = wjoint(m.inner, [0, 1.2, -0.23]);
      if (shape === 'wings') {
        const w = [-1, 1].map(s => { const k = wjoint(j, [s * 0.12, -0.1, 0]); wbox(k, [0.6, 0.45, 0.04], [s * 0.32, -0.1, 0], c); wbox(k, [0.3, 0.2, 0.04], [s * 0.5, 0.18, 0], c); return [k, s]; });
        return (t, moving) => { for (const [k, s] of w) k.rotation.y = s * (0.35 + Math.sin(t * (moving ? 9 : 3)) * 0.25); };
      }
      wbox(j, [0.74, 0.08, 0.1], [0, 0.02, 0.02], mat(darker(color, 0.25)));
      wbox(j, [0.72, 0.92, 0.04], [0, -0.48, 0], c);
      return (t, moving) => { j.rotation.x = (moving ? 0.35 : 0.08) + Math.sin(t * (moving ? 6 : 1.6)) * 0.06; };
    },
    weapon(m, { shape, color }, c) {
      const hand = wjoint(m.arms[0], [0, -0.64, 0.12]), wood = mat(0x7a4f2a), grip = mat(0x2b2220);
      hand.rotation.x = Math.PI / 2 - 0.3;
      if (shape === 'stick') { wbox(hand, [0.07, 0.8, 0.07], [0, 0.3, 0], c, [0, 0, 0.1]); wbox(hand, [0.05, 0.18, 0.05], [0.08, 0.5, 0], c, [0, 0, -0.6]); }
      else if (shape === 'sword' || shape === 'katana') {
        const long = shape === 'katana'; wbox(hand, [0.07, 0.22, 0.07], [0, 0, 0], grip);
        wbox(hand, long ? [0.08, 0.05, 0.08] : [0.3, 0.06, 0.08], [0, 0.13, 0], long ? glow(0xffd24a) : mat(0x9a7a3a));
        wbox(hand, [0.08, long ? 1.0 : 0.72, 0.03], [0, long ? 0.66 : 0.52, 0], c);
      } else if (shape === 'spear') { wbox(hand, [0.06, 1.4, 0.06], [0, 0.3, 0], wood); wbox(hand, [0.12, 0.22, 0.04], [0, 1.08, 0], c); }
      else if (shape === 'pick') { wbox(hand, [0.07, 0.8, 0.07], [0, 0.3, 0], wood); wbox(hand, [0.6, 0.08, 0.08], [0, 0.68, 0], c, [0, 0, 0.12]); }
      else if (shape === 'staff') {
        wbox(hand, [0.07, 1.2, 0.07], [0, 0.3, 0], mat(0x3a2a20)); const gem = wbox(hand, [0.16, 0.16, 0.16], [0, 0.98, 0], glow(color));
        return t => { gem.rotation.y = t * 2; gem.rotation.x = t; gem.scale.setScalar(1 + Math.sin(t * 5) * 0.12); };
      }
      return null;
    },
    aura(m, { shape, color }, c) {
      const g = wjoint(m.group, [0, 0, 0]);
      if (shape === 'ring') {
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; wbox(g, [0.18, 0.03, 0.1], [Math.sin(a) * 0.7, 0.03, Math.cos(a) * 0.7], c, [0, a, 0]); }
        return t => { g.rotation.y = t * 0.6; };
      }
      if (shape === 'halo') {
        const top = wjoint(m.head, [0, H + 0.3, 0]);
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; wbox(top, [0.16, 0.04, 0.06], [Math.sin(a) * 0.34, 0, Math.cos(a) * 0.34], glow(color), [0, a, 0]); }
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; wbox(g, [0.16, 0.02, 0.08], [Math.sin(a) * 0.8, 0.02, Math.cos(a) * 0.8], glow(color), [0, a, 0]); }
        return t => { top.rotation.y = t; top.position.y = H + 0.3 + Math.sin(t * 2) * 0.03; g.rotation.y = -t * 0.4; };
      }
      const motes = Array.from({ length: 12 }, (_, i) => wbox(g, [0.07, 0.07, 0.07], [0, 0, 0], glow(color)));
      return t => motes.forEach((b, i) => {
        const k = (t * 0.35 + i / motes.length) % 1, a = i * 2.4 + t * 0.8;
        b.position.set(Math.sin(a) * (0.55 + 0.1 * Math.sin(i)), 0.1 + k * 1.9, Math.cos(a) * (0.55 + 0.1 * Math.sin(i))); b.scale.setScalar(1 - k * 0.7);
      });
    },
    ride(m, { shape, color }, c) {
      // Behind you while you move: dust or leaves kicked up, sparks, flames, or a rainbow.
      const g = wjoint(m.group, [0, 0, 0]), n = shape === 'rainbow' ? RAINBOW.length : 10;
      const bits = Array.from({ length: n }, (_, i) => shape === 'rainbow'
        ? wbox(g, [0.5, 0.06, 1.4], [0, 0.12 + i * 0.06, -1.05], glow(RAINBOW[i]))
        : wbox(g, [0.12, 0.12, 0.12], [0, 0, 0], shape === 'trail' ? c : glow(shape === 'flames' && i % 2 ? 0xffd24a : color)));
      return (t, moving) => {
        g.visible = moving;
        if (!moving) return;
        if (shape === 'rainbow') { bits.forEach((b, i) => { b.position.y = 0.12 + i * 0.06 + Math.sin(t * 6 - i) * 0.02; }); return; }
        bits.forEach((b, i) => {
          const k = (t * (shape === 'trail' ? 1.6 : 2.6) + i / n) % 1, side = Math.sin(i * 7.1) * 0.35;
          const up = shape === 'flames' ? k * 0.8 : shape === 'sparks' ? Math.abs(Math.sin(k * Math.PI)) * 0.5 : k * 0.3;
          b.position.set(side * (1 + k), 0.08 + up, -0.35 - k * 1.1); b.scale.setScalar(Math.max(0.05, 1 - k));
          b.rotation.set(t * 3 + i, t * 2, 0);
        });
      };
    },
  };
  /** Dresses a person (from make('person')) in worn ({ slot: id }), taking away what was worn before. */
  function wear(m, worn = {}) {
    if (!m.legs) return;
    const gone = []; m.group.traverse(o => { if (o.userData.worn) gone.push(o); });
    for (const o of gone) o.parent?.remove(o);
    for (const s of m.shirts || []) s.material = s.userData.own;
    m.worn = [];
    const L = root.Loot;
    for (const slot of Object.keys(WEAR)) {
      const item = L?.BY_ID.get(worn?.[slot]);
      if (!item || item.slot !== slot) continue;
      const f = WEAR[slot](m, item.look, lit(item.look.color, item.rarity));
      if (f) m.worn.push(f);
      const c = lit(item.look.color, item.rarity);
      if (item.rarity === 'legendary') m.worn.push(t => { c.emissiveIntensity = 0.4 + Math.sin(t * 3) * 0.2; });
    }
  }
  root.Models = { HEADS, HAIR, SIZE, KINDS: Object.keys(KINDS), has: kind => kind === 'person' || !!KINDS[kind], make, ride, wear, WEAR: Object.keys(WEAR), RIDES: Object.keys(RIDES) };
})(window);
