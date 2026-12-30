/* Added to every app page by scripts/build.mjs: the link back to the lobby, and, for apps that keep their progress in
   localStorage, a copy of it in the user's account. The app's own scripts start once the account's copy is in place. */
(function () {
  'use strict';
  const { keys: keyList, all, larp, scripts } = document.currentScript.dataset;
  const KEYS = (keyList || '').split(' ').filter(Boolean), ALL = (all || '').split(' ').filter(Boolean);
  const store = window.localStorage, setItem = Storage.prototype.setItem;
  const put = (k, v) => setItem.call(store, k, v);
  const parse = t => { try { return JSON.parse(t); } catch { return null; } };
  const DIRTY = 'lobby.dirty.', BASE = 'lobby.base.', UNSENT = 'lobby.unsent.', OWNER = 'lobby.owner';

  // ---------- the bar ----------
  const bar = document.createElement('div'), link = document.createElement('a'), note = document.createElement('span');
  bar.className = 'lobby-bar'; link.href = '/'; link.textContent = 'Lobby'; note.setAttribute('role', 'status');
  bar.append(link, note);
  (document.querySelector('aside') || document.body).prepend(bar);
  /** Your place in this app, linking to the leaderboard. */
  const meter = document.createElement('a');
  let board = null;
  /** Read once when the app opens; after that each save answers with the new score, so nothing more is asked. */
  async function showMeter() {
    if (!larp) return;
    meter.href = `/larp/#${larp}`; meter.textContent = 'Larp meter';
    bar.append(meter);
    try {
      const { status, data } = await api('GET', '/api/larp');
      if (status === 200) { board = data; drawMeter(); }
    } catch { /* the link still works */ }
  }
  function drawMeter(score) {
    const me = board?.people.find(p => p.me);
    if (!me) return;
    if (score !== undefined) me.done[larp] = score;
    const done = p => p.done[larp], of = board.apps.find(a => a.id === larp).of, place = 1 + board.people.filter(p => done(p) > done(me)).length;
    meter.textContent = `Larp meter: ${Math.floor(100 * done(me) / of)}%${board.people.length > 1 ? `, place ${place} of ${board.people.length}` : ''}`;
  }
  const say = text => { note.textContent = text; };

  // ---------- account ----------
  async function api(method, path, data, extra) {
    const r = await fetch(path, { method, headers: { 'Content-Type': 'application/json' },
      body: data && JSON.stringify(data), ...extra });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  }
  function good({ status, data }) {
    if (status !== 200) throw new Error(status === 401 ? 'Reload the page to sign in again.' : data.error || 'Something went wrong.');
    return data;
  }
  /** What the site can do for an app that a page on its own cannot. Kana's Speak and Talk tabs use it. */
  window.Lobby = {
    name: null,
    /** What was said: a word from Speak's list, or anything if word is null. lang is 'ja' (the default) or 'tr'. */
    async hear(word, sound, lang) {
      const r = await fetch(`/api/speech${word === null ? '' : `/${encodeURIComponent(word)}`}${lang ? `?lang=${encodeURIComponent(lang)}` : ''}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: sound, signal: AbortSignal.timeout(20_000) });
      return good({ status: r.status, data: await r.json().catch(() => ({})) });
    },
    /** The next line of a conversation, ideas for what to say, or how to say something. */
    talk: async question => good(await api('POST', '/api/talk', question, { signal: AbortSignal.timeout(40_000) })),
    /** Adds a note to the shared notebook and gives its address. */
    async addNote(text) {
      const { id } = good(await api('POST', '/api/notes', {}));
      good(await api('PUT', `/api/notes/${encodeURIComponent(id)}`, { body: text, base: null }));
      return '/notebook/';
    },
  };
  const state = Object.fromEntries(KEYS.map(k => [k, { base: 0, writes: 0, theirs: null, timer: null, sending: false, wait: 5000, ready: false, sent: 0 }]));
  const setBase = (k, v) => { state[k].base = v; put(BASE + k, String(v)); };
  /** What to send: this page's copy, joined with anything another device saved while this page was open. */
  const outgoing = k => window.LobbyMerge.merge(k, parse(store.getItem(k)), state[k].theirs);

  // At most one save every GAP, and a large one less often, since all of it is sent each time: about 1 kB a second at most.
  const GAP = 15_000, gapOf = k => Math.min(120_000, Math.max(GAP, store.getItem(k)?.length || 0));
  function later(k, ms) { clearTimeout(state[k].timer); state[k].timer = setTimeout(() => send(k), ms); }
  async function send(k) {
    const s = state[k];
    if (!s.ready || s.sending || !store.getItem(DIRTY + k)) return;
    s.sending = true;
    s.sent = Date.now();
    clearTimeout(s.timer);
    const writes = s.writes;
    try {
      const { status, data } = await api('PUT', `/api/progress/${k}`, { value: outgoing(k), base: s.base, user: store.getItem(OWNER) });
      if (status === 200) {
        setBase(k, data.version);
        s.wait = 5000;
        if (s.writes === writes) { store.removeItem(DIRTY + k); say(''); drawMeter(data.score); } else later(k, gapOf(k));
      } else if (status === 409) {
        s.theirs = window.LobbyMerge.merge(k, data.value, s.theirs);
        setBase(k, data.version);
        later(k, 0);
      } else if (status === 401 || status === 403) {
        say('Saved on this device only. Reload the page to sign in again.');
      } else if (status === 413) {
        say('Saved on this device only: there is too much progress to store.');
      } else throw new Error(String(status));
    } catch {
      say('Saved on this device. It will be copied to your account when the connection is back.');
      later(k, s.wait);
      s.wait = Math.min(s.wait * 2, 60_000);
    } finally { s.sending = false; }
  }
  Storage.prototype.setItem = function (k, v) {
    setItem.call(this, k, v);
    if (this !== store || !KEYS.includes(k)) return;
    state[k].writes++;
    put(DIRTY + k, '1');
    // Soon after a quiet time; during practice, at most one request every gapOf.
    later(k, Math.max(800, state[k].sent + gapOf(k) - Date.now()));
  };
  // Leaving for another tab or app may be the last thing this page notices.
  document.addEventListener('visibilitychange', () => { if (document.hidden) KEYS.forEach(send); });
  window.addEventListener('online', () => KEYS.forEach(send));
  window.addEventListener('pagehide', () => {
    for (const k of KEYS) {
      const s = state[k];
      if (!s.ready || s.sending || !store.getItem(DIRTY + k)) continue;
      const data = { value: outgoing(k), base: s.base, user: store.getItem(OWNER) };
      // Browsers allow 64 KB here. Anything left over is sent the next time the app opens on this device.
      if (new Blob([JSON.stringify(data)]).size < 60_000) api('PUT', `/api/progress/${k}`, data, { keepalive: true }).catch(() => {});
    }
  });

  /** If someone else used this browser last, their progress is put aside until they come back. */
  function changeOwner(id) {
    const before = store.getItem(OWNER);
    if (before === id) return;
    for (const k of ALL) {
      const mine = store.getItem(k);
      if (before && mine && store.getItem(DIRTY + k)) put(`${UNSENT}${before}.${k}`, mine);
      for (const name of [k, DIRTY + k, BASE + k]) store.removeItem(name);
      const unsent = store.getItem(`${UNSENT}${id}.${k}`);
      if (unsent) { put(k, unsent); put(DIRTY + k, '1'); store.removeItem(`${UNSENT}${id}.${k}`); }
    }
    put(OWNER, id);
  }
  async function fetchProgress() {
    const me = await api('GET', '/api/me');
    if (me.status !== 200) throw new Error(String(me.status));
    changeOwner(me.data.id);
    window.Lobby.name = me.data.username;
    await Promise.all(KEYS.map(async k => {
      const { status, data } = await api('GET', `/api/progress/${k}`);
      if (status !== 200) throw new Error(String(status));
      const mine = parse(store.getItem(k)), unsent = mine && store.getItem(DIRTY + k);
      if (!unsent) {
        if (data.value) put(k, JSON.stringify(data.value)); else store.removeItem(k);
        store.removeItem(DIRTY + k);
      } else if (store.getItem(BASE + k) !== String(data.version)) put(k, JSON.stringify(window.LobbyMerge.merge(k, mine, data.value)));
      setBase(k, data.version);
      state[k].ready = true;
      if (unsent) later(k, 0);
    }));
  }
  /** The app was opened without a connection, and there is one now. The app goes on with what it has, and the account's copy
   *  is joined with it as it is sent. */
  async function catchUp() {
    const late = KEYS.filter(k => !state[k].ready);
    if (!late.length) return;
    try {
      const got = await Promise.all(late.map(k => api('GET', `/api/progress/${k}`))), me = await api('GET', '/api/me');
      if (me.status !== 200 || got.some(r => r.status !== 200)) return;
      if (me.data.id !== store.getItem(OWNER)) return say('Reload the page: someone else has signed in.');
      late.forEach((k, i) => { state[k].theirs = got[i].data.value; setBase(k, got[i].data.version); state[k].ready = true; if (store.getItem(DIRTY + k)) later(k, 0); });
      say('');
    } catch { /* not yet */ }
  }
  window.addEventListener('online', catchUp);
  setInterval(() => { if (!document.hidden) catchUp(); }, 30_000);
  /** The app's own scripts, once the day's ad, if there is one, is over (ads/player.js). */
  async function start() {
    try { await window.LobbyAds?.show(); } catch { /* the app matters more */ }
    for (const src of (scripts || '').split(' ').filter(Boolean)) {
      const s = document.createElement('script');
      s.src = src; s.async = false; // keeps their order
      document.body.append(s);
    }
  }
  if (!KEYS.length) return start();
  say('Loading');
  fetchProgress().then(() => say(''), () => say('Your account could not be reached. Progress is saved on this device, and copied to your account when the connection is back.')).then(() => { start(); showMeter(); });
})();
