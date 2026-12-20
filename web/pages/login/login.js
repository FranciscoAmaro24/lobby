/* Choosing who you are, joining with an invite (#invite=...), and choosing a new password (#reset=...). The code is after the #,
   which browsers do not send, so it stays out of server logs. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), LAST = 'lobby.last';
  const [, mode = 'sign-in', code = ''] = /^#(invite|reset)=([0-9a-f]{64})$/.exec(location.hash) || [];
  function tell(text, error = true) { $('status').textContent = text; $('status').classList.toggle('error', error); }
  async function api(path, data) {
    const r = await fetch(path, data && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(out.error || `error ${r.status}`);
    return out;
  }
  const problem = e => (e instanceof TypeError ? 'The lobby could not be reached. Check your connection.' : e.message);
  /** Where to go next: only ever a page of this site. */
  function next() {
    try {
      const url = new URL(new URLSearchParams(location.search).get('next') || '/', location.origin);
      return url.origin === location.origin ? url.pathname : '/';
    } catch { return '/'; }
  }

  const TEXT = {
    'sign-in': ['Who is using the lobby?', 'Enter', ''],
    invite: ['Join the lobby', 'Create account', 'Choose a username. Next you make your face. Others in the lobby can see your face, your name and your progress.'],
    reset: ['Choose a new password', 'Save password', 'Use at least 10 characters. You will be signed out on your other devices.'],
  };
  const [title, button, about] = TEXT[mode];
  $('title').textContent = document.title = title;
  $('go').textContent = button;
  $('about').textContent = about; $('about').hidden = !about;
  $('password').autocomplete = mode === 'sign-in' ? 'current-password' : 'new-password';
  $('help').hidden = mode !== 'sign-in';
  $('who-row').hidden = mode !== 'sign-in';
  $('username-row').hidden = mode === 'sign-in';
  $('username').required = mode !== 'sign-in';
  $('password').required = mode === 'reset';
  if (mode === 'invite') $('password-label').textContent = 'Password, optional. Without one, anyone who opens this site can choose your name.';

  let people = [];
  const chosen = () => people.find(p => p.username === $('who').value);
  function choose() {
    const p = chosen();
    $('face').hidden = !p;
    if (p) $('face').src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(window.Face.toSVG(window.Face.draw(window.Face.sanitize(p.face || { name: p.username }))))}`;
    $('password-row').hidden = !p?.password; $('password').required = Boolean(p?.password); $('password').value = '';
    $('username').value = p ? p.username : ''; // for password managers
    tell('');
  }
  if (mode === 'sign-in') {
    $('go').disabled = true; choose();
    api('/api/names').then(r => {
      people = r.people;
      $('who').replaceChildren(...people.map(p => new Option(p.face?.name && p.face.name.toLowerCase() !== p.username ? `${p.username} (${p.face.name})` : p.username, p.username)));
      const last = localStorage.getItem(LAST);
      if (people.some(p => p.username === last)) $('who').value = last;
      $('go').disabled = !people.length;
      choose(); $('who').focus();
    }, e => tell(problem(e)));
    $('who').addEventListener('change', choose);
  }
  if (mode === 'reset') {
    $('username').readOnly = true; $('go').disabled = true;
    api('/api/reset-name', { code }).then(r => { $('username').value = r.username; $('go').disabled = false; $('password').focus(); }, e => tell(problem(e)));
  }
  // A link opened while this page is already showing.
  window.addEventListener('hashchange', () => location.reload());

  $('form').addEventListener('submit', async e => {
    e.preventDefault();
    const username = $('username').value.trim().toLowerCase(), password = $('password').value;
    const weak = mode !== 'sign-in' && (password || mode === 'reset') && window.LobbyPassword.weakness(username, password);
    if (weak) return tell(weak);
    $('go').disabled = true; tell('One moment', false);
    try {
      const key = password ? await window.LobbyPassword.derive(username, password) : undefined;
      if (mode === 'sign-in') await api('/api/session', { username, key });
      else if (mode === 'invite') await api('/api/join', { username, key, code });
      else await api('/api/reset', { key, code });
      localStorage.setItem(LAST, username);
      location.replace(mode === 'invite' ? '/faces/' : next());
    } catch (err) { tell(problem(err)); $('go').disabled = false; if (!$('password-row').hidden) $('password').focus(); }
  });
})();
