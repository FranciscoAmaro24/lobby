/* Judo is by far the best sport in the world: 30 seconds of propaganda, in which Kiko throws everyone else in the lobby.
   Nobody ever throws Kiko. The throw is plain numbers, so node tests it. */
(root => {
  const SECONDS = 30, KIKO = 'kiko', EVERY = 2.5, MOST = 4;
  const isKiko = p => p.username.toLowerCase() === KIKO;
  /** Kiko, and the others in the order they are thrown: up to four of the lobby, the person watching among them. */
  function cast(people, rng = Math.random) {
    const all = (Array.isArray(people) ? people : []).filter(p => p?.username), others = all.filter(p => !isKiko(p)).map(p => [rng(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, MOST);
    return { kiko: all.find(isKiko) || { username: KIKO, face: null }, others: others.length ? others : [{ username: 'Chad', face: null }] };
  }
  const lines = () => [
    { at: 0.3, to: 4.9, text: 'There are eight thousand sports. One of them is correct.' },
    { at: 5.2, to: 11.2, text: 'Football: falling over, badly. Judo: falling over, beautifully.' },
    { at: 11.5, to: 17.2, text: 'Tennis gives you a racket. Judo gives you other people.' },
    { at: 17.5, to: 23.2, text: 'Everyone Kiko throws says thank you. That is the law. And the etiquette.' },
    { at: 23.5, to: 30, text: 'Judo. By far the best sport in the world. Kiko is waiting.' },
  ];
  /** Throws finished by t, and how far into one it is: 0 to 1. */
  const count = t => Math.floor(t / EVERY + 0.22), phase = t => (t / EVERY) % 1;
  const ease = (p, a, b) => { const x = Math.min(1, Math.max(0, (p - a) / (b - a))); return x * x * (3 - 2 * x); };
  /** A shoulder throw, p of the way through, seen from the side: the turn in, then over the shoulder, all the way round, and
   *  flat on the back. x, y is the middle of the one thrown; angle is how far round they are. */
  function pose(p) {
    const turn = ease(p, 0.2, 0.42), over = ease(p, 0.4, 0.78);
    return { turn, bend: ease(p, 0.35, 0.6) * (1 - ease(p, 0.8, 0.95)), angle: over * Math.PI * 1.5,
      x: 0.95 - 0.35 * turn - over * 2.1, y: 0.95 + Math.sin(over * Math.PI) * 1.05 - over * 0.62 };
  }
  const SOUNDS = Array.from({ length: SECONDS / EVERY }, (_, i) => [[i * EVERY + 0.45 * EVERY, 300, 900, 0.3, 'triangle'], [i * EVERY + 0.78 * EVERY, 120, 45, 0.25, 'square']]).flat();

  async function create(canvas, over, _star, people) {
    const S = root.LobbyAdKit.stage(canvas, over), { T, scene, box, words, look, still } = S, who = cast(people);
    box(scene, [30, 0.1, 14], [0, -0.05, 0], 0x8f2f2a); box(scene, [6.4, 0.06, 4], [0, 0.02, 0], 0xe2c65a); box(scene, [5.6, 0.02, 3.2], [0, 0.06, 0], 0x4f9a5b);
    const rays = S.burst(0x2f6f8f, 0xf3e6c4); scene.background = new T.Color(0x2f6f8f);
    /** In a judo suit, with a belt: white for Kiko, blue for the others. */
    async function judoka(p, suit, belt) {
      const m = await S.person(p, { clothes: suit });
      for (const l of m.legs) l.children[0].material = S.mat(suit);
      box(m.inner, [0.76, 0.1, 0.46], [0, 0.62, 0], belt); box(m.inner, [0.1, 0.22, 0.03], [0.06, 0.52, 0.24], belt); for (const s of [-1, 1]) box(m.inner, [0.08, 0.5, 0.02], [s * 0.1, 0.95, 0.215], 0xd9d9d9).rotation.z = s * 0.35;
      return m;
    }
    const [kiko, ...others] = await Promise.all([judoka(who.kiko, 0xf6f6f2, 0x15151a), ...who.others.map(p => judoka(p, 0x2f5fc4, 0xf2f2f2))]);
    scene.add(kiko.group);
    const thrown = others.map(m => { const g = new T.Group(); m.group.position.y = -0.95; m.group.rotation.y = -Math.PI / 2; g.add(m.group); scene.add(g); return g; });
    function draw(t) {
      S.fit(); const tall = S.tall, end = t >= SECONDS - 2.5, p = end ? 0 : phase(t), now = pose(p), i = Math.floor(t / EVERY) % thrown.length;
      if (!still) rays.rotation.z = t * 0.1;
      // Kiko faces the other, turns round under them, bends, and stands up again. At the end, arms folded, looking at you.
      kiko.group.position.set(0, 0.07, 0); kiko.group.rotation.set(0, end ? 0 : Math.PI / 2 - now.turn * Math.PI, 0); kiko.inner.rotation.x = end ? 0 : now.bend * 0.75;
      const grip = p < 0.78 && !end; kiko.arms.forEach((a, k) => a.rotation.set(end ? -1.1 : grip ? -1.35 - now.turn * 0.9 + now.bend * 0.5 : -0.2, 0, end ? (k ? -1 : 1) * 0.75 : 0));
      thrown.forEach((g, k) => {
        g.visible = end ? true : k === i;
        if (end) { g.position.set((tall ? 0.75 : 1.1) * (k % 2 ? 1 : -1) * (k > 1 ? 1.75 : 1), 0.4, k > 1 ? -0.9 : 0.3); g.rotation.z = Math.PI * 1.5; g.scale.setScalar(0.8); return; } // all of them, on the mat
        g.scale.setScalar(1); g.position.set(now.x, now.y + 0.07, 0); g.rotation.z = now.angle;
        others[k].arms.forEach((a, n) => a.rotation.set(now.angle > 0.2 ? -2.4 + (still ? 0 : Math.sin(t * 20 + n) * 0.3) : -1.3, 0, 0)); others[k].legs.forEach((l, n) => { l.rotation.x = (n ? 1 : -1) * Math.sin(Math.min(1, now.angle / 4.7) * Math.PI) * 0.6; });
      });
      const bump = !end && !still && p > 0.78 && p < 0.88 ? Math.sin(p * 200) * 0.04 : 0;
      look(-0.25, 1.9 + bump, tall ? 7.6 : 5.6, -0.25, 1.3 + bump, 0);
      words(end ? 'JUDO' : p > 0.78 ? 'IPPON!' : '', end ? 'Paid for by the Ministry of Judo (Kiko)' : `Thrown by Kiko: ${count(t)}   Now: ${who.others[i].username}`);
      S.render();
    }
    return { draw, close: S.close };
  }
  const api = { SECONDS, SOUNDS, lines, cast, count, pose, create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.LobbyAdScenes ||= {}).judo = api;
})(typeof window !== 'undefined' ? window : globalThis);
