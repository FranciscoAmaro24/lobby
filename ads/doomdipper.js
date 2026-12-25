/* The DoomDipper 3000: a machine for doing dips while doomscrolling. 30 seconds, starring someone from the lobby, made of
   Watashiwa's people (models.js) and their face from Faces. The lines and the dips are plain numbers, so node tests them. */
(root => {
  const SECONDS = 30, BAR = 1.35, ARM = 0.64;
  const PARTS = { before: 0, machine: 5, scroll: 12, says: 20, price: 26 }; // when each part begins
  const lines = star => [
    { at: 0.3, to: 4.8, text: 'Has this ever happened to you?' },
    { at: 5.2, to: 11.8, text: 'Introducing the DoomDipper 3000! Dips and doomscrolling, together at last.', say: 'Introducing the Doom Dipper three thousand! Dips, and doomscrolling, together at last.' },
    { at: 12.2, to: 19.8, text: 'One dip, one reel. No thumbs! Never put your phone down again.' },
    { at: 20.2, to: 25.8, text: `${star}: “I got on for one set. That was Tuesday.”`, say: 'I got on for one set. That was Tuesday.', star: true },
    { at: 26.1, to: 30, text: 'Only three easy payments of your attention span!' },
  ];
  // [when, from Hz, to Hz, seconds, wave]: a sad slide for the dropped phone, a fanfare, a tick for every dip, and a till.
  const EVERY = 1.3, FIRST = 12.6;
  /** How many dips have been done by t, and how deep in one you are: 0 at the top, 1 at the bottom. */
  const dips = t => Math.max(0, Math.min(5, Math.floor((t - FIRST) / EVERY + 0.5)));
  const depth = t => (1 - Math.cos((t - FIRST) / EVERY * Math.PI * 2)) / 2;
  const SOUNDS = [[2.9, 330, 110, 0.9, 'sawtooth'], [5, 392, 392, 0.12], [5.15, 523, 523, 0.12], [5.3, 659, 659, 0.12], [5.45, 784, 784, 0.5],
    ...Array.from({ length: 5 }, (_, i) => [FIRST + (i + 0.5) * EVERY, 660 + i * 60, 880 + i * 60, 0.1]), [26, 988, 988, 0.1], [26.1, 1319, 1319, 0.5]];
  const POSTS = [['#e8713c', 'cat falls off shelf'], ['#3b7dd8', 'hot take no. 4,812'], ['#3fa34d', 'a recipe you will never cook'], ['#9b4fd1', 'your ex got a dog'], ['#c8323f', 'top 10 other dip machines'], ['#e0a020', 'you should be asleep']];

  async function create(canvas, over, star) {
    const T = root.THREE, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = new T.WebGLRenderer({ canvas, antialias: false }); renderer.setPixelRatio(1);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 16 / 9, 0.1, 60);
    // Wide on a computer or a phone on its side, tall on a phone held upright, also when it is turned in the middle (style.css).
    const upright = matchMedia('(max-aspect-ratio: 1/1)'); let tall = null;
    function fit() {
      if (tall === upright.matches) return;
      tall = upright.matches; const [w, h] = tall ? [360, 450] : [480, 270];
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    scene.add(new T.HemisphereLight(0xffffff, 0x777788, 1.8)); const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 6, 5); scene.add(sun);
    const mat = c => new T.MeshLambertMaterial({ color: c });
    const box = (to, size, at, c) => { const m = new T.Mesh(new T.BoxGeometry(...size), mat(c)); m.position.set(...at); to.add(m); return m; };
    box(scene, [30, 0.1, 14], [0, -0.05, 0], 0xb8a88a);

    // The starburst behind everything once the machine is here.
    const burst = new T.Group(); burst.position.set(0, 1.3, -5); scene.add(burst);
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2, b = (i + 1) / 24 * Math.PI * 2, g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, Math.cos(a) * 14, Math.sin(a) * 14, 0, Math.cos(b) * 14, Math.sin(b) * 14, 0], 3));
      burst.add(new T.Mesh(g, new T.MeshBasicMaterial({ color: i % 2 ? 0xffc93c : 0xff8a3c, side: T.DoubleSide })));
    }
    const bars = (to, c) => { for (const s of [-1, 1]) { box(to, [0.1, 0.1, 1.5], [s * 0.47, BAR - 0.05, 0], c); for (const z of [-0.65, 0.65]) box(to, [0.1, BAR, 0.1], [s * 0.47, BAR / 2, z], c); box(to, [0.36, 0.08, 1.7], [s * 0.47, 0.04, 0], c); } };
    const old = new T.Group(); bars(old, 0x777777); scene.add(old);

    // The machine: red bars, a tower, and an arm that holds the phone at the height of your eyes.
    const machine = new T.Group(); bars(machine, 0xd8343c); scene.add(machine);
    box(machine, [1.3, 0.12, 0.3], [0, 0.06, 0.95], 0x2b2b33); box(machine, [0.16, 2.6, 0.16], [0, 1.3, 1.0], 0x2b2b33);
    box(machine, [0.5, 0.28, 0.06], [0, 0.75, 1.1], 0xffd23c); box(machine, [0.1, 0.1, 0.2], [0, 2.45, 0.9], 0x9aa0aa); box(machine, [0.4, 0.7, 0.06], [0, 2.45, 0.8], 0x111118);

    // Phones: a small one to drop, and a large one, facing us, that shows what is being scrolled.
    const feed = document.createElement('canvas'); feed.width = 90; feed.height = 160;
    const ink = feed.getContext('2d'), screen = new T.CanvasTexture(feed); screen.magFilter = screen.minFilter = T.NearestFilter; screen.generateMipmaps = false; screen.colorSpace = T.SRGBColorSpace;
    const dropped = new T.Group(); box(dropped, [0.22, 0.4, 0.05], [0, 0, 0], 0x111118); box(dropped, [0.18, 0.34, 0.01], [0, 0, 0.03], 0x9fd8ff); scene.add(dropped);
    const large = new T.Group(); box(large, [1.3, 2.25, 0.08], [0, 0, 0], 0x111118);
    const glass = new T.Mesh(new T.PlaneGeometry(1.16, 2.06), new T.MeshBasicMaterial({ map: screen })); glass.position.z = 0.05; large.add(glass); large.position.set(1.7, 1.5, 0.2); large.rotation.y = -0.2; scene.add(large);
    function scrollTo(n) { // n posts down, between two while moving
      ink.fillStyle = '#ffffff'; ink.fillRect(0, 0, 90, 160);
      for (let i = Math.floor(n); i <= n + 1; i++) {
        const y = Math.round((i - n) * 160), [c, words] = POSTS[i % POSTS.length];
        ink.fillStyle = c; ink.fillRect(0, y, 90, 160); ink.fillStyle = 'rgba(0,0,0,0.45)'; ink.fillRect(0, y + 100, 90, 60);
        ink.fillStyle = '#ffffff'; ink.font = '11px sans-serif'; let row = '', at = y + 114;
        for (const w of words.split(' ')) { if (ink.measureText(`${row} ${w}`).width > 80) { ink.fillText(row, 5, at); row = w; at += 13; } else row = row ? `${row} ${w}` : w; }
        ink.fillText(row, 5, at); ink.fillRect(37, y + 42, 3, 22); ink.beginPath(); ink.moveTo(37, y + 40); ink.lineTo(56, y + 53); ink.lineTo(37, y + 66); ink.fill();
      }
      screen.needsUpdate = true;
    }

    const who = root.Models.make('person', { face: root.FaceTexture.faceOf(star.face, star.username) }); scene.add(who.group);
    await root.FaceTexture.make(star.face, star.username).then(t => { who.front.map = t; who.front.needsUpdate = true; }).catch(() => {});
    /** On the bars, d of the way down: the hands stay where they are, so the arms go back and the body comes forward. */
    function dip(d) {
      const bend = d * 1.15;
      who.group.position.set(0, BAR - 1.18 + ARM * Math.cos(bend), ARM * Math.sin(bend) * 0.8 - 0.15);
      for (const a of who.arms) { a.rotation.x = bend; a.scale.set(1, 1, 1); } for (const l of who.legs) l.rotation.x = 1.1;
      who.arms.forEach((a, i) => { a.position.x = i ? 0.47 : -0.47; a.rotation.z = 0; });
    }
    function stand(strong, t) {
      who.group.position.set(0, 0, 0); for (const l of who.legs) l.rotation.x = 0;
      who.arms.forEach((a, i) => { const s = i ? 1 : -1; a.scale.set(strong ? 3 : 1, 1.15, strong ? 2.8 : 1); a.position.x = s * (strong ? 0.68 : 0.47); a.rotation.set(0, 0, s * (0.35 + Math.sin(t * 5) * 0.06)); });
    }
    const title = document.createElement('p'), small = document.createElement('p'); title.className = 'spot-title'; small.className = 'spot-small'; over.append(title, small);
    const words = (a, b = '') => { if (title.textContent !== a) title.textContent = a; if (small.textContent !== b) small.textContent = b; };
    const look = (x, y, z, tx, ty, tz) => { camera.position.set(x, y, z); camera.lookAt(tx, ty, tz); };
    const GREY = new T.Color(0x9a9aa0), WALL = new T.Color(0x8ec5e8);

    const SIDE = -1.2; // turned so far, the post is beside the face and not in front of it
    function draw(t) {
      fit();
      const before = t < PARTS.machine, says = t >= PARTS.says && t < PARTS.price, scrolling = t >= PARTS.scroll && t < PARTS.says;
      canvas.style.filter = before ? 'grayscale(1) contrast(1.1)' : '';
      scene.background = before ? GREY : WALL;
      old.visible = dropped.visible = before; machine.visible = !before && !says; burst.visible = !before && !says; large.visible = scrolling;
      if (!still) burst.rotation.z = t * 0.15;
      machine.rotation.y = who.group.rotation.y = 0; who.group.visible = true;
      if (before) {
        // One hand's worth of phone and two hands' worth of bars: it slips, and lands face down.
        dip(t < 2.8 ? depth(t * 0.7) * 0.5 : 0.2);
        const f = Math.max(0, t - 2.8), y = Math.max(0.05, 1.75 - 4.5 * f * f);
        dropped.position.set(0.32 + Math.min(f, 0.6) * 0.5, y, 0.75); dropped.rotation.set(y > 0.05 ? f * 7 : Math.PI / 2, 0, t < 2.8 ? Math.sin(t * 14) * 0.25 : 0.4);
        who.head.rotation.x = t > 3.1 ? 0.45 : 0.1;
        look(1.9, 1.7, 5.2, 0, 1.15, 0); words('', '');
      } else if (t < PARTS.scroll) {
        const on = t > 9; who.group.visible = on; who.head.rotation.x = 0;
        dip(depth(t)); const turn = on ? SIDE : (still ? 0.7 : (t - PARTS.machine) * 1.3);
        machine.rotation.y = turn; const p = who.group.position; if (on) { p.set(p.z * Math.sin(turn), p.y, p.z * Math.cos(turn)); who.group.rotation.y = turn; }
        look(0, 2, 6.4, 0, 1.55, 0); words('DoomDipper 3000', on ? '' : 'now with 100% more elbow');
      } else if (scrolling) {
        const d = depth(t), n = dips(t), into = Math.max(0, d * 2 - 1); // the next reel comes up as you go down
        dip(t < FIRST ? 0 : d); who.head.rotation.x = 0;
        const phase = ((t - FIRST) / EVERY) % 1, at = t < FIRST ? 0 : n - (phase >= 0.5 ? 1 - into : 0) + (phase < 0.5 ? into : 0);
        scrollTo(Math.max(0, phase >= 0.5 ? n : Math.min(n + 1, at)));
        machine.rotation.y = who.group.rotation.y = SIDE; const p = who.group.position; p.set(p.z * Math.sin(SIDE), p.y, p.z * Math.cos(SIDE));
        look(0.55, 1.8, tall ? 7 : 6, 0.55, 1.35, 0); words('', `Dips: ${n}   Reels: ${n}`);
      } else if (says) {
        stand(true, t); who.head.rotation.x = Math.sin(t * 6) * 0.04; look(0, 1.65, tall ? 5.2 : 4, 0, 1.2, 0);
        words('', `${star.username}, real customer. Results typical after 9 to 11 days without sleep.`);
      } else {
        dip(depth(t)); who.head.rotation.x = 0; machine.rotation.y = who.group.rotation.y = SIDE; const p = who.group.position; p.set(p.z * Math.sin(SIDE), p.y, p.z * Math.cos(SIDE));
        look(0, 2, 6.4, 0, 1.55, 0); words('DoomDipper 3000', 'Side effects include triceps. Not a real product. Please sleep.');
      }
      renderer.render(scene, camera);
    }
    return { draw, close() { scene.traverse(o => { o.geometry?.dispose(); }); screen.dispose(); renderer.dispose(); renderer.forceContextLoss(); } };
  }
  const api = { SECONDS, SOUNDS, lines, dips, depth, create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.LobbyAdScenes ||= {}).doomdipper = api;
})(typeof window !== 'undefined' ? window : globalThis);
