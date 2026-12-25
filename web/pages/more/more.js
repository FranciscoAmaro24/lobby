/* The counter: hours and days since a moment that everyone with access can change, in beers. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), { draw, beer, stageOf } = window.Drinks;
  const HOUR = 3_600_000, DAY = 24 * HOUR, MOST = 1000; // beers drawn one by one
  const some = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
  const length = ms => { const h = Math.floor(ms / HOUR); return `${some(Math.floor(h / 24), 'day')} and ${some(h % 24, 'hour')}`; };
  let data = null, mode = 'hour', shown = '', at = 0;
  try { if (localStorage.getItem('lobby.view') === 'day') mode = 'day'; } catch { /* not kept */ }

  async function api(body) {
    let r;
    try { r = await fetch('/api/more', body && { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('the lobby could not be reached'); }
    if (r.status === 401 || r.status === 404) { location.replace('/'); throw new Error('this page has moved'); }
    const answer = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(answer.error || `error ${r.status}`);
    return answer;
  }

  function render() {
    if (!data) return;
    $('title').textContent = data.title || 'Counter';
    $('edit').hidden = false;
    $('counter').hidden = data.start === null;
    if (data.start === null) { $('since').textContent = 'Nothing is being counted yet. Choose Edit to set a start.'; return; }
    const ms = Date.now() - data.start, past = Math.max(0, ms);
    $('since').textContent = `${ms < 0 ? 'Starts' : 'Since'} ${new Date(data.start).toLocaleString([], { dateStyle: 'long', timeStyle: 'short' })}`;
    $('time').textContent = ms < 0 ? `${length(-ms)} to go` : length(ms);
    for (const b of document.querySelectorAll('#modes button')) b.setAttribute('aria-pressed', b.dataset.mode === mode);
    // By the hour only whole beers count. By the day the last one fills up, in fiftieths.
    const full = Math.floor(past / (mode === 'hour' ? HOUR : DAY)), part = mode === 'day' ? Math.floor(past % DAY / DAY * 50) / 50 : 0;
    const now = `${mode} ${full} ${part} ${stageOf(mode === 'day' ? past / DAY : full)}`;
    if (now === shown) return;
    shown = now;
    $('person').innerHTML = draw(stageOf(mode === 'day' ? past / DAY : full));
    const total = mode === 'day' ? `${some(full, 'beer')}, and the next is ${Math.round(part * 100)}% full` : some(full, 'beer');
    $('total').textContent = total;
    const count = Math.min(full, MOST), image = src => Object.assign(document.createElement('img'), { src, alt: '' }), whole = beer(1);
    $('beers').className = count > 60 ? 'lots' : count > 12 ? 'many' : '';
    $('beers').setAttribute('aria-label', total);
    $('beers').replaceChildren(...Array.from({ length: count }, () => image(whole)), ...(mode === 'day' && count === full ? [image(beer(part))] : []));
    $('rest').textContent = full > MOST ? `and ${some(full - MOST, 'more beer')}` : '';
  }
  async function load() {
    try { data = await api(); at = Date.now(); $('problem').textContent = ''; render(); } catch (e) { $('problem').textContent = `The counter could not be read: ${e.message}. Reload to try again.`; }
  }
  for (const b of document.querySelectorAll('#modes button')) b.addEventListener('click', () => {
    mode = b.dataset.mode;
    try { localStorage.setItem('lobby.view', mode); } catch { /* not kept */ }
    render();
  });

  // The field shows this device's own time.
  const local = ms => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  let before = '';
  $('edit').addEventListener('click', () => {
    $('new-title').value = data.title; $('new-start').value = before = local(data.start ?? Date.now());
    $('editor').showModal();
  });
  $('now').addEventListener('click', () => { $('new-start').value = local(Date.now()); });
  $('cancel').addEventListener('click', () => $('editor').close());
  $('editor-form').addEventListener('submit', async e => {
    e.preventDefault();
    const value = $('new-start').value, start = data.start !== null && value === before ? data.start : new Date(value).getTime();
    $('editor').close();
    try { data = await api({ title: $('new-title').value.trim(), start }); $('problem').textContent = ''; render(); } catch (err) { $('problem').textContent = `That was not saved: ${err.message}.`; }
  });

  // Esc leaves, and Back does not return here.
  let closed = 0;
  $('editor').addEventListener('close', () => { closed = Date.now(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('editor').open && Date.now() - closed > 300) location.replace('/'); });
  setInterval(render, 1000);
  window.addEventListener('focus', () => { if (!$('editor').open && Date.now() - at > 10_000) load(); });
  load();
})();
