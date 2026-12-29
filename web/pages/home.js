/* The home page: who you are, invites, your password, and the import from the Mac lobby. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  async function api(method, path, data) {
    const r = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: data && JSON.stringify(data) });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  }
  function tell(id, text, error = false) { $(id).textContent = text; $(id).classList.toggle('error', error); }

  const picture = face => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(window.Face.toSVG(window.Face.draw(window.Face.sanitize(face))))}`;
  let me = null;
  async function load() {
    const r = await api('GET', '/api/me');
    if (r.status === 401) return location.assign('/login/');
    if (r.status !== 200) throw new Error(r.data.error || `error ${r.status}`);
    me = r.data;
    const face = me.face && window.Face.sanitize(me.face);
    $('you').hidden = false;
    $('name').textContent = face ? face.name : `Welcome, ${me.username}`;
    $('username').textContent = me.username;
    $('pw-user').value = me.username;
    // Someone without a password has none to type.
    for (const id of ['pw-old', 'un-password']) { $(id).required = me.password; $(id).closest('label').hidden = !me.password; }
    $('pw-go').textContent = me.password ? 'Change password' : 'Set a password';
    $('no-password').hidden = me.password;
    $('others').hidden = !me.owner;
    $('needs-password').hidden = me.password;
    $('face-link').hidden = !face;
    $('welcome').hidden = Boolean(face);
    if (face) $('face').src = picture(me.face);
    if (me.extra && !document.querySelector(`script[src="${me.extra}"]`)) document.body.append(Object.assign(document.createElement('script'), { src: me.extra }));
    if (me.owner) await loadPeople();
  }
  /** Drinks someone sent you. Not worth a word when it cannot be asked. */
  async function loadRounds() {
    const r = await api('GET', '/api/rounds/waiting'), n = r.data.waiting?.length;
    if (r.status !== 200 || !n) return;
    $('rounds').firstElementChild.textContent = n === 1 ? `${r.data.waiting[0].from} sent you a drink: ${r.data.waiting[0].name}` : `You were sent ${n} drinks`;
    $('rounds').hidden = false;
  }
  loadRounds().catch(() => {});
  load().catch(e => tell('status', `Your account could not be reached (${e.message}). Reload to try again.`, true));

  $('sign-out').addEventListener('click', async () => {
    try { if ((await api('DELETE', '/api/session')).status !== 200) throw new Error(); location.assign('/login/'); } catch { tell('status', 'You are still signed in: the lobby could not be reached.', true); }
  });

  // ---------- people, for owners ----------
  async function loadPeople() {
    const r = await api('GET', '/api/people');
    if (r.status !== 200) throw new Error(r.data.error || `error ${r.status}`);
    $('people').replaceChildren(...r.data.people.map(p => {
      const li = document.createElement('li'), img = document.createElement('img'), name = document.createElement('span'), b = document.createElement('button');
      li.dataset.id = p.id;
      img.alt = ''; img.width = img.height = 96; img.src = picture(p.face || { name: p.username });
      name.textContent = p.username;
      b.type = 'button'; b.className = 'link'; b.textContent = 'Reset link'; b.setAttribute('aria-label', `Make a password reset link for ${p.username}`);
      b.addEventListener('click', () => makeLink('reset', p));
      li.append(img, name);
      if (me.password) li.append(b);
      if (me.password && !p.owner) {
        const gone = document.createElement('button');
        gone.type = 'button'; gone.className = 'link danger'; gone.textContent = 'Delete'; gone.setAttribute('aria-label', `Delete ${p.username}`);
        gone.addEventListener('click', () => removePerson(p));
        li.append(gone);
      }
      return li;
    }));
  }
  async function removePerson(p) {
    if (!confirm(`Delete ${p.username}? Their account, face and progress are removed for good. Their notes and photos stay in the lobby.`)) return;
    $('link').hidden = true;
    try {
      const r = await api('DELETE', `/api/people/${encodeURIComponent(p.id)}`);
      if (r.status !== 200) throw new Error(r.data.error || `error ${r.status}`);
      tell('link-about', `${p.username} was deleted.`);
      await loadPeople();
    } catch (e) { tell('link-about', `${p.username} was not deleted: ${e.message}`, true); }
  }
  async function makeLink(kind, person) {
    $('link').hidden = true;
    try {
      const r = await api('POST', '/api/links', { kind, user: person?.id });
      if (r.status !== 200) throw new Error(r.data.error || `error ${r.status}`);
      $('link').value = `${location.origin}/login/#${kind}=${r.data.code}`;
      $('link').hidden = false; $('link').select();
      const life = r.data.days === 1 ? 'one day' : `${r.data.days} days`;
      tell('link-about', `${person ? `Send this to ${person.username} to choose a new password.` : 'Send this to the people you are inviting.'} It works ${r.data.uses === 1 ? 'once' : `for up to ${r.data.uses} people`}, for ${life}. Anyone who has it can use it.`);
    } catch (e) { tell('link-about', `No link was made: ${e.message}.`, true); }
  }
  $('invite').addEventListener('click', () => makeLink('invite'));

  // ---------- username and password ----------
  $('username-form').addEventListener('submit', async e => {
    e.preventDefault();
    if (!me) return;
    const username = $('un-new').value.trim().toLowerCase(), password = $('un-password').value;
    tell('un-status', 'One moment');
    try {
      const [key, next] = me.password ? await Promise.all([me.username, username].map(u => window.LobbyPassword.derive(u, password))) : [];
      const r = await api('POST', '/api/username', { username, key, next });
      if (r.status !== 200) throw new Error(r.data.error || `error ${r.status}`);
      e.target.reset();
      localStorage.setItem('lobby.last', r.data.username);
      await load();
      tell('un-status', `You are ${r.data.username} now. Choose that name when you sign in.`);
    } catch (err) { tell('un-status', err.message, true); }
  });
  $('password-form').addEventListener('submit', async e => {
    e.preventDefault();
    if (!me) return;
    const old = $('pw-old').value, fresh = $('pw-new').value, weak = window.LobbyPassword.weakness(me.username, fresh);
    if (weak) return tell('pw-status', weak, true);
    tell('pw-status', 'One moment');
    try {
      const [key, next] = await Promise.all([me.password ? old : '', fresh].map(p => (p ? window.LobbyPassword.derive(me.username, p) : undefined)));
      const r = await api('POST', '/api/password', { key, next });
      if (r.status !== 200) throw new Error(r.data.error || `error ${r.status}`);
      e.target.reset();
      await load();
      tell('pw-status', 'Password saved. Your other devices were signed out.');
    } catch (err) { tell('pw-status', err.message, true); }
  });

  // ---------- import ----------
  async function importProgress(key, value) {
    const now = await api('GET', `/api/progress/${encodeURIComponent(key)}`);
    if (now.status !== 200) throw new Error(`${key}: ${now.data.error || now.status}`);
    let theirs = now.data;
    for (let i = 0; i < 4; i++) {
      // The account's copy comes first, so importing an old file does not bring back old settings.
      const r = await api('PUT', `/api/progress/${encodeURIComponent(key)}`, { value: window.LobbyMerge.merge(key, theirs.value, value), base: theirs.version, user: me.id });
      if (r.status === 200) return;
      if (r.status !== 409) throw new Error(`${key}: ${r.data.error || r.status}`);
      theirs = r.data;
    }
    throw new Error(`${key}: it kept changing`);
  }
  $('import').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file || !me) return;
    tell('imported', 'Importing');
    try {
      const data = JSON.parse(await file.text());
      if (data?.format !== 'lobby-export-1') throw new Error('this is not a lobby export');
      const progress = Object.entries(data.progress || {});
      for (const [key, value] of progress) await importProgress(key, value);
      // An image's name comes from its content, so the notes' links still fit.
      for (const image of data.images || []) {
        const r = await fetch('/api/images', { method: 'POST', body: Uint8Array.from(atob(image), c => c.charCodeAt(0)) });
        if (!r.ok) throw new Error(`an image was refused (error ${r.status})`);
      }
      let added = 0, kept = 0;
      for (const n of data.notes || []) {
        const r = await api('PUT', `/api/notes/${encodeURIComponent(n.id)}`, { body: n.body, base: null });
        if (r.status === 200) added++; else if (r.status === 409) kept++; else throw new Error(`note ${n.id}: ${r.data.error || r.status}`);
      }
      tell('imported', `Imported progress for ${progress.length} trainers and ${added} notes.${kept ? ` ${kept} notes were already here and were left alone.` : ''}`);
    } catch (err) { tell('imported', `Import stopped: ${err.message}.`, true); }
    e.target.value = '';
  });
})();
