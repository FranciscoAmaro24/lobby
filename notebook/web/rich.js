/* A formatted editor over Markdown: sections (#), bullets (-), bold (**) and images. One line of text is one block on the
   page; anything else in a note, such as a table, stays as the text it is. Nodes are made one by one, never from HTML in a note. */
(function (root) {
  'use strict';
  const REF = /^images\/[0-9a-f]{32}\.(jpg|png|webp|gif)$/;

  // ---------- one line, without the DOM, so node can test it ----------
  /** 'text **bold** ![alt](images/…)' as [{ text, bold } | { ref, alt }]. */
  function parts(text) {
    const out = [], token = /!\[([^\]\n]*)\]\((images\/[0-9a-f]{32}\.(?:jpg|png|webp|gif))\)|\*\*(?=[^\s*])((?:(?!\*\*|!\[).)*[^\s*])\*\*(?!\*)/g;
    let at = 0;
    for (const m of text.matchAll(token)) {
      if (m.index > at) out.push({ text: text.slice(at, m.index), bold: false });
      out.push(m[2] ? { ref: m[2], alt: m[1] } : { text: m[3], bold: true });
      at = m.index + m[0].length;
    }
    if (at < text.length) out.push({ text: text.slice(at), bold: false });
    return out;
  }
  function parseLine(line) {
    let m = /^(#{1,3}) (.*)$/s.exec(line);
    if (m) return { tag: `h${m[1].length}`, parts: parts(m[2]) };
    m = /^((?: {2}){0,3})- (.*)$/s.exec(line);
    if (m) return { tag: 'li', depth: m[1].length / 2, parts: parts(m[2]) };
    return { tag: 'p', parts: parts(line) };
  }
  const prefix = (tag, depth = 0) => (tag === 'li' ? `${'  '.repeat(depth)}- ` : /^h[1-3]$/.test(tag) ? `${'#'.repeat(Number(tag[1]))} ` : '');
  function writeParts(list) {
    const merged = [];
    for (const p of list) {
      const last = merged[merged.length - 1];
      if (p.ref === undefined && last && last.ref === undefined && last.bold === p.bold) last.text += p.text; else merged.push({ ...p });
    }
    return merged.map(p => {
      if (p.ref !== undefined) return `![${p.alt}](${p.ref})`;
      // Markdown wants the spaces outside the stars.
      const [, before, text, after] = /^(\s*)(.*?)(\s*)$/s.exec(p.text);
      return p.bold && text ? `${before}**${text}**${after}` : p.text;
    }).join('');
  }
  const writeLine = l => prefix(l.tag, l.depth) + writeParts(l.parts);
  /** A line as plain words, for the list of notes. */
  const plain = line => parseLine(line).parts.map(p => (p.ref ? p.alt || 'Image' : p.text)).join('').trim();

  // ---------- between lines and the page ----------
  function inline(p) {
    if (p.ref !== undefined) {
      const img = document.createElement('img');
      img.src = `/api/${p.ref}`; img.alt = p.alt; img.dataset.ref = p.ref;
      return img;
    }
    const text = document.createTextNode(p.text);
    if (!p.bold) return text;
    const b = document.createElement('b');
    b.append(text);
    return b;
  }
  function build(markdown) {
    const out = document.createDocumentFragment();
    for (const line of markdown.split('\n').map(parseLine)) {
      const n = document.createElement(line.tag);
      n.append(...line.parts.map(inline));
      if (!line.parts.length) n.append(document.createElement('br'));
      if (line.tag !== 'li') { out.append(n); continue; }
      if (line.depth) n.dataset.depth = line.depth;
      if (out.lastChild?.nodeName !== 'UL') out.append(document.createElement('ul'));
      out.lastChild.append(n);
    }
    return out;
  }
  const BLOCK = /^(P|DIV|H[1-6]|LI|UL|OL|BLOCKQUOTE)$/;
  /** The page back to Markdown. Copes with the nesting browsers make while editing. */
  function read(node) {
    const lines = [];
    let open = null;
    const add = (part, line) => { if (!open) lines.push(open = { ...line, parts: [] }); if (part) open.parts.push(part); };
    function walk(n, line, bold) {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) { if (c.data) add({ text: c.data.replace(/[\n\u200b]/g, ''), bold }, line); }
        else if (c.nodeName === 'IMG') { if (REF.test(c.dataset.ref || '')) add({ ref: c.dataset.ref, alt: c.alt }, line); }
        else if (c.nodeName === 'BR') {
          // The last break in a block only holds an empty line open.
          if (c.nextSibling || !BLOCK.test(n.nodeName)) { add(null, line); open = null; if (c.nextSibling) add(null, line); }
        } else if (BLOCK.test(c.nodeName)) {
          open = null;
          const tag = c.nodeName.toLowerCase(), count = lines.length;
          const own = tag === 'li' ? { tag, depth: Number(c.dataset.depth) || 0 } : /^h[1-6]$/.test(tag) && line.tag !== 'li' ? { tag: `h${Math.min(3, Number(tag[1]))}` } : line;
          walk(c, own, false);
          if (lines.length === count && tag !== 'ul' && tag !== 'ol') lines.push({ ...own, parts: [] });
          open = null;
        } else walk(c, line, bold || c.nodeName === 'B' || c.nodeName === 'STRONG');
      }
    }
    walk(node, { tag: 'p' }, false);
    return lines.map(writeLine).join('\n');
  }

  // ---------- images ----------
  const MAX_BYTES = 900_000, MAX_SIDE = 1600;
  const toBlob = (canvas, type, quality) => new Promise(ok => canvas.toBlob(ok, type, quality));
  /** Small enough to store. Photos are drawn again, which also drops the place they were taken from the file. */
  async function shrink(file) {
    if (file.type === 'image/gif') {
      if (file.size > MAX_BYTES) throw new Error('that GIF is too large (900 KB at most)');
      return file;
    }
    let bitmap;
    try { bitmap = await createImageBitmap(file); } catch { throw new Error('that file is not an image this browser can read'); }
    const canvas = document.createElement('canvas'), draw = side => {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      return canvas.getContext('2d');
    };
    try {
      if (file.type === 'image/png') { // screenshots and drawings stay sharp if they are small
        draw(MAX_SIDE).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const png = await toBlob(canvas, 'image/png');
        if (png && png.size <= MAX_BYTES / 2) return png;
      }
      for (const [side, quality] of [[MAX_SIDE, 0.85], [MAX_SIDE, 0.7], [1200, 0.7], [900, 0.6]]) {
        const c = draw(side);
        c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height);
        c.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const jpeg = await toBlob(canvas, 'image/jpeg', quality);
        if (jpeg && jpeg.size <= MAX_BYTES) return jpeg;
      }
    } finally { bitmap.close(); }
    throw new Error('that image is too large');
  }

  /**
   * Turns an element into the editor. It gets a value (Markdown), like a textarea, and sends 'input' events.
   * upload(blob) stores an image and returns its 'images/…' name; tell(text, error) shows a message.
   */
  function attach(editor, buttons, { upload, tell }) {
    const run = (name, value) => document.execCommand(name, false, value);
    const changed = () => editor.dispatchEvent(new Event('input', { bubbles: true }));
    let version = 0; // goes up when another text is put in, so a slow upload does not land in the wrong note
    const blank = () => editor.classList.toggle('blank', !editor.textContent && !editor.querySelector('img, li, h1, h2, h3') && editor.children.length < 2);
    editor.contentEditable = 'true';
    run('defaultParagraphSeparator', 'p'); run('styleWithCSS', false);

    const lineNodes = () => [...editor.querySelectorAll('p, li, h1, h2, h3')];
    function caret() {
      const s = getSelection();
      if (!s.rangeCount || !editor.contains(s.anchorNode)) return null;
      // Counted in the text, because browsers nest blocks while editing.
      const r = document.createRange();
      r.setStart(editor, 0); r.setEnd(s.anchorNode, s.anchorOffset);
      const before = read(r.cloneContents()).split('\n');
      return { line: before.length - 1, offset: parseLine(before[before.length - 1]).parts.reduce((n, p) => n + (p.text || '').length, 0) };
    }
    function setCaret({ line, offset }) {
      const nodes = lineNodes(), n = nodes[Math.min(line, nodes.length - 1)];
      const texts = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
      let t, last = null;
      while ((t = texts.nextNode())) { last = t; if (offset <= t.length) break; offset -= t.length; }
      getSelection().collapse(last || n, last ? Math.min(offset, last.length) : 0);
    }
    Object.defineProperty(editor, 'value', {
      get: () => read(editor),
      set: text => { version++; editor.replaceChildren(build(text)); blank(); },
    });
    /** A new text from elsewhere, with the caret left about where it was. */
    editor.refresh = text => { const at = document.activeElement === editor && caret(); editor.value = text; if (at) setCaret(at); };

    // ---------- commands ----------
    function block() {
      let n = getSelection().anchorNode;
      while (n && n !== editor && !/^(P|DIV|H[1-6]|LI)$/.test(n.nodeName)) n = n.parentNode;
      return n === editor ? null : n;
    }
    const inList = () => Boolean(block()?.closest('li')), inSection = () => /^H[1-6]$/.test(block()?.nodeName || '');
    /** Chrome moves the caret to the start of a line when its kind changes; this moves it forward again. */
    function keepingCaret(change) {
      const s = getSelection(), before = s.isCollapsed && caret();
      change();
      const now = before && caret();
      if (!now || now.line !== before.line || now.offset >= before.offset) return;
      let left = before.offset - now.offset, n = s.anchorNode, from = s.anchorOffset;
      if (n.nodeType !== 3) { n = n.childNodes[from] || n; from = 0; }
      const texts = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
      texts.currentNode = n;
      for (let t = n.nodeType === 3 ? n : texts.nextNode(); t; t = texts.nextNode(), from = 0) {
        if (left <= t.length - from) { s.collapse(t, from + left); return; }
        left -= t.length - from;
      }
    }
    const COMMANDS = {
      bold: () => run('bold'),
      section: (tag = 'h2') => keepingCaret(() => { const on = inSection(); if (inList()) run('insertUnorderedList'); run('formatBlock', on ? 'p' : tag); }),
      bullets: () => keepingCaret(() => { if (inSection()) run('formatBlock', 'p'); run('insertUnorderedList'); }),
    };
    function refreshButtons() {
      if (!editor.contains(getSelection().anchorNode)) return;
      const on = { bold: document.queryCommandState('bold'), section: inSection(), bullets: inList() };
      for (const [k, b] of Object.entries(buttons)) if (k in on) b.setAttribute('aria-pressed', String(on[k]));
    }
    for (const [name, b] of Object.entries(buttons)) {
      b.addEventListener('mousedown', e => e.preventDefault()); // keeps the selection
      if (COMMANDS[name]) b.addEventListener('click', () => { editor.focus(); COMMANDS[name](); refreshButtons(); });
    }
    document.addEventListener('selectionchange', refreshButtons);

    async function insertImages(files) {
      const began = version, s = getSelection(), range = s.rangeCount && editor.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
      for (const file of files) {
        tell('Adding the image');
        try {
          const ref = await upload(await shrink(file));
          if (version !== began) { tell('The image was not added, because the note changed meanwhile. Try again.', true); return; }
          const img = inline({ ref, alt: file.name.replace(/\.[^.]*$/, '').replace(/[\[\]\n]/g, ' ').slice(0, 80) });
          editor.focus();
          if (range) { s.removeAllRanges(); s.addRange(range); } else s.selectAllChildren(editor), s.collapseToEnd();
          run('insertHTML', img.outerHTML);
          if (range && s.rangeCount) { const now = s.getRangeAt(0); range.setStart(now.endContainer, now.endOffset); range.collapse(true); }
        } catch (e) { tell(`The image was not added: ${e instanceof TypeError ? 'the notebook could not be reached' : e.message}.`, true); return; }
      }
    }
    const picker = document.createElement('input');
    picker.type = 'file'; picker.accept = 'image/*'; picker.multiple = true;
    picker.addEventListener('change', () => { insertImages([...picker.files]); picker.value = ''; });
    buttons.image.addEventListener('click', () => picker.click());

    // ---------- typing, pasting, dropping ----------
    editor.addEventListener('input', blank);
    editor.addEventListener('beforeinput', e => { if (e.inputType.startsWith('format') && !/^format(Bold|Block)/.test(e.inputType)) e.preventDefault(); });
    editor.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'b') { e.preventDefault(); COMMANDS.bold(); refreshButtons(); return; }
      const li = e.key === 'Tab' && block()?.closest('li');
      if (li) {
        e.preventDefault();
        const depth = Math.max(0, Math.min(3, (Number(li.dataset.depth) || 0) + (e.shiftKey ? -1 : 1)));
        if (depth) li.dataset.depth = depth; else delete li.dataset.depth;
        changed();
      }
      // '- ' and '# ' at the start of a line make what they mean.
      const b = block(), s = getSelection();
      if (e.key === ' ' && b && /^(P|DIV)$/.test(b.nodeName) && s.isCollapsed) {
        const r = document.createRange(); r.setStart(b, 0); r.setEnd(s.anchorNode, s.anchorOffset);
        const typed = r.toString();
        if (!/^([-*]|#{1,3})$/.test(typed)) return;
        e.preventDefault();
        s.removeAllRanges(); s.addRange(r); run('delete');
        if (typed[0] === '#') COMMANDS.section(`h${typed.length}`); else COMMANDS.bullets();
        refreshButtons();
      }
    });
    const images = data => [...(data?.files || [])].filter(f => f.type.startsWith('image/'));
    function paste(e, data) {
      e.preventDefault();
      const text = data.getData('text/plain').replace(/\r\n?/g, '\n');
      // Copying from a web page can offer both a picture of the text and the text.
      if (images(data).length && !text) return insertImages(images(data));
      if (!text) return;
      if (!/\n|\*\*|!\[/.test(text)) return run('insertText', text);
      const holder = document.createElement('div');
      if (text.includes('\n')) holder.append(build(text)); else holder.append(...parts(text).map(inline));
      run('insertHTML', holder.innerHTML); // only nodes made by build() and inline()
    }
    editor.addEventListener('paste', e => paste(e, e.clipboardData));
    editor.addEventListener('dragover', e => e.preventDefault());
    editor.addEventListener('drop', e => {
      e.preventDefault();
      if (images(e.dataTransfer).length) insertImages(images(e.dataTransfer));
    });
    // Copies as Markdown, so bold and images survive a copy and paste inside the notebook.
    for (const kind of ['copy', 'cut']) editor.addEventListener(kind, e => {
      const s = getSelection();
      if (s.isCollapsed) return;
      e.preventDefault();
      e.clipboardData.setData('text/plain', read(s.getRangeAt(0).cloneContents()));
      if (kind === 'cut') run('delete');
    });
  }

  const api = { parseLine, writeLine, plain, attach };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rich = api;
})(typeof window !== 'undefined' ? window : globalThis);
