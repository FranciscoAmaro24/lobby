/* The inventory: you on each ride, slowly spinning, to pick one; and everything found so far (found.js).
   Inventory.open({ save, me, progress, onPick(id), onSeen(id), onClose() }) -> { nudge(dir), pick(), close(), tab(name) }.
   Uses two small renderers of its own (the big view, and one that draws every tile in turn), freed on close. */
(root => {
  const T = root.THREE, { el, put } = root.UI;
  const $ = id => document.getElementById(id);

  function stage(width, height) {
    const renderer = new T.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(width, height, false);
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff, 0x4a5a40, 1.7));
    const sun = new T.DirectionalLight(0xffffff, 1.4); sun.position.set(3, 5, 4); scene.add(sun);
    const camera = new T.PerspectiveCamera(32, width / height, 0.1, 50); camera.position.set(0, 1.5, 5.4); camera.lookAt(0, 0.95, 0);
    return { renderer, scene, camera };
  }
  const SHADOW = new T.MeshBasicMaterial({ color: 0x2a2a30 });

  function open({ save, me, progress, onPick = () => {}, onSeen = () => {}, onClose = () => {} }) {
    const Rides = root.Rides, box = $('inventory');
    const isOpen = id => Rides.open(save).includes(id);
    let chosen = Rides.current(save).id, page = 'rides', frame = 0, last = performance.now(), turn = 0;

    // The big view: you, on the chosen ride.
    const big = stage(360, 270);
    const face = root.FaceTexture.faceOf(me?.face, me?.username);
    const you = root.Models.make('person', { face }); big.scene.add(you.group);
    // The tiles: one of you on every ride, drawn in turn by one renderer and copied to each tile.
    const small = stage(96, 96);
    small.camera.position.set(0, 1.7, 6.2); small.camera.lookAt(0, 0.85, 0);
    const people = Rides.RIDES.map(r => { const p = root.Models.make('person', { face }); root.Models.ride(p, r.id); p.group.visible = false; small.scene.add(p.group); return p; });
    root.FaceTexture.make(me?.face, me?.username).then(t => { for (const p of [you, ...people]) { p.front.map = t; p.front.needsUpdate = true; } }).catch(() => {});

    const view = el('div', { class: 'inv-view' }, big.renderer.domElement);
    const name = el('p', { class: 'inv-name' }), rideThis = el('button', { type: 'button', id: 'ride-this', class: 'primary' });
    const tiles = el('div', { id: 'inv-tiles', role: 'listbox', 'aria-label': 'Rides' });
    const tileFor = Rides.RIDES.map((r, i) => {
      const c = el('canvas', { width: 96, height: 96 }), b = el('button', { type: 'button', role: 'option', 'data-ride': r.id }, c, el('span', { class: 'label' }));
      b.onclick = () => choose(i);
      tiles.append(b);
      return { b, ctx: c.getContext('2d'), r };
    });
    const ridesPage = el('div', { class: 'inv-rides' }, view, name, rideThis, tiles);
    const foundPage = el('div', { class: 'inv-found' }), duelsPage = el('div', { class: 'inv-duels' });
    const NAMES = { rides: 'Rides', found: 'Found', duels: 'Duels' };
    const tabs = Object.keys(NAMES).map(t => el('button', { type: 'button', id: `tab-${t}`, onclick: () => tab(t) }, NAMES[t]));
    put(box, el('div', { class: 'inv-head' }, el('h2', {}, 'Inventory'), el('div', { class: 'tabs' }, ...tabs),
      el('button', { type: 'button', id: 'inv-close', onclick: () => close() }, 'Close ', el('kbd', {}, 'Esc'))), ridesPage, foundPage, duelsPage);
    box.hidden = false;

    function show() {
      const ride = Rides.BY_ID.get(chosen), free = isOpen(chosen), next = ride.need - Rides.total(save);
      if (free && !(save.seen || []).includes(chosen)) onSeen(chosen);
      root.Models.ride(you, chosen);
      name.textContent = free ? (ride.id === 'walk' ? 'Walking: your own two feet' : `${ride.name}: ${Math.round((ride.speed / 5) * 10) / 10}× walking`) : `${ride.name}: ${next} more ${next === 1 ? 'enemy' : 'enemies'} to unlock`;
      rideThis.textContent = Rides.current(save).id === chosen ? 'Riding this' : free ? 'Ride this' : 'Locked';
      rideThis.disabled = !free || Rides.current(save).id === chosen;
      for (const t of tileFor) {
        const on = isOpen(t.r.id), fresh = on && !(save.seen || []).includes(t.r.id);
        t.b.setAttribute('aria-selected', String(t.r.id === chosen));
        t.b.classList.toggle('locked', !on);
        put(t.b.querySelector('.label'), t.r.name, fresh ? el('span', { class: 'new' }, 'new') : null, on ? null : el('span', { class: 'more' }, `${t.r.need - Rides.total(save)} more`));
      }
    }
    function choose(i) { chosen = Rides.RIDES[(i + Rides.RIDES.length) % Rides.RIDES.length].id; turn = 0; show(); tileFor[Rides.RIDES.findIndex(r => r.id === chosen)].b.focus({ preventScroll: true }); }
    function showFound() {
      const { kana, words } = root.Found.list(root.Kana, root.KanaWords, progress());
      put(foundPage,
        el('h3', {}, `Kana: ${kana.length} found`),
        kana.length ? el('div', { class: 'kana-grid' }, ...kana.map(k => el('span', { class: `k ${k.state}`, title: `${k.romaji} (${k.state === 'known' ? 'known' : 'met'})` },
          el('span', { lang: 'ja' }, k.text), el('small', {}, k.romaji)))) : el('p', {}, 'None yet: duels, and Kana itself, find them.'),
        el('h3', {}, `Words: ${words.length} found`),
        words.length ? el('ul', { class: 'words' }, ...words.map(w => el('li', {}, el('span', { lang: 'ja' }, w.id), el('span', { class: 'romaji' }, w.romaji),
          el('span', { class: 'meaning' }, `“${w.meaning}”`), el('small', {}, `${w.right} of ${w.said} right`)))) : el('p', {}, 'None yet: the castle\'s knights ask them.'));
    }
    /** The leaderboard of duels between players, from the site. */
    async function showDuels() {
      put(duelsPage, el('p', {}, 'Loading…'));
      let people = null;
      try { const r = await fetch('/api/duels'); if (r.ok) people = (await r.json()).people; } catch { /* offline */ }
      if (page !== 'duels') return;
      if (!Array.isArray(people)) return put(duelsPage, el('p', {}, 'The leaderboard could not be loaded.'));
      if (!people.length) return put(duelsPage, el('p', {}, 'No duels between players yet. Walk into someone in the game to start one.'));
      put(duelsPage, el('table', { class: 'board' },
        el('thead', {}, el('tr', {}, el('th', {}, ''), el('th', {}, 'Player'), el('th', {}, 'Won'), el('th', {}, 'Lost'))),
        el('tbody', {}, ...people.map((p, i) => el('tr', { class: p.username === me?.username ? 'me' : '' },
          el('td', {}, String(i + 1)), el('td', {}, p.username), el('td', {}, String(p.wins)), el('td', {}, String(p.losses)))))));
    }
    function tab(t) {
      page = t;
      tabs.forEach(b => b.setAttribute('aria-pressed', String(b.id === `tab-${t}`)));
      ridesPage.hidden = t !== 'rides'; foundPage.hidden = t !== 'found'; duelsPage.hidden = t !== 'duels';
      if (t === 'found') showFound();
      if (t === 'duels') showDuels();
    }
    function draw(now) {
      const dt = Math.min(0.1, (now - last) / 1000); last = now; turn += dt * 0.6;
      if (page === 'rides') {
        you.group.rotation.y = turn; you.animate(now / 1000, true, { time: now / 1000 }); // in seconds, as the world walks them
        big.scene.overrideMaterial = isOpen(chosen) ? null : SHADOW;
        big.renderer.render(big.scene, big.camera);
        tileFor.forEach((t, i) => {
          const p = people[i]; p.group.visible = true; p.group.rotation.y = now / 1600 + i; p.animate(now / 1000, true, { time: now / 1000 });
          small.scene.overrideMaterial = isOpen(t.r.id) ? null : SHADOW;
          small.renderer.render(small.scene, small.camera);
          t.ctx.clearRect(0, 0, 96, 96); t.ctx.drawImage(small.renderer.domElement, 0, 0);
          p.group.visible = false;
        });
      }
      frame = requestAnimationFrame(draw);
    }
    function pick() { if (isOpen(chosen)) { onPick(chosen); show(); close(); } }
    function close() {
      if (!frame && box.hidden) return;
      cancelAnimationFrame(frame); frame = 0;
      for (const s of [big, small]) { s.renderer.dispose(); s.renderer.forceContextLoss(); }
      box.hidden = true; put(box);
      onClose();
    }
    rideThis.onclick = pick;
    tab('rides'); show();
    frame = requestAnimationFrame(draw);
    tileFor[Rides.RIDES.findIndex(r => r.id === chosen)].b.focus({ preventScroll: true });
    return { nudge: d => choose(Rides.RIDES.findIndex(r => r.id === chosen) + d), pick, close, tab, get chosen() { return chosen; } };
  }
  root.Inventory = { open };
})(window);
