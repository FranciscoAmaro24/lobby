/* The site without a connection: what the lobby last said, kept to be read again, and changes that wait to be sent.
   No browser here, so node tests it: send(method, path, body) asks the lobby and throws when it cannot be reached, and
   store keeps things (get, set, forget(prefix)). sw.js gives it both. Practice progress is not here: lobby.js keeps that. */
(root => {
  const HOUR = 3_600_000, REST = 10_000;
  const READ = ['me', 'notes', 'larp', 'duels', 'people', 'users', 'bingo', 'bingo/mine', 'drinks', 'photos'].map(p => `/api/${p}`);
  const isNote = path => /^\/api\/notes\/[^/]+$/.test(path), isFace = path => /^\/api\/users\/[^/]+$/.test(path), isBingo = path => /^\/api\/bingo(\/mine)?$/.test(path);
  /** Changes that can wait. The rest (photos, kinds of drinks, passwords, invites) need the lobby at once. */
  const canWait = (method, path) => (method === 'PUT' && (isNote(path) || isFace(path) || isBingo(path))) || (method === 'DELETE' && isNote(path)) || (method === 'POST' && path === '/api/drinks');
  /** Noon to noon in Japan, as in the lobby's drinks.js. */
  const nightOf = ms => Math.floor((ms - 3 * HOUR) / (24 * HOUR));
  const noteId = path => decodeURIComponent(path.split('/').pop());

  /** What was last read (at that time), with the waiting changes made to it. */
  function apply(path, { data: was, at }, queue, me, now) {
    const data = structuredClone(was);
    if (path === '/api/drinks' && nightOf(at) !== nightOf(now)) for (const p of data.people) p.tonight = {};
    for (const c of queue) {
      if (path === '/api/notes' && isNote(c.path)) {
        const id = noteId(c.path); data.notes = data.notes.filter(n => n.id !== id);
        if (c.method === 'PUT') data.notes.unshift({ id, body: c.body.body, updated: c.shown, by: me.username });
      } else if (path === c.path && isBingo(path)) {
        const box = data.boxes[c.body.place]; if (!box) continue;
        if (c.body.text !== undefined) box.text = c.body.text; else { box.by = c.body.checked ? (path.endsWith('/mine') ? null : box.checked ? box.by : me.username) : null; box.checked = c.body.checked; }
      } else if (path === '/api/drinks' && c.path === path) {
        const mine = data.people.find(p => p.mine); if (!mine) continue;
        const { kind, change, tonight } = c.body, tonightToo = nightOf(c.at) === nightOf(now) && (change === 1 || tonight);
        for (const had of [mine.all, ...(tonightToo ? [mine.tonight] : [])]) { had[kind] = Math.max(0, (had[kind] || 0) + change); if (!had[kind]) delete had[kind]; }
      } else if (isFace(c.path)) {
        if (path === '/api/me') data.face = c.body.face;
        if (path === '/api/users') data.users = [{ id: me.id, face: c.body.face }];
      }
    }
    return data;
  }
  /** The queue with one more change. One that replaces an earlier one takes its place, so only the last is sent. */
  function add(queue, change) {
    const same = c => c.owner === change.owner && c.path === change.path;
    if (isNote(change.path)) {
      if (change.method === 'DELETE') return [...queue.filter(c => !(same(c) && c.method === 'PUT')), change];
      const before = queue.findLast(same);
      if (before?.method === 'PUT') return queue.map(c => (c === before ? { ...change, shown: before.shown, body: { body: change.body.body, base: before.body.base } } : c));
    } else if (isFace(change.path)) return [...queue.filter(c => !same(c)), change];
    else if (isBingo(change.path)) return [...queue.filter(c => !(same(c) && c.body.place === change.body.place && (c.body.text === undefined) === (change.body.text === undefined))), change];
    return [...queue, change];
  }

  function create({ send, store, now = () => Date.now(), id = () => Math.random().toString(16).slice(2, 6).padEnd(4, '0'), changed = () => {} }) {
    let line = Promise.resolve(), down = 0, state = '', off = false;
    /** One thing at a time, so changes keep their order. */
    const inLine = f => { const mine = line.then(f); line = mine.catch(() => {}); return mine; };
    const queueNow = async () => (await store.get('queue')) || [];
    async function tell(offline) { off = offline; const s = { offline, waiting: (await queueNow()).length }, text = JSON.stringify(s); if (text !== state) { state = text; changed(s); } }
    /** Asks the lobby. After it could not be reached, not again for a moment, so a bad connection does not make everything wait. */
    async function ask(method, path, body) {
      if (now() < down) throw new TypeError('no connection');
      try { return await send(method, path, body); } catch (e) { down = now() + REST; await tell(true); throw e; }
    }
    const newId = () => `${new Date(now()).toISOString().slice(0, 19).replace('T', ' ').replaceAll(':', '')} ${id()}`;
    const saved = path => store.get(`saved ${path}`);
    async function keep(path, data) {
      if (path === '/api/me') { const was = (await saved(path))?.data; if (was && was.id !== data.id) await forget(); }
      await store.set(`saved ${path}`, { data, at: now() });
    }
    const forget = () => store.forget('saved ');
    /** A change the lobby has taken, made in the copy as well. */
    async function takeIn(method, path, data) {
      if (isNote(path)) {
        const copy = await saved('/api/notes'); if (!copy) return;
        const rest = copy.data.notes.filter(n => n.id !== noteId(path));
        await store.set('saved /api/notes', { ...copy, data: { ...copy.data, notes: method === 'DELETE' ? rest : [data.note, ...rest] } });
      } else if (isBingo(path) || path === '/api/drinks') await keep(path, data);
    }
    /** A page may still hold the version a note had before it was sent from here; it means the one it got then. */
    async function rebased(path, body) {
      const known = isNote(path) && body?.base != null && ((await store.get('bases')) || {})[path];
      return known && known.from === body.base ? { ...body, base: known.to } : body;
    }

    async function sendOne(c) {
      const body = c.path === '/api/drinks' ? { ...c.body, at: c.at } : c.body;
      let r = await ask(c.method, c.path, body);
      if (r.status === 409 && isNote(c.path) && r.data.note?.body !== c.body.body) {
        // Someone changed the note meanwhile: theirs stays, and this one becomes a note of its own. A deleted one comes back.
        const path = r.data.note ? `/api/notes/${encodeURIComponent(newId())}` : c.path;
        r = await ask('PUT', path, { body: c.body.body, base: null });
        if (r.status === 200) { await takeIn('PUT', path, r.data); return true; }
      }
      if (r.status === 200 || r.status === 409) {
        if (isNote(c.path) && c.method === 'PUT' && r.data.note) await store.set('bases', { ...(await store.get('bases')), [c.path]: { from: c.shown, to: r.data.note.updated } });
        if (r.status === 200) await takeIn(c.method, c.path, r.data);
        return true;
      }
      if (r.status === 401 || r.status === 408 || r.status === 429 || r.status >= 500) return false;
      return !(isNote(c.path) && c.method === 'PUT'); // refused for good, but nobody's writing is thrown away
    }
    /** Sends what waits, if the one signed in is the one who made it. */
    async function flush() {
      if (!(await queueNow()).length) return;
      const me = await ask('GET', '/api/me');
      if (me.status !== 200) return;
      await keep('/api/me', me.data);
      for (const c of (await queueNow()).filter(x => x.owner === me.data.id)) {
        if (!await sendOne(c)) { if (isNote(c.path)) continue; break; }
        await store.set('queue', (await queueNow()).filter(x => x.key !== c.key));
      }
    }

    async function read(path) {
      await inLine(flush).catch(() => {});
      let r = null;
      try { r = await ask('GET', path); } catch (e) { if (!await saved(path)) throw e; }
      if (r && r.status !== 200) { if (r.status === 401) await forget(); return r; }
      if (r) await keep(path, r.data);
      await tell(!r);
      const me = (await saved('/api/me'))?.data, copy = await saved(path), queue = await queueNow();
      return { status: 200, data: me && queue.length ? apply(path, copy, queue.filter(c => c.owner === me.id), me, now()) : r ? r.data : apply(path, copy, [], me, now()) };
    }
    const write = (method, path, body) => inLine(async () => {
      await flush().catch(() => {});
      const me = (await saved('/api/me'))?.data, waiting = (await queueNow()).some(c => c.owner === me?.id);
      if (!waiting) {
        try {
          const r = await ask(method, path, await rebased(path, body));
          if (r.status === 200) await takeIn(method, path, r.data);
          await tell(false);
          return r;
        } catch (e) { if (!me) throw e; }
      }
      const at = now(), change = { key: `${at} ${id()}${id()}`, owner: me.id, method, path, body: isNote(path) && method === 'PUT' ? await rebased(path, body) : body, at, shown: body?.base ?? at * 1e6 };
      const queue = add(await queueNow(), change);
      await store.set('queue', queue); await tell(true);
      if (isNote(path)) return { status: 200, data: method === 'DELETE' ? { deleted: true } : { conflict: false, note: { id: noteId(path), body: body.body, updated: queue.findLast(c => c.path === path && c.owner === me.id).shown, by: me.username } } };
      if (isFace(path)) return { status: 200, data: { saved: me.id } };
      const copy = await saved(path); if (!copy) return { status: 503, data: { error: 'it is kept on this device until there is a connection' } };
      return { status: 200, data: apply(path, copy, queue.filter(c => c.owner === me.id), me, at) };
    });

    return {
      /** The lobby's answer, or the best there is without it: { status, data }. Throws when there is none. */
      handle(method, path, body) {
        if (method === 'GET') return read(path);
        if (method === 'POST' && path === '/api/notes') return Promise.resolve({ status: 200, data: { id: newId() } }); // only a name for a note, as the lobby makes them
        return write(method, path, body);
      },
      /** Tries the connection, and sends what waits. */
      flush: () => { down = 0; return inLine(async () => { if ((await queueNow()).length) await flush(); else await ask('GET', '/api/me'); }).then(() => tell(false), () => tell(true)); },
      state: async () => ({ offline: off, waiting: (await queueNow()).length }),
      forget,
    };
  }
  const handles = (method, path) => (method === 'GET' ? READ.includes(path) : canWait(method, path) || (method === 'POST' && path === '/api/notes'));
  const api = { create, handles };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Outbox = api;
})(typeof self !== 'undefined' ? self : globalThis);
