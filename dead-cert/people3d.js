/* The people who walk around in 3D: you, and everyone else at the shared course, each with the face they made in Faces.
   The figures are Watashiwa's (watashiwa/models.js, faces.js); here they are melted down to a few meshes each, moved, and named.
   Where the others are comes from the site (together.js), and where you are goes back to it, only while it changes. */
(root => {
  'use strict';
  const T = root.THREE, K = root.Kit3D, EVERY = 0.2, WAVE = 1.6, SPIN = 4, SWING = 0.3, LABEL = 2.25, CLOSE = 0.7, FAR = 140, OFF = 14; // OFF: further than this from where they should be, they are put there at once
  const two = n => Math.round(n * 100) / 100, short = a => Math.atan2(Math.sin(a), Math.cos(a));

  /** A figure with a face. It looks towards +z, and its feet are at 0. */
  function figure(name, face) {
    const m = root.Models.make('person', { face: root.FaceTexture.faceOf(face, name) }), parts = [...m.legs, ...m.arms, m.head];
    // The front of the head is a picture; the rest of it is plain, and can be melted together.
    const skull = m.head.children.find(c => Array.isArray(c.material)); skull.material = skull.material[0];
    const front = new T.Mesh(new T.PlaneGeometry(0.62, 0.62), m.front); front.position.z = 0.3115; front.visible = false; front.userData.own = true;
    for (const p of parts) { p.userData.keep = true; K.fuse(p); } K.fuse(m.inner); m.head.add(front);
    root.FaceTexture.make(face, name).then(map => { m.front.map = map; m.front.needsUpdate = true; front.visible = true; }).catch(() => {}); // else a head without freckles
    let stride = 0, waving = 0, swinging = 0, fallen = 0, lay = false, on = '{}';
    return {
      group: m.group,
      wave() { waving = WAVE; },
      /** What they do with what is in their hand. */
      swing() { swinging = SWING; },
      /** worn: { slot: id } (prizes.js), looked at only when it is something else than before. */
      wear(worn = {}) { const now = JSON.stringify(worn); if (now !== on) { on = now; root.Gear3D.wear(m, worn); } },
      /** tilt: how far they look up. */
      pose(dt, { moving = false, tilt = 0, down = false } = {}) {
        if (moving) stride += dt; m.animate(stride, moving); m.head.rotation.x = -tilt * 0.7;
        waving = Math.max(0, waving - dt); const [, arm] = m.arms; arm.rotation.z = waving ? 2.6 + Math.sin(waving * 14) * 0.35 : 0; if (waving) arm.rotation.x = 0;
        // Whatever is in the hand is held out in front, and swung from above.
        swinging = Math.max(0, swinging - dt); if (m.holds) { m.arms[0].rotation.x = -1.45 - tilt - Math.sin(swinging / SWING * Math.PI) * 1.1; m.arms[0].rotation.z = 0; }
        // Knocked over: flat on the back, arms out.
        fallen += ((down ? 1 : 0) - fallen) * Math.min(1, dt * 9); if (fallen < 0.01) fallen = 0; m.inner.rotation.x = -fallen * 1.5; if (fallen) { m.inner.position.y = fallen * 0.25; for (const [k, a] of m.arms.entries()) a.rotation.z = (k ? 1 : -1) * fallen * 1.3; } else if (lay) m.inner.position.y = 0; lay = fallen > 0;
      },
    };
  }
  function nameOver(group, name) {
    const board = K.sign(group, name, [0, 0, 0], { high: 0.24, most: 2.4, back: '#17171c', ink: '#ffffff', weight: 700 }), { map } = board.material, { width, height } = board.geometry.parameters;
    board.removeFromParent(); board.geometry.dispose(); board.material.dispose();
    const s = new T.Sprite(new T.SpriteMaterial({ map })); s.scale.set(width, height, 1); s.position.y = LABEL; s.userData.own = true; group.add(s); return s;
  }

  /** on: { house() -> the shared course (together.js), or null when alone; me() -> your name; worn() -> what you have on }. */
  function create(scene, course, on) {
    const others = new Map(), asked = new Set(); let faces = new Map(), known = false, me = null, spin = 0, wait = 0, last = '', session = -1, moving = false, over = false;
    async function load() {
      try { const r = await fetch('/api/names'); if (r.ok) faces = new Map((await r.json()).people.map(p => [p.username, p.face])); } catch { /* offline: faces made from names */ }
      known = true; if (over) return;
      if (me) K.remove(me.group); me = figure(on.me(), faces.get(on.me())); me.group.visible = false; scene.add(me.group);
    }
    load();
    const cartX = () => course.stand.group.position.x;
    function drop(tab) { K.remove(others.get(tab).group); others.delete(tab); }
    function follow(dt) {
      const walkers = on.house()?.walkers || new Map();
      for (const tab of others.keys()) if (!walkers.has(tab)) drop(tab);
      if (!known) return;
      for (const [tab, to] of walkers) {
        // Someone who joined the lobby after the faces were fetched: once more, for each name.
        if (!faces.has(to.name) && !asked.has(to.name)) { asked.add(to.name); known = false; load(); return; }
        let o = others.get(tab);
        if (!o) { o = { tab, name: to.name, ...figure(to.name, faces.get(to.name)), x: to.x, z: to.z, yaw: to.yaw, up: to.up, cart: to.cart, waved: to.waved, to, from: to, age: 0, span: EVERY }; o.label = nameOver(o.group, to.name); scene.add(o.group); others.set(tab, o); }
        // At an even pace from where they are to where they now say they are, in the time there is between two messages.
        if (o.to !== to) {
          if (o.cart !== to.cart || Math.hypot(to.x - o.x, to.z - o.z) > OFF) Object.assign(o, { x: to.x, z: to.z, up: to.up, cart: to.cart });
          o.span = Math.max(EVERY * 0.8, Math.min(EVERY * 1.6, o.age)); o.from = { x: o.x, z: o.z, up: o.up, yaw: o.yaw }; o.to = to; o.age = 0;
        }
        o.age += dt; const k = Math.min(1, o.age / o.span), { from } = o; for (const a of ['x', 'z', 'up']) o[a] = from[a] + (to[a] - from[a]) * k; o.yaw = from.yaw + short(to.yaw - from.yaw) * k;
        if (o.waved !== to.waved) { o.waved = to.waved; o.wave(); }
        o.group.position.set(o.x + (o.cart ? cartX() : 0), o.up + (o.cart ? course.stand.floor : 0), o.z); o.group.rotation.y = o.yaw + Math.PI;
        o.wear(to.worn); o.label.position.y = LABEL + (to.worn?.hat ? 0.6 : 0); o.pose(dt, { moving: to.moving, down: to.down });
      }
    }
    /** Tells the site where you are, five times a second at most, and nothing while you stand still. */
    function tell(dt, you) {
      const house = on.house(); if (!house || house.lost || !house.session || (wait -= dt) > 0) return; wait = EVERY;
      const at = { x: two(you.riding ? you.slide : you.x), z: two(you.z), yaw: Math.round(short(you.yaw) * 10) / 10, up: two(you.up), moving, cart: you.riding, ...(you.down > 0 ? { down: true } : {}) }, worn = on.worn(), text = JSON.stringify([at, worn]);
      if (text === last && session === house.session) return;
      last = text; session = house.session; house.send({ at, worn });
    }
    let was = { x: 0, z: 0 };
    return {
      frame(dt, you) {
        const x = you.riding ? you.slide : you.x; moving = Math.hypot(x - was.x, you.z - was.z) > dt * 0.4; was = { x, z: you.z };
        follow(dt); tell(dt, you);
        for (const o of others.values()) { const p = o.group.position, far = Math.hypot(p.x - you.x, p.z - you.z); o.group.visible = far > CLOSE && far < FAR; }
        if (!me) return;
        spin = Math.max(0, spin - dt); const turn = spin / SPIN; me.wear(on.worn()); me.pose(dt, { moving: moving && !you.down, tilt: spin ? 0 : you.tilt, down: you.down > 0 });
        me.group.position.set(you.x, you.up + (you.riding ? course.stand.floor : 0), you.z); me.group.rotation.y = you.yaw + Math.PI + turn * Math.PI * 2;
      },
      /** You are seen in the mirror only: your eyes are inside your own head. */
      show(yes) { if (me) me.group.visible = yes; },
      spin() { spin = SPIN; },
      wave() { me?.wave(); on.house()?.send({ wave: true }); },
      get others() { return [...others.values()]; }, get me() { return me; },
      close() { over = true; on.house()?.send({ at: null }); },
    };
  }

  /** A looking glass at { x, z, turn, wide, high }: the place is drawn once more, as seen from behind the glass, while someone is near and in front of it. */
  function mirror(scene, at, { near = 11, close = 5, sharp = 1, smooth = 0 } = {}) {
    const g = K.joint(scene, [at.x, 0, at.z]), y = at.high / 2 + 0.25, frame = '#6b4a2e'; g.rotation.y = at.turn;
    for (const s of [-1, 1]) { K.box(g, [0.12, at.high + 0.24, 0.14], [s * (at.wide / 2 + 0.06), y, 0], frame); K.box(g, [0.12, 0.12, 0.9], [s * (at.wide / 2 + 0.06), 0.06, 0], frame); }
    for (const s of [-1, 1]) K.box(g, [at.wide, 0.12, 0.14], [0, y + s * (at.high / 2 + 0.06), 0], frame); K.box(g, [at.wide + 0.1, at.high + 0.1, 0.05], [0, y, -0.05], '#4d3520'); K.fuse(g);
    const target = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType, samples: smooth }), matrix = new T.Matrix4(), eye = new T.PerspectiveCamera();
    const glass = new T.Mesh(new T.PlaneGeometry(at.wide, at.high), new T.ShaderMaterial({
      uniforms: { seen: { value: target.texture }, matrix: { value: matrix }, on: { value: 0 } },
      vertexShader: 'uniform mat4 matrix; varying vec4 at; void main() { at = matrix * vec4(position, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D seen; uniform float on; varying vec4 at; void main() { vec3 far = vec3(0.45, 0.58, 0.66); gl_FragColor = vec4(on > 0.5 ? texture2DProj(seen, at).rgb * 0.95 + 0.01 : far, 1.0);\n#include <colorspace_fragment>\n}',
    }));
    glass.position.set(0, y, 0.01); g.add(glass); g.updateMatrixWorld(true);
    const centre = glass.getWorldPosition(new T.Vector3()), out = new T.Vector3(Math.sin(at.turn), 0, Math.cos(at.turn)), corner = new T.Vector3(), v = new T.Vector3(), aim = new T.Vector3(), size = new T.Vector2(), plane = new T.Plane(), clip = new T.Vector4(), q = new T.Vector4(), sight = new T.Frustum(), m4 = new T.Matrix4(), ball = new T.Sphere(centre, Math.hypot(at.wide, at.high) / 2);
    const across = p => p.addScaledVector(out, -2 * v.copy(p).sub(centre).dot(out)); // a point, on the other side of the glass
    let n = 0;
    /** The part of its picture, w by h dots, that lands on the glass, as [x, y, wide, high]: no more than that is drawn. */
    function part(camera, w, h) {
      let x0 = 1, x1 = -1, y0 = 1, y1 = -1;
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        glass.localToWorld(corner.set(x * at.wide / 2, y * at.high / 2, 0)).applyMatrix4(camera.matrixWorldInverse); if (corner.z > -0.15) return [0, 0, w, h]; // beside or behind the eye
        corner.applyMatrix4(camera.projectionMatrix); x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y);
      }
      // As seen from behind the glass, left and right change places. Two dots more on each side, for the edges.
      const first = (c, size) => Math.max(0, Math.min(size, Math.floor((c + 1) / 2 * size) - 2)), last = (c, size) => Math.max(0, Math.min(size, Math.ceil((c + 1) / 2 * size) + 2)), left = first(-x1, w), low = first(y0, h);
      return [left, low, last(-x0, w) - left, last(y1, h) - low];
    }
    return {
      glass,
      /** Before the picture itself. show(true) puts in what only the mirror sees, and show(false) takes it out again. */
      draw(renderer, camera, show) {
        const from = camera.position, ahead = v.copy(from).sub(centre).dot(out), use = ahead > 0.05 && from.distanceTo(centre) < near && sight.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsSphere(ball);
        glass.material.uniforms.on.value = use ? 1 : 0; if (!use) { n = 0; return false; }
        if (n++ % 2 && from.distanceTo(centre) > close) return true; // from a few steps away every other frame is enough: the last picture still lies right on the glass
        renderer.getDrawingBufferSize(size).multiplyScalar(sharp).floor(); if (target.width !== size.x || target.height !== size.y) target.setSize(Math.max(1, size.x), Math.max(1, size.y));
        target.scissorTest = true; target.scissor.set(...part(camera, target.width, target.height));
        camera.getWorldDirection(aim).add(from); eye.position.copy(from); across(eye.position); across(aim); eye.up.set(0, 1, 0); eye.lookAt(aim); eye.updateMatrixWorld();
        eye.projectionMatrix.copy(camera.projectionMatrix); eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
        matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse).multiply(glass.matrixWorld);
        // Nothing between that eye and the glass may be drawn: the near side of what it sees is laid along the glass (Lengyel's oblique clipping).
        plane.setFromNormalAndCoplanarPoint(out, centre).applyMatrix4(eye.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
        const e = eye.projectionMatrix.elements; q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q));
        e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
        const { needsUpdate } = renderer.shadowMap; glass.visible = false; show(true); renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(target); renderer.render(scene, eye);
        renderer.setRenderTarget(null); renderer.shadowMap.needsUpdate = needsUpdate; show(false); glass.visible = true; return true;
      },
      close() { target.dispose(); glass.material.dispose(); },
    };
  }
  root.People3D = { create, mirror };
})(window);
