/* Notebook page: a list of notes and an editor (rich.js) that saves as you type. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const editor = $('editor'), search = $('search'), list = $('list');
  const HEADERS = { 'Content-Type': 'application/json', 'X-Notebook': '1' };

  // A note is { id, body, updated } where updated is the file's version on disk, or null if never saved.
  let notes = [], folder = null, current = null, dirty = false, timer = null, saving = null, checked = 0;
  let others = [], here = () => {}, live = false, quiet = null, deleting = null, gone = null;

  async function api(method, path, body, extra = {}) {
    const r = await fetch(path, { method, headers: HEADERS, body: body === undefined ? undefined : JSON.stringify(body), ...extra });
    let data = {};
    try { data = await r.json(); } catch { /* empty reply */ }
    return { status: r.status, data };
  }
  const noteUrl = id => `/api/notes/${encodeURIComponent(id)}`;

  window.Rich.attach(editor, { bold: $('bold'), italic: $('italic'), comic: $('comic'), h1: $('h1'), h2: $('h2'), h3: $('h3'), bullets: $('bullets'), image: $('image') }, {
    tell: (text, error) => status(text, error),
    async upload(blob) {
      const r = await fetch('/api/images', { method: 'POST', headers: { 'Content-Type': blob.type, 'X-Notebook': '1' }, body: blob });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || `error ${r.status}`);
      return data.ref;
    },
  });
  window.Comments.attach(editor, $('comment'), status);
  window.Colors.attach(editor, { color: $('color'), highlight: $('highlight') });
  const cursors = window.Cursors.attach(editor);
  window.Links.attach(editor);
  window.Japanese.attach(editor, $('japanese'), $('keys'));

  // ---------- phone ----------
  // A phone shows the list or one note (style.css). The phone's own way back leads from the note to the list.
  const phone = matchMedia('(max-width: 700px)'), reading = () => document.body.classList.contains('reading');
  if (history.state?.reading) history.replaceState(null, '');
  function read() {
    if (phone.matches && !reading()) history.pushState({ reading: true }, '');
    document.body.classList.add('reading');
  }
  function toList() {
    if (history.state?.reading) return history.back(); // popstate does the rest
    leaveNote();
  }
  function leaveNote() {
    document.body.classList.remove('reading');
    if (!phone.matches) return;
    editor.blur(); save(); here(null);
  }
  addEventListener('popstate', leaveNote);
  $('to-list').addEventListener('click', toList);
  // An iPhone lays its keyboard over the page, so the page is made as high as what is left.
  const view = window.visualViewport;
  view?.addEventListener('resize', () => {
    if (Math.abs(view.scale - 1) > 0.01) return; // zoomed in
    if (view.height < innerHeight - 1) document.body.style.setProperty('--h', `${view.height}px`); else document.body.style.removeProperty('--h');
    if (phone.matches) scrollTo(0, 0);
  });

  // ---------- list ----------
  const lines = body => body.split('\n').map(l => l.trim()).filter(Boolean);
  const title = body => window.Rich.plain(lines(body)[0] || '').replace(/^#+\s*/, '').slice(0, 120) || 'Untitled';
  function when(ns) {
    if (ns == null) return 'not saved';
    const d = new Date(ns / 1e6), today = new Date().toDateString() === d.toDateString();
    return today ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  }
  /** 'amy is here', 'amy is typing', or nothing. */
  function peopleIn(note) {
    const inside = others.filter(p => note && p.note === note.id), names = [...new Set(inside.map(p => p.name))];
    if (!names.length) return '';
    const typing = names.filter(n => inside.some(p => p.name === n && p.typing)), who = typing.length ? typing : names;
    const are = who.length > 1 || who[0].startsWith('You') ? 'are' : 'is';
    return `${who.join(' and ').replace(/,$/, are === 'are' && who.length === 1 ? ',' : '')} ${are} ${typing.length ? 'typing' : 'here'}`;
  }
  const beside = () => (current ? others.filter(p => p.note === current.id) : []);
  const showCursors = () => cursors(beside().filter(p => p.at).map(p => ({ tab: p.tab, name: p.label, at: p.at })));
  let pointing = null;
  /** Says where your cursor is, at most four times a second, and only when someone is there to see it. */
  function point() {
    if (pointing || !beside().length) return;
    pointing = setTimeout(() => {
      pointing = null;
      const at = beside().length && editor.caret();
      if (at) here.at([at.line, at.offset]);
    }, 250);
  }
  document.addEventListener('selectionchange', () => { if (editor.contains(getSelection().anchorNode)) point(); });
  function renderList() {
    $('here').textContent = peopleIn(current);
    const q = search.value.trim().toLowerCase();
    const shown = notes.filter(n => !q || n.body.toLowerCase().includes(q));
    list.replaceChildren(...shown.map(n => {
      const b = document.createElement('b'), small = document.createElement('small'), button = document.createElement('button');
      b.textContent = title(n.body);
      small.textContent = [when(n.updated), n.by, window.Rich.plain(lines(n.body)[1] || '')].filter(Boolean).join(' · ');
      button.type = 'button';
      button.append(b, small);
      const people = peopleIn(n);
      if (people) { const p = document.createElement('small'); p.className = 'here'; p.textContent = people; button.append(p); }
      if (n === current) button.setAttribute('aria-current', 'true');
      button.addEventListener('click', () => { read(); open(n); });
      const li = document.createElement('li');
      li.append(button);
      return li;
    }));
    if (!shown.length && notes.length) {
      const li = document.createElement('li');
      li.className = 'soft none'; li.textContent = 'No note matches.';
      list.append(li);
    }
    const none = !current;
    editor.hidden = none; $('tools').hidden = none; if (none && !$('keys').hidden) $('japanese').click(); $('delete').hidden = none; $('empty').hidden = !none;
  }
  function status(text, error = false) { const s = $('status'); s.textContent = text; s.classList.toggle('error', error); }

  // ---------- opening and saving ----------
  /** A new note left empty is dropped rather than saved. */
  function dropIfEmpty(note) {
    if (note && note.updated == null && !note.body.trim()) notes = notes.filter(n => n !== note);
  }
  async function open(note) {
    if (note && note === current) { here(note.id); return phone.matches ? undefined : editor.focus(); }
    await save();
    dropIfEmpty(current);
    current = note;
    editor.value = note ? note.body : '';
    $('conflict').hidden = !(note && note.conflict !== undefined);
    status(note && note.updated != null ? `Saved ${when(note.updated)}` : '');
    renderList();
    here(note && (reading() || !phone.matches) ? note.id : null);
    showCursors(); point();
    if (note && (!phone.matches || note.updated == null)) editor.focus(); // on a phone it would bring up the keyboard
  }

  editor.addEventListener('input', () => {
    if (!current) return;
    current.body = editor.value;
    dirty = true;
    notes = [current, ...notes.filter(n => n !== current)];
    renderList();
    status('Editing');
    here(current.id, true);
    clearTimeout(quiet);
    quiet = setTimeout(() => here(current ? current.id : null), 4000);
    clearTimeout(timer);
    timer = setTimeout(save, folder ? 600 : beside().length ? 700 : 2000); // on the website every save is a request
  });

  async function save() {
    clearTimeout(timer);
    if (saving) await saving;
    const note = current;
    if (!note || !dirty || note.conflict !== undefined) return;
    if (note.updated == null && !note.body.trim()) { dirty = false; return; }
    dirty = false;
    status('Saving');
    saving = (async () => {
      try {
        const { status: code, data } = await api('PUT', noteUrl(note.id), { body: note.body, base: note.updated });
        if (code === 200) {
          note.updated = data.note.updated; note.by = data.note.by;
          if (note === current && !dirty) status(`Saved ${when(note.updated)}`);
        } else if (code === 409) {
          note.conflict = data.note;
          if (note === current) $('conflict').hidden = false;
          status('Not saved', true);
        } else {
          throw new Error(data.error || `error ${code}`);
        }
      } catch (e) {
        if (note === current) { dirty = true; timer = setTimeout(save, 5000); }
        status(`Not saved: ${e instanceof TypeError ? 'the notebook server is not answering' : e.message}. Trying again.`, true);
      } finally {
        saving = null;
        renderList();
      }
    })();
    await saving;
  }

  // Another program changed or deleted the file since this page read it.
  $('keep').addEventListener('click', () => {
    const theirs = current.conflict;
    delete current.conflict;
    current.updated = theirs ? theirs.updated : null; current.by = theirs?.by;
    $('conflict').hidden = true;
    dirty = true;
    save();
  });
  $('theirs').addEventListener('click', () => {
    const theirs = current.conflict;
    delete current.conflict;
    $('conflict').hidden = true;
    dirty = false;
    if (!theirs) { notes = notes.filter(n => n !== current); current = null; return open(notes[0] || null); }
    current.body = theirs.body; current.updated = theirs.updated; current.by = theirs.by;
    editor.value = theirs.body;
    status(`Saved ${when(theirs.updated)}`);
    renderList();
  });

  $('new').addEventListener('click', newNote);
  async function newNote() {
    await save();
    try {
      const { status: code, data } = await api('POST', '/api/notes', {});
      if (code !== 200) throw new Error(data.error || `error ${code}`);
      const note = { id: data.id, body: '', updated: null };
      search.value = '';
      dropIfEmpty(current);
      notes.unshift(note);
      current = null;
      read();
      open(note);
    } catch (e) {
      status(`Could not make a note: ${e instanceof TypeError ? 'the notebook server is not answering' : e.message}.`, true);
    }
  }

  $('delete').addEventListener('click', async () => {
    const note = current;
    if (!note) return;
    if (note.updated != null) {
      const people = peopleIn(note);
      if (!confirm(`${people ? `${people[0].toUpperCase()}${people.slice(1)} in this note right now. `.replace(' here in', ' in') : ''}Delete "${title(note.body)}"?${folder ? ' The file moves to the .trash folder inside the notes folder.' : ' It goes for everyone in the lobby.'}`)) return;
      clearTimeout(timer); if (saving) await saving;
      deleting = note.id;
      const { status: code, data } = await api('DELETE', noteUrl(note.id)).catch(() => ({ status: 0, data: {} }));
      deleting = null;
      if (code !== 200 && code !== 404) return status(`Not deleted: ${data.error || 'the notebook server is not answering'}.`, true);
    }
    if (note.updated != null) offerRestore(note);
    dirty = false;
    notes = notes.filter(n => n !== note);
    current = null;
    if (phone.matches) toList();
    open(notes[0] || null);
  });
  /** A deleted note can be put back, whoever deleted it. */
  function offerRestore(note) {
    gone = { id: note.id, body: note.body };
    $('restore').textContent = `Restore "${title(note.body)}"`;
    $('restore').hidden = false;
  }
  $('restore').addEventListener('click', async () => {
    const { id, body } = gone;
    await save();
    const { status: code, data } = await api('PUT', noteUrl(id), { body, base: null }).catch(() => ({ status: 0, data: {} }));
    if (code !== 200 && code !== 409) return status(`Not restored: ${data.error || 'the notebook server is not answering'}.`, true);
    $('restore').hidden = true; gone = null;
    if (!data.note) return;
    notes = [data.note, ...notes.filter(n => n.id !== id)];
    read();
    open(data.note);
  });

  search.addEventListener('input', renderList);

  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
    if ((e.metaKey || e.ctrlKey) && e.altKey && e.code === 'KeyN') { e.preventDefault(); newNote(); }
  });

  // Last chance to save when the page goes away.
  window.addEventListener('pagehide', () => {
    if (current && dirty && current.conflict === undefined && (current.updated != null || current.body.trim())) {
      fetch(noteUrl(current.id), { method: 'PUT', headers: HEADERS, keepalive: true, body: JSON.stringify({ body: current.body, base: current.updated }) });
    }
  });

  // ---------- loading ----------
  /** Reads the folder again, keeping unsaved work, so edits made in other programs show up. */
  async function load(first) {
    if (dirty || saving) return;
    checked = Date.now();
    const before = current;
    let data;
    try {
      const r = await api('GET', '/api/notes');
      if (r.status !== 200) throw new Error(r.data.error || `error ${r.status}`);
      data = r.data;
    } catch (e) {
      return status(`Could not read the notes: ${e instanceof TypeError ? 'the notebook server is not answering' : e.message}.`, true);
    }
    // Typing or choosing another note while waiting: this answer is out of date.
    if (!first && (dirty || saving || current !== before)) return;
    folder = data.folder || null;
    $('folder').textContent = folder ? `Files in ${folder}` : 'Shared with everyone in the lobby';
    const keep = notes.filter(n => n.updated == null || n.conflict !== undefined);
    const fresh = data.notes.filter(n => !keep.some(k => k.id === n.id));
    const id = current && current.id, same = JSON.stringify([...keep, ...fresh]) === JSON.stringify(notes);
    if (!first && same) return; // nothing new, so leave the list and its focus alone
    notes = [...keep, ...fresh];
    const again = notes.find(n => n.id === id);
    if (first || !again) { current = null; return open(again || notes[0] || null); }
    current = again;
    if (editor.value !== again.body) {
      editor.refresh(again.body);
    }
    renderList();
  }
  // A shared notebook (one without a folder) also picks up what others write while it is open. Each check is a request to
  // the website, so they get rarer while nothing changes, and stop when the page is hidden or left alone.
  const OFTEN = 15_000, RARELY = 60_000, AWAY = 5 * 60_000;
  let wait = OFTEN, next = null, active = Date.now(), paused = false;
  function plan() {
    clearTimeout(next);
    next = setTimeout(async () => {
      if (folder || live) return;
      if (document.hidden || Date.now() - active > AWAY) { paused = true; return; }
      const before = notes;
      await load(false);
      wait = notes === before ? Math.min(wait * 1.5, RARELY) : OFTEN;
      plan();
    }, wait);
  }
  function back() {
    active = Date.now();
    if (!paused || live || document.hidden) return;
    paused = false; wait = OFTEN;
    if (Date.now() - checked > 10_000) load(false);
    plan();
  }
  for (const e of ['pointermove', 'pointerdown', 'keydown', 'visibilitychange']) document.addEventListener(e, back, { passive: true });
  window.addEventListener('focus', () => { back(); if (folder || (!live && Date.now() - checked > 10_000)) load(false); });

  // ---------- together ----------
  /** Something saved by someone else. Work of yours that is not saved yet is left alone: saving it asks what to do. */
  const busy = note => note === current && (dirty || saving || note.conflict !== undefined);
  function arrived(theirs) {
    const note = notes.find(n => n.id === theirs.id);
    if (!note) {
      notes = [theirs, ...notes];
      if (gone?.id === theirs.id) { $('restore').hidden = true; gone = null; }
      return current ? renderList() : open(theirs);
    }
    if (busy(note) || note.updated >= theirs.updated) return;
    const changed = note.body !== theirs.body;
    Object.assign(note, theirs);
    notes = [note, ...notes.filter(n => n !== note)];
    if (note === current && changed) { editor.refresh(note.body); status(`Changed by ${note.by} ${when(note.updated)}`); }
    renderList();
  }
  async function removed(id, by) {
    const note = notes.find(n => n.id === id);
    if (!note || id === deleting || busy(note)) return;
    offerRestore(note);
    notes = notes.filter(n => n !== note);
    if (note !== current) return renderList();
    current = null;
    if (phone.matches) toList();
    await open(notes[0] || null);
    status(`${by} deleted "${title(note.body)}".`);
  }
  load(true).then(() => {
    plan();
    if (folder) return; // on the Mac, the notes are files of one person
    here = window.Room.connect({
      live(yes) { live = yes; if (yes) { if (Date.now() - checked > 2000) load(false); } else { wait = OFTEN; plan(); } },
      people(list) { others = list; renderList(); showCursors(); point(); },
      cursor(tab, at) { const p = others.find(o => o.tab === tab); if (p) { p.at = at; showCursors(); } },
      note: arrived, deleted: removed, changed: () => load(false),
    });
    here(current ? current.id : null);
  });
  // Tests reach in through this; the page does not use it.
  window.Notebook = { get notes() { return notes; }, get current() { return current; }, save };
})();
