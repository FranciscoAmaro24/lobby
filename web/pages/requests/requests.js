/* Requests: asking for a change to the site, and how each one is getting on. All text goes in through textContent, never innerHTML. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
  const STATE = { waiting: 'Waiting', building: 'Building', checking: 'Going live', ask: 'Needs an OK', live: 'Live', failed: 'Did not work', declined: 'Turned down', undone: 'Undone' };
  const OPEN = new Set(['waiting', 'building', 'checking']), EVERY = 60_000, MINE = document.currentScript.getAttribute('src'), DRAFT = 'requests.draft';
  let data = null, at = 0, timer = null, busy = false;

  async function api(method, path = '', body) {
    let r; try { r = await fetch(`/api/requests${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); } catch { throw new Error('the lobby could not be reached'); }
    if (r.status === 401) { location.assign('/login/?next=/requests/'); throw new Error('you are not signed in'); }
    const answer = await r.json().catch(() => ({})); if (!r.ok) throw new Error(answer.error || `error ${r.status}`); return answer;
  }
  const say = (text, bad = false) => { $('says').textContent = text; $('says').classList.toggle('error', bad); };
  /** Does one thing at a time, and shows the list that comes back. */
  async function act(what, done = '') {
    if (busy) return false; busy = true; for (const b of document.querySelectorAll('button, #people input')) b.disabled = true;
    try { data = await what(); at = Date.now(); say(done); return true; } catch (e) { say(`That did not work: ${e.message}.`, true); return false; } finally { busy = false; draw(); }
  }
  function button(text, about, f) { const b = el('button', { type: 'button', textContent: text }); b.setAttribute('aria-label', `${text}: ${about}`); b.addEventListener('click', f); return b; }
  function row(r) {
    const short = r.text.length > 60 ? `${r.text.slice(0, 57)}...` : r.text, state = el('p', { className: 'state', textContent: STATE[r.state] || r.state }), does = el('div', { className: 'does' }); state.dataset.state = r.state;
    if (r.undo) does.append(button('Undo', short, () => { if (confirm('Take this off the site again?')) act(() => api('POST', `/${r.id}`), 'It will be taken off again.'); }));
    if (r.withdraw) does.append(button('Withdraw', short, () => act(() => api('DELETE', `/${r.id}`), 'Withdrawn.')));
    if (r.link) does.append(el('a', { href: r.link, target: '_blank', rel: 'noopener', textContent: r.state === 'ask' ? 'Look at it and merge it on GitHub' : 'The change on GitHub' }));
    return el('li', {}, state, el('div', {}, el('p', { textContent: r.undoes ? `Undo: ${r.text}` : r.text }), el('p', { className: 'by', textContent: `${r.by || 'Someone who left'}, ${new Date(r.created).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}` }),
      ...(r.note ? [el('p', { className: 'note', textContent: r.note })] : []), does));
  }
  function draw() {
    clearTimeout(timer); $('ask').querySelector('button').disabled = !data; if (!data) return;
    $('ask').hidden = !data.may || !data.on || !data.covered;
    if (!$('says').textContent && !$('ask').checkVisibility()) say(!data.password ? 'To ask for something, set a password on the home page first. Without one, anyone could ask in your name.' : !data.may ? 'To ask for something, an owner of the lobby has to let you first.' : !data.on ? 'Requests are not switched on yet: see web/README.md.' : 'For now only the person whose Claude subscription this runs on can ask.');
    $('list').replaceChildren(...data.requests.map(row)); $('who').hidden = !data.people;
    $('people').replaceChildren(...(data.people || []).map(p => {
      const box = el('input', { type: 'checkbox', checked: p.allowed && p.password, disabled: p.owner || !p.password });
      box.addEventListener('change', () => act(() => api('PUT', `/${encodeURIComponent(p.id)}`, { allowed: box.checked })));
      return el('li', {}, el('label', {}, box, p.username, el('span', { textContent: !p.password ? 'has no password' : p.owner ? 'owner' : '' })));
    }));
    // Asked again only while something is on its way and somebody is looking.
    if (data.requests.some(r => OPEN.has(r.state))) timer = setTimeout(() => { if (!document.hidden) load(); }, EVERY);
  }
  async function load() {
    if (busy) return; const again = at > 0;
    try { data = await api('GET'); at = Date.now(); if ($('says').classList.contains('error')) say(''); if (again) renew(); } catch (e) { say(`The list could not be read: ${e.message}.`, true); } draw();
  }
  /** On a phone a page can stay open for days, while the site changes. When this script is no longer the site's, the page loads again, and what was being written stays. */
  async function renew() {
    try {
      const r = await fetch('/requests/'); if (!r.ok || r.redirected || (await r.text()).includes(`"${MINE}"`) || busy) return;
      addEventListener('pagehide', () => { try { sessionStorage.setItem(DRAFT, $('text').value); } catch { /* not kept */ } }); location.reload();
    } catch { /* no connection: the next time */ }
  }
  $('ask').addEventListener('submit', async e => { e.preventDefault(); const text = $('text').value; if (await act(() => api('POST', '', { text }), 'Noted. You can close this page; it goes on without you.')) $('text').value = ''; });
  addEventListener('focus', () => { if (Date.now() - at > 10_000) load(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - at > 10_000) load(); });
  try { $('text').value = sessionStorage.getItem(DRAFT) || ''; sessionStorage.removeItem(DRAFT); } catch { /* nothing kept */ }
  load();
})();
