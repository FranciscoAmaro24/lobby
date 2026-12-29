/* Goldbarren: after the German stream where a golden carrot needs Goldklumpen (nuggets) and gets Goldbarren (bars) again and
   again. 30 seconds, starring someone from the lobby as the streamer. The recipe is right: 8 nuggets round a carrot. */
(root => {
  const SECONDS = 30, PARTS = { wish: 0, chat: 5, bars: 9, rage: 13, product: 19, price: 25.5 };
  const lines = star => [
    { at: 0.3, to: 4.7, text: `${star}: “Ich will doch nur eine goldene Karotte!” (I only want a golden carrot!)`, say: 'Ich will doch nur eine goldene Karotte!', star: true, lang: 'de' },
    { at: 5, to: 8.7, text: 'The chat says: Goldklumpen. Nuggets. Eight of them.', say: 'The chat says: nuggets. Eight of them.' },
    { at: 9, to: 12.7, text: `${star}: “Also… Goldbarren?” (So… gold bars?)`, say: 'Also... Goldbarren?', star: true, lang: 'de' },
    { at: 13, to: 18.7, text: `${star}: “KLUMPEN! BARREN! WAS DENN JETZT?!” (Nuggets! Bars! Which is it?!)`, say: 'Klumpen! Barren! Was denn jetzt?!', star: true, lang: 'de' },
    { at: 19, to: 25.2, text: 'New: Goldbarren! Nine nuggets in every bar, and still the wrong item.' },
    { at: 25.5, to: 30, text: 'Goldbarren. Please listen to your chat.' },
  ];
  const FAILS = [10.4, 11.6, 13.6, 14.6, 15.6, 16.6, 17.6]; // each time the grid says no
  const SOUNDS = [[5, 880, 880, 0.08], [5.3, 880, 880, 0.08], [5.6, 880, 880, 0.08], ...FAILS.map(t => [t, 160, 90, 0.35, 'sawtooth']),
    [19, 523, 523, 0.12], [19.15, 659, 659, 0.12], [19.3, 784, 784, 0.12], [19.45, 1047, 1047, 0.5], [27.2, 988, 988, 0.1], [27.3, 1319, 1319, 0.5]];
  /** What lies in the grid at t: 'barren' or 'klumpen' round the carrot, and whether it was just refused. */
  function grid(t) {
    const fails = FAILS.filter(f => t >= f).length, last = FAILS[fails - 1];
    if (t >= PARTS.price) return { item: 'klumpen', no: false, made: t >= 27.2, fails };
    return { item: t < PARTS.bars ? null : 'barren', no: last !== undefined && t - last < 0.45, made: false, fails };
  }
  const CHAT = ['KLUMPEN', 'KLUMPEN!!', 'nein', 'kleiner', 'nicht Barren', 'KLUMPEN', 'aua', 'Goldklumpen', 'ich kann nicht mehr', 'KLUMPEN'];

  async function create(canvas, over, star) {
    const S = root.LobbyAdKit.stage(canvas, over), { T, scene, box, words, look, still } = S;
    box(scene, [30, 0.1, 14], [0, -0.05, 0], 0x4a4458); const rays = S.burst(0xffd23c, 0xf29a1f);
    const who = await S.person(star); scene.add(who.group);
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
      carrot(x, y, gold) { px(x + 9, y + 3, 5, 4, '#3fa34d'); for (let i = 0; i < 5; i++) px(x + 7 + i, y + 7 + i * 2.4, 9 - i * 2, 3, gold ? '#ffd23c' : '#ee7a1d'); },
    };
    function show(t) {
      const { item, no, made } = grid(t); px(0, 0, 128, 150, '#c6c2bb');
      for (let i = 0; i < 9; i++) {
        const x = 6 + (i % 3) * 25, y = 8 + Math.floor(i / 3) * 25; px(x, y, 23, 23, no ? '#e0736c' : '#8f8b85');
        if (i === 4) draws.carrot(x, y); else if (item) draws[item](x, y);
      }
      px(84, 42, 8, 4, '#55524d'); px(92, 38, 3, 12, '#55524d'); px(98, 32, 25, 25, '#8f8b85'); if (made) draws.carrot(99, 33, true);
      if (no) { ink.fillStyle = '#a0161f'; ink.font = 'bold 16px sans-serif'; ink.fillText('✗', 104, 50); }
      px(0, 88, 128, 62, '#18181f'); ink.font = '10px sans-serif';
      const n = t < PARTS.chat ? 0 : Math.floor((t - PARTS.chat) * (t < PARTS.rage ? 1.2 : 2.5)) + 1;
      for (let i = 0; i < 5; i++) { const line = n - 5 + i; if (line >= 0) { ink.fillStyle = ['#6fc3ff', '#ff9ad5', '#9be37a'][line % 3]; ink.fillText(CHAT[line % CHAT.length], 5, 100 + i * 11); } }
      map.needsUpdate = true;
    }
    const WALL = new T.Color(0x2c2740), SKY = new T.Color(0xf2b13c);
    function draw(t) {
      S.fit(); const tall = S.tall, product = t >= PARTS.product && t < PARTS.price, rage = t >= PARTS.rage && t < PARTS.product;
      scene.background = product ? SKY : WALL; rays.visible = bar.visible = product; desk.visible = who.group.visible = panel.visible = !product;
      if (product) {
        if (!still) rays.rotation.z = t * 0.15;
        bar.position.set(0, 1.2 + Math.sin(t * 2) * 0.05, 0); bar.rotation.set(0.35, (t - PARTS.product) * (still ? 0.2 : 1.1), 0); look(0, 1.9, tall ? 6 : 4.8, 0, 1.25, 0); words('Goldbarren', 'Not suitable for golden carrots');
        return S.render();
      }
      show(t);
      // Beside each other on a wide screen, above each other on a tall one.
      const at = tall ? 0 : -1.15; who.group.position.x = desk.position.x = at; panel.position.set(tall ? 0 : 1.25, tall ? 3.15 : 1.45, tall ? -0.3 : 0.3);
      const wild = rage && !still ? 1 : 0; who.head.rotation.set(wild * Math.sin(t * 17) * 0.12, wild * Math.sin(t * 11) * 0.35 + (tall ? 0 : 0.2), 0);
      who.arms.forEach((a, i) => a.rotation.set(rage ? -2.6 + wild * Math.sin(t * 14 + i * 2) * 0.35 : -0.9, 0, (i ? 1 : -1) * (rage ? 0.25 : -0.1)));
      if (tall) look(0, 2.1, 9.2, 0, 2.05, 0); else look(0, 1.6, 5.4, 0, 1.35, 0);
      words('', t >= PARTS.price ? '1 bar = 9 nuggets.  8 nuggets + 1 carrot = 1 golden carrot.' : t >= PARTS.bars ? `Golden carrots: 0   Attempts: ${grid(t).fails}` : 'LIVE');
      S.render();
    }
    return { draw, close: S.close };
  }
  const api = { SECONDS, SOUNDS, lines, grid, create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.LobbyAdScenes ||= {}).goldbarren = api;
})(typeof window !== 'undefined' ? window : globalThis);
