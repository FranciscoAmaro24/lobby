/* Finds web addresses in the note and makes them clickable. They are only painted as links, so the text itself never changes. */
(function (root) {
  'use strict';
  // With http(s):// or www., or a bare name with a common ending. Only ASCII, so Japanese right after a link is not part of it.
  const ENDINGS = 'com|org|net|dev|app|io|ai|edu|gov|eu|nl|pt|uk|de|fr|es|it|be|jp|cn';
  const ADDRESS = new RegExp(`(?<![A-Za-z0-9@._/-])(?:https?://[!#-;=?-~]+|(?:www\\.)?(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)+(?:${ENDINGS})(?![A-Za-z0-9@-]|\\.[A-Za-z0-9])(?::\\d+)?(?:[/?#][!#-;=?-~]*)?)`, 'gi');
  /** Every address in a text, as { start, end, url }. */
  function find(text) {
    const out = [];
    for (const m of text.matchAll(ADDRESS)) {
      let found = m[0];
      for (;;) { // the end of the sentence is not part of the address, nor a bracket around it
        const last = found.slice(-1), opens = { ')': '(', ']': '[', '}': '{' }[last];
        if (/[.,;:!?'*]/.test(last) || (opens && found.split(last).length > found.split(opens).length)) found = found.slice(0, -1); else break;
      }
      let url;
      try { url = new URL(/^https?:/i.test(found) ? found : `https://${found}`); } catch { continue; }
      if (/^https?:$/.test(url.protocol) && url.hostname) out.push({ start: m.index, end: m.index + found.length, url: url.href });
    }
    return out;
  }

  function attach(editor) {
    let links = [], waiting = false;
    /** A line can be in several pieces, when part of it is bold, so addresses are looked for in the whole line. */
    function scan() {
      waiting = false;
      links = [];
      const lines = new Map(), walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
      for (let n; (n = walker.nextNode());) {
        const block = n.parentElement.closest('p, li, h1, h2, h3, div');
        if (!lines.has(block)) lines.set(block, []);
        lines.get(block).push(n);
      }
      for (const nodes of lines.values()) {
        const place = (at, end) => { for (const n of nodes) { if (at < n.length || (end && at === n.length)) return [n, at]; at -= n.length; } return null; };
        for (const { start, end, url } of find(nodes.map(n => n.data).join(''))) {
          const range = document.createRange();
          range.setStart(...place(start, false)); range.setEnd(...place(end, true));
          links.push({ range, url });
        }
      }
      if (window.Highlight && CSS.highlights) CSS.highlights.set('link', new Highlight(...links.map(l => l.range)));
    }
    const under = e => links.find(l => [...l.range.getClientRects()].some(r => e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom));
    new MutationObserver(() => { if (!waiting) { waiting = true; queueMicrotask(scan); } }).observe(editor, { childList: true, characterData: true, subtree: true });
    editor.addEventListener('mousemove', e => {
      const link = under(e);
      editor.classList.toggle('on-link', Boolean(link));
      if (link) editor.title = `Open ${link.url}`; else editor.removeAttribute('title');
    });
    editor.addEventListener('click', e => {
      // A commented word opens its comment, and selecting text opens nothing.
      if (e.button || !getSelection().isCollapsed || e.target.closest('mark[data-note]')) return;
      const link = under(e);
      if (link) window.open(link.url, '_blank', 'noopener,noreferrer');
    });
    scan();
  }

  const api = { find, attach };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Links = api;
})(typeof window !== 'undefined' ? window : globalThis);
