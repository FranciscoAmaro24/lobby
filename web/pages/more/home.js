/* On the home page, only for people with access: three taps on your name open /more/. Its keeper also gets a switch for each person. */
(function () {
  'use strict';
  const name = document.getElementById('name'), people = document.getElementById('people');
  let taps = [];
  name.style.touchAction = 'manipulation'; // no zoom on a double tap
  name.addEventListener('mousedown', e => { if (e.detail > 1) e.preventDefault(); }); // and no selected text
  name.addEventListener('click', () => {
    taps = [...taps, Date.now()].filter(t => Date.now() - t < 1200);
    if (taps.length >= 3) { taps = []; location.assign('/more/'); }
  });

  let known = null;
  function show() {
    for (const li of people.children) {
      const p = known.get(li.dataset.id);
      if (!p || li.querySelector('[data-extra]')) continue;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'link'; b.dataset.extra = '';
      const label = () => { b.textContent = p.allowed ? 'Remove extra' : 'Give extra'; b.title = p.password || p.allowed ? '' : 'They need a password first'; b.disabled = !p.password && !p.allowed; };
      label();
      b.addEventListener('click', async () => {
        b.disabled = true;
        const about = document.getElementById('link-about');
        try {
          const r = await fetch(`/api/more/${encodeURIComponent(p.id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ allowed: !p.allowed }) });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `error ${r.status}`);
          p.allowed = !p.allowed; about.textContent = ''; about.classList.remove('error');
        } catch (e) { about.textContent = `That was not changed: ${e.message}.`; about.classList.add('error'); }
        label();
      });
      li.append(b);
    }
  }
  fetch('/api/more/people').then(r => r.json()).then(d => {
    if (!d.people) return;
    known = new Map(d.people.map(p => [p.id, p]));
    new MutationObserver(show).observe(people, { childList: true });
    show();
  }).catch(() => {});
})();
