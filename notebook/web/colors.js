/* Text colour, highlight and rainbow, for the selection or for what is typed next. rich.js keeps them in the note's text. */
(function () {
  'use strict';
  // Readable on both the light and the dark page. Highlights are painted see-through for the same reason.
  const COLORS = { Red: '#d93636', Orange: '#b8610b', Green: '#1f8a3b', Blue: '#1f78d1', Purple: '#9457d1', Pink: '#d0408f', Grey: '#7d7d7d' };
  const HIGHLIGHTS = { Yellow: '#ffd600', Green: '#4cd964', Blue: '#4da3ff', Pink: '#ff6fb5', Orange: '#ff9f40' };
  function attach(editor, { color, highlight }) {
    const box = document.createElement('div');
    box.id = 'palette'; box.hidden = true; box.setAttribute('role', 'group');
    document.body.append(box);
    let range = null, from = null;
    function apply(command, value) {
      const s = getSelection();
      if (!editor.contains(s.anchorNode)) {
        if (range && editor.contains(range.startContainer)) { s.removeAllRanges(); s.addRange(range); } else { s.selectAllChildren(editor); s.collapseToEnd(); }
      }
      const keep = s.getRangeAt(0).cloneRange();
      editor.focus();
      s.removeAllRanges(); s.addRange(keep);
      document.execCommand(command, false, value);
      close();
    }
    function close() { box.hidden = true; from?.setAttribute('aria-expanded', 'false'); from = null; }
    const button = (text, label, press, background) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, title: label });
      b.setAttribute('aria-label', label);
      if (background) { b.className = 'swatch'; b.style.background = background; }
      b.addEventListener('click', press);
      return b;
    };
    function open(opener, name, kids) {
      if (from === opener) return close();
      const s = getSelection();
      range = s.rangeCount && editor.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
      from = opener;
      opener.setAttribute('aria-expanded', 'true');
      box.setAttribute('aria-label', name);
      box.replaceChildren(...kids);
      box.hidden = false;
      const r = opener.getBoundingClientRect();
      box.style.left = `${Math.max(8, Math.min(r.left, innerWidth - box.offsetWidth - 8))}px`;
      box.style.top = `${r.bottom + 4}px`;
    }
    const shown = hex => window.Rich.highlightCss(hex);
    color.addEventListener('click', () => {
      const own = Object.assign(document.createElement('input'), { type: 'color', value: '#1f78d1', title: 'Any colour' }), label = document.createElement('label');
      own.addEventListener('change', () => apply('foreColor', own.value));
      label.append(own, 'Any colour');
      const rainbow = button('Rainbow', 'Rainbow', () => apply('foreColor', window.Rich.RAINBOW));
      rainbow.className = 'rainbow';
      open(color, 'Text colour', [...Object.entries(COLORS).map(([n, c]) => button('', n, () => apply('foreColor', c), c)), rainbow, label, button('No colour', 'No colour', () => apply('foreColor', window.Rich.PLAIN))]);
    });
    highlight.addEventListener('click', () => open(highlight, 'Highlight', [
      ...Object.entries(HIGHLIGHTS).map(([n, c]) => button('', n, () => apply('hiliteColor', shown(c)), shown(c))), button('No highlight', 'No highlight', () => apply('hiliteColor', 'transparent'))]));
    for (const b of [color, highlight]) b.addEventListener('mousedown', e => e.preventDefault()); // keeps the selection
    box.addEventListener('mousedown', e => { if (e.target.nodeName === 'BUTTON') e.preventDefault(); });
    document.addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target) && !from.contains(e.target)) close(); }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { close(); editor.focus(); } });
  }
  window.Colors = { attach };
})();
