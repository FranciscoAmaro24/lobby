/* Drinks: count your own, and the leaderboard. #all in the address shows all time. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), { stageOf } = window.Drinks, icons = window.DrinkIcons;
  let data = null, period = 'tonight', editing = false, kind = null, icon = 'beer', pending = 0, queue = Promise.resolve(), at = 0;

  function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }
  const picture = (id, className = '') => el('span', { className, innerHTML: icons.svg(id) }); // our own drawings only
  const number = n => (Math.round(n * 100) / 100).toLocaleString('en');
  const points = n => `${number(n)} ${n === 1 ? 'point' : 'points'}`;
  const tell = text => { $('problem').textContent = text; };
  async function api(method, path = '', body) {
    let r;
    try { r = await fetch(`/api/drinks${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); } catch { throw new Error('the lobby could not be reached'); }
    if (r.status === 401) { location.assign('/login/?next=/drinks/'); throw new Error('you are not signed in'); }
    const answer = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(answer.error || `error ${r.status}`);
    return answer;
  }

  function mine() {
    const me = data.people.find(p => p.mine), had = me[period];
    // A removed kind stays here only while you have some, so you can still take them off.
    const tiles = data.kinds.filter(k => !k.removed || (!editing && had[k.id])).map(k => {
      const li = el('li', {}, picture(k.icon), el('span', { className: 'name', textContent: k.name }), el('span', { className: 'points', textContent: k.removed ? 'No longer offered' : points(k.points) }));
      if (editing) {
        const b = el('button', { type: 'button', className: 'change', textContent: 'Change' });
        b.setAttribute('aria-label', `Change ${k.name}`); b.addEventListener('click', () => edit(k));
        li.append(b);
        return li;
      }
      const button = (text, label, change, disabled) => {
        const b = el('button', { type: 'button', textContent: text, disabled });
        b.dataset.key = `${k.id} ${change}`; b.setAttribute('aria-label', label); b.addEventListener('click', () => step(k, change));
        return b;
      };
      li.append(el('div', { className: 'step' }, button('−', `One fewer: ${k.name}`, -1, !had[k.id]), el('b', { textContent: had[k.id] || 0 }), button('+', `One more: ${k.name}`, 1, k.removed)));
      return li;
    });
    if (editing) { const b = el('button', { type: 'button', textContent: 'New drink' }); b.addEventListener('click', () => edit(null)); tiles.push(el('li', { className: 'new' }, b)); }
    const focused = document.activeElement?.dataset?.key;
    $('mine').replaceChildren(...tiles);
    if (focused) [...$('mine').querySelectorAll('button')].find(b => b.dataset.key === focused)?.focus();
  }
  function leaders() {
    const sum = (had, worth) => data.kinds.reduce((n, k) => n + (had[k.id] || 0) * worth(k), 0);
    const ranked = data.people.map(p => ({ ...p, had: p[period], score: Math.round(sum(p[period], k => k.points) * 100) / 100, drinks: sum(p[period], () => 1), now: Math.round(sum(p.tonight, k => k.points) * 100) / 100 })) // tonight's points: how drunk the face looks
     
      .filter(p => p.drinks).sort((a, b) => b.score - a.score || a.username.localeCompare(b.username));
    $('nobody').hidden = ranked.length > 0;
    $('leaders').hidden = !ranked.length;
    $('leaders').replaceChildren(...ranked.map(p => {
      const rank = 1 + ranked.filter(o => o.score > p.score).length; // the same points, the same place
      const had = el('div', { className: 'had' }, ...data.kinds.filter(k => p.had[k.id]).map(k => { const s = picture(k.icon); s.title = k.name; s.append(el('span', { textContent: `${p.had[k.id]}` })); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${k.name}: ${p.had[k.id]}`); return s; }));
      return el('li', { className: p.mine ? 'me' : '' }, el('span', { textContent: rank }), el('div', { className: 'man', innerHTML: window.Drunk.svg(p.face || { name: p.username }, stageOf(p.now)) }),
        el('div', {}, el('span', { className: 'who', textContent: p.username }), had), el('div', { className: 'score' }, number(p.score), el('small', { textContent: p.score === 1 ? 'point' : 'points' })));
    }));
  }
  function render() {
    for (const a of document.querySelectorAll('#periods a')) if (a.hash === `#${period}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    $('edit').textContent = editing ? 'Done' : 'Edit drinks';
    $('about').textContent = editing ? 'Changes are for everyone. New points also count for drinks people already had.'
      : period === 'tonight' ? 'From noon to noon in Japan, so drinks after midnight count for the same night.' : 'A drink you add counts for tonight. One you take off comes from the last night you had it.';
    if (!data) return;
    mine(); leaders();
  }

  async function load() {
    try { const fresh = await api('GET'); if (pending) return; data = fresh; at = Date.now(); tell(''); render(); } catch (e) { tell(`The drinks could not be read: ${e.message}. Reload to try again.`); }
  }
  /** One change after another. The page follows the server once the last is answered. */
  function send(...change) {
    pending++; tell('');
    const sent = queue.then(() => api(...change));
    queue = sent.then(fresh => { pending--; if (!pending) { data = fresh; at = Date.now(); render(); } }, async e => { pending--; if (!pending) await load(); tell(`That was not saved: ${e.message}.`); });
    return queue;
  }
  function step(k, change) {
    const me = data.people.find(p => p.mine);
    for (const had of [me.all, ...(change === 1 || period === 'tonight' ? [me.tonight] : [])]) had[k.id] = Math.max(0, (had[k.id] || 0) + change); // shown at once
    render();
    send('POST', '', { kind: k.id, change, tonight: period === 'tonight' });
  }

  // ---------- the kinds ----------
  function choose(id) { icon = id; for (const b of $('icons').children) b.setAttribute('aria-pressed', b.dataset.icon === id); }
  $('icons').append(...icons.all.map(i => {
    const b = el('button', { type: 'button', title: i.name, innerHTML: icons.svg(i.id) });
    b.dataset.icon = i.id; b.setAttribute('aria-label', i.name); b.addEventListener('click', () => choose(i.id));
    return b;
  }));
  function edit(k) {
    kind = k;
    $('editor-title').textContent = k ? `Change ${k.name}` : 'New drink';
    $('kind-name').value = k ? k.name : ''; $('kind-points').value = k ? k.points : 1; $('remove').hidden = !k;
    choose(k ? k.icon : 'beer');
    $('editor').showModal();
  }
  $('cancel').addEventListener('click', () => $('editor').close());
  $('editor-form').addEventListener('submit', e => {
    e.preventDefault();
    const body = { name: $('kind-name').value.trim(), icon, points: Number($('kind-points').value) };
    if (!body.name) return $('kind-name').select();
    $('editor').close();
    if (kind) send('PUT', `/${encodeURIComponent(kind.id)}`, body); else send('POST', '/kinds', body);
  });
  $('remove').addEventListener('click', () => {
    if (!confirm(`Remove ${kind.name} for everyone? Drinks people already had still count. Adding a drink with the same name brings it back.`)) return;
    $('editor').close();
    send('DELETE', `/${encodeURIComponent(kind.id)}`);
  });

  $('edit').addEventListener('click', () => { editing = !editing; render(); });
  const go = () => { period = location.hash === '#all' ? 'all' : 'tonight'; render(); };
  window.addEventListener('hashchange', go);
  window.addEventListener('focus', () => { if (!$('editor').open && Date.now() - at > 10_000) load(); });
  window.addEventListener('drinks-changed', load); // rounds.js: a drink someone sent was drunk
  go(); load();
})();
