/* Watashiwa's characters, built from boxes: a model for every kind of enemy, and people whose head shape, hair style and
   colours come from their face in Faces (the front of the head carries the face itself, from faces.js).
   Models.make(kind, { face }) -> { group, head, hair, front, animate(time, moving) }. Every model faces +z. */
(root => {
  const T = root.THREE;
  const materials = new Map();
  const mat = color => { if (!materials.has(color)) materials.set(color, new T.MeshLambertMaterial({ color })); return materials.get(color); };
  const glow = color => { const k = `glow${color}`; if (!materials.has(k)) materials.set(k, new T.MeshBasicMaterial({ color })); return materials.get(k); };
  const hex = c => typeof c === 'string' ? parseInt(c.slice(1), 16) : c;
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

  function person({ face = null, clothes = null } = {}) {
    const F = root.Face, a = face ? F.sanitize(face) : null;
    const skin = a ? hex(F.SKIN[a.face.skin] || F.SKIN[1]) : 0xf1c7a0;
    const hairColor = a ? hex(F.HAIR_COLORS[a.hair.color] || F.HAIR_COLORS[1]) : 0x3b2a20;
    const shirt = clothes ?? (a ? hex(F.FAVOURITE[a.color] ?? 0x3b6fd1) : 0x3b6fd1);
    const g = new T.Group(), swing = [];
    for (const s of [-1, 1]) { const j = joint(g, [s * 0.17, 0.5, 0]); box(j, [0.26, 0.5, 0.26], [0, -0.25, 0], 0x333344); swing.push({ part: j, amp: 0.6, speed: 10, phase: s > 0 ? Math.PI : 0, walking: true }); }
    box(g, [0.72, 0.72, 0.42], [0, 0.86, 0], shirt);
    for (const s of [-1, 1]) { const j = joint(g, [s * 0.47, 1.18, 0]); box(j, [0.2, 0.62, 0.22], [0, -0.28, 0], shirt); box(j, [0.18, 0.12, 0.2], [0, -0.64, 0], skin); swing.push({ part: j, amp: 0.5, speed: 10, phase: s > 0 ? 0 : Math.PI, walking: true }); }
    const head = joint(g, [0, 1.53, 0]);
    head.scale.set(...(HEADS[a?.face.shape] || HEADS.round));
    const front = new T.MeshLambertMaterial({ color: 0xffffff });
    const skinM = mat(skin);
    box(head, [0.62, 0.62, 0.62], [0, 0, 0], skinM).material = [skinM, skinM, skinM, skinM, front, skinM];
    if (a?.face.shape === 'pointed') box(head, [0.36, 0.12, 0.4], [0, -H - 0.05, 0.08], skin);
    for (const s of [-1, 1]) box(head, [0.06, 0.14, 0.1], [s * (H + 0.03), 0, 0], skin); // ears
    const hair = joint(head, [0, 0, 0]);
    (HAIR[a?.hair.style] || HAIR.crop)(hair, hairColor);
    return { group: g, head, hair, front, swing };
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
  const SIZE = { slime: 0.9, crow: 0.8, frog: 0.85, boar: 1, owl: 0.9, fox: 1, bat: 0.85, golem: 1.25, spider: 1, knight: 1.1, boss: 1.8, person: 1 };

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
    m.animate = (time, moving) => {
      for (const s of m.swing) {
        if (s.squash) { const k = 1 + Math.sin(time * s.speed) * 0.08; s.part.scale.set(1 + (1 - k) * 0.5, k, 1 + (1 - k) * 0.5); continue; }
        if (s.hover) { s.part.position.y = 1.1 + Math.sin(time * s.speed) * 0.12; continue; }
        const on = s.always || (s.walking && moving);
        s.part.rotation[s.axis || 'x'] = on ? Math.sin(time * s.speed + (s.phase || 0)) * s.amp : 0;
      }
    };
    return m;
  }
  root.Models = { HEADS, HAIR, SIZE, KINDS: Object.keys(KINDS), has: kind => kind === 'person' || !!KINDS[kind], make };
})(window);
