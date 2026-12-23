/* The leaderboards, one per app. #app-id in the address chooses the app. The higher someone is, the more they get beside their name. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  function el(tag, props = {}, ...kids) {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  }
  const percent = v => `${Math.floor(v * 100 + 1e-9)}%`; // 100% only when it is all done
  let data = null;

  // ---------- what the levels add (larp.css has the rest) ----------
  const TITLES = ['Background character', 'Mysterious stranger', 'Menacing presence', 'Awakened a stand', 'Burning with resolve', 'Dragon tamer'];
  /** 0 with nothing done; then by place: first 5, second 4, third 3, the rest of the upper half 2, everyone else 1. */
  const levelOf = (score, place, people) => (!score ? 0 : place <= 3 ? 6 - place : place <= Math.ceil(people / 2) ? 2 : 1);
  function svg(tag, attrs = {}, ...kids) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    n.append(...kids);
    return n;
  }
  const picture = tree => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(window.Face.toSVG(tree))}`;
  const crown = () => svg('svg', { class: 'crown', viewBox: '0 0 60 34', 'aria-hidden': 'true' },
    svg('path', { d: 'M4 30 L1 8 L16 18 L30 1 L44 18 L59 8 L56 30 Z', fill: '#ffd21f', stroke: '#7a4a00', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }),
    ...[[16, '#e0343c'], [30, '#3d7fd9'], [44, '#e0343c']].map(([cx, fill]) => svg('circle', { cx, cy: 24, r: 3.4, fill })));
  /** A long dragon that flies to the right, breathing fire. Each piece bobs a little later than the one before, which makes the wave. */
  function dragon(hue = 142) {
    const skin = light => `hsl(${hue} 68% ${light}%)`;
    const pieces = [], N = 24, bob = (i, ...kids) => { const n = svg('g', { class: 'bob' }, ...kids); n.style.animationDelay = `${(i * 0.09 - 3).toFixed(2)}s`; return n; };
    const at = i => [24 + i * 20, 62 + 14 * Math.sin(i * 0.55)];
    for (let i = 0; i < N; i++) {
      const [x, y] = at(i), r = 4 + 13 * Math.sin(Math.PI * Math.min(1, (i + 1) / N * 0.72));
      const leg = i === 8 || i === 17 ? [svg('path', { d: `M${x} ${y + r - 4} q-3 12 -12 14 m12 -14 q2 12 -3 19 m3 -19 q6 10 8 15`, fill: 'none', stroke: skin(29), 'stroke-width': 5, 'stroke-linecap': 'round' })] : [];
      pieces.push(bob(i, ...leg, svg('path', { d: `M${x - r * 0.7} ${y - r * 0.6} L${x - r * 0.5} ${y - r * 1.75} L${x + r * 0.7} ${y - r * 0.6} Z`, fill: '#ff5a36' }),
        svg('circle', { cx: x, cy: y, r, fill: i % 2 ? skin(40) : skin(46) }), svg('ellipse', { cx: x, cy: y + r * 0.62, rx: r * 0.75, ry: r * 0.32, fill: '#ffe08a' })));
    }
    const [x, y] = at(N), P = (d, fill, more = {}) => svg('path', { d, fill, ...more }), line = (d, stroke, width) => P(d, 'none', { stroke, 'stroke-width': width, 'stroke-linecap': 'round' });
    const head = svg('g', { transform: `translate(${x - 6} ${y - 4})` },
      svg('g', { class: 'fire' }, P('M50 10 C74 -14 92 2 128 -8 C112 6 126 14 136 20 C108 18 88 34 50 14 Z', '#ff5a1f'), P('M50 11 C70 0 84 8 106 6 C94 14 80 22 50 13 Z', '#ffd21f')),
      P('M-10 -18 L-34 -30 L-20 -10 L-40 -6 L-20 4 L-34 18 L-8 14 Z', '#ff5a36'), // mane
      line('M-2 -18 C-8 -34 -22 -38 -30 -48 M-14 -34 L-10 -46 M8 -19 C6 -34 -4 -42 -8 -54', '#f5d9a0', 5), // horns
      P('M-14 -14 C0 -26 20 -22 28 -12 C40 -12 54 -10 54 2 C52 8 40 8 26 8 L-8 16 C-20 8 -20 -6 -14 -14 Z', skin(46)),
      P('M-6 14 C8 24 32 26 46 18 L42 12 L16 10 Z', skin(40)), // jaw
      P('M30 8 l3 7 l4 -7 Z M40 7 l3 6 l4 -7 Z M34 19 l3 -7 l4 7 Z', '#fff'),
      svg('ellipse', { cx: 13, cy: -9, rx: 7, ry: 6, fill: '#ffe04a' }), svg('ellipse', { cx: 15, cy: -9, rx: 1.8, ry: 5, fill: '#1a0a00' }), line('M3 -18 L21 -12', skin(24), 4),
      svg('circle', { cx: 48, cy: -5, r: 2, fill: skin(24) }), line('M48 0 C60 -14 58 -26 72 -30 M44 6 C54 22 48 30 62 36', '#ffd21f', 2.5)); // nostril and whiskers
    return svg('svg', { class: 'dragon', viewBox: '0 0 660 118', 'aria-hidden': 'true' }, ...pieces, bob(N, head));
  }
  function whoIs(p, level) {
    const face = window.Face.sanitize(p.face || { name: p.username }), tree = window.Face.draw(face);
    const portrait = el('div', { className: 'portrait' });
    if (level >= 3) portrait.append(el('div', { className: 'aura' }), el('img', { className: 'stand', alt: '', src: picture(tree.filter(n => n[0] !== 'rect')) })); // no background
    portrait.append(el('img', { className: 'self', alt: '', width: 44, height: 44, src: picture(tree) }));
    if (level >= 4) portrait.append(crown());
    const name = el('span', { className: 'name' }, (face.name || p.username) + (p.me ? ' (you)' : ''));
    if (level >= 2) {
      const menace = el('span', { className: 'menace', lang: 'ja' }, ...Array.from({ length: level - 1 }, () => el('i', { textContent: 'ゴ' })));
      menace.setAttribute('aria-hidden', 'true');
      name.append(menace);
    }
    return el('div', { className: 'who' }, portrait, el('div', {}, name, el('span', { className: 'title', textContent: TITLES[level] })));
  }

  function render() {
    const app = data.apps.find(a => a.id === location.hash.slice(1)) || data.apps[0], done = p => p.done[app.id];
    const people = [...data.people].sort((a, b) => done(b) - done(a) || a.username.localeCompare(b.username));
    $('app').textContent = app.name;
    $('about').textContent = app.speed ? `${app.name}: ${app.what}.` : `${app.name}: ${app.what}. Out of ${app.of}.`;
    $('apps-nav').hidden = data.apps.length < 2;
    $('apps-nav').replaceChildren(...data.apps.map(a => {
      const link = el('a', { href: `#${a.id}`, textContent: a.name });
      if (a === app) link.setAttribute('aria-current', 'page');
      return link;
    }));
    $('board').tBodies[0].replaceChildren(...people.map(p => {
      const fill = el('i'), place = 1 + people.filter(o => done(o) > done(p)).length, level = levelOf(done(p), place, people.length); // equal scores share a place
      fill.style.width = `${100 * done(p) / app.of}%`;
      return el('tr', { className: `l${level}${p.me ? ' me' : ''}` },
        el('td', { textContent: String(place) }),
        el('th', { scope: 'row' }, ...(level === 5 ? [dragon()] : []), whoIs(p, level)),
        app.speed
          // No total: the number itself, and a bar against whoever is first.
          ? el('td', {}, el('span', { textContent: `${done(p)} ` }), el('small', { className: 'soft', textContent: `${app.unit}${p.average?.[app.id] != null ? `; last five ${p.average[app.id]} on average` : ''}` }), el('div', { className: 'meter' }, fill))
          : el('td', {}, el('span', { textContent: `${percent(done(p) / app.of)} ` }), el('small', { className: 'soft', textContent: `${done(p)} of ${app.of}` }), el('div', { className: 'meter' }, fill)));
    }));
    $('board').hidden = $('next').hidden = false;
    window.Chaos.start({ of: app.of, unit: app.unit || 'kana', speed: !!app.speed, dragon, people: people.map(p => {
      const face = window.Face.sanitize(p.face || { name: p.username });
      return { name: face.name || p.username, score: done(p), me: p.me, picture: picture(window.Face.draw(face)) };
    }) });
  }
  async function load() {
    const r = await fetch('/api/larp');
    if (r.status === 401) return location.assign('/login/?next=/larp/');
    const got = await r.json();
    if (!r.ok) throw new Error(got.error || `error ${r.status}`);
    data = got;
    $('status').textContent = '';
    render();
  }
  const refresh = () => load().catch(e => { $('status').textContent = `The leaderboard could not be read (${e.message}). Reload to try again.`; });
  window.addEventListener('hashchange', () => data && render());
  let at = Date.now();
  window.addEventListener('focus', () => { if (Date.now() - at > 30_000) { at = Date.now(); refresh(); } });
  refresh();
})();
