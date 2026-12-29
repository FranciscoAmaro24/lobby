/* Goldbarren: after the German stream where someone wants Goldklumpen (nuggets), which are made of Goldbarren (bars), which are
   made of Goldklumpen. 30 seconds, starring someone from the lobby as the streamer. The recipes are right: 1 bar is 9 nuggets. */
(root => {
  const SECONDS = 30, PARTS = { wish: 0, one: 5, other: 9, rage: 13, product: 19, price: 25.5 };
  const lines = star => [
    { at: 0.3, to: 4.7, text: `${star}: “Wie mach ich Goldklumpen?” (How do I make gold nuggets?)`, say: 'Wie mach ich Goldklumpen?', star: true, lang: 'de' },
    { at: 5, to: 8.7, text: `${star}: “Aus Goldbarren. Ja. Und wie mach ich Goldbarren?” (From bars. Yes. And how do I make bars?)`, say: 'Aus Goldbarren. Ja. Und wie mach ich Goldbarren?', star: true, lang: 'de' },
    { at: 9, to: 12.7, text: `${star}: “Aus Goldklumpen?! Wie geht das?!” (From nuggets?! How does that work?!)`, say: 'Aus Goldklumpen?! Wie geht das?!', star: true, lang: 'de', mood: 'surprised' },
    { at: 13, to: 18.7, text: `${star}: “KLUMPEN! BARREN! KLUMPEN! BARREN! WAS DENN JETZT?!” (So which is it?!)`, say: 'Klumpen! Barren! Klumpen! Barren! Was denn jetzt?!', star: true, lang: 'de', mood: 'angry' },
    { at: 19, to: 25.2, text: '“Neu! Goldbarren! Gemacht aus Goldklumpen. Gemacht aus Goldbarren.” (New: gold bars! Made from nuggets. Made from bars.)', say: 'Neu! Goldbarren! Gemacht aus Goldklumpen. Gemacht aus Goldbarren.', lang: 'de' },
    { at: 25.5, to: 30, text: '“Goldbarren. Sprache: 0 %. Verstanden: 100 %.” (Language: 0%. Understanding: 100%.)', say: 'Goldbarren. Sprache: null Prozent. Verstanden: hundert Prozent.', lang: 'de' },
  ];
  // Each time one is made into the other: slowly at first, then faster and faster.
  const SWAPS = [6.8, 10.8, ...Array.from({ length: 11 }, (_, i) => 13.2 + i * 0.5)];
  const SOUNDS = [...SWAPS.map((t, i) => [t, i % 2 ? 392 : 523, i % 2 ? 294 : 784, 0.16, 'triangle']),
    [19, 523, 523, 0.12], [19.15, 659, 659, 0.12], [19.3, 784, 784, 0.12], [19.45, 1047, 1047, 0.5], [27.2, 988, 988, 0.1], [27.3, 1319, 1319, 0.5]];
  /** The recipe on the screen at t: what goes in, what comes out, and how many times it has gone round. Nothing before he looks. */
  function grid(t) {
    const swaps = SWAPS.filter(x => t >= x).length;
    if (t < PARTS.one) return { from: null, to: null, swaps };
    return swaps % 2 || t < SWAPS[0] ? { from: 'barren', to: 'klumpen', swaps } : { from: 'klumpen', to: 'barren', swaps };
  }
  const CHAT = ['KLUMPEN', 'BARREN', 'nein Klumpen', 'beides', 'neun Stück', 'KLUMPEN!!', 'aua', 'BARREN!!', 'ich kann nicht mehr', 'er dreht sich im Kreis'];

  async function create(canvas, over, star) {
    const S = root.LobbyAdKit.stage(canvas, over), { T, scene, box, words, look, still } = S;
    box(scene, [30, 0.1, 14], [0, -0.05, 0], 0x4a4458); const rays = S.burst(0xffd23c, 0xf29a1f);
    const who = await S.person(star, { clothes: 0xe0661a }); scene.add(who.group);
    // The room: a desk, and headphones, for it is a stream.
    const desk = new T.Group(); box(desk, [2.4, 0.1, 0.8], [0, 0.78, 0.75], 0x6b4a32); for (const x of [-1.1, 1.1]) box(desk, [0.1, 0.78, 0.7], [x, 0.39, 0.75], 0x4d3423); box(desk, [0.12, 0.22, 0.12], [0.75, 0.94, 0.9], 0x22222a); box(desk, [0.2, 0.2, 0.2], [0.75, 1.12, 0.9], 0x33333d); scene.add(desk);
    for (const x of [-0.4, 0.4]) box(who.head, [0.12, 0.3, 0.3], [x, 0, 0], 0x22222a); box(who.head, [0.86, 0.09, 0.12], [0, 0.4, 0], 0x22222a);
    const panel = new T.Group(), { ink, map } = S.screen(128, 150); box(panel, [2.05, 2.4, 0.06], [0, 0, -0.04], 0x15151c);
    panel.add(new T.Mesh(new T.PlaneGeometry(1.92, 2.25), new T.MeshBasicMaterial({ map }))); scene.add(panel);
    // The bar itself, as large as it deserves.
    const bar = new T.Group(); box(bar, [1.7, 0.45, 0.75], [0, 0, 0], 0xf6c52c); box(bar, [1.45, 0.16, 0.55], [0, 0.29, 0], 0xffe06a); box(bar, [0.7, 0.03, 0.2], [0, 0.38, 0], 0xc98f14); scene.add(bar);
    const px = (x, y, w, h, c) => { ink.fillStyle = c; ink.fillRect(x, y, w, h); };
    const draws = {
      barren(x, y) { px(x + 3, y + 9, 16, 8, '#b97a0c'); px(x + 5, y + 6, 14, 8, '#f6c52c'); px(x + 7, y + 7, 9, 2, '#fff0a8'); },
      klumpen(x, y) { px(x + 8, y + 9, 7, 6, '#b97a0c'); px(x + 8, y + 8, 5, 5, '#f6c52c'); px(x + 9, y + 9, 2, 2, '#fff0a8'); },
    };
    function show(t) {
      const { from, to } = grid(t); px(0, 0, 128, 150, '#c6c2bb');
      for (let i = 0; i < 9; i++) {
        const x = 6 + (i % 3) * 25, y = 8 + Math.floor(i / 3) * 25; px(x, y, 23, 23, '#8f8b85');
        if (from === 'klumpen' || (from && i === 4)) draws[from](x, y); // nine nuggets, or one bar
      }
      px(84, 42, 8, 4, '#55524d'); px(92, 38, 3, 12, '#55524d'); px(98, 32, 25, 25, '#8f8b85');
      if (to) { draws[to](99, 33); ink.fillStyle = '#191919'; ink.font = 'bold 10px sans-serif'; ink.fillText(to === 'klumpen' ? '9' : '1', 115, 56); }
      px(0, 88, 128, 62, '#18181f'); ink.font = '10px sans-serif';
      const n = t < PARTS.one ? 0 : Math.floor((t - PARTS.one) * (t < PARTS.rage ? 1.2 : 2.5)) + 1;
      for (let i = 0; i < 5; i++) { const line = n - 5 + i; if (line >= 0) { ink.fillStyle = ['#6fc3ff', '#ff9ad5', '#9be37a'][line % 3]; ink.fillText(CHAT[line % CHAT.length], 5, 100 + i * 11); } }
      map.needsUpdate = true;
    }
    const WALL = new T.Color(0x2c2740), SKY = new T.Color(0xf2b13c);
    function draw(t) {
      S.fit(); const tall = S.tall, product = t >= PARTS.product && t < PARTS.price, rage = t >= PARTS.rage && t < PARTS.product;
      scene.background = product ? SKY : WALL; rays.visible = bar.visible = product; desk.visible = who.group.visible = panel.visible = !product;
      if (product) {
        if (!still) rays.rotation.z = t * 0.15;
        bar.position.set(0, 1.2 + Math.sin(t * 2) * 0.05, 0); bar.rotation.set(0.35, (t - PARTS.product) * (still ? 0.2 : 1.1), 0); look(0, 1.9, tall ? 6 : 4.8, 0, 1.25, 0); words('Goldbarren', 'Contains: Goldklumpen. May contain: Goldbarren.');
        return S.render();
      }
      show(t);
      // Beside each other on a wide screen, above each other on a tall one.
      const at = tall ? 0 : -1.15; who.group.position.x = desk.position.x = at; panel.position.set(tall ? 0 : 1.25, tall ? 3.15 : 1.45, tall ? -0.3 : 0.3);
      const wild = rage && !still ? 1 : 0; who.head.rotation.set(wild * Math.sin(t * 17) * 0.12, wild * Math.sin(t * 11) * 0.35 + (tall ? 0 : 0.2), 0);
      who.arms.forEach((a, i) => a.rotation.set(rage ? -2.6 + wild * Math.sin(t * 14 + i * 2) * 0.35 : -0.9, 0, (i ? 1 : -1) * (rage ? 0.25 : -0.1)));
      if (tall) look(0, 2.1, 9.2, 0, 2.05, 0); else look(0, 1.6, 5.4, 0, 1.35, 0);
      words('', t >= PARTS.price ? '1 bar = 9 nuggets = 1 bar = 9 nuggets = 1 bar' : t >= PARTS.one ? `Times round in a circle: ${grid(t).swaps}` : 'LIVE');
      S.render();
    }
    return { draw, close: S.close };
  }
  const api = { SECONDS, SOUNDS, lines, grid, create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.LobbyAdScenes ||= {}).goldbarren = api;
})(typeof window !== 'undefined' ? window : globalThis);
