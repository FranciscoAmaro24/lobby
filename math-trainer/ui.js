/* Shared drawing helpers. All text goes in through textContent, never innerHTML. */
(function () {
  'use strict';
  // ---------- small DOM helpers ----------
  function el(tag, props = {}, ...children) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') n.className = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...children.flat(Infinity).filter(c => c != null && c !== false)); // a list of children counts as its items
    return n;
  }
  function svg(tag, attrs = {}, text) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text != null) n.textContent = text;
    return n;
  }
  function table(heads, rows) {
    const cls = i => (heads[i].num ? { class: 'num' } : {});
    return el('div', { class: 'scroll' }, el('table', {},
      el('thead', {}, el('tr', {}, ...heads.map((h, i) => el('th', { scope: 'col', ...cls(i) }, h.text)))),
      el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map((c, i) => el('td', cls(i), c)))))));
  }
  /** Shows 3/4 as a stacked fraction, so 3/4 ÷ 5/6 cannot be misread. */
  function mathText(text) {
    return text.split(/([\d,]+\/\d+)/).map((part, i) => {
      if (i % 2 === 0) return part;
      const [n, d] = part.split('/');
      return el('span', { class: 'frac', role: 'img', 'aria-label': `${n} over ${d}` }, el('span', {}, n), el('span', {}, d));
    });
  }
  const secs = ms => `${(ms / 1000).toFixed(1)} s`;
  const signed = n => (n < 0 ? `−${-n}` : String(n));
  const share = (a, b) => (b ? `${Math.round(100 * a / b)}%` : '–');
  const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function figures(pairs) { return el('dl', { class: 'figures' }, ...pairs.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v)))); }

  const day = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const stamp = t => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  /** Calls draw with the element's real pixel width, now and whenever it changes. */
  function fitted(wrap, draw) {
    let width = 0;
    new ResizeObserver(() => { if (wrap.clientWidth && wrap.clientWidth !== width) { width = wrap.clientWidth; draw(width); } }).observe(wrap);
  }

  /** Line chart of one value per item, oldest first. `format` writes a value; `step` lists allowed grid steps. */
  function chart(list, { value = s => s.score, format = signed, steps = [1, 2, 5, 10, 20, 25, 50, 100, 200], what = 'Score' } = {}) {
    const H = 240, L = 44, R = 48, T = 14, B = 26;
    const v = list.map(value);
    const lo = Math.min(0, ...v), hi = Math.max(steps[0], ...v);
    const step = steps.find(s => (hi - lo) / s <= 5) || steps[steps.length - 1] * 2;
    const y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step;
    const y = n => T + (H - T - B) * (y1 - n) / (y1 - y0);
    const g = svg('svg', { role: 'img', 'aria-label': `${what} over ${list.length} runs, from ${format(v[0])} to ${format(v[v.length - 1])}.` });
    const wrap = el('div', { class: 'chart' }, g);
    fitted(wrap, w => {
      const px = i => L + (w - L - R) * i / (list.length - 1);
      g.setAttribute('viewBox', `0 0 ${w} ${H}`);
      g.replaceChildren();
      for (let t = y0; t <= y1; t += step) g.append(svg('line', { class: 'grid', x1: L, x2: w - R, y1: y(t), y2: y(t) }), svg('text', { x: L - 10, y: y(t) + 4, 'text-anchor': 'end' }, format(t)));
      g.append(svg('text', { x: L, y: H - 4 }, day(list[0].at)), svg('text', { x: w - R, y: H - 4, 'text-anchor': 'end' }, day(list[list.length - 1].at)));
      g.append(svg('polyline', { class: 'series', points: v.map((n, i) => `${px(i)},${y(n)}`).join(' ') }));
      const last = v.length - 1;
      g.append(svg('circle', { cx: px(last), cy: y(v[last]), r: 5 }), svg('text', { x: px(last) + 10, y: y(v[last]) + 4 }, format(v[last])));
      const cross = svg('line', { class: 'cross', y1: T, y2: H - B, visibility: 'hidden' }), dot = svg('circle', { r: 5, visibility: 'hidden' });
      g.append(cross, dot);
      const tip = el('div', { class: 'tip', hidden: true });
      wrap.querySelector('.tip')?.remove(); wrap.append(tip);
      wrap.onpointermove = e => {
        const at = e.clientX - wrap.getBoundingClientRect().left;
        const i = Math.max(0, Math.min(last, Math.round((at - L) / (w - L - R) * last)));
        cross.setAttribute('x1', px(i)); cross.setAttribute('x2', px(i));
        dot.setAttribute('cx', px(i)); dot.setAttribute('cy', y(v[i]));
        for (const n of [cross, dot]) n.setAttribute('visibility', 'visible');
        tip.textContent = `${format(v[i])}, ${stamp(list[i].at)}`; tip.hidden = false;
        const half = px(i) > w / 2;
        tip.style.left = half ? '' : `${px(i) + 12}px`; tip.style.right = half ? `${w - px(i) + 12}px` : '';
      };
      wrap.onpointerleave = () => { tip.hidden = true; for (const n of [cross, dot]) n.setAttribute('visibility', 'hidden'); };
    });
    return wrap;
  }


  window.UI = { el, svg, table, mathText, figures, secs, signed, share, clock, day, stamp, fitted, chart };
})();
