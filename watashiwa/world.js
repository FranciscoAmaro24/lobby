/* Watashiwa's island in 3D: blocks drawn at a third of the screen's resolution and shown with hard pixels. Areas lie one
   after another from the village (the start) to the castle; a gate stands between each, open once the area before it
   is done (Areas.open). You walk with the controls from input.js; walking into an enemy calls onMeet. */
(root => {
  const T = root.THREE, Move = root.Move;
  const SCALE = 3; // each drawn pixel is SCALE × SCALE pixels on the screen
  const HALF = 18; // the island runs from x = -HALF to HALF
  // Each area is a band of the island: [id, z where it starts, z where it ends]. Walking forward is towards -z.
  const BANDS = [['village', 12, -20], ['forest', -20, -55], ['caves', -55, -88], ['castle', -88, -116], ['volcano', -116, -155]];
  const SPAWN = { x: 0, z: 6 }, MEET = 1.2, RADIUS = 0.3;
  const GROUND = { village: [0x74c45a, 0x6ab752], forest: [0x3f8f3a, 0x37803a], caves: [0x77716a, 0x6c665f], castle: [0x9b9aa4, 0x8f8e98], volcano: [0x3a2f2c, 0x322826] };
  const CLOTHES = { slime: 0x5ed46a, crow: 0x2a2a33, frog: 0x49a84a, boar: 0x7a5233, owl: 0x9a7a55, fox: 0xe07a2f, bat: 0x5a3b78, golem: 0x7f7f86, spider: 0x222226, knight: 0xc0c4cc, salamander: 0xe0461f, imp: 0xa3242f, phoenix: 0xff8a1f };
  // One large mark each, so it still reads at a third of the resolution: what the enemy asks, and in what colour.
  const SIGN = { read: ['あ', '#e07a1f'], recall: ['a', '#2f6fd1'], listen: ['♪', '#8a52c9'], word: ['語', '#c8323f'] };
  const COUNT = { village: 6, forest: 7, caves: 7, castle: 4, volcano: 7 };
  // Each area's boss, where it stands: it does not wander.
  const BOSSES = { boss: { x: 0, z: -106 }, dragon: { x: 0, z: -146 } };
  // Lava rivers in the volcano, each with two bridges; they glow and cannot be walked on.
  const LAVA = [{ z: -125, bridges: [-12, 6] }, { z: -136, bridges: [-4, 13] }];

  const areaAt = z => (BANDS.find(([, top, bottom]) => z <= top && z > bottom) || BANDS[z > 0 ? 0 : BANDS.length - 1])[0];
  const band = id => BANDS.find(b => b[0] === id);
  function seeded(seed) {
    return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /** The island's blocks, as one list of boxes, and which ground tiles cannot be walked on. */
  function layout() {
    const rng = seeded(7), boxes = [], solid = new Set(), gates = [];
    const tile = (x, z) => `${Math.floor(x)},${Math.floor(z)}`;
    const box = (x, y, z, w, h, d, color) => boxes.push({ x, y, z, w, h, d, color });
    const block = (x, z, w, d) => { for (let i = Math.floor(x - w / 2); i < x + w / 2; i++) for (let j = Math.floor(z - d / 2); j < z + d / 2; j++) solid.add(`${i},${j}`); };
    const free = (x, z) => Math.abs(x) > 2.5 && !solid.has(tile(x, z)) && Math.hypot(x - SPAWN.x, z - SPAWN.z) > 4;
    for (const [id, top, bottom] of BANDS) {
      for (let x = -HALF; x < HALF; x++) for (let z = Math.floor(bottom) + 1; z <= top; z++) {
        const [a, b] = GROUND[id];
        box(x + 0.5, -0.5, z - 0.5, 1, 1, 1, rng() < 0.5 ? a : b);
      }
      // A wall with a gate at the start of every area after the village.
      if (id !== 'village') {
        for (let x = -HALF; x < HALF; x++) if (Math.abs(x + 0.5) > 2) { box(x + 0.5, 0.75, top - 0.5, 1, 1.5, 1, 0x6d6a66); solid.add(tile(x + 0.5, top - 0.5)); }
        gates.push({ area: id, z: top - 0.5 });
      }
    }
    const place = (n, make) => { for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) { const p = make(); if (p) i++; } };
    // Village: houses with roofs.
    for (const [x, z] of [[-9, 0], [9, -2], [-8, -12], [10, -13], [-12, 8], [12, 7]]) {
      box(x, 1, z, 4, 2, 4, 0xe8d8b8); box(x, 2.4, z, 4.6, 0.8, 4.6, 0xb5442f); box(x, 0.6, z + 2.01, 0.9, 1.2, 0.05, 0x6b4426); block(x, z, 4, 4);
    }
    // Forest: trees.
    place(70, () => {
      const [, top, bottom] = band('forest'), x = (rng() * 2 - 1) * (HALF - 1), z = bottom + 1 + rng() * (top - bottom - 3);
      if (!free(x, z)) return false;
      const h = 1.5 + rng() * 2, cx = Math.floor(x) + 0.5, cz = Math.floor(z) + 0.5;
      box(cx, h / 2, cz, 0.6, h, 0.6, 0x6b4a2b); box(cx, h + 0.6, cz, 2, 1.6, 2, rng() < 0.5 ? 0x2f7a32 : 0x3a8c3c); block(cx, cz, 1, 1);
      return true;
    });
    // Caves: rocks and pillars.
    place(45, () => {
      const [, top, bottom] = band('caves'), x = (rng() * 2 - 1) * (HALF - 1), z = bottom + 1 + rng() * (top - bottom - 3);
      if (!free(x, z)) return false;
      const h = 0.8 + rng() * 3.5, cx = Math.floor(x) + 0.5, cz = Math.floor(z) + 0.5;
      box(cx, h / 2, cz, 1, h, 1, rng() < 0.5 ? 0x55504a : 0x5f5a54); block(cx, cz, 1, 1);
      return true;
    });
    // Castle: towers in the corners and a keep at the back.
    for (const [x, z] of [[-14, -92], [14, -92], [-14, -112], [14, -112]]) { box(x, 3, z, 3, 6, 3, 0x7d7c86); box(x, 6.4, z, 3.6, 0.8, 3.6, 0x6a6974); block(x, z, 3, 3); }
    // The keep, with a passage through the middle to the volcano's gate.
    for (const x of [-5, 5]) { box(x, 4, -114, 6, 8, 3, 0x7d7c86); block(x, -114, 6, 3); }
    box(0, 6.5, -114, 4, 3, 3, 0x7d7c86);
    // Volcano: dark rocks, lava rivers with bridges, and the mountain at the far end.
    const lava = [];
    for (const { z, bridges } of LAVA) for (let x = -HALF; x < HALF; x++) {
      const cx = x + 0.5;
      if (bridges.some(b => Math.abs(cx - b) < 1.5)) { box(cx, 0.05, z, 1, 0.3, 3.2, 0x6b4a2b); continue; }
      for (const dz of [-1, 0, 1]) { lava.push({ x: cx, y: -0.2, z: z + dz, w: 1, h: 0.45, d: 1 }); solid.add(tile(cx, z + dz)); }
    }
    place(30, () => {
      const [, top, bottom] = band('volcano'), x = (rng() * 2 - 1) * (HALF - 1), z = bottom + 12 + rng() * (top - bottom - 15);
      if (!free(x, z) || LAVA.some(l => Math.abs(z - l.z) < 3)) return false;
      const h = 0.6 + rng() * 2, cx = Math.floor(x) + 0.5, cz = Math.floor(z) + 0.5;
      box(cx, h / 2, cz, 1, h, 1, rng() < 0.5 ? 0x2a2220 : 0x45302a); block(cx, cz, 1, 1);
      return true;
    });
    for (let i = 0; i < 6; i++) { // the mountain, in layers, behind the dragon
      const w = 22 - i * 3.4;
      box(0, i * 1.6 + 0.8, -153 + i * 0.4, w, 1.6, 6 - i * 0.6, i % 2 ? 0x3a2f2c : 0x2e2522);
    }
    block(0, -153, 22, 5);
    lava.push({ x: 0, y: 9.7, z: -151, w: 3, h: 0.3, d: 2.4 });
    return { boxes, solid, gates, tile, lava };
  }

  /** All the boxes in one draw call. */
  function instanced(boxes) {
    const mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial(), boxes.length);
    const m = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color();
    boxes.forEach((b, i) => {
      mesh.setMatrixAt(i, m.compose(new T.Vector3(b.x, b.y, b.z), q, new T.Vector3(b.w, b.h, b.d)));
      mesh.setColorAt(i, c.setHex(b.color));
    });
    return mesh;
  }

  const withFace = (part, texture) => { part.front.map = texture; part.front.needsUpdate = true; };

  /** A sign above an enemy saying how it asks. */
  function sign([text, color]) {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d');
    x.fillStyle = color; x.fillRect(0, 0, 32, 32); x.fillStyle = '#fff'; x.fillRect(2, 2, 28, 28); x.fillStyle = color;
    x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 16, 17);
    const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter; t.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(0.75, 0.75, 1);
    return s;
  }

  /** A name over another player's head. */
  function nameSign(text) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 24;
    const x = c.getContext('2d');
    x.font = 'bold 15px sans-serif'; const w = Math.min(124, x.measureText(text).width + 12);
    x.fillStyle = 'rgba(29, 29, 34, 0.8)'; x.fillRect((128 - w) / 2, 2, w, 20);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 13, 120);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(1.6, 0.3, 1);
    return s;
  }

  /**
   * canvas: where to draw. me: { username, face }. people: others, the same way. save: Watashiwa's save (for where you
   * stood). open(): the areas open now. onMeet(enemy): walked into one. onBlocked(areaId): walked into a closed gate.
   */
  function create(canvas, { me, people = [], save = null, open = () => ['village'], onMeet = () => {}, onBlocked = () => {}, calm = false }) {
    const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' });
    renderer.setPixelRatio(1);
    const sky = 0x8ec5e8, scene = new T.Scene();
    scene.background = new T.Color(sky); scene.fog = new T.Fog(sky, 22, 58);
    scene.add(new T.HemisphereLight(0xffffff, 0x4a5a40, 1.6));
    const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(6, 12, 4); scene.add(sun);
    const camera = new T.PerspectiveCamera(55, 1, 0.1, 120);
    const water = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshLambertMaterial({ color: 0x3f7fc0 }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, -0.9, -50); scene.add(water);
    const map = layout(); scene.add(instanced(map.boxes));
    // Lava: drawn without light, so it glows; its colour breathes.
    const lavaMat = new T.MeshBasicMaterial({ color: 0xff5a1a });
    const lavaMesh = instanced(map.lava.map(b => ({ ...b, color: 0xffffff }))); lavaMesh.material = lavaMat; scene.add(lavaMesh);
    // Smoke from the top of the volcano.
    const smoke = [0, 1, 2, 3, 4].map(i => { const m = new T.Mesh(new T.BoxGeometry(1.4, 1.4, 1.4), new T.MeshLambertMaterial({ color: 0x5a5452, transparent: true, opacity: 0.7 })); m.userData.k = i / 5; scene.add(m); return m; });
    // The sky turns red past the castle.
    const skies = { normal: new T.Color(sky), volcano: new T.Color(0x6b2a22) };
    const gates = map.gates.map(g => {
      const m = new T.Mesh(new T.BoxGeometry(5, 2, 0.6), new T.MeshLambertMaterial({ color: 0x8a4b2a }));
      m.position.set(0, 1, g.z); scene.add(m);
      return { ...g, mesh: m };
    });
    const isOpen = id => open().includes(id);
    const gateAt = (x, z) => gates.find(g => Math.abs(z - g.z) < 0.5 + RADIUS && Math.abs(x) <= 2.5 && !isOpen(g.area));
    const blocked = (x, z) => {
      if (Math.abs(x) > HALF - RADIUS || z > BANDS[0][1] - RADIUS || z < BANDS.at(-1)[2] + RADIUS) return 'edge';
      for (const [dx, dz] of [[-RADIUS, -RADIUS], [RADIUS, -RADIUS], [-RADIUS, RADIUS], [RADIUS, RADIUS]]) if (map.solid.has(map.tile(x + dx, z + dz))) return 'solid';
      const g = gateAt(x, z); return g ? g : null;
    };

    // You.
    const player = Models.make('person', { face: FaceTexture.faceOf(me?.face, me?.username) });
    scene.add(player.group);
    FaceTexture.make(me?.face, me?.username).then(t => withFace(player, t)).catch(() => {});
    const start = save?.at && isOpen(save.at.area) && !blocked(save.at.x, save.at.z) ? save.at : SPAWN;
    const you = { x: start.x, z: start.z, yaw: 0, walk: 0, ...Move.still };
    // The ride in use (rides.js): its speed, and how high it jumps. High in the air you meet nobody.
    let ride = root.Rides.RIDES[0];
    const setRide = id => { ride = root.Rides.BY_ID.get(id) || root.Rides.RIDES[0]; Models.ride(player, ride.id); };
    setRide('walk');
    Models.wear(player, save?.worn);

    // Enemies: the kinds of each area, some wearing other lobby members' faces.
    const rng = seeded(Date.now() | 0), faces = people.filter(p => !p.me), enemies = [];
    const spot = id => {
      const [, top, bottom] = band(id);
      for (let i = 0; i < 50; i++) { const x = (rng() * 2 - 1) * (HALF - 2), z = bottom + 2 + rng() * (top - bottom - 4); if (!blocked(x, z) && Math.hypot(x - you.x, z - you.z) > 6) return { x, z }; }
      return { x: 0, z: (top + bottom) / 2 };
    };
    function addEnemy(area, spec, at) {
      const person = !BOSSES[spec.kind] && faces.length && rng() < 0.35 ? faces[Math.floor(rng() * faces.length)] : null;
      // Someone from the lobby, dressed as the kind they stand in for; otherwise the kind's own model.
      const part = person ? Models.make('person', { face: FaceTexture.faceOf(person.face, person.username), clothes: CLOTHES[spec.kind] }) : Models.make(spec.kind);
      if (person) FaceTexture.make(person.face, person.username).then(t => withFace(part, t)).catch(() => {});
      const label = sign(SIGN[spec.mode] || ['?', '#555']); label.position.y = (person ? 1 : Models.SIZE[spec.kind] || 1) * 2.1 + 0.4; part.group.add(label);
      scene.add(part.group);
      const p = at || spot(area.id);
      const e = { id: `${area.id}-${enemies.length}`, area: area.id, kind: spec.kind, mode: spec.mode, spec, face: person?.username || null,
        x: p.x, z: p.z, target: null, wait: rng() * 3, cooldown: 0, gone: 0, part };
      enemies.push(e);
      return e;
    }
    for (const area of root.Areas.AREAS) {
      const kinds = area.enemies.filter(k => !BOSSES[k.kind]);
      for (let i = 0; i < (COUNT[area.id] || 4); i++) addEnemy(area, kinds[i % kinds.length]);
      for (const boss of area.enemies.filter(k => BOSSES[k.kind])) addEnemy(area, boss, BOSSES[boss.kind]);
    }

    // settle: 1 in a duel, then down to 0 as the camera swings back behind you; from then on it keeps up with you exactly.
    let settle = 1;
    let state = 'walk', dueling = null, blockedSaid = -Infinity, time = 0;
    const view = { x: 0, y: 5, z: 7, lx: 0, ly: 1, lz: 0 };
    const ease = dt => {
      settle = state === 'walk' ? Math.max(0, settle - dt) : 1;
      return calm || !settle ? 1 : 1 - Math.exp(-dt * 6 / settle);
    };

    function wander(e, dt) {
      if (e.gone > 0) { e.gone -= dt; if (e.gone <= 0) { Object.assign(e, spot(e.area)); e.part.group.visible = true; e.cooldown = 2; } return; }
      e.cooldown = Math.max(0, e.cooldown - dt);
      if (e === dueling || BOSSES[e.kind]) return;
      if (e.wait > 0) { e.wait -= dt; return; }
      if (!e.target) { const [, top, bottom] = band(e.area); e.target = { x: e.x + (rng() * 2 - 1) * 6, z: Math.min(top - 1.5, Math.max(bottom + 1.5, e.z + (rng() * 2 - 1) * 6)) }; }
      const dx = e.target.x - e.x, dz = e.target.z - e.z, d = Math.hypot(dx, dz), stepBy = Math.min(d, 1.2 * dt);
      const nx = e.x + (dx / d) * stepBy, nz = e.z + (dz / d) * stepBy;
      if (d < 0.1 || blocked(nx, nz) || areaAt(nz) !== e.area) { e.target = null; e.wait = 1 + rng() * 3; return; }
      e.x = nx; e.z = nz; e.part.group.rotation.y = Math.atan2(dx, dz);
    }
    /** Moves you by dx, dz, one axis at a time, so you slide along a wall; the wall takes the speed into it. */
    function go(b, dx, dz) {
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25)); // in short steps, so no speed passes through a wall
      for (let i = 0; i < n; i++) for (const [x, z, v] of [[dx / n, 0, 'vx'], [0, dz / n, 'vz']]) {
        if (!b[v]) continue;
        const wall = blocked(b.x + x, b.z + z);
        if (!wall) { b.x += x; b.z += z; continue; }
        b[v] = 0;
        if (wall.area && time - blockedSaid > 2) { blockedSaid = time; onBlocked(wall.area); }
      }
    }
    /** You face where you go on the ground, and where the camera looks in the air. */
    function face(dt) {
      const air = !Move.grounded(you), moving = Move.speed(you) > 0.3;
      if (!air && !moving) return;
      const g = player.group.rotation, by = (air ? you.yaw + Math.PI : Math.atan2(you.vx, you.vz)) - g.y;
      g.y += Math.atan2(Math.sin(by), Math.cos(by)) * (1 - Math.exp(-dt * 25)); // the short way round
    }
    function walk(dt, c) {
      if (c.jump) Move.press(you);
      Move.step(you, { move: c.move, turn: -((c.turn || 0) * 2.2 * dt + (c.look || 0)), hold: c.hold }, ride, dt, go);
      if (Move.speed(you) > 0.3) you.walk += dt * 10; else you.walk = 0;
      face(dt);
      for (const e of enemies) {
        if (you.air > 0.3) break;
        if (e.gone > 0 || e.cooldown > 0 || Math.hypot(e.x - you.x, e.z - you.z) > MEET * Math.max(1, (Models.SIZE[e.kind] || 1) * 0.8)) continue;
        state = 'meeting'; dueling = e; Object.assign(you, { vx: 0, vz: 0, asked: 0 }); onMeet(e); break;
      }
    }
    function frame(dt) {
      const w = innerWidth, h = innerHeight, cw = Math.ceil(w / SCALE), ch = Math.ceil(h / SCALE);
      if (canvas.width !== cw || canvas.height !== ch) { renderer.setSize(cw, ch, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
      const shake = p => { p.shake = Math.max(0, (p.shake || 0) - dt); return p.shake > 0 ? Math.sin(p.shake * 60) * 0.12 : 0; };
      player.group.position.set(you.x + shake(player), you.air, you.z);
      moveOthers(dt);
      player.animate(you.walk / 10 * 1, you.walk > 0, { air: you.air, time });
      for (const e of enemies) {
        e.part.group.position.set(e.x + shake(e.part), Math.abs(Math.sin(time * 3 + e.x)) * 0.08, e.z);
        e.part.animate(time + e.x, !!e.target);
      }
      let want;
      if (dueling && state !== 'walk') {
        // Side on to the two of you, a little above.
        const mx = (you.x + dueling.x) / 2, mz = (you.z + dueling.z) / 2, dx = dueling.x - you.x, dz = dueling.z - you.z, d = Math.hypot(dx, dz) || 1;
        want = { x: mx - (dz / d) * 4.5, y: 2.6, z: mz + (dx / d) * 4.5, lx: mx, ly: 1.2, lz: mz };
      } else want = { x: you.x + Math.sin(you.yaw) * 7, y: 5, z: you.z + Math.cos(you.yaw) * 7, lx: you.x, ly: 1, lz: you.z };
      const k = ease(dt);
      for (const p of Object.keys(view)) view[p] += (want[p] - view[p]) * k;
      camera.position.set(view.x, view.y, view.z); camera.lookAt(view.lx, view.ly, view.lz);
      for (const g of gates) g.mesh.visible = !isOpen(g.area);
      lavaMat.color.setHSL(0.04 + Math.sin(time * 2) * 0.012, 1, 0.52 + Math.sin(time * 3) * 0.05);
      for (const m of smoke) { const k = (time * 0.12 + m.userData.k) % 1; m.position.set(Math.sin(k * 6 + m.userData.k * 9) * 1.2, 10.5 + k * 8, -151); m.scale.setScalar(0.6 + k * 1.6); m.material.opacity = 0.75 * (1 - k); }
      // Past the castle the sky goes red, gradually over the first few steps.
      const red = Math.min(1, Math.max(0, (-112 - view.lz) / 8));
      scene.background.copy(skies.normal).lerp(skies.volcano, red); scene.fog.color.copy(scene.background);
      renderer.render(scene, camera);
    }

    // Other players (live.js): drawn where they last said they were, eased there between messages.
    const others = new Map();
    function other(tab, m) {
      let o = others.get(tab);
      if (!o) {
        const p = people.find(p => p.username === m.name), part = Models.make('person', { face: FaceTexture.faceOf(p?.face, m.name) });
        FaceTexture.make(p?.face, m.name).then(t => withFace(part, t)).catch(() => {});
        const label = nameSign(m.name); label.position.y = 2.55; part.group.add(label);
        scene.add(part.group);
        o = { tab, name: m.name, part, x: m.x, z: m.z, yaw: m.yaw, air: m.air, ride: null, worn: '{}', walk: 0 };
        others.set(tab, o);
      }
      o.to = m;
      if (o.ride !== m.ride) { Models.ride(o.part, m.ride); o.ride = m.ride; }
      const worn = JSON.stringify(m.worn || {});
      if (o.worn !== worn) { Models.wear(o.part, m.worn || {}); o.worn = worn; }
    }
    function moveOthers(dt) {
      const k = 1 - Math.exp(-dt * 10);
      for (const o of others.values()) {
        const m = o.to;
        o.x += (m.x - o.x) * k; o.z += (m.z - o.z) * k; o.air += (m.air - o.air) * k;
        let turn = m.yaw - o.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); o.yaw += turn * k;
        if (m.moving) o.walk += dt * 10;
        o.part.group.position.set(o.x, o.air, o.z); o.part.group.rotation.y = o.yaw;
        o.part.animate(o.walk / 10, !!m.moving, { air: o.air, time });
      }
    }

    const world = {
      enemies,
      /** Another player, where they are now: { name, x, z, yaw, air, ride, moving, worn }. */
      other,
      /** Another player has gone. */
      gone(tab) { const o = others.get(tab); if (!o) return; scene.remove(o.part.group); others.delete(tab); if (dueling === o) { state = 'walk'; dueling = null; } },
      get others() { return [...others.values()].map(o => ({ tab: o.tab, name: o.name, x: Math.round(o.x * 100) / 100, z: Math.round(o.z * 100) / 100, ride: o.ride, worn: JSON.parse(o.worn) })); },
      /** Where you are and how you are moving, for the others to see. */
      pose: () => ({ x: Math.round(you.x * 100) / 100, z: Math.round(you.z * 100) / 100, yaw: Math.round(player.group.rotation.y * 100) / 100, air: Math.round(you.air * 100) / 100, ride: ride.id, moving: you.walk > 0 && state === 'walk' }),
      /** A fight with another player: the two of you face each other, side on, as in a duel. */
      versus(tab) {
        const o = others.get(tab);
        if (!o) return false;
        state = 'duel'; dueling = o; you.walk = 0; Object.assign(you, { vx: 0, vz: 0, asked: 0 });
        player.group.rotation.y = Math.atan2(o.x - you.x, o.z - you.z);
        return true;
      },
      /** The fight with a player is over: a step apart, and walking again. */
      apart() {
        const o = dueling; state = 'walk'; dueling = null;
        if (!o) return;
        const dx = you.x - o.x, dz = you.z - o.z, d = Math.hypot(dx, dz) || 1;
        for (let s = 1.6; s > 0; s -= 0.4) if (!blocked(you.x + (dx / d) * s, you.z + (dz / d) * s)) { you.x += (dx / d) * s; you.z += (dz / d) * s; break; }
      },
      /** One frame: dt in seconds; controls from Input. */
      step(dt, controls) {
        dt = Math.min(0.1, Math.max(0, dt)); time += dt;
        for (const e of enemies) wander(e, dt);
        if (state === 'walk' && controls) walk(dt, controls); else Move.fall(you, dt);
        frame(dt);
      },
      /** The duel starts: you and the enemy turn to each other, and the camera goes side on. */
      duel(e) {
        state = 'duel'; dueling = e; e.target = null;
        const a = Math.atan2(e.x - you.x, e.z - you.z);
        player.group.rotation.y = a; e.part.group.rotation.y = a + Math.PI; you.walk = 0;
      },
      /** Back to walking: a beaten enemy goes, and comes back elsewhere later; one that won waits a moment. */
      leave(won) {
        const e = dueling; state = 'walk'; dueling = null;
        if (!e) return;
        if (won) { e.part.group.visible = false; e.gone = BOSSES[e.kind] ? 60 : 20; }
        else {
          e.cooldown = 3;
          const dx = you.x - e.x, dz = you.z - e.z, d = Math.hypot(dx, dz) || 1;
          for (let s = 1.6; s > 0; s -= 0.4) if (!blocked(you.x + (dx / d) * s, you.z + (dz / d) * s)) { you.x += (dx / d) * s; you.z += (dz / d) * s; break; }
        }
      },
      /** Wake in the village. */
      respawn() {
        if (dueling) dueling.cooldown = 3;
        state = 'walk'; dueling = null; Object.assign(you, { x: SPAWN.x, z: SPAWN.z, yaw: 0, walk: 0, ...Move.still });
        for (const e of enemies) e.cooldown = Math.max(e.cooldown, 2);
      },
      setRide,
      /** Puts on what is worn ({ slot: id }, loot.js), in place of what was. */
      wear: worn => Models.wear(player, worn),
      get ride() { return ride.id; },
      /** How fast you move over the ground, and the way you look. */
      get speed() { return Math.round(Move.speed(you) * 100) / 100; },
      get velocity() { return { x: you.vx, z: you.vz }; },
      get yaw() { return you.yaw; },
      get facing() { return player.group.rotation.y; },
      position: () => ({ air: Math.round(you.air * 100) / 100, x: Math.round(you.x * 100) / 100, z: Math.round(you.z * 100) / 100, area: areaAt(you.z) }),
      /** A hit lands: the one hit jumps back a little. */
      hit(who) { const e = who === 'me' ? player : dueling?.part; if (e) e.shake = 0.35; },
      /** For a look at them all: one enemy of each kind in a row in front of you, facing you, standing still. */
      gallery(kinds, at) {
        kinds.forEach((kind, i) => {
          const e = enemies.find(x => x.kind === kind && !x.face) || enemies.find(x => x.kind === kind);
          if (!e) return;
          Object.assign(e, { x: at.x + (i - (kinds.length - 1) / 2) * 1.7, z: at.z - 6, target: null, wait: 999, cooldown: 999, gone: 0 });
          e.part.group.visible = true; e.part.group.rotation.y = 0;
        });
        you.yaw = 0;
      },
      get state() { return state; },
    };
    frame(0);
    return world;
  }
  root.World = { SCALE, BANDS, SPAWN, areaAt, create };
})(window);
