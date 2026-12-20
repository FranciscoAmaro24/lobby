/* A formatted editor over Markdown: sections (#), bullets (-), bold (**), italic (*), Comic Sans, colours, comments on words and images. One line of text is one block on the
   page; anything else in a note, such as a table, stays as the text it is. Nodes are made one by one, never from HTML in a note. */
(function (root) {
  'use strict';
  const REF = /^images\/[0-9a-f]{32}\.(jpg|png|webp|gif)$/;

  // ---------- one line, without the DOM, so node can test it ----------
  const STYLES = ['bold', 'italic'];
  const NOTE_MAX = 300, NOTE = /\{==(?<in>(?:(?!==\}|\{==).)+)==\}\{>>(?=\s*(?!\s|<<\})\S)(?<note>(?:(?!<<\}).)+)<<\}/g;
  const COMIC = 'Comic Sans MS', FONT = /<font face="Comic Sans MS">(?<in>(?:(?!<\/?font).)+)<\/font>/g;
  // A colour is '#rrggbb' or 'rainbow'. While editing, rainbow and "no colour" are colours nobody would choose, because the
  // browser's own commands, and so undo, only know real colours. style.css paints them.
  const PAINT = /<span style="(?<style>[^"<>]*)">(?<in>(?:(?!<\/?span).)+)<\/span>/g, RAINBOW = '#010203', PLAIN = '#010101';
  const paint = p => [p.color && `color: ${p.color}`, p.high && `background-color: ${p.high}`].filter(Boolean).join('; ');
  function readPaint(style) {
    const color = /(?:^|; )color: (#[0-9a-f]{6}|rainbow)(?=;|$)/.exec(style)?.[1], high = /(?:^|; )background-color: (#[0-9a-f]{6})$/.exec(style)?.[1];
    const out = { ...(color && { color }), ...(high && { high }) };
    return style && paint(out) === style ? out : null; // anything else stays the text it is
  }
  const highlightCss = hex => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')}, 0.4)`;
  /** A colour as the browser writes it: '#rrggbb', null for none, undefined if it says nothing. */
  function hexOf(css) {
    if (!css) return undefined;
    const rgb = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(css);
    if (rgb) return rgb[4] === '0' ? null : `#${rgb.slice(1, 4).map(n => Number(n).toString(16).padStart(2, '0')).join('')}`;
    return /^#[0-9a-f]{6}$/i.test(css) ? css.toLowerCase() : css === 'transparent' ? null : undefined;
  }
  const cleanNote = text => String(text || '').replace(/\s+/g, ' ').replace(/<<\}/g, '').slice(0, NOTE_MAX).trim();
  function split(text, pattern, props, inside) {
    const out = [];
    let at = 0;
    for (const m of text.matchAll(pattern)) {
      const more = props(m.groups);
      if (!more) continue;
      out.push(...inside(text.slice(at, m.index)), ...inside(m.groups.in).map(p => (p.ref === undefined ? { ...p, ...more } : p)));
      at = m.index + m[0].length;
    }
    return [...out, ...inside(text.slice(at))];
  }
  /** A line's text as [{ text, bold, italic, font?, color?, high?, note? } | { ref, alt }]. A comment on a word is {==word==}{>>comment<<}, as in CriticMarkup. */
  const parts = text => merge(split(text, NOTE, m => ({ note: cleanNote(m.note) }), t => split(t, FONT, () => ({ font: true }), u => split(u, PAINT, m => readPaint(m.style), withImages))));
  /** 'text **bold** *italic* ![alt](images/…)' */
  function withImages(text) {
    const out = [], image = /!\[([^\]\n]*)\]\((images\/[0-9a-f]{32}\.(?:jpg|png|webp|gif))\)/g;
    let at = 0;
    for (const m of text.matchAll(image)) {
      out.push(...styled(text.slice(at, m.index)), { ref: m[2], alt: m[1] });
      at = m.index + m[0].length;
    }
    return [...out, ...styled(text.slice(at))];
  }
  /** One star switches italic, two bold, three both. Stars that do not pair up stay stars, and \* is always a star. */
  function styled(text) {
    const tokens = text.match(/\\\*|\*+|[^*\\]+|\\/g) || [], literal = new Set();
    for (;;) {
      const out = [], now = { bold: false, italic: false }, opened = {};
      tokens.forEach((t, i) => {
        const change = t[0] !== '*' || t.length > 3 || literal.has(i) ? [] : STYLES.filter((_, k) => t.length === 3 || t.length === 2 - k);
        const before = (tokens[i - 1] || ' ').slice(-1), after = (tokens[i + 1] || ' ')[0];
        const fits = change.length && change.every(k => /\S/.test(now[k] ? before : after)) && !(t === '*' && !now.italic && /\d/.test(before) && /\d/.test(after));
        if (fits) for (const k of change) { now[k] = !now[k]; opened[k] = i; } else out.push({ text: t === '\\*' ? '*' : t, ...now });
      });
      const open = STYLES.filter(k => now[k]);
      if (!open.length) return merge(out);
      for (const k of open) literal.add(opened[k]);
    }
  }
  const same = (a, b) => STYLES.every(k => Boolean(a[k]) === Boolean(b[k]));
  function merge(list) {
    const out = [];
    for (const p of list) {
      const last = out[out.length - 1];
      if (p.ref === undefined && last && last.ref === undefined && same(last, p) && last.note === p.note && Boolean(last.font) === Boolean(p.font) && paint(last) === paint(p)) last.text += p.text; else out.push({ ...p });
    }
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
    const groups = (items, key) => items.reduce((out, p) => { const k = key(p); if (out.length && out[out.length - 1].k === k) out[out.length - 1].items.push(p); else out.push({ k, items: [p] }); return out; }, []);
    return groups(merge(list), p => p.note || '').map(({ k: note, items }) => {
      const text = groups(items, p => Boolean(p.font)).map(({ k: font, items: run }) => {
        const inner = groups(run, paint).map(({ k: style, items: same }) => (style ? `<span style="${style}">${writeStyled(same)}</span>` : writeStyled(same))).join('');
        return font ? `<font face="${COMIC}">${inner}</font>` : inner;
      }).join('');
      return note ? `{==${text}==}{>>${note}<<}` : text;
    }).join('');
  }
  function writeStyled(list) {
    // Markdown wants spaces outside the stars: a space at an edge keeps only the styles that both sides have.
    const cut = merge(list).flatMap(p => (p.ref !== undefined ? [p] : p.text.split(/^(\s+)|(\s+)$/).filter(Boolean).map(text => ({ ...p, text }))));
    const blank = p => p.ref === undefined && !p.text.trim(), none = {};
    const pieces = merge(cut.map((p, i) => {
      if (!blank(p)) return p;
      const left = cut.slice(0, i).reverse().find(x => !blank(x)) || none, right = cut.slice(i + 1).find(x => !blank(x)) || none;
      return { text: p.text, ...Object.fromEntries(STYLES.map(k => [k, Boolean(p[k] && left[k] && right[k])])) };
    }));
    const write = escape => {
      let out = '', now = none;
      for (const p of [...pieces, { text: '' }]) {
        out += '*'.repeat((Boolean(now.bold) !== Boolean(p.bold) ? 2 : 0) + (Boolean(now.italic) !== Boolean(p.italic) ? 1 : 0));
        now = p;
        out += p.ref !== undefined ? `![${p.alt}](${p.ref})` : escape ? p.text.replace(/(?<=[A-Za-z0-9])\*(?=[A-Za-z0-9])/g, '\\*') : p.text;
      }
      return out;
    };
    // Stars inside a sum such as a*b*c are marked as stars if they would be read as italic.
    const text = write(false), back = withImages(text);
    return back.length === pieces.length && back.every((p, i) => p.ref === pieces[i].ref && p.text === pieces[i].text && same(p, pieces[i])) ? text : write(true);
  }
  const writeLine = l => prefix(l.tag, l.depth) + writeParts(l.parts);
  const flat = line => parseLine(line).parts.map(p => p.text || '').join('');
  /** Where a caret belongs after someone else changed the text, so that it stays with the words it was at. */
  function moveCaret(before, after, { line, offset }) {
    const a = before.split('\n'), b = after.split('\n'), shared = (x, y, max) => { let n = 0; while (n < max && x(n) === y(n)) n++; return n; };
    const top = shared(i => a[i], i => b[i], Math.min(a.length, b.length));
    const end = shared(i => a[a.length - 1 - i], i => b[b.length - 1 - i], Math.min(a.length, b.length) - top);
    if (line < top) return { line, offset };
    if (line >= a.length - end) return { line: line + b.length - a.length, offset };
    if (a.length !== b.length || line >= b.length) {
      // The caret's own line may only have moved inside the changed part.
      const moved = b.slice(top, b.length - end).indexOf(a[line]);
      return moved < 0 ? { line: Math.min(line, b.length - 1), offset } : { line: top + moved, offset };
    }
    const x = flat(a[line]), y = flat(b[line]), start = shared(i => x[i], i => y[i], Math.min(x.length, y.length));
    const tail = shared(i => x[x.length - 1 - i], i => y[y.length - 1 - i], Math.min(x.length, y.length) - start);
    return { line, offset: offset <= start ? offset : offset >= x.length - tail ? offset + y.length - x.length : Math.min(offset, y.length - tail) };
  }
  /** A line as plain words, for the list of notes. */
  const plain = line => parseLine(line).parts.map(p => (p.ref ? p.alt || 'Image' : p.text)).join('').trim();

  // ---------- between lines and the page ----------
  function inline(p) {
    if (p.ref !== undefined) {
      const img = document.createElement('img');
      img.src = `/api/${p.ref}`; img.alt = p.alt; img.dataset.ref = p.ref;
      return img;
    }
    let node = document.createTextNode(p.text);
    for (const [k, tag] of [['italic', 'i'], ['bold', 'b'], ['color', 'font'], ['font', 'font'], ['high', 'span']]) {
      if (!p[k]) continue;
      const n = document.createElement(tag);
      if (k === 'color') n.setAttribute('color', p.color === 'rainbow' ? RAINBOW : p.color);
      if (k === 'font') n.setAttribute('face', COMIC);
      if (k === 'high') n.style.backgroundColor = highlightCss(p.high);
      n.append(node);
      node = n;
    }
    return node;
  }
  function inlines(list) {
    const out = [];
    for (const p of list) {
      const node = inline(p), last = out[out.length - 1];
      if (!p.note) { out.push(node); continue; }
      if (last?.nodeName === 'MARK' && last.dataset.note === p.note) { last.append(node); continue; }
      const mark = document.createElement('mark');
      mark.dataset.note = p.note;
      mark.append(node);
      out.push(mark);
    }
    return out;
  }
  function build(markdown) {
    const out = document.createDocumentFragment();
    for (const line of markdown.split('\n').map(parseLine)) {
      const n = document.createElement(line.tag);
      n.append(...inlines(line.parts));
      if (!line.parts.length) n.append(document.createElement('br'));
      if (line.tag !== 'li') { out.append(n); continue; }
      if (line.depth) n.dataset.depth = line.depth;
      if (out.lastChild?.nodeName !== 'UL') out.append(document.createElement('ul'));
      out.lastChild.append(n);
    }
    return out;
  }
  const BLOCK = /^(P|DIV|H[1-6]|LI|UL|OL|BLOCKQUOTE)$/;
  /** What an element does to the text in it. Browsers write some styles as tags and some as a style attribute. */
  function styleIn(c, style) {
    const out = { ...style }, css = c.style || {};
    if (/^(B|STRONG)$/.test(c.nodeName)) out.bold = true;
    if (/^(I|EM)$/.test(c.nodeName)) out.italic = true;
    if (css.fontWeight) out.bold = css.fontWeight === 'bold' || Number(css.fontWeight) >= 600;
    if (css.fontStyle) out.italic = css.fontStyle === 'italic';
    const family = css.fontFamily || (c.nodeName === 'FONT' && c.getAttribute('face'));
    if (family) { if (/comic sans/i.test(family)) out.font = true; else delete out.font; }
    const color = hexOf(css.color || (c.nodeName === 'FONT' && c.getAttribute('color'))), high = c.nodeName === 'MARK' ? undefined : hexOf(css.backgroundColor);
    // The page's own black and white are no colour either, or a note would be unreadable on a dark or light screen.
    if (color === null || [PLAIN, '#000000', '#191919', '#efefef', '#ffffff'].includes(color)) delete out.color; else if (color) out.color = color === RAINBOW ? 'rainbow' : color;
    if (high === null || ['#191919', '#ffffff'].includes(high)) delete out.high; else if (high) out.high = high;
    if (c.nodeName === 'MARK' && cleanNote(c.dataset.note)) out.note = cleanNote(c.dataset.note);
    return out;
  }
  /** The page back to Markdown. Copes with the nesting browsers make while editing. */
  function read(node) {
    const lines = [];
    let open = null;
    const add = (part, line) => { if (!open) lines.push(open = { ...line, parts: [] }); if (part) open.parts.push(part); };
    function walk(n, line, style) {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) { if (c.data) add({ text: c.data.replace(/[\n\u200b]/g, ''), ...style }, line); }
        else if (c.nodeName === 'IMG') { if (REF.test(c.dataset.ref || '')) add({ ref: c.dataset.ref, alt: c.alt }, line); }
        else if (c.nodeName === 'BR') {
          // The last break in a block only holds an empty line open.
          if (c.nextSibling || !BLOCK.test(n.nodeName)) { add(null, line); open = null; if (c.nextSibling) add(null, line); }
        } else if (BLOCK.test(c.nodeName)) {
          open = null;
          const tag = c.nodeName.toLowerCase(), count = lines.length;
          const own = tag === 'li' ? { tag, depth: Number(c.dataset.depth) || 0 } : /^h[1-6]$/.test(tag) && line.tag !== 'li' ? { tag: `h${Math.min(3, Number(tag[1]))}` } : line;
          walk(c, own, { bold: false, italic: false });
          if (lines.length === count && tag !== 'ul' && tag !== 'ol') lines.push({ ...own, parts: [] });
          open = null;
        } else walk(c, line, styleIn(c, style));
      }
    }
    walk(node, { tag: 'p' }, { bold: false, italic: false });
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

    const lineNodes = () => [...editor.querySelectorAll('p, li, h1, h2, h3')].filter(n => !n.querySelector('p, li, h1, h2, h3'));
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
      const point = pointAt(line, offset);
      if (point) getSelection().collapse(...point);
    }
    function pointAt(line, offset) {
      const nodes = lineNodes(), n = nodes[Math.min(line, nodes.length - 1)];
      if (!n) return null;
      const texts = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
      let t, last = null;
      while ((t = texts.nextNode())) { last = t; if (offset <= t.length) break; offset -= t.length; }
      return [last || n, last ? Math.min(offset, last.length) : 0];
    }
    editor.caret = caret;
    /** Where on the screen a place in the text is. */
    editor.pointRect = (line, offset) => {
      const point = pointAt(line, offset);
      if (!point) return null;
      const r = document.createRange();
      r.setStart(...point);
      const rects = r.getClientRects(), rect = rects[rects.length - 1];
      if (rect?.height) return rect;
      const n = point[0].nodeType === 1 ? point[0] : point[0].parentElement, b = n.getBoundingClientRect(); // an empty line
      return { left: b.left, top: b.top, bottom: Math.min(b.bottom, b.top + 28) };
    };
    Object.defineProperty(editor, 'value', {
      get: () => read(editor),
      set: text => { version++; editor.replaceChildren(build(text)); blank(); },
    });
    /** A new text from elsewhere, with the caret left about where it was. */
    editor.refresh = text => { const at = document.activeElement === editor && caret(), before = at && read(editor); editor.value = text; if (at) setCaret(moveCaret(before, text, at)); };

    // ---------- commands ----------
    function block() {
      let n = getSelection().anchorNode;
      while (n && n !== editor && !/^(P|DIV|H[1-6]|LI)$/.test(n.nodeName)) n = n.parentNode;
      return n === editor ? null : n;
    }
    const inList = () => Boolean(block()?.closest('li')), headingNow = () => /^H[1-6]$/.exec(block()?.nodeName || '')?.[0].toLowerCase();
    /** Makes the line this heading, or plain text again if it already is. */
    const heading = tag => keepingCaret(() => { const on = headingNow() === tag; if (inList()) run('insertUnorderedList'); run('formatBlock', on ? 'p' : tag); });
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
    const comicNow = () => /comic sans/i.test(document.queryCommandValue('fontName'));
    const COMMANDS = {
      bold: () => run('bold'), italic: () => run('italic'),
      comic: () => run('fontName', comicNow() ? getComputedStyle(editor).fontFamily : COMIC),
      h1: () => heading('h1'), h2: () => heading('h2'), h3: () => heading('h3'),
      bullets: () => keepingCaret(() => { if (headingNow()) run('formatBlock', 'p'); run('insertUnorderedList'); }),
    };
    function refreshButtons() {
      if (!editor.contains(getSelection().anchorNode)) return;
      const on = { bold: document.queryCommandState('bold'), italic: document.queryCommandState('italic'), comic: comicNow(), h1: headingNow() === 'h1', h2: headingNow() === 'h2', h3: headingNow() === 'h3', bullets: inList() };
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
    editor.addEventListener('beforeinput', e => { if (e.inputType.startsWith('format') && !/^format(Bold|Italic|Block)/.test(e.inputType)) e.preventDefault(); });
    editor.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && /^[bi]$/i.test(e.key)) { e.preventDefault(); COMMANDS[e.key.toLowerCase() === 'b' ? 'bold' : 'italic'](); refreshButtons(); return; }
      const digit = (e.metaKey || e.ctrlKey) && e.altKey && /^Digit([1-3])$/.exec(e.code);
      if (digit) { e.preventDefault(); heading(`h${digit[1]}`); refreshButtons(); return; }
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
        if (typed[0] === '#') heading(`h${typed.length}`); else COMMANDS.bullets();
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
      if (!text.includes('\n') && parts(text).every(p => p.ref === undefined && !p.bold && !p.italic && !p.font && !p.note && !paint(p))) return run('insertText', text);
      const holder = document.createElement('div');
      if (text.includes('\n')) holder.append(build(text)); else holder.append(...inlines(parts(text)));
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

  const api = { parseLine, writeLine, plain, read, moveCaret, cleanNote, NOTE_MAX, RAINBOW, PLAIN, highlightCss, attach };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rich = api;
})(typeof window !== 'undefined' ? window : globalThis);
