/* How to prompt like xQc: four things from those streams that do help, in 30 seconds, then the course (prompt-course/). Its
   price is a joke: it is free, and no carrots can be spent on it. Someone from the lobby teaches it; nobody plays xQc, and it says that it is not from xQc. */
(root => {
  const SECONDS = 30, PARTS = { quiet: 0, talk: 5, ask: 11, swarm: 16, check: 21, sale: 25.4 };
  const lines = star => [
    { at: 0.3, to: 4.7, text: 'Are your prompts short, polite and useless?' },
    { at: 5, to: 10.7, text: `Prompt like xQc! With your teacher, ${star}. One: talk, don't type. Say all of it.`, say: `Prompt like x Q C! One: talk, don't type. Say all of it.` },
    { at: 11, to: 15.7, text: 'Two: ask for ten times more. Six times is still a win.' },
    { at: 16, to: 20.7, text: 'Three: swarm it! One agent for each separate job.' },
    { at: 21, to: 25.1, text: 'Four: show it a video. Then check the work. Really.' },
    { at: 25.4, to: 30, text: 'The whole course: 500 carrots! For you, today: none.' },
  ];
  const SOUNDS = [[5, 392, 784, 0.4, 'sawtooth'], [11, 440, 880, 0.4, 'sawtooth'], ...Array.from({ length: 8 }, (_, i) => [16.2 + i * 0.4, 500 + i * 70, 560 + i * 70, 0.12]), [21, 587, 1175, 0.4, 'sawtooth'], [25.4, 988, 988, 0.1], [25.5, 1319, 1319, 0.5]];
  /** How many agents are at work at t. */
  const agents = t => (t < PARTS.swarm ? 1 : Math.min(9, 1 + Math.floor((t - PARTS.swarm) / 0.4)));
  const SCREENS = {
    quiet: ['fix button', 'pls', 'thx'],
    talk: ['ok so the button', 'it is TINY and it', 'is on the LEFT and', 'nobody finds it, my', 'gran could not, so', 'make it BIG, no', 'wait, bigger, and'],
    ask: ['not 2x faster.', '10x FASTER.', 'measure it before', 'and after, and', 'show me both'],
    swarm: ['agent 1: buttons', 'agent 2: sounds', 'agent 3: tests', 'agent 4: phones', 'each its own files'],
    check: ['watch my video', 'at 0:04 it jumps', '', 'now run the tests', 'and SHOW me'],
  };
  /** The only way to the course: it is on no list, and its page lets in only who comes from here (prompt-course/app.js). */
  const offer = () => ({ text: 'Megaprompt, the whole course: six lessons and a diploma. It is free, and this ad is the only way in.', button: 'See the course', href: '/prompt-course/',
    chosen() { sessionStorage.setItem('prompt-course.pass', '1'); } });

  async function create(canvas, over, star) {
    const S = root.LobbyAdKit.stage(canvas, over), { T, scene, box, words, look, still } = S;
    box(scene, [30, 0.1, 14], [0, -0.05, 0], 0x2a3a4a); const rays = S.burst(0xee7a1d, 0xf7b23c);
    const who = await S.person(star); scene.add(who.group);
    for (const x of [-0.4, 0.4]) box(who.head, [0.12, 0.3, 0.3], [x, 0, 0], 0xe8e8ee); box(who.head, [0.86, 0.09, 0.12], [0, 0.4, 0], 0xe8e8ee); box(who.head, [0.06, 0.06, 0.3], [-0.38, -0.2, 0.3], 0xe8e8ee); // a headset
    const panel = new T.Group(), { ink, map } = S.screen(132, 90); box(panel, [2.5, 1.74, 0.06], [0, 0, -0.04], 0x0d0d12);
    panel.add(new T.Mesh(new T.PlaneGeometry(2.38, 1.62), new T.MeshBasicMaterial({ map }))); scene.add(panel);
    const swarm = Array.from({ length: 8 }, (_, i) => { const g = new T.Group(), c = [0xd8343c, 0x3b7dd8, 0x3fa34d, 0x9b4fd1][i % 4]; box(g, [0.34, 0.3, 0.26], [0, 0.35, 0], c); box(g, [0.4, 0.3, 0.3], [0, 0.68, 0], 0xd5d9e0); for (const x of [-0.09, 0.09]) box(g, [0.07, 0.09, 0.02], [x, 0.7, 0.16], 0x15151c); for (const x of [-0.09, 0.09]) box(g, [0.1, 0.2, 0.12], [x, 0.1, 0], 0x55585f); scene.add(g); return g; });
    const carrot = new T.Group(); for (let i = 0; i < 5; i++) box(carrot, [0.5 - i * 0.09, 0.24, 0.5 - i * 0.09], [0, -i * 0.24, 0], 0xee7a1d); for (const x of [-0.12, 0, 0.12]) box(carrot, [0.08, 0.4, 0.08], [x, 0.3, 0], 0x3fa34d); scene.add(carrot);
    let shown = '';
    function type(part, t) {
      const all = SCREENS[part].join('\n'), n = Math.floor((t - PARTS[part]) * (part === 'quiet' ? 5 : 34)), text = all.slice(0, n); if (text === shown) return;
      shown = text; ink.fillStyle = '#12141c'; ink.fillRect(0, 0, 132, 90); ink.fillStyle = part === 'quiet' ? '#8a8f9c' : '#9be37a'; ink.font = '12px monospace';
      text.split('\n').forEach((l, i) => ink.fillText(l, 5, 13 + i * 12, 122)); map.needsUpdate = true;
    }
    const NIGHT = new T.Color(0x1c2230), SKY = new T.Color(0xf7b23c), NAMES = Object.keys(PARTS);
    function draw(t) {
      S.fit(); const tall = S.tall, part = NAMES.findLast(k => t >= PARTS[k]) || 'quiet', sale = part === 'sale', loud = part !== 'quiet' && !still;
      canvas.style.filter = part === 'quiet' ? 'grayscale(1)' : '';
      scene.background = sale ? SKY : NIGHT; rays.visible = carrot.visible = sale; panel.visible = !sale;
      if (!sale) type(part, t); else if (!still) rays.rotation.z = t * 0.15;
      who.group.position.set(tall ? (sale ? -0.75 : 0) : -1.2, 0, 0); who.group.rotation.y = tall ? 0 : 0.2; panel.position.set(tall ? 0 : 1, tall ? 3 : 1.5, tall ? -0.4 : 0);
      const up = Math.floor(Math.max(0, t - 5) / 1.1) % 2; // points with one hand, then the other
      who.head.rotation.set(loud ? Math.sin(t * 19) * 0.07 : 0.25, loud ? Math.sin(t * 7) * 0.15 : 0, 0);
      who.arms.forEach((a, i) => a.rotation.set(loud ? (i === up ? -2 : -0.7) + Math.sin(t * 13 + i) * 0.2 : 0, 0, (i ? 1 : -1) * 0.15));
      const many = part === 'swarm' || part === 'check' ? agents(t) - 1 : 0;
      swarm.forEach((g, i) => { g.visible = i < many; g.position.set((tall ? -1.5 : -2.6) + (i % (tall ? 4 : 8)) * (tall ? 1 : 0.75), still ? 0 : Math.abs(Math.sin(t * 8 + i)) * 0.12, 1 + (tall ? Math.floor(i / 4) * 0.6 : 0)); });
      carrot.position.set(1, 2.05, 0); carrot.rotation.set(0, still ? 0.5 : t * 1.5, 0.25);
      if (tall) look(0, 2.1, sale ? 7.5 : 9.4, 0, sale ? 1.5 : 1.95, 0); else look(0, 1.7, 5.6, 0, 1.3, 0);
      words(sale ? 'Megaprompt' : '', sale ? 'After xQc’s streams. Not made or approved by xQc.' : { quiet: '', talk: 'Lesson 1: talk', ask: 'Lesson 2: ask for 10x', swarm: `Lesson 3: swarm   Agents: ${agents(t)}`, check: 'Lesson 4: show it, then check it' }[part]);
      S.render();
    }
    return { draw, close: S.close };
  }
  const api = { SECONDS, SOUNDS, lines, agents, offer, create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.LobbyAdScenes ||= {}).prompting = api;
})(typeof window !== 'undefined' ? window : globalThis);
