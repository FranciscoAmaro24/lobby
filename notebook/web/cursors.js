/* Other people's cursors in the open note, each with a name that shows while it moves. */
(function () {
  'use strict';
  const COLORS = ['#d93636', '#1f8a3b', '#9457d1', '#b8610b', '#d0408f', '#1f78d1'];
  const colorOf = name => COLORS[[...name].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 9973, 7) % COLORS.length];
  /** Returns show(people), where each is { tab, name, at: [line, offset] }. */
  function attach(editor) {
    const layer = document.createElement('div'), drawn = new Map();
    layer.id = 'cursors'; layer.setAttribute('aria-hidden', 'true'); // who is here is also said in words
    document.body.append(layer);
    let people = [], waiting = false;
    function draw() {
      waiting = false;
      const box = editor.getBoundingClientRect(), here = new Set(people.map(p => p.tab));
      for (const [tab, c] of drawn) if (!here.has(tab)) { c.node.remove(); drawn.delete(tab); }
      for (const p of people) {
        let c = drawn.get(p.tab);
        if (!c) {
          c = { node: document.createElement('div'), label: document.createElement('span'), at: '' };
          c.node.className = 'cursor'; c.node.style.background = c.label.style.background = colorOf(p.name);
          c.node.append(c.label); layer.append(c.node); drawn.set(p.tab, c);
        }
        c.label.textContent = p.name;
        const r = editor.hidden ? null : editor.pointRect(...p.at);
        c.node.hidden = !r || r.bottom < Math.max(0, box.top) || r.top > Math.min(innerHeight, box.bottom) - 4;
        if (c.node.hidden) continue;
        Object.assign(c.node.style, { left: `${r.left}px`, top: `${r.top}px`, height: `${r.bottom - r.top}px` });
        c.label.classList.toggle('below', r.top - box.top < 18); // no room above the first line
        if (c.at !== String(p.at)) {
          c.at = String(p.at);
          c.label.hidden = false;
          clearTimeout(c.timer);
          c.timer = setTimeout(() => { c.label.hidden = true; }, 3000);
        }
      }
    }
    const soon = () => { if (!waiting && (people.length || drawn.size)) { waiting = true; requestAnimationFrame(draw); } };
    new MutationObserver(soon).observe(editor, { childList: true, characterData: true, subtree: true, attributes: true });
    document.addEventListener('scroll', soon, { capture: true, passive: true });
    new ResizeObserver(soon).observe(editor);
    window.addEventListener('resize', soon);
    return list => { people = list; soon(); };
  }
  window.Cursors = { attach };
})();
