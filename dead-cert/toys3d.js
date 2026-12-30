/* Playing behind the stables: the things people put down (toys.js moves them), what the tools in people's hands do, bursts of confetti,
   and telling the others. The site passes deeds on and keeps none, so everyone's things leave with them. */
(root => {
  'use strict';
  const T = root.THREE, K = root.Kit3D, { Toys, Gear3D } = root, BITS = 240, TOLD = 0.12, CARRY = 3.4, TIED = 1.3;
  /** What each tool does. reach in metres; wait: seconds between uses; push: how hard, up: and upwards. on: for as long as it is held down. */
  const TOOLS = {
    pan: { reach: 2.9, wait: 0.45, push: 10, up: 4, sound: 'gong' }, baguette: { reach: 3.7, wait: 0.55, push: 12, up: 4, sound: 'knock' }, glove: { reach: 7, wait: 0.9, push: 15, up: 5, sound: 'boing' },
    balloons: { reach: 5, wait: 0.35 }, blower: { reach: 9, wait: 0.1, push: 2.6, up: 0.9, on: true, sound: 'wind' }, beam: { reach: 16, wait: 0.2 },
    cannon: { wait: 0.7, shot: 'shell', speed: 24, back: 2, sound: 'pop' }, launcher: { wait: 0.9, shot: 'carrot', speed: 30, back: 3, sound: 'pop' },
  };

  /** on: { house(), act(name) }. you: the visitor, with fling(v) for when they are hit. others(): people3d's. side: which hand, 1 for the right. targets(): the fans and horses, { x, z, high, ouch() }. */
  function create(scene, course, { on, you, people, targets, camera, side = 1 }) {
    const world = Toys.create({ block: course.block }), drawn = new Map(), hand = new T.Group(), way = new T.Vector3(), eye = new T.Vector3(), v = new T.Vector3(), bits = [], colour = new T.Color(), M = new T.Object3D();
    let held = null, carried = null, far = CARRY, wait = 0, down = false, count = Math.floor(Math.random() * 900) * 100, told = 0, swing = 0, tied = 0, seen = new Set(), noise = 0; const mine = new Set(), tellers = new Map(), out = new Set(), buried = new Set(); let budget = 20, point = null; // out: things to tell of, each once and as it is by then, no more than the site passes on; buried: gone for good, whatever is still said of them
    // mine: what I put down; tellers: thing -> the tab that first spoke of it
    const me = () => on.house()?.tab || 'me', tell = deed => { const h = on.house(); if (h && !h.lost && h.walkers.size) h.send({ do: deed }); }, share = t => { out.add(t.id); };
    hand.visible = false; scene.add(hand);
    const flecks = new T.InstancedMesh(new T.BoxGeometry(0.09, 0.09, 0.02), new T.MeshBasicMaterial(), BITS); flecks.frustumCulled = false; flecks.count = 0; flecks.userData.own = true; scene.add(flecks);
    const ray = new T.Mesh(new T.CylinderGeometry(0.025, 0.06, 1, 6, 1, true), new T.MeshBasicMaterial({ color: '#7fe3ff', transparent: true, opacity: 0.6, depthWrite: false })); ray.userData.own = true; ray.visible = false; scene.add(ray);
    const loud = name => { if (noise <= 0) { noise = 0.06; on.act(name); } };

    // ---------- things ----------
    /** Puts one down in front of you. The oldest of yours goes when there are too many. */
    function spawn(kind) {
      const old = [...world.all.values()].filter(t => mine.has(t.id)); if (old.length >= Toys.MOST) drop(old[0]);
      const [, h, d] = Toys.KINDS[kind].size, t = world.put(`${me()}-${++count % 99999}`, kind, [you.x - Math.sin(you.yaw) * (1.6 + d), h / 2 + 0.6 + you.up, you.z - Math.cos(you.yaw) * (1.6 + d)], [0, 0, 0], [0, you.yaw, 0]); t.mine = true; mine.add(t.id); share(t); on.act('knock'); return t;
    }
    function drop(t) { if (carried === t) carried = null; world.remove(t.id); mine.delete(t.id); bury(t.id); tell({ gone: t.id }); }
    function bury(id) { out.delete(id); buried.add(id); if (buried.size > 400) buried.delete(buried.values().next().value); }
    function clear() { for (const t of [...world.all.values()]) if (mine.has(t.id)) drop(t); }
    function burst(p, big, from) {
      for (let k = 0; k < (big > 1 ? 90 : 55); k++) { if (bits.length >= BITS) bits.shift(); const a = Math.random() * 6.3, up = Math.random(), s = (big > 1 ? 9 : 7) * (0.3 + Math.random()); bits.push({ p: [...p], v: [Math.cos(a) * s * (1 - up * 0.6), up * s + 2, Math.sin(a) * s * (1 - up * 0.6)], c: big > 1 && k % 3 ? '#ee7a1d' : Gear3D.COLOURS[k % 6], left: 1.2 + Math.random() }); }
      loud('boom'); world.boom(p, big > 1 ? 17 : 12, big > 1 ? 6 : 4.5, from); if (from) tell({ boom: { p, big } });
      const d = [you.x - p[0], you.up + 0.9 - p[1], you.z - p[2]], away = Math.hypot(...d), reach = big > 1 ? 5.5 : 4; if (away < reach) { const k = (big > 1 ? 15 : 10) * (1 - away / reach) / Math.max(0.4, away); you.fling([d[0] * k, Math.max(3, Math.abs(d[1]) * k + 4), d[2] * k]); }
      for (const o of targets()) if (Math.hypot(o.x - p[0], o.z - p[2]) < reach) o.ouch();
    }
    /** What the others did. by: whose tab. */
    function did({ by, toy, gone, boom, hit, use }) {
      if (toy && !buried.has(toy.id)) { if (carried?.id === toy.id && toy.held) carried = null; world.take(toy).by = by; if (!tellers.has(toy.id)) tellers.set(toy.id, by); const theirs = [...world.all.values()].filter(t => !mine.has(t.id) && tellers.get(t.id) === by); if (theirs.length > Toys.MOST * 2) world.remove(theirs[0].id); }
      if (gone) { bury(gone); world.remove(gone); } if (boom) burst(boom.p, boom.big, false); if (hit) you.fling(hit.v); if (use) people.others.find(o => o.tab === by)?.swing();
    }

    // ---------- tools ----------
    function hold(id) { let_go(); held = TOOLS[id] ? id : null; while (hand.children.length) K.remove(hand.children[0]); if (held) { hand.add(Gear3D.tool(held)); hand.traverse(o => { o.castShadow = false; }); } }
    function let_go(fixed = false) { if (!carried) return; carried.held = false; carried.fixed = fixed; if (fixed) carried.v.fill(0); carried.mine = true; share(carried); carried = null; }
    /** From your eyes to where the pointer is, or straight ahead. */
    const line = () => { eye.copy(camera.position); if (point) way.set(point.x, point.y, 0.5).unproject(camera).sub(eye).normalize(); else camera.getWorldDirection(way); return [eye.toArray(), way.toArray()]; };
    /** The person, fan or horse in the way of a look, no further than reach. */
    function whom(from, dir, reach, list) { let best = null, least = reach; for (const o of list) { const d = [o.x - from[0], o.high - from[1], o.z - from[2]], along = d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2]; if (along < 0.1 || along > least) continue; if (Math.hypot(d[0] - dir[0] * along, (d[1] - dir[1] * along) * 0.5, d[2] - dir[2] * along) < 0.75) { best = o; least = along; } } return best; }
    const persons = () => people.others.filter(o => o.group.visible).map(o => ({ x: o.group.position.x, z: o.group.position.z, high: o.group.position.y + 1.1, tab: o.tab }));
    function use() {
      const tool = TOOLS[held]; if (!tool || wait > 0) return; wait = tool.wait; const [from, dir] = line();
      if (!tool.on) { swing = 0.25; people.me?.swing(); tell({ use: true }); }
      if (tool.shot) { const p = from.map((c, k) => c + dir[k] * 1.1), t = world.put(`${me()}-${++count % 99999}`, tool.shot, p, dir.map(c => c * tool.speed), [-Math.asin(dir[1]), Math.atan2(dir[0], dir[2]), 0]); t.mine = true; share(t); loud(tool.sound); if (you.up > 0.05) you.fling(dir.map(c => -c * tool.back), true); return; }
      if (held === 'beam') { if (carried) return let_go(); const t = world.aim(from, dir, tool.reach, 0.35); if (!t) return; world.wake(t); t.held = true; carried = t; far = Math.max(2, Math.min(7, Math.hypot(...t.p.map((c, k) => c - from[k])))); loud('pop'); return; }
      const t = world.aim(from, dir, tool.reach);
      if (held === 'balloons') { if (t) { world.balloon(t); share(t); loud('pop'); } else { const o = whom(from, dir, tool.reach, persons()); if (o) { tell({ hit: { to: o.tab, v: [0, 9, 0] } }); loud('pop'); } } return; }
      const send = dir.map((c, k) => c * tool.push + (k === 1 ? tool.up : 0));
      if (tool.on) { loud(tool.sound); // a wind: everything in a cone, less the further off
        for (const o of world.all.values()) { const d = o.p.map((c, k) => c - from[k]), away = Math.hypot(...d), ahead = d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2]; if (away < tool.reach && ahead > away * 0.8) { world.hit(o, send.map(c => c * (1 - away / tool.reach)), 0.25); o.windy = true; } }
        if (tied <= 0) { const o = whom(from, dir, tool.reach * 0.7, persons()); if (o) { tied = 0.4; tell({ hit: { to: o.tab, v: dir.map((c, k) => c * 5 + (k === 1 ? 2 : 0)) } }); } } return;
      }
      if (t) { world.hit(t, send); share(t); loud(tool.sound); return; }
      const o = whom(from, dir, tool.reach, persons()); if (o) { tell({ hit: { to: o.tab, v: send } }); loud(tool.sound); return; }
      const fan = whom(from, dir, tool.reach + 0.8, targets()); if (fan) { fan.ouch(); loud(tool.sound); }
    }
    /** The other thing the beam can do: what it holds stays hanging where it is. */
    function freeze() { if (!carried) return false; let_go(true); loud('knock'); return true; }

    // ---------- each frame ----------
    function draw(t, dt) {
      let g = drawn.get(t.id); if (g && g.userData.kind !== t.kind) { K.remove(g); g = null; }
      if (!g) { g = Gear3D.thing(t.kind); g.rotation.order = 'YXZ'; g.userData.kind = t.kind; g.userData.balloons = 0; scene.add(g); drawn.set(t.id, g); }
      if (t.off) for (const k of [0, 1, 2]) t.off[k] *= Math.exp(-dt * 10); const o = t.off || [0, 0, 0]; g.position.set(t.p[0] + o[0], t.p[1] + o[1], t.p[2] + o[2]); g.rotation.set(...t.a);
      if (g.userData.balloons !== t.balloons) { if (g.userData.balloons > t.balloons) loud('pop'); g.userData.balloons = t.balloons; if (g.userData.bunch) K.remove(g.userData.bunch); g.userData.bunch = null; if (t.balloons) { const b = g.userData.bunch = new T.Group(); for (let k = 0; k < t.balloons; k++) Gear3D.balloon(b, [Math.sin(k * 2.4) * 0.28, TIED + (k % 3) * 0.24, Math.cos(k * 2.4) * 0.28], Gear3D.COLOURS[k % 6], [0, 0, 0]); K.fuse(b); scene.add(b); } }
      const b = g.userData.bunch; if (b) { b.position.set(g.position.x, g.position.y + t.half[1], g.position.z); b.rotation.set(-t.v[2] * 0.05, 0, t.v[0] * 0.05); }
    }
    function frame(dt) {
      wait -= dt; tied -= dt; noise -= dt; swing = Math.max(0, swing - dt); if (down && TOOLS[held]?.on) use();
      const [from, dir] = line(), due = (told -= dt) < 0; if (due) told = TOLD; // time to tell the others what moves in one's hands
      if (carried && !world.all.has(carried.id)) carried = null;
      if (carried) { const want = from.map((c, k) => c + dir[k] * far); want[1] = Math.max(carried.half[1] + 0.05, want[1]); for (const k of [0, 1, 2]) carried.v[k] = Math.max(-25, Math.min(25, (want[k] - carried.p[k]) * 12)); for (const k of [0, 2]) carried.w[k] *= Math.exp(-dt * 4); carried.w[1] *= Math.exp(-dt * 4); if (due) share(carried); }
      for (const e of world.step(dt)) {
        if (e.type === 'bang') { if (!e.toy.mine) continue; mine.delete(e.toy.id); bury(e.toy.id); tell({ gone: e.toy.id }); burst(e.toy.p, e.toy.kind === 'shell' ? 1 : 2, true); } // whoever set it off tells the others where
        else if (e.type === 'rest' && e.toy.mine) { e.toy.mine = false; share(e.toy); }
        else if (e.type === 'knock' && Math.hypot(e.toy.p[0] - you.x, e.toy.p[2] - you.z) < 25) loud('knock');
      }
      if (due) { for (const t of world.all.values()) if (t.windy) { t.windy = false; share(t); } }
      for (const [id, g] of drawn) if (!world.all.has(id)) { if (g.userData.bunch) K.remove(g.userData.bunch); K.remove(g); drawn.delete(id); tellers.delete(id); } for (const t of world.all.values()) draw(t, dt);
      budget = Math.min(20, budget + dt * 15); for (const id of out) { if (budget < 1) break; out.delete(id); const t = world.all.get(id); if (t) { budget--; tell({ toy: world.pack(t) }); } }
      // Someone new is told of your things; those of someone who has left go with them.
      const tabs = new Set(on.house()?.walkers.keys() || []); let fresh = false; for (const tab of tabs) if (!seen.has(tab)) fresh = true; if (fresh) for (const t of world.all.values()) if (mine.has(t.id)) share(t);
      for (const tab of seen) if (!tabs.has(tab)) for (const t of [...world.all.values()]) { if (t.id.startsWith(`${tab}-`) || (tellers.get(t.id) === tab && !mine.has(t.id))) world.remove(t.id); else if (t.held && t.by === tab) { world.wake(t); t.held = false; } } seen = tabs;
      // Confetti.
      let n = 0; for (let k = bits.length; k--;) { const b = bits[k]; if ((b.left -= dt) < 0) { bits.splice(k, 1); continue; } b.v[1] -= 9 * dt; for (const q of [0, 1, 2]) { b.v[q] *= 1 - 1.6 * dt; b.p[q] += b.v[q] * dt; } if (b.p[1] < 0.03) { b.p[1] = 0.03; b.v.fill(0); } M.position.set(...b.p); M.rotation.set(b.left * 9, b.left * 7, 0); M.scale.setScalar(Math.min(1, b.left * 2)); M.updateMatrix(); flecks.setMatrixAt(n, M.matrix); flecks.setColorAt(n++, colour.set(b.c)); }
      flecks.count = n; if (n) { flecks.instanceMatrix.needsUpdate = true; flecks.instanceColor.needsUpdate = true; }
      // The tool in your hand, at the edge of what you see, and the beam from it.
      hand.visible = Boolean(held); if (held) { const k = Math.sin(swing / 0.25 * Math.PI), on2 = down && TOOLS[held].on ? (Math.random() - 0.5) * 0.02 : 0; hand.position.set(side * 0.34, -0.32 + k * 0.1 + on2, -0.62 - k * 0.3).applyMatrix4(camera.matrixWorld); hand.quaternion.copy(camera.quaternion); hand.rotateY(Math.PI + side * 0.08); hand.rotateX(TOOLS[held].shot ? -k * 0.3 : k * 0.7); }
      ray.visible = Boolean(carried); if (carried) { const a = v.set(side * 0.3, -0.26, -1.05).applyMatrix4(camera.matrixWorld).clone(), b = new T.Vector3(...carried.p); ray.position.copy(a).add(b).multiplyScalar(0.5); ray.scale.set(1, a.distanceTo(b), 1); ray.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()); }
    }
    return {
      world, frame, did, spawn, clear, hold, use, freeze, TOOLS,
      /** Where the pointer is, { x, y } from -1 to 1 across the picture, or null for the middle. */
      point(at) { point = at; }, get lasts() { return Boolean(TOOLS[held]?.on); },
      press(yes) { down = yes; if (yes) use(); }, get held() { return held; }, get carried() { return carried; },
      /** Your own hand is not in the mirror: your figure holds the tool there. */
      show(yes) { if (held) hand.visible = !yes; },
      close() { let_go(); clear(); },
    };
  }
  root.Toys3D = { create };
})(window);
