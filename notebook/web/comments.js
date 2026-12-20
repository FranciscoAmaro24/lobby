/* Comments on words, such as a translation: shown when hovering, changed by clicking. rich.js keeps them in the note's text. */
(function () {
  'use strict';
  function attach(editor, button, tell) {
    const make = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
    const hint = make('div', { id: 'hint', hidden: true }), word = make('span', {});
    hint.setAttribute('role', 'tooltip');
    const input = make('input', { type: 'text', maxLength: window.Rich.NOTE_MAX, autocomplete: 'off' });
    const remove = make('button', { type: 'button', textContent: 'Remove' });
    const box = make('form', { id: 'comment-box', hidden: true }, make('label', {}, 'Comment on ', word, input), make('div', {}, make('button', { type: 'submit', className: 'primary', textContent: 'Save' }), remove));
    document.body.append(hint, box);
    let target = null; // { mark } for a comment that exists, { range } for a new one; text is what it is about

    const markAt = n => { const m = (n?.nodeType === 1 ? n : n?.parentElement)?.closest('mark[data-note]'); return m && editor.contains(m) ? m : null; };
    const blockOf = n => (n.nodeType === 1 ? n : n.parentElement).closest('p, li, h1, h2, h3, div');
    /** One comment can be in several pieces, when part of it is bold. */
    function pieces(mark) {
      const all = [mark];
      for (const side of ['previousSibling', 'nextSibling']) for (let m = mark[side]; m?.nodeName === 'MARK' && m.dataset.note === mark.dataset.note; m = m[side]) all.push(m);
      return all.sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1));
    }
    /** The selection, or the word the caret is in. Japanese has no spaces, so the browser's word list decides. */
    function chosen() {
      const s = getSelection();
      if (!s.rangeCount || !editor.contains(s.anchorNode) || !editor.contains(s.focusNode)) return null;
      const range = s.getRangeAt(0).cloneRange();
      if (s.isCollapsed) {
        const node = range.startContainer, at = range.startOffset;
        if (node.nodeType !== 3) return null;
        const words = new Intl.Segmenter(undefined, { granularity: 'word' }).segment(node.data);
        const found = [at, at - 1].map(i => (i >= 0 ? words.containing(i) : null)).find(w => w?.isWordLike);
        if (!found) return null;
        range.setStart(node, found.index); range.setEnd(node, found.index + found.segment.length);
      }
      return range.toString().trim() && blockOf(range.startContainer) === blockOf(range.endContainer) ? range : null;
    }
    function place(node, rect) {
      node.hidden = false;
      const below = rect.bottom + 6, fits = below + node.offsetHeight <= innerHeight - 8;
      node.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - node.offsetWidth - 8))}px`;
      node.style.top = `${Math.max(8, fits ? below : rect.top - node.offsetHeight - 6)}px`;
    }
    function open(next, rect) {
      target = next;
      hint.hidden = true;
      word.textContent = next.text.length > 30 ? `${next.text.slice(0, 30)}…` : next.text;
      input.value = next.mark ? next.mark.dataset.note : '';
      remove.hidden = !next.mark;
      place(box, rect);
    }
    function close() { target = null; box.hidden = true; }

    /** Makes a change on a copy of the page, then puts the changed line in as one step, so it can be undone. */
    function commit(block, change) {
      const path = n => { const p = []; for (; n !== editor; n = n.parentNode) p.unshift([...n.parentNode.childNodes].indexOf(n)); return p; };
      const copy = editor.cloneNode(true), inCopy = n => path(n).reduce((m, i) => m.childNodes[i], copy), line = inCopy(block);
      change(inCopy);
      const wanted = window.Rich.read(copy);
      if (wanted === editor.value) return;
      editor.focus();
      if (block !== editor) { getSelection().selectAllChildren(block); document.execCommand('insertHTML', false, line.innerHTML); }
      if (editor.value !== wanted) { editor.refresh(wanted); editor.dispatchEvent(new Event('input', { bubbles: true })); }
    }
    const unwrap = m => m.replaceWith(...m.childNodes);
    function save(text) {
      const t = target, note = window.Rich.cleanNote(text);
      close();
      if (!t || (!note && !t.mark)) return;
      const now = t.mark ? pieces(t.mark).map(m => m.textContent).join('') : t.range.toString();
      if (!editor.contains(t.mark || t.range.startContainer) || now !== t.text) return tell('The comment was not saved, because the line changed meanwhile. Try again.', true);
      if (t.mark) {
        const marks = pieces(t.mark);
        return commit(blockOf(t.mark), inCopy => { for (const m of marks.map(inCopy)) if (note) m.dataset.note = note; else unwrap(m); });
      }
      commit(blockOf(t.range.startContainer), inCopy => {
        const r = document.createRange(), [a, b] = [inCopy(t.range.startContainer), inCopy(t.range.endContainer)];
        r.setStart(a, t.range.startOffset); r.setEnd(b, t.range.endOffset);
        const mark = document.createElement('mark');
        mark.dataset.note = note;
        mark.append(r.extractContents());
        mark.querySelectorAll('mark').forEach(unwrap);
        r.insertNode(mark);
      });
    }
    const openMark = mark => open({ mark, text: pieces(mark).map(m => m.textContent).join('') }, mark.getBoundingClientRect());

    /** Typing right after a commented word continues outside the comment. */
    editor.beforeTyping = () => {
      const s = getSelection(), mark = s.isCollapsed && markAt(s.anchorNode);
      if (!mark) return;
      const rest = document.createRange();
      rest.setStart(s.anchorNode, s.anchorOffset); rest.setEnd(mark, mark.childNodes.length);
      if (rest.toString()) return;
      let next = mark.nextSibling;
      if (next?.nodeType !== 3 || next.data[0] !== '\u200b') { next = document.createTextNode('\u200b'); mark.after(next); } // left out by rich.js
      s.collapse(next, 1);
    };
    editor.addEventListener('keydown', e => { if (!e.isComposing && !e.metaKey && !e.ctrlKey && (e.key.length === 1 || ['Process', 'Enter'].includes(e.key))) editor.beforeTyping(); }, true);
    editor.addEventListener('beforeinput', e => { if (e.inputType === 'insertText' && !e.isComposing) editor.beforeTyping(); }, true);

    editor.addEventListener('mouseover', e => {
      const mark = markAt(e.target);
      if (!mark || !box.hidden) { hint.hidden = true; return; }
      hint.textContent = mark.dataset.note;
      place(hint, mark.getBoundingClientRect());
    });
    editor.addEventListener('mouseleave', () => { hint.hidden = true; });
    editor.addEventListener('scroll', () => { hint.hidden = true; });
    editor.addEventListener('click', e => { const mark = markAt(e.target); if (mark && getSelection().isCollapsed) openMark(mark); });
    button.addEventListener('mousedown', e => e.preventDefault());
    button.addEventListener('click', () => {
      const s = getSelection(), mark = s.isCollapsed && markAt(s.anchorNode), range = !mark && chosen();
      if (mark) openMark(mark); else if (range) open({ range, text: range.toString() }, range.getBoundingClientRect());
      else return tell('Select a word in the note first, then press Comment.', true);
      input.focus();
    });
    box.addEventListener('submit', e => { e.preventDefault(); save(input.value); });
    remove.addEventListener('click', () => save(''));
    box.addEventListener('keydown', e => { if (e.key === 'Escape') { close(); editor.focus(); } });
    // Clicking elsewhere keeps what was typed.
    document.addEventListener('pointerdown', e => {
      if (box.hidden || box.contains(e.target)) return;
      if (input.value.trim() && input.value !== (target.mark?.dataset.note || '')) save(input.value); else close();
    }, true);
  }
  window.Comments = { attach };
})();
