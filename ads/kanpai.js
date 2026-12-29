/* Beer in Japan, and how a sake glass can change your life: 30 seconds with people from the lobby. The manners are real (pour for
   each other, wait for the kanpai, seven parts beer to three of foam, sake poured over the rim into a box); the benefits are not. */
(root => {
  const SECONDS = 30, PARTS = { alone: 0, beer: 5, kanpai: 11, sake: 17, says: 22, end: 26 }, MOST = 3;
  const lines = star => [
    { at: 0.3, to: 4.7, text: 'Still pouring your own drink? Alone? With no ceremony?' },
    { at: 5, to: 10.7, text: 'Beer in Japan! Seven parts beer, three parts foam. Poured for you, by a friend.' },
    { at: 10.8, to: 13.9, text: 'And nobody drinks until everybody shouts…' },
    { at: 14, to: 16.7, text: 'Everyone: “乾杯!” (Kanpai!)', say: '乾杯!', speak: '[[kˈɑːnpˈaɪ]].', crowd: true, star: true, lang: 'ja' },
    { at: 17, to: 21.7, text: 'Then: the sake glass. They fill it until it overflows. On purpose.' },
    { at: 22, to: 25.7, text: `${star}: “My glass was half full. Now it is overflowing.”`, say: 'My glass was half full. Now it is overflowing.', star: true },
    { at: 26, to: 30, text: 'One small glass. One whole new you. Kanpai!', speak: 'One small glass. One whole new you. [[kˈɑːnpˈaɪ]].' },
  ];
  const CLINK = 14.3;
  const SOUNDS = [[2.5, 300, 180, 0.5, 'sawtooth'], [5.6, 200, 620, 3.2, 'sine'], [CLINK, 2093, 2093, 0.3, 'triangle'], [CLINK + 0.08, 2637, 2637, 0.4, 'triangle'], [17.4, 260, 900, 2.4, 'sine'], [26, 784, 784, 0.12], [26.15, 988, 988, 0.12], [26.3, 1319, 1319, 0.6]];
  const part = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  /** How full the beer mug and the sake glass are at t, and how full the box under the glass, which gets only what runs over. */
  const poured = t => ({ beer: part(t, 5.6, 8.8), sake: part(t, 17.4, 19.8), box: part(t, 19.8, 21.6) });
  /** The one it is about and up to three others, for the kanpai. */
  const table = (star, people) => [star, ...(Array.isArray(people) ? people : []).filter(p => p?.username && p.username !== star.username).slice(0, MOST)];

  async function create(canvas, over, star, people) {
    const S = root.LobbyAdKit.stage(canvas, over), { T, scene, box, words, look, still } = S;
    box(scene, [30, 0.1, 14], [0, -0.05, 0], 0x6b4a32); const rays = S.burst(0xffc93c, 0xfff0c2);
    const guests = await Promise.all(table(star, people).map(p => S.person(p))); for (const g of guests) scene.add(g.group);
    const clear = (c, opacity) => new T.MeshLambertMaterial({ color: c, transparent: true, opacity, depthWrite: false });
    const tube = (to, r, h, y, material, low = r) => { const m = new T.Mesh(new T.CylinderGeometry(r, low, h, 12), material); m.position.y = y; to.add(m); return m; };
    /** Sets how much of a drink there is: its box or tube grows up from its foot. */
    const fill = (m, foot, h, k) => { m.visible = k > 0.01; m.scale.y = Math.max(0.01, k); m.position.y = foot + h * k / 2; };
    /** A mug with a handle, h high. */
    function mug(h) {
      const g = new T.Group(), beer = tube(g, h * 0.3, h * 0.66, 0, S.mat(0xf2a71b)), foam = tube(g, h * 0.32, h * 0.28, 0, S.mat(0xfffaf0));
      tube(g, h * 0.36, h, h / 2, clear(0xdff1ff, 0.3)); tube(g, h * 0.36, h * 0.06, h * 0.03, S.mat(0xcfe3ee));
      box(g, [h * 0.1, h * 0.5, h * 0.12], [h * 0.56, h * 0.5, 0], 0xcfe3ee); for (const y of [0.29, 0.71]) box(g, [h * 0.24, h * 0.09, h * 0.12], [h * 0.45, h * y, 0], 0xcfe3ee);
      return { group: g, set(k) { fill(beer, h * 0.06, h * 0.66, k); fill(foam, h * 0.06 + h * 0.66 * k, h * 0.28, k); } };
    }
    const large = mug(1.9); scene.add(large.group);
    const small = guests.map(g => { const m = mug(0.42); m.set(1); m.group.position.set(0, -0.66, 0.16); m.group.rotation.x = Math.PI / 2; g.arms[0].add(m.group); return m; });
    // The sake: a glass standing in a square wooden box, and what runs down the outside.
    const sake = new T.Group(), WOOD = 0xe3bd84; scene.add(sake);
    box(sake, [1.5, 0.1, 1.5], [0, 0.05, 0], WOOD); for (const s of [-1, 1]) { box(sake, [0.1, 0.72, 1.5], [s * 0.7, 0.41, 0], WOOD); box(sake, [1.3, 0.72, 0.1], [0, 0.41, s * 0.7], s > 0 ? 0xd3aa6c : WOOD); }
    const drink = tube(sake, 0.36, 1.5, 0, S.mat(0xd8eef5), 0.3), pool = box(sake, [1.3, 0.55, 1.3], [0, 0, 0], 0xc4e3ee); tube(sake, 0.42, 1.6, 0.92, clear(0xffffff, 0.28), 0.36);
    const drops = Array.from({ length: 14 }, () => box(sake, [0.07, 0.16, 0.07], [0, 0, 0], 0xeaf8fc)), stream = box(scene, [0.1, 1, 0.1], [0, 0, 0], 0xffffff);
    // The bar: a dark wall and lanterns.
    const bar = new T.Group(); scene.add(bar); box(bar, [16, 6, 0.2], [0, 3, -2.6], 0x4a2c22); for (let i = -4; i <= 4; i++) { const l = new T.Group(); l.position.set(i * 1.3, 2.95, -1.9); box(l, [0.5, 0.62, 0.5], [0, 0, 0], 0xd8343c); for (const y of [-0.36, 0.36]) box(l, [0.34, 0.1, 0.34], [0, y, 0], 0x1d1510); box(l, [0.03, 1.4, 0.03], [0, 1.1, 0], 0x1d1510); bar.add(l); }
    const NIGHT = new T.Color(0x2a1a16), GOLD = new T.Color(0xffc93c), NAMES = Object.keys(PARTS);
    const arms = (g, a, b, out = 0.1) => g.arms.forEach((m, i) => m.rotation.set(i ? b : a, 0, (i ? 1 : -1) * out));
    function draw(t) {
      S.fit(); const tall = S.tall, now = NAMES.findLast(k => t >= PARTS[k]), { beer, sake: full, box: under } = poured(t), bright = now === 'beer' || now === 'sake' || now === 'end', crowd = now === 'kanpai' || now === 'end';
      canvas.style.filter = now === 'alone' ? 'grayscale(1)' : ''; scene.background = bright ? GOLD : NIGHT; rays.visible = bright; bar.visible = !bright; if (!still) rays.rotation.z = t * 0.12;
      large.group.visible = now === 'beer'; sake.visible = now === 'sake' || now === 'says' || now === 'end'; large.set(beer);
      const side = tall ? 0.8 : 1.2, pouring = now === 'beer' ? beer > 0 && beer < 1 : now === 'sake' && full > 0 && under < 1;
      large.group.position.set(side - 0.15, 0, 0); large.group.scale.setScalar(tall ? 0.85 : 1);
      sake.position.set(now === 'end' ? 0 : side, 0, now === 'end' ? 1.1 : 0); sake.scale.setScalar(now === 'end' ? 0.5 : tall ? 0.8 : 1);
      fill(drink, 0.12, 1.5, now === 'sake' ? full : 1); fill(pool, 0.1, 0.55, now === 'sake' ? under : 1);
      stream.visible = pouring; stream.material.color.setHex(now === 'beer' ? 0xf2a71b : 0xd8eef5); stream.scale.y = 2.4; stream.position.set(now === 'beer' ? side - 0.15 : side, 2.4, 0);
      drops.forEach((d, i) => { const a = i / drops.length * Math.PI * 2, f = still ? i / drops.length : (t * 1.4 + i * 0.37) % 1; d.visible = now === 'sake' && under > 0 && under < 1; d.position.set(Math.cos(a) * 0.45, 1.7 - f * 1.1, Math.sin(a) * 0.45); });
      // Alone, with nothing; beside the glass; or all of them in a row, mugs up.
      guests.forEach((g, i) => {
        g.group.visible = crowd || i === 0; const n = guests.length, wide = tall ? 0.85 : 1.25;
        g.group.position.set(crowd ? (i - (n - 1) / 2) * wide : now === 'alone' ? 0 : -side, 0, crowd && i % 2 ? -0.35 : 0); g.group.rotation.y = 0; g.head.rotation.set(0, 0, 0);
        small[i].group.visible = crowd;
        if (now === 'alone') { arms(g, 0, 0); g.head.rotation.x = 0.4; } else if (crowd) {
          const up = part(t, CLINK - 0.5, CLINK), hop = still || t < CLINK ? 0 : Math.abs(Math.sin(t * 7 + i)) * 0.12;
          arms(g, -1 - up * 1.3, now === 'end' ? -2.4 : 0); g.group.position.y = hop;
        } else if (now === 'says') { arms(g, -1.1, -1.1, -0.25); g.head.rotation.x = Math.sin(t * 6) * 0.05; } else { arms(g, -2.4, -2.4, 0.3); g.head.rotation.y = 0.35; }
      });
      if (tall) look(0, 2, crowd ? 8.4 : 7.2, 0, 1.45, 0); else look(0, 1.8, now === 'alone' ? 4.8 : 5.8, 0, 1.3, 0);
      words({ kanpai: t >= CLINK ? '乾杯!' : '', beer: 'Beer. In Japan.', end: 'Kanpai' }[now] || '', {
        alone: '', beer: `Beer: ${Math.round(beer * 70)}%   Foam: ${Math.round(beer * 30)}%`, kanpai: 'Benefit no. 2: friends, all at once', sake: under > 0 ? 'Yes, it is supposed to do that' : 'Benefit no. 3: a very full glass',
        says: `${star.username}, changed person`, end: 'From 20 in Japan. Water counts as a round. Benefits not medical.' }[now]);
      S.render();
    }
    return { draw, close: S.close };
  }
  const api = { SECONDS, SOUNDS, lines, poured, table, create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.LobbyAdScenes ||= {}).kanpai = api;
})(typeof window !== 'undefined' ? window : globalThis);
