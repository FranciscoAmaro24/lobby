/* The leaderboards, one per app. #app-id in the address chooses the app. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  function el(tag, props = {}, ...kids) {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  }
  const percent = v => `${Math.floor(v * 100 + 1e-9)}%`; // 100% only when it is all done
  let data = null;

  function render() {
    const app = data.apps.find(a => a.id === location.hash.slice(1)) || data.apps[0], done = p => p.done[app.id];
    const people = [...data.people].sort((a, b) => done(b) - done(a) || a.username.localeCompare(b.username));
    $('app').textContent = app.name;
    $('about').textContent = `${app.name}: ${app.what}. Out of ${app.of}.`;
    $('apps-nav').hidden = data.apps.length < 2;
    $('apps-nav').replaceChildren(...data.apps.map(a => {
      const link = el('a', { href: `#${a.id}`, textContent: a.name });
      if (a === app) link.setAttribute('aria-current', 'page');
      return link;
    }));
    $('board').tBodies[0].replaceChildren(...people.map(p => {
      const face = window.Face.sanitize(p.face || { name: p.username }), fill = el('i');
      const img = el('img', { alt: '', width: 44, height: 44, src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(window.Face.toSVG(window.Face.draw(face)))}` });
      fill.style.width = `${100 * done(p) / app.of}%`;
      return el('tr', { className: p.me ? 'me' : '' },
        // Equal scores share a place.
        el('td', { textContent: String(1 + people.filter(o => done(o) > done(p)).length) }),
        el('th', { scope: 'row' }, el('div', { className: 'who' }, img, el('span', { textContent: (face.name || p.username) + (p.me ? ' (you)' : '') }))),
        el('td', {}, el('span', { textContent: `${percent(done(p) / app.of)} ` }), el('small', { className: 'soft', textContent: `${done(p)} of ${app.of}` }), el('div', { className: 'meter' }, fill)));
    }));
    $('board').hidden = false;
  }
  async function load() {
    const r = await fetch('/api/larp');
    if (r.status === 401) return location.assign('/login/?next=/larp/');
    const got = await r.json();
    if (!r.ok) throw new Error(got.error || `error ${r.status}`);
    data = got;
    $('status').textContent = '';
    render();
  }
  const refresh = () => load().catch(e => { $('status').textContent = `The leaderboard could not be read (${e.message}). Reload to try again.`; });
  window.addEventListener('hashchange', () => data && render());
  let at = Date.now();
  window.addEventListener('focus', () => { if (Date.now() - at > 30_000) { at = Date.now(); refresh(); } });
  refresh();
})();
