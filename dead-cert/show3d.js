/* The show in 3D: the runners, their families, the eight ways to go, the funerals and the winner's explosion. It is the twin of
   scene.js: it shows what the race (race.js) and the funeral (app.js) say, and decides nothing itself. Everything is worked out
   again from `view` on every frame, so a page may open it in the middle of a race or a funeral. */
(root => {
  'use strict';
  const T = root.THREE, { mat, glow, solid, box, joint, fuse, remove } = root.Kit3D, { LENGTH, FENCES, LEAP } = root.Race;
  const TAU = Math.PI * 2, UP = new T.Vector3(0, 1, 0), FAR = 130, SEEN = 300, FASTEST = 34, FIRST = 2, NORTH = Math.PI / 2; // FIRST: where the stand's left end is parked. NORTH: turned to the path and the stand, where people look from
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = t => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
  /** The way to face to look along (x, z). A model faces +x when it is not turned. */
  const facing = (x, z) => Math.atan2(-z, x);
  /** Part of the way from one direction to another, by the short side. */
  const swing = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
  const spread = by => (Math.random() - 0.5) * by;

  const BLACKENED = ['#2b2727', '#141212'], ANGEL = ['#eef4ff', '#cfdcf2'], { Rites } = root;
  // Where the family stands round the grave: beside it and before the head of the coffin, so that nobody hides the stone.
  const PLACES = [[-2.9, 0.75], [-2.7, -1.15], [2.8, -0.9], [2.9, 1]];
  const SKID = { bomb: 0.3, piano: 0.3, lightning: 0.14, meteor: 0.2, missile: 0.2, ufo: 0, hole: 0 };
  // How many of each kind of bit there may be, and what each does. up: speed upwards; g: gravity; life in seconds.
  const BITS = {
    puff: { most: 240 }, fire: { most: 130 }, streak: { most: 18 }, shade: { most: 16 },
    confetti: { most: 170, up: 15, g: 11, life: 5 }, carrots: { most: 90, up: 14, g: 14, life: 5 }, popcorn: { most: 150, up: 14, g: 14, life: 5 },
    ducks: { most: 40, up: 9, g: 4.4, life: 7 }, ponies: { most: 24, up: 13, g: 14, life: 7 },
  };

  /** Makes a prop or a posed horse into plain parts that can be drawn many times in one go. */
  function parts(group) {
    const list = [], skins = []; group.updateMatrixWorld(true); group.traverse(o => { o.userData.keep = false; if (o.isSkinnedMesh) skins.push(o); });
    // A horse bends with bones, which cannot be drawn many at a time: it is taken as it stands now.
    for (const o of skins) {
      const g = new T.BufferGeometry(), p = o.geometry.attributes.position, out = new Float32Array(p.count * 3), v = new T.Vector3();
      for (let i = 0; i < p.count; i++) o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).toArray(out, i * 3);
      g.setAttribute('position', new T.BufferAttribute(out, 3)); g.setAttribute('color', o.geometry.attributes.color.clone()); g.computeVertexNormals(); remove(o); group.add(new T.Mesh(g, mat('#ffffff')));
    }
    fuse(group); group.updateMatrixWorld(true);
    group.traverse(o => { if (o.isMesh && o.visible && o.geometry.attributes.position?.count) list.push({ geometry: o.geometry.applyMatrix4(o.matrixWorld), material: o.material, own: o.userData.own }); });
    return list;
  }
  function many(scene, list, most) {
    return list.map(({ geometry, material, own }) => {
      const m = new T.InstancedMesh(geometry, material, most); m.userData.own = own; m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = !material.transparent; scene.add(m); return m;
    });
  }
  const drop = meshes => { for (const m of meshes) { m.dispose(); remove(m); } };

  /** course: what Course3D.create gave. calm: this person has asked for less movement. */
  function create(scene, course, { calm = false } = {}) {
    const { Horse3D } = root, M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), E = new T.Euler(), C = new T.Color(), LAID = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2), STRAIGHT = new T.Quaternion();
    let field = null, t = 0, n = 0, last = null, before = null, pinned = false, railed = 0, planesAt = -1, leader = null, angel = null, burnt = null;
    const horses = [], fans = [], bars = [], speech = [], stones = [], bits = {}, props = {}, flowers = new Map(), fall = [], look = {};
    const api = { set, frame, say, explode, hush, mood, bury, dust, pat, horses, fans, speech, focus: { x: 0, z: 0 }, shake: 0, dim: 0 };

    // ---------- things there is one of ----------
    const stage = joint(scene), pits = {};
    for (const [name, colour, r] of [['grave', '#24180f', 1], ['hole', '#120d09', 1], ['crater', '#3b2c20', 1]]) {
      const g = joint(stage); solid(g, new T.CylinderGeometry(r, r, 0.02, 28), [0, 0.025, 0], colour); solid(g, new T.TorusGeometry(r, 0.1, 6, 28), [0, 0.02, 0], '#5a4029', [Math.PI / 2, 0, 0]); pits[name] = fuse(g);
    }
    const bolt = joint(stage); [[1, 0.3, -0.5, 6.5], [-0.5, 6.5, 0.8, 5.6], [0.8, 5.6, -0.9, 14], [-0.9, 14, 0.5, 13], [0.5, 13, -0.4, 26]].forEach(([x1, y1, x2, y2], i) => {
      for (const [w, colour] of [[0.34, '#fff6b0'], [0.16, '#ffffff']]) box(bolt, [w, Math.hypot(x2 - x1, y2 - y1) + w, w * 1.6], [(x1 + x2) / 2, (y1 + y2) / 2, i * 0.02], glow(colour), [0, 0, Math.atan2(x1 - x2, y2 - y1)]);
    }); fuse(bolt);
    const own = (geometry, options) => { const m = new T.Mesh(geometry, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, ...options })); m.userData.own = true; stage.add(m); return m; };
    const ring = own(new T.TorusGeometry(1, 0.07, 6, 48), { color: '#ffffff' }); ring.rotation.x = Math.PI / 2; ring.userData.age = 1;
    // A warm light on the grave: a soft round patch, because a real lamp would make every colour in the world be worked out again.
    const warm = own(new T.CircleGeometry(6.5, 40), { color: '#fff0c0', blending: T.AdditiveBlending, map: soft() }); warm.rotation.x = -Math.PI / 2; warm.position.y = 0.05;
    const shoes = joint(stage); for (let k = 0; k < 4; k++) solid(shoes, new T.TorusGeometry(0.15, 0.035, 6, 14, Math.PI * 1.45), [k * 0.55 - 0.8, 0.05, (k % 2) * 0.6 - 0.3], '#8d95a3', [Math.PI / 2, 0, k * 1.3 + 2.4]); fuse(shoes);
    function soft() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }
    /** A prop, made the first time it is asked for. It is seen only in the frames that ask for it. */
    /** A number at the end of a name is for one more of the same. */
    function use(name, data) { const p = props[name] || (props[name] = Horse3D.prop(name.replace(/\d+$/, ''), data)); if (!p.parent) stage.add(p); p.visible = true; return p; }
    function forget(name) { if (props[name]) { remove(props[name]); delete props[name]; } }

    // One row of six for each place, so that only the rows one can see are drawn.
    const fence = parts(Horse3D.prop('fence')), fences = FENCES.map(x => ({ x, meshes: many(scene, fence, 6) }));
    for (const { x, meshes } of fences) for (const m of meshes) { for (let i = 0; i < 6; i++) m.setMatrixAt(i, M.makeTranslation(x, 0, course.laneZ(i))); m.count = 6; m.visible = m.receiveShadow = m.frustumCulled = true; m.computeBoundingSphere(); }

    // ---------- bits that fly ----------
    const round = () => new T.IcosahedronGeometry(1, 1), plain = m => [{ geometry: m[0], material: m[1] }];
    const SHAPES = {
      puff: () => [{ geometry: round(), material: new T.MeshLambertMaterial({ transparent: true, opacity: 0.62, depthWrite: false }), own: true }], fire: () => plain([round(), glow('#ffffff')]), streak: () => plain([new T.BoxGeometry(1, 0.05, 0.05), glow('#fffffe')]),
      shade: () => [{ geometry: new T.CircleGeometry(1, 20), material: new T.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.2, depthWrite: false }), own: true }],
      confetti: () => [{ geometry: new T.PlaneGeometry(0.34, 0.2), material: new T.MeshLambertMaterial({ side: T.DoubleSide }), own: true }],
      popcorn: () => { const g = new T.Group(); for (const [x, y, z, c] of [[0, 0, 0, '#ffe08a'], [0.11, 0.05, 0.04, '#fff3cf'], [-0.09, 0.07, -0.05, '#fff3cf'], [0.01, 0.1, 0.09, '#fffaf0']]) solid(g, new T.IcosahedronGeometry(0.11, 0), [x, y, z], c); return parts(g); },
      carrots: () => parts(Horse3D.prop('carrot')), ducks: () => parts(Horse3D.prop('duck')),
    };
    /** The bits of one kind: a fixed number of places, all drawn in one go. */
    function kind(name) {
      if (bits[name]) return bits[name];
      const { most } = BITS[name], all = Array.from({ length: most }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, age: 0, life: 1, size: 1, floor: 0, turn: 0, spin: 0, yaw: 0, down: false, colour: new T.Color() }));
      return (bits[name] = { all, at: 0, busy: 0, meshes: many(scene, SHAPES[name](), most) });
    }
    /** Takes the next free place, or nothing when they are all in use. */
    function bit(name, x, y, z, more) {
      const k = kind(name); if (k.busy >= k.all.length) return null;
      while (k.all[k.at].on) k.at = (k.at + 1) % k.all.length;
      const b = k.all[k.at]; k.busy++; b.on = true; b.x = x; b.y = y; b.z = z; b.vx = b.vy = b.vz = b.g = b.age = b.floor = b.turn = b.spin = b.yaw = 0; b.size = b.life = 1; b.down = false; b.colour.set('#ffffff'); if (more) Object.assign(b, more); return b;
    }
    function puff(x, y, z, colour, size = 1, name = 'puff') {
      const b = bit(name, x, y, z); if (!b) return; b.vx = spread(1.6); b.vz = spread(1.6); b.vy = 0.5 + Math.random() * 0.8; b.life = 0.75; b.size = (0.1 + Math.random() * 0.1) * size; b.colour.set(colour);
    }
    function boom(x, y, z, many2, size) { for (let k = 0; k < many2; k++) puff(x + spread(3), y + spread(2), z + spread(2), k % 3 ? '#f4a01e' : '#fff0b0', size, 'fire'); }
    function put(meshes, k, x, y, z, turn, sx, sy, sz) { M.compose(P.set(x, y, z), turn, S.set(sx, sy, sz)); for (const m of meshes) m.setMatrixAt(k, M); }
    function done(meshes, count, coloured) { for (const m of meshes) { m.count = count; m.visible = count > 0; if (count) { m.instanceMatrix.needsUpdate = true; if (coloured) m.instanceColor.needsUpdate = true; } } }
    function moveBits(dt) {
      for (const name in bits) {
        const k = bits[name], { all, meshes } = k; if (name === 'streak' || name === 'shade' || !k.busy) continue;
        const tinted = name === 'puff' || name === 'fire' || name === 'confetti', herd = k.herd; let count = 0; if (herd) herd.fill(0);
        for (const b of all) {
          if (!b.on) continue; if ((b.age += dt) >= b.life) { b.on = false; k.busy--; continue; }
          b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= b.g * dt; b.turn += b.spin * dt; const end = clamp((b.life - b.age) * 2, 0, 1);
          if (name === 'puff' || name === 'fire') { const s = b.size * (1 + b.age * 2.4) * Math.min(1, (1 - b.age / b.life) * 1.7); put(meshes, count, b.x, b.y, b.z, STRAIGHT, s, s, s); }
          else if (name === 'ducks') { if (b.vy < -1.4) b.vy = 3; if (b.y < 0.3) b.y = 0.3; put(meshes, count, b.x, b.y, b.z, Q.setFromEuler(E.set(Math.sin(b.age * 22 + b.size * 9) * 0.45, b.yaw, 0.15, 'YXZ')), b.size * end, b.size * end, b.size * end); }
          else {
            if (b.y <= b.floor && b.vy < 0) {
              b.y = b.floor; b.vy = name === 'popcorn' && b.age < 3 && b.vy < -1 ? -b.vy * 0.4 : 0; b.spin = 0;
              if (name === 'ponies') { if (!b.down) { b.down = true; b.g = 0; b.turn = 0; b.vx = Math.cos(b.yaw) * 9; b.vz = -Math.sin(b.yaw) * 9; } } else { b.vx *= 0.8; b.vz *= 0.8; b.down = true; }
            }
            if (name === 'confetti') { if (b.vy < -2.6) b.vy = -2.6; Q.setFromEuler(E.set(b.down ? -Math.PI / 2 + 0.1 : b.turn + b.age * 9, b.yaw, b.turn)); }
            else Q.setFromEuler(E.set(0, b.yaw, name === 'carrots' && b.down ? Math.PI / 2 : b.turn, 'YXZ'));
            const s = b.size * end;
            // A small horse gallops through a few still ones, as in a flick book.
            if (herd) { const h = Math.floor(b.age * 14 + b.size * 40) % herd.length; for (const m of k.herds[h]) m.setMatrixAt(herd[h], M.compose(P.set(b.x, b.y, b.z), Q, S.set(s, s, s))); herd[h]++; continue; }
            put(meshes, count, b.x, b.y, b.z, Q, s, s, s);
          }
          if (tinted) for (const m of meshes) m.setColorAt(count, b.colour); count++;
        }
        if (herd) k.herds.forEach((m, h) => done(m, herd[h])); else done(meshes, count, tinted);
      }
      ring.userData.age += dt; const a = ring.userData.age / 0.8; ring.visible = a < 1; if (a < 1) { ring.scale.set(1 + a * 17, 1 + a * 17, 1 + 3 * (1 - a)); ring.material.opacity = 1 - a; }
    }
    /** The small horses are the winner's own colour, so they are made when it is known who won. */
    function litter(coat) {
      unlitter(); const herds = [0, 1, 2, 3].map(k => { const h = Horse3D.make({ coat, quirk: 'plain', simple: true, size: 1 }); h.pose({ t: 0, gallop: 1, phase: k * TAU / 4 }); return many(scene, parts(h.group), BITS.ponies.most); });
      SHAPES.ponies = () => []; const k = kind('ponies'); k.herds = herds; k.herd = [0, 0, 0, 0];
    }
    function unlitter() { if (bits.ponies) { bits.ponies.herds.forEach(drop); delete bits.ponies; } }
    function explode(i, into) {
      const z = course.laneZ(i), rule = BITS[into], y = 1.2; if (!calm) api.shake = 1; if (into === 'ponies') litter(field[i].coat);
      for (let k = 0; k < rule.most; k++) {
        const a = Math.random() * TAU, v = 1 + Math.random() * 11, yaw = into === 'ponies' ? spread(0.5) + (k % 2) * Math.PI : into === 'ducks' ? -a : Math.random() * TAU;
        bit(into, LENGTH + spread(1), y + spread(0.8), z + spread(1), { vx: Math.cos(a) * v, vz: Math.sin(a) * v * 0.7, vy: rule.up * (0.25 + Math.random() * 0.75), g: rule.g, life: rule.life + Math.random() * 1.5, size: (0.7 + Math.random() * 0.6) * (into === 'ponies' ? 0.32 : into === 'carrots' ? 1.5 : 1), turn: Math.random() * TAU, spin: into === 'ducks' ? 0 : spread(14), yaw, floor: into === 'carrots' ? 0.08 : into === 'ponies' ? 0 : 0.06 });
      }
      if (into === 'confetti') for (const b of bits.confetti.all) b.colour.setHSL(Math.random(), 0.8, 0.58);
      boom(LENGTH, y, z, 40, 3); for (let k = 0; k < 14; k++) puff(LENGTH + spread(4), y + spread(2), z + spread(3), '#8b8680', 3);
      ring.position.set(LENGTH, y, z); ring.userData.age = 0;
    }
    function dust(m, lane) { for (let k = 0; k < 14; k++) puff(m + spread(4), Math.random() * 0.8, course.laneZ(lane) + spread(1.4), '#82643f', 1.8); }

    // ---------- who is there ----------
    function clear() {
      for (const h of horses) remove(h.group); for (const f of fans) remove(f.group); horses.length = fans.length = bars.length = 0;
    }
    function build() {
      field.forEach((h, i) => {
        const m = Horse3D.make({ coat: h.quirk === 'ghost' ? ['#dfe9f5', '#b8c8de'] : h.coat, quirk: h.quirk, cloth: h.cloth, number: h.number, hat: Rites.of(h.name).hat }); scene.add(m.group);
        horses.push({ group: m.group, pose: m.pose, i, home: true, x: 0, seen: false, stride: i * 1.7, yaw: 0, go: 0, stroked: 0, nod: 0 });
        h.family.forEach((member, k) => { const f = Horse3D.make({ coat: member.coat, hat: member.hat, scarf: h.cloth.back, sign: member.sign, size: member.size, simple: true }); scene.add(f.group); fans.push({ group: f.group, pose: f.pose, i, k, member, board: member.sign ? boardOf(f.group) : null, yaw: 0, x: 0, y: 0, z: 0 }); });
      });
    }
    /** What a child holds its sign with, so that it can be put away for a funeral. */
    function boardOf(group) { let found = null; group.traverse(o => { if (!found && o.isMesh && o.material.map) { found = o; while (found && !found.isBone) found = found.parent; } }); return found; }
    function set(next, graves, skyNumber) {
      if (next !== field) { clear(); field = next; build(); course.setHorses(next); }
      course.sky(skyNumber); unlitter(); forgetDead();
      for (const name in bits) { const k = bits[name]; for (const b of k.all) b.on = false; k.busy = 0; done(k.meshes, 0); }
      for (const h of horses) { h.seen = false; h.stroked = 0; h.stride = h.i * 1.7; }
      bars.length = 0; field.forEach((_, i) => { bars.push({ joy: 0.3, hope: 0.3, burst: 0, dead: false, mourned: false }); course.mourn(i, false); });
      while (stones.length) remove(stones.pop().group); for (const g of graves) bury(g);
      speech.length = 0; ring.userData.age = 1; api.shake = api.dim = 0; before = null;
    }
    /** What was made for one dead horse only. */
    function forgetDead() { forget('vessel'); forget('stone'); if (leader) { remove(leader.group); leader = null; } if (burnt) { remove(burnt.group); burnt = null; } for (const list of flowers.values()) drop(list.meshes); flowers.clear(); fall.length = 0; }
    function bury({ name, lane, x }) {
      if (stones.some(s => s.lane === lane && s.x === x)) return;
      const group = Horse3D.prop('stone', { name }); group.position.set(x, 0, course.laneZ(lane)); group.rotation.y = NORTH; scene.add(group); stones.push({ lane, x, group });
    }
    function mood(i, change) { if (bars[i]) Object.assign(bars[i], change); }

    // ---------- posing ----------
    /** All that a pose can hold, back to nothing: the same object every time, so that a frame leaves no rubbish behind. */
    function still(time) {
      look.t = time; look.gallop = look.phase = look.tuck = look.turn = look.bow = look.look = look.squash = look.joy = look.fling = 0; look.eyes = undefined;
      look.mouth = look.stiff = look.flame = look.tears = look.veil = look.black = look.butterfly = look.phone = look.upright = false; return look;
    }
    let shades = 0;
    /** The dark patch under a horse. It shrinks when the horse is in the air. */
    function shade(x, z, high, size = 1) { if (shades >= BITS.shade.most) return; const s = size * Math.max(0.35, 1 - high / 4); put(kind('shade').meshes, shades++, x, 0.035, z, LAID, 1.25 * s, 0.5 * s, 1); }
    let streaks = 0;

    // ---------- horses in the stable and on the track ----------
    function atHome(h, view, dt) {
      const s = course.stalls[h.i], v = view.visitor, o = still(t + h.i), g = h.group; h.home = true; h.seen = false; h.stroked = Math.max(0, h.stroked - dt);
      let near = 0, side = 0;
      if (v) { const dx = v.x - s.x, dz = v.z - s.z, far = Math.hypot(dx, dz); if (far < 6) { near = 1; const a = facing(dx, dz) - s.yaw; side = clamp(Math.atan2(Math.sin(a), Math.cos(a)) / 1.2, -1, 1); } }
      const like = ease(h.stroked / 0.35) * ease((1.5 - h.stroked) / 0.2 + 0.2); h.nod += (near - h.nod) * Math.min(1, dt * 4);
      const idle = Math.sin(t * 0.23 + h.i * 2.1); // looks about for a while, and then the other way
      o.gallop = 0.04 + 0.04 * Math.sin(t * 2 + h.i); o.phase = t * 6 + h.i; o.look = lerp(clamp(idle * 1.8, -1, 1) * 0.7, side, h.nod);
      o.bow = lerp(Math.max(0, Math.sin(t * 0.7 + h.i * 2)) * 0.35, 0.12 + Math.max(0, Math.sin(t * 4.2 + h.i)) * 0.12 * (Math.sin(t * 0.6 + h.i) > 0.3), h.nod) + like * 0.3; o.joy = like * 0.4; if (like > 0.2) o.eyes = 'shut';
      g.visible = true; g.position.set(s.x + Math.cos(s.yaw) * like * 0.3, s.y || 0, s.z - Math.sin(s.yaw) * like * 0.3); g.rotation.set(like * side * 0.12, s.yaw, 0); g.scale.setScalar(1); return o;
    }
    /** How a horse goes down: k from 0 to 1. Gives the pose, or nothing when there is no horse left to see. */
    function dying(h, k, x, z, how, fresh) {
      const go = clamp(k, 0, 1), g = h.group, o = still(t + h.i); g.visible = true; g.position.set(x, 0, z); g.rotation.set(0, 0, 0); g.scale.setScalar(1);
      if (how === 'piano') {
        const hit = go >= 0.33, p = use('piano'); if (hit) { o.eyes = 'dead'; o.squash = 0.62; } else o.look = -1;
        p.position.set(x, hit ? 0.5 + Math.max(0, Math.sin((go - 0.33) * 16)) * 0.3 * (1 - go) : lerp(24, 1.5, (go / 0.33) ** 2), z); p.rotation.set(0, 0, hit ? 0.06 : 0);
        if (fresh && before.k < 0.33 && hit) { boom(x, 0.4, z, 0, 1); for (let q = 0; q < 24; q++) puff(x + spread(4), 0.2, z + spread(3), '#82643f', 2.4); } shade(x, z, 0, 1 + go); return o;
      }
      if (how === 'ufo') {
        const lift = ease((go - 0.25) / 0.5), away = ease((go - 0.78) / 0.22), come = 1 - ease(go / 0.12), u = use('ufo'), y = 7 + away * 32 + come * 20;
        u.visible = go < 0.999; u.position.set(x + away * 60 - come * 14, y + Math.sin(t * 3) * 0.12, z - away * 25); u.rotation.set(0, t * 2.5, 0);
        const beam = u.userData.beam; if (beam) beam.visible = go > 0.12 && go < 0.8;
        if (lift >= 1) { g.visible = false; return null; }
        g.position.y = lift * 5.6; g.scale.setScalar(1 - lift * 0.8); g.rotation.y = lift * 3; o.gallop = 0.6; o.phase = t * 14; o.turn = lift * 2.4; o.mouth = true; shade(x, z, lift * 4); return o;
      }
      if (how === 'hole') {
        const pit = pits.hole; pit.visible = true; pit.position.set(x, 0, z); pit.scale.setScalar(1.75 * ease(go / 0.1)); if (go >= 0.75) { g.visible = false; return null; }
        g.position.y = -ease((go - 0.2) / 0.5) * 3.2; o.gallop = go < 0.2 ? 0 : 0.7; o.phase = t * 16; o.mouth = go > 0.2; return o;
      }
      if (how === 'lightning' || how === 'meteor' || how === 'missile') {
        const hit = go > 0.22, first = fresh && hit && before.k <= 0.22;
        if (how === 'missile') {
          // Low over the grass from behind, smoking, and a little lost.
          const pit = pits.crater; if (hit) { pit.visible = true; pit.position.set(x, 0, z); pit.scale.setScalar(2.1); }
          else { const p = 1 - go / 0.22, m = use('missile'); m.position.set(x - 1.4 - 48 * p, 1.5 + 9 * p * p, z - Math.sin(p * 9) * 0.5); m.rotation.set(t * 5, 0, -0.35 * p); o.look = 1; puff(m.position.x - 2.4, m.position.y, m.position.z, '#d8d2c8', 2.4); }
          if (first) { boom(x, 1, z, 60, 3); for (let q = 0; q < 16; q++) puff(x + spread(4), 0.4 + Math.random() * 2, z + spread(3), '#55504c', 3.4); if (!calm) api.shake = Math.max(api.shake, 0.6); }
        } else if (how === 'meteor') {
          const pit = pits.crater; if (hit) { pit.visible = true; pit.position.set(x, 0, z); pit.scale.setScalar(1.9); }
          else { const p = 1 - go / 0.22, m = use('meteor'); m.position.set(x + 22 * p, 1 + 27 * p, z - 6 * p); m.rotation.set(0, 0, 0); puff(m.position.x + 1, m.position.y + 1.2, m.position.z, '#55504c', 2.6); }
          if (first) boom(x, 1, z, 36, 2.2);
        } else { bolt.visible = go > 0.14 && go < 0.36 && (calm || Math.sin(go * 160) > -0.6); bolt.position.set(x, 0, z); if (first) boom(x, 1.4, z, 14, 1.2); }
        shade(x, z, 0); if (!hit) return o;
        // From here on it is another horse, black all over, in the same cloth.
        if (!burnt) { const { cloth, number, quirk } = field[h.i]; burnt = Horse3D.make({ coat: BLACKENED, quirk: quirk === 'guys' ? 'guys' : 'plain', cloth, number }); scene.add(burnt.group); }
        burnt.group.visible = true; burnt.group.position.copy(g.position); g.visible = false; o.eyes = 'dead'; o.stiff = true; o.turn = Math.PI * ease((go - 0.35) / 0.35); burnt.pose(o);
        if (Math.random() < 0.3) puff(x + spread(1.4), 0.9, z + spread(0.6), '#55504c', 1.4); return null;
      }
      if (how === 'bomb') {
        // The planes come over once, for all of them; each has its own bomb, and its own moment.
        const at = 0.34 + (h.i * 7 % 6) * 0.03, hit = go >= at, b = use(`bomb${h.i}`); b.visible = !hit && go > at - 0.2; b.position.set(x - 12 * (at - go), 1.5 + 130 * (at - go), z);
        if (planesAt !== t) { planesAt = t; for (let q = 0; q < 3; q++) { const p = use(`plane${q}`); p.visible = go < 0.75; p.position.set(api.focus.x - 90 + go * 260 - q * 9, 19 + q * 1.5, course.laneZ(2.5) + (q - 1) * 9); } }
        if (!hit) { o.look = -1; shade(x, z, 0); return o; }
        if (fresh && before.k < at) { boom(x, 1, z, 30, 2.4); for (let q = 0; q < 9; q++) puff(x + spread(4), 0.4 + Math.random() * 2, z + spread(2), '#55504c', 3); if (!calm) api.shake = Math.max(api.shake, 0.6); }
        const up = clamp((go - at) / 0.4, 0, 1); g.position.y = Math.sin(up * Math.PI) * 3; o.stiff = true; o.eyes = 'dead'; o.turn = ease(up) * Math.PI * 3; if (Math.random() < 0.2) puff(x + spread(1.4), 0.9, z, '#55504c', 1.4); shade(x, z, g.position.y); return o;
      }
      // Head over hooves, and to rest with the legs in the air.
      const bounce = Math.abs(Math.sin(go * 9)) * 1.7 * (1 - ease(go / 0.8)); g.position.y = bounce; o.stiff = true; o.turn = ease(go / 0.7) * Math.PI * 3; if (go > 0.3) o.eyes = 'dead'; shade(x, z, bounce); return o;
    }
    function running(h, r, view, dt) {
      const o = still(t + h.i), g = h.group, frozen = view.frozen, z = course.laneZ(h.i), id = r.mood?.id; let lift = 0;
      // Once the race is over nobody moves any more, whatever speed they had left.
      const pace = view.race.over ? 0 : clamp(Math.abs(r.v) / 18, 0, 1.15), x = h.x; h.go += ((frozen ? 0 : pace) - h.go) * Math.min(1, dt * 9);
      if (r.jump) { const p = clamp((x - r.jump.from) / LEAP, 0, 1); lift = Math.sin(p * Math.PI) * 1.25; o.tuck = Math.sin(p * Math.PI); }
      if (r.thrown > 0) { const p = 1 - r.thrown / 0.9; lift = Math.sin(p * Math.PI) * 2.6; o.turn = p * TAU; o.tuck = 0.8; }
      if (r.trip > 0) { o.turn = Math.min(0.5, r.trip) * Math.sin(t * 13) * 0.7; lift = Math.abs(Math.sin(t * 11)) * 0.18; }
      const mourning = view.funeral && view.dim > 0.3; h.yaw = swing(h.yaw, r.v < -0.5 ? Math.PI : 0, Math.min(1, dt * 12));
      o.gallop = h.go; o.phase = h.stride; o.bow = mourning ? 0.75 : id === 'phone' ? 0.4 : 0; if (mourning) o.eyes = 'shut'; o.mouth = r.trip > 0 || r.thrown > 0; o.flame = id === 'rocket'; o.butterfly = id === 'butterfly' && !frozen; o.phone = id === 'phone' && !frozen;
      g.visible = true; g.position.set(x, lift, z); g.rotation.set(0, h.yaw, 0); g.scale.setScalar(1); shade(x, z, lift);
      if (frozen) return o;
      if (id === 'beans' && Math.random() < 0.6) puff(x - 1.4, 1.1, z, '#9fbf4a', 1.3); if (id === 'rocket') { puff(x - 2.2, lift + 1.7, z, '#d8d2c8', 1.6); puff(x - 1.7, lift + 1.7, z, '#f4a01e', 0.8, 'fire'); }
      if (r.boost > 0) for (let k = 0; k < 3 && streaks < BITS.streak.most; k++) put(kind('streak').meshes, streaks++, x - 2.3 - k * 0.35 - ((t * 9 + k) % 1) * 0.5, lift + 1.5 - k * 0.42, z + (k - 1) * 0.35, STRAIGHT, 1.1, 1, 1);
      if (pace > 0.6 && !lift && Math.random() < 0.3) puff(x - 0.8, 0.1, z + spread(0.5), '#785c3a', 0.75); return o;
    }
    /** The winner, before it explodes: a jump, round to face the stand, and down on its hind legs with the others out. */
    function suii(h, s) {
      const o = still(t + h.i), g = h.group, x = lerp(h.x, LENGTH, ease(s.t / 0.4)), z = course.laneZ(h.i), lift = s.lift * 2.3, shiver = s.swell * Math.sin(t * 70) * 0.06;
      o.gallop = s.run; o.phase = t * 17; o.squash = s.crouch * 0.2; o.joy = s.rear; o.upright = true; o.fling = s.fling; o.look = 0; o.mouth = s.fling > 0.3;
      g.visible = true; g.position.set(x + shiver, lift, z); g.rotation.set(0, s.turn * (TAU + NORTH), 0); g.scale.setScalar(1 + s.swell * 0.3); shade(x, z, lift);
      if (s.fling > 0.3) { let b = speech.find(b => b.i < 0); if (!b) speech.push(b = { i: -1, k: 0, at: new T.Vector3() }); b.text = s.text; b.left = 0.1; b.at.set(x, 3.6 + lift + s.swell, z); }
      return o;
    }
    function drawHorse(h, view, dt) {
      const r = view.race?.runners[h.i], v = view.death, d = v && (v.i === h.i ? v : v.also.find(o => o.i === h.i)), f = view.funeral?.i === h.i ? view.funeral : null, g = h.group; let o = null;
      if (!r) o = atHome(h, view, dt);
      else {
        h.home = false;
        // The race moves in steps of a thirtieth of a second. Between them the horse runs on by itself, so it does not jerk.
        const was = h.x; if (!h.seen || Math.abs(r.x - h.x) > 4) { h.x = r.x; h.seen = true; h.go = view.frozen || view.race.over ? 0 : clamp(Math.abs(r.v) / 18, 0, 1.15); } else { if (!view.frozen && !view.race.over && (r.state === 'running' || r.state === 'home')) h.x += r.v * dt; h.x += (r.x + (r.state === 'running' || r.state === 'home' ? r.v * (view.late || 0) : 0) - h.x) * Math.min(1, dt * 12); h.stride += Math.abs(h.x - was) * 0.95; }
        // To the place of its grave it tumbles, or skids before it is hit, so that a crater does not slide along. A saucer or a hole takes it where it is.
        if (d) o = dying(h, v.k, SKID[v.how] === 0 ? r.x : lerp(r.x, d.spot, ease(v.k / (SKID[v.how] || 0.7))), course.laneZ(h.i), v.how, before && before.i === v.i);
        // It lies there until the coffin has landed on it.
        else if (f) { g.visible = false; if (f.corpse && f.t < 1.78) o = dying(h, 1, f.spot, course.laneZ(h.i), f.how, false); }
        else if (view.suii?.i === h.i) o = suii(h, view.suii);
        else if (r.state === 'exploded' || (r.state === 'dead' && view.stops?.[h.i] !== undefined)) g.visible = false;
        else o = running(h, r, view, dt); // also one that is dead, but whose turn it is not yet
      }
      if (o && due(g.position, h.i, view)) h.pose(o);
    }
    /** Whether something is posed in this frame: far from the visitor only every third time. */
    function due(at, k, view) { const v = view.visitor || api.focus, dx = at.x - v.x, dz = at.z - v.z; return dx * dx + dz * dz < FAR * FAR || (n + k) % 3 === 0; }

    // ---------- the families ----------
    function drawStand(view, dt) {
      const race = view.race; let lead = 0, z = 0;
      if (race) {
        for (const r of race.runners) if (r.state !== 'dead' && r.state !== 'exploded' && r.x + r.v * (view.late || 0) >= lead) { lead = r.x + r.v * (view.late || 0); z = course.laneZ(horses[race.runners.indexOf(r)].i); }
        if (race.order.length) { lead = LENGTH + 4; z = course.laneZ(race.order[0]); } const e = view.death || view.funeral; if (view.focus !== undefined) lead = view.focus; if (e) { lead = e.spot; z = course.laneZ(e.i); }
        lead = Math.min(lead, LENGTH + 4); api.focus.x = pinned ? api.focus.x + clamp((lead - api.focus.x) * Math.min(1, dt * 6), -90 * dt, 90 * dt) : lead; api.focus.z = pinned ? api.focus.z + (z - api.focus.z) * Math.min(1, dt * 2) : z;
      } else { const a = course.stalls[2], b = course.stalls[3]; api.focus.x = (a.x + b.x) / 2; api.focus.z = (a.z + b.z) / 2; }
      const g = course.stand.group, want = race ? Math.max(FIRST, lead - course.stand.width / 2) : FIRST;
      if (!pinned) { g.position.x = want; railed = 0; pinned = true; }
      railed += (clamp((want - g.position.x) * 2.5, -FASTEST, FASTEST) - railed) * Math.min(1, dt * 8); g.position.x += railed * dt;
    }
    function drawFan(f, view) {
      const b = bars[f.i], away = view.funeral?.i === f.i, base = course.stand.group.position, p = course.stand.place(f.i, f.k), g = f.group;
      if (f.board) f.board.scale.setScalar(away || b.mourned ? 1e-4 : 1);
      if (away) return visit(f, view.funeral, base, p);
      f.yaw = p.yaw; g.position.set(base.x + p.x, base.y + p.y, base.z + p.z); g.rotation.set(0, f.yaw, 0); if (!due(g.position, f.i * 4 + f.k, view)) return;
      const o = still(t + f.k), sad = b.mourned; o.joy = b.joy; o.look = Math.sin(t * 0.4 + f.i + f.k) * 0.4; o.black = o.tears = sad; o.veil = sad && f.k === 0; if (sad) { o.bow = 0.4; if (f.k !== 1) o.eyes = 'shut'; } o.mouth = !sad && b.joy > 0.55 && Math.sin(t * 9 + f.k * 2 + f.i) > -0.2; f.pose(o);
    }
    /** From the stand to the grave, and back. */
    function visit(f, { t: s, spot, leave }, base, p) {
      const k = ease(s / 1.7) * (1 - ease((s - leave) / 1.5)), going = s < 1.7 || (s > leave && s < leave + 1.5), back = s > leave, [dx, dz] = PLACES[f.k], z0 = course.laneZ(f.i), fx = base.x + p.x, fz = base.z + p.z, tx = spot + dx, tz = z0 + dz;
      const x = lerp(fx, tx, k), z = lerp(fz, tz, k), rail = Math.max(0, 1 - Math.abs(z + 2) / 2.2), hop = going ? Math.abs(Math.sin(t * 9 + f.k)) * 0.22 + ease(rail) * 1.1 : 0, o = still(t + f.k);
      const aim = going ? (back ? facing(fx - tx, fz - tz) : facing(tx - fx, tz - fz)) : back ? p.yaw : facing(-dx, -dz); f.yaw = swing(f.yaw, aim, Math.min(1, last.dt * 12)); const y = lerp(base.y + p.y, 0, Math.min(1, k * 1.6));
      f.group.position.set(x, y + hop, z); f.group.rotation.set(0, f.yaw, 0); if (y < 0.4) shade(x, z, hop, 0.85 * f.member.size);
      o.black = true; o.veil = f.k === 0; o.tears = k > 0.9; o.gallop = going ? 1 : 0; o.phase = t * 18 + f.k; o.bow = going ? 0 : 0.5 + Math.sin(t * 1.6 + f.k) * 0.12; o.eyes = going ? 'open' : 'shut'; f.pose(o);
    }

    // ---------- the funeral ----------
    function drawFuneral(f) {
      const h = field[f.i], rite = Rites.of(h.name), x = f.spot, z = course.laneZ(f.i), s = f.t, lower = ease((s - f.bury) / 1.1), gone = ease((s - f.leave) / 1.5), late = s - f.bury; api.dim = last.dim || 0;
      warm.visible = api.dim > 0; warm.position.x = x; warm.position.z = z; warm.material.opacity = 0.3 * api.dim;
      // Whoever leads it stands behind the grave, as seen from the stand; for the last lane that is on this side, as there is a rail behind it.
      const side = f.i < 5 ? 1 : -1, come = ease(s / 1.8), px = x + lerp(45, 0.2, come) + gone * 55, pz = z + side * 2.3, moving = s < 1.8 || s > f.leave;
      if (!leader) { leader = Horse3D.make({ ...rite.leader, size: 0.92 }); leader.yaw = Math.PI; scene.add(leader.group); }
      const o = still(t); o.gallop = moving ? 0.9 : 0; o.phase = t * 17; o.mouth = s > 1.8 && s < f.bury && Math.sin(t * 11) > 0; o.bow = 0.12; leader.yaw = swing(leader.yaw, s < 1.6 ? Math.PI : s > f.leave ? 0 : side * Math.PI / 2, Math.min(1, last.dt * 10));
      leader.group.visible = s < f.leave + 1.5; leader.group.position.set(px, moving ? Math.abs(Math.sin(t * 9)) * 0.15 : 0, pz); leader.group.rotation.set(0, leader.yaw, 0); leader.pose(o); if (leader.group.visible) shade(px, pz, 0, 0.9);
      if (s > 1.5 && lower < 1) { const c = use('vessel', { rite, cloth: h.cloth, number: h.number }), d = clamp((s - 1.5) / 0.3, 0, 1), y = (1 - d * d) * 14;
        // Into the ground, off on its wheels, or up in flames until only the ashes are left.
        if (rite.way === 'science') c.position.set(x + lower * lower * 60, y, z); else if (rite.way === 'cremation') { c.position.set(x, y, z); c.scale.setScalar(Math.max(0.01, 1 - ease((lower - 0.45) / 0.5))); } else c.position.set(x, y - lower * 1.7, z); if (last.landed < 1.8 && s >= 1.8 && last.landed > 0) dust(x, f.i); }
      last.landed = s;
      if (rite.way === 'cremation' && late > -0.5 && late < 1) for (let k = 0; k < 3; k++) { const b = bit('fire', x + spread(2.2), 0.3 + Math.random() * 0.5, z + spread(0.8)); if (b) { b.vy = 1.8 + Math.random() * 2; b.life = 0.6; b.size = 0.16 + Math.random() * 0.14; b.colour.set(['#e8551e', '#f4a01e', '#fff0a8'][k]); } }
      if (late > -0.25 && rite.way !== 'science') { const pit = pits[rite.way === 'burial' ? 'grave' : 'crater']; pit.visible = true; pit.position.set(x, 0, z); const wide = ease((late + 0.25) / 0.25); pit.scale.set(1.75 * wide, 1, 1.05 * wide); }
      const rise = ease((late - 0.6) / 0.7); if (rise > 0) { const g = use('stone', { name: h.name }); g.position.set(x, (rise - 1) * 2.1, z); g.rotation.y = NORTH; }
      drawFlowers(f, x, z, s, rite);
      // Up it goes: with a harp, with a degree, as it was, or as a light.
      const up = clamp((late - 1) / 3, 0, 1); if (up > 0 && up < 1 && rite.rise[0] === '#') {
        for (let k = 0; k < 2; k++) { const b = bit('fire', x + Math.sin(up * 7 + k * 3) * 0.5 * (1 + up) + spread(0.3), 1 + up * 10, z + Math.cos(up * 7 + k * 3) * 0.5); if (b) { b.vy = -0.5; b.vx = spread(0.8); b.vz = spread(0.8); b.life = 1.3; b.size = 0.07 + Math.random() * 0.07; b.colour.set(rite.rise); } }
      } else if (up > 0 && up < 1) {
        if (!angel) { angel = Horse3D.make({ coat: ANGEL, quirk: 'ghost' }); scene.add(angel.group); angel.wings = Horse3D.prop('wings'); angel.wings.position.set(0.35, 1.5, 0); const halo = Horse3D.prop('halo'), harp = Horse3D.prop('harp'); halo.position.set(1.08, 2.42, 0); harp.position.set(1.75, 0.35, 0); harp.scale.setScalar(0.85); const cap = Horse3D.prop('cap'); cap.position.set(1.08, 2.14, 0); angel.holy = [angel.wings, halo, harp]; angel.cap = cap; angel.group.add(...angel.holy, cap); }
        for (const p of angel.holy) p.visible = rite.rise === 'angel'; angel.cap.visible = rite.rise === 'scholar';
        const a = angel.group, big = Math.min(1, up * 6, (1 - up) * 4, Math.max(0.001, (f.end - s) * 2.5)) * 0.95, w = still(t); a.visible = true; a.scale.setScalar(big); a.position.set(x + Math.sin(up * 7) * 0.8, 0.8 + up * 12, z); a.rotation.set(0, Math.sin(up * 5) * 0.5, 0.12);
        angel.wings.userData.wings?.forEach((g, q) => { g.rotation.x = (q ? 1 : -1) * Math.sin(t * 9) * 0.4; }); w.gallop = 0.25; w.phase = t * 4; w.eyes = 'shut'; angel.pose(w);
      }
    }
    /** Each flower has a fall of its own, kept here: the ones in view.funeral belong to the page. */
    function drawFlowers(f, x, z, s, { tribute }) {
      for (const list of flowers.values()) list.count = 0;
      f.flowers.forEach((w, q) => {
        if (fall[q] === undefined) fall[q] = pinned && last.funeral === f ? 5.5 - w.y / 40 : 0; if (s > 2.2) fall[q] = Math.max(0, fall[q] - last.dt * 6);
        const kind = tribute === 'stone' ? 'pebble' : w.colour; let list = flowers.get(kind); if (!list) flowers.set(kind, list = { count: 0, meshes: many(scene, parts(Horse3D.prop(kind === 'pebble' ? 'pebble' : 'flower', { colour: w.colour })), 48) }); if (list.count >= 48) return;
        put(list.meshes, list.count++, x + w.dx / 34, fall[q], z - 0.6 - (q * 0.37) % 1, Q.setFromEuler(E.set(0.25, q * 1.7, fall[q] > 0 ? fall[q] * 3 : 0.3 * Math.sin(q * 5))), 1.2, 1.2, 1.2);
      });
      for (const list of flowers.values()) done(list.meshes, list.count); last.funeral = f;
    }

    // ---------- speech ----------
    /** Someone in box i says something. */
    function say(i, text, seconds = 1.9) {
      for (let k = speech.length; k--;) if (speech[k].i === i) speech.splice(k, 1); if (speech.length > 2) speech.shift();
      const b = { text, i, k: Math.floor(Math.random() * 4), at: new T.Vector3(), left: seconds }; speech.push(b); over(b);
    }
    function over(b) { const f = fans[b.i * 4 + b.k]; if (f) b.at.copy(f.group.position).addScaledVector(UP, 0.4 + 2.05 * f.member.size); }
    function hush() { speech.length = 0; }
    function pat(i) { if (horses[i]?.home) horses[i].stroked = 1.5; }

    /** view: as for scene.js, and { visitor: { x, z } }, where the person stands, and late: the seconds since the race's last step. */
    function frame(dt, view) {
      if (!field) return; t += dt; n++; shades = streaks = 0; if (!last) last = { landed: 0, funeral: null, gone: -1, dt: 0, dim: 0 }; last.dt = dt; last.dim = view.dim;
      for (const name in props) props[name].visible = false; for (const name in pits) pits[name].visible = false; bolt.visible = warm.visible = false; if (leader) leader.group.visible = false; if (angel) angel.group.visible = false; if (burnt) burnt.group.visible = false;
      api.shake = Math.max(0, api.shake - dt * 1.3); api.dim = view.dim || 0;
      // One funeral can follow the last without a race between them, so what is kept goes by whose it is.
      const gone = (view.death || view.funeral)?.i ?? -1; if (gone !== last.gone) { forgetDead(); last.gone = gone; last.funeral = null; last.landed = 0; }
      const stops = view.race && view.stops; if (stops) for (const i in stops) bury({ name: field[i].name, lane: Number(i), x: stops[i] });
      bars.forEach((b, i) => {
        const r = view.race?.runners[i], sad = b.dead || Boolean(stops && stops[i] !== undefined); if (sad !== b.mourned) course.mourn(i, b.mourned = sad); b.burst = Math.max(0, b.burst - dt);
        const aim = sad || view.funeral || view.death?.i === i ? 0 : b.burst > 0 || r?.state === 'exploded' ? 1 : view.death ? 0.1 : b.hope; b.joy += (aim - b.joy) * Math.min(1, dt * 5);
      });
      const from = view.visitor?.x ?? api.focus.x; for (const { x, meshes } of fences) for (const m of meshes) m.visible = Math.abs(x - from) < SEEN;
      drawStand(view, dt); for (const h of horses) drawHorse(h, view, dt); for (const f of fans) drawFan(f, view); if (view.funeral) drawFuneral(view.funeral);
      const won = view.race?.order.length ? view.race.order[0] : -1; shoes.visible = won >= 0 && !view.suii; if (shoes.visible) { shoes.position.set(LENGTH, 0, course.laneZ(won)); if (Math.random() < 0.25) puff(LENGTH + spread(1.6), 0.15, course.laneZ(won) + spread(0.6), '#8b8680', 0.8); }
      moveBits(view.frozen ? dt * 0.5 : dt); if (bits.shade) done(bits.shade.meshes, shades); if (bits.streak) done(bits.streak.meshes, streaks);
      for (let k = speech.length; k--;) { const b = speech[k]; if ((b.left -= dt) <= 0 || view.away === b.i) speech.splice(k, 1); else over(b); }
      before = view.death ? before && before.i === view.death.i ? before : { i: view.death.i, k: view.death.k } : null; if (before) before.k = view.death.k;
    }
    return api;
  }
  root.Show3D = { create };
})(window);
