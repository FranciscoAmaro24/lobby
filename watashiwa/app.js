/* Watashiwa: walk a pixel island and duel in Japanese. This joins the parts: the world (world.js), the controls
   (input.js), the duel rules (duel.js) and its screen (ui.js), and the saves: Watashiwa's own (save.js) and Kana's
   progress, which every answer goes into exactly as Kana's Practice would put it. */
(() => {
  const SAVE = 'watashiwa.v1', KANA = 'kana-trainer.v1', $ = id => document.getElementById(id);
  const game = window.Watashiwa = { world: null, met: null, duel: null };
  const say = (text, ms = 3000) => { const m = $('message'); m.textContent = text; m.hidden = !text; clearTimeout(say.t); if (ms) say.t = setTimeout(() => { m.hidden = true; }, ms); };
  let save = WatashiwaSave.load(localStorage.getItem(SAVE));
  Object.defineProperty(game, 'save', { get: () => save });
  const keep = () => { save.updated = Date.now(); try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch { /* full: kept for this visit */ } };
  // Another tab or device may change the save: use theirs when it arrives.
  addEventListener('storage', e => { if (e.key === SAVE) save = WatashiwaSave.load(e.newValue); });
  UI.Sound.on = save.sound;

  // Kana's progress, read again before every change so Kana open in another tab keeps its answers.
  const kana = {
    read() { try { const d = JSON.parse(localStorage.getItem(KANA)); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; } catch { return {}; } },
    write(change) { const d = kana.read(); change(d); try { localStorage.setItem(KANA, JSON.stringify(d)); } catch { say('Your Kana progress is too large to save on this device.'); } },
  };

  let screen = null, paused = false, playing = false;
  const typing = () => document.activeElement?.id === 'answer';

  function startDuel(e) {
    const area = Areas.BY_ID.get(e.area);
    // Without a Japanese voice, an enemy that would say the kana shows its romaji instead.
    const spec = e.mode === 'listen' && !UI.Voice.has() ? { ...e.spec, mode: 'recall' } : e.spec;
    game.world.duel(e);
    const d = game.duel = Duel.create({ K: Kana, W: KanaWords, area, enemy: spec, store: kana });
    screen = UI.duelScreen({ name: e.face || e.kind[0].toUpperCase() + e.kind.slice(1), foeMax: spec.health }, {
      onAnswer: given => { if (!paused) answered(Duel.answer(d, given)); },
      onPlay: () => hear(d),
    });
    screen.health(d.me, d.foe);
    // The first question comes once the camera has turned; until then there is nothing to answer.
    setTimeout(() => { if (game.duel === d) next(d); }, 500);
  }
  // The clock runs only while the question can be answered: not paused, the page seen, and the window in front.
  const held = new Set();
  function clock() {
    const d = game.duel;
    if (!d || d.over || !d.q) return;
    paused || held.size ? Duel.pause(d) : Duel.resume(d);
  }
  const hear = d => { if (d.q) UI.Voice.say(d.q.text); };
  // As in Kana: time runs from when the question shows, and starts again when the kana has been said, if still unanswered.
  function next(d) {
    const q = Duel.ask(d);
    if (!q) return;
    screen.ask(q); Duel.ready(d); clock();
    if (q.mode === 'listen') UI.Voice.say(q.text, () => { if (game.duel === d && d.q === q && !q.done) { Duel.ready(d); clock(); } });
  }
  function answered(r) {
    const d = game.duel;
    if (!r || r.outcome === 'partial') return;
    screen.show(r, d.q);
    if (r.hit) { game.world.hit(r.hit.who === 'me' ? 'me' : 'enemy'); UI.Sound.play(r.hit.who === 'me' ? 'hurt' : 'hit'); }
    screen.health(d.me, d.foe);
    if (r.over) return setTimeout(() => finish(d), 900);
    if (r.outcome === 'right') setTimeout(() => { if (game.duel === d && !d.over) next(d); }, 450);
  }
  function finish(d) {
    if (game.duel !== d) return;
    Duel.end(d);
    screen.close(); screen = null;
    const area = Areas.BY_ID.get(d.area.id);
    if (d.over === 'won') {
      const opened = Areas.open(save), had = Rides.open(save);
      save.beaten[area.id] = (save.beaten[area.id] || 0) + 1; keep();
      game.world.leave(true); UI.Sound.play('won');
      const now = Areas.open(save), added = now.find(id => !opened.includes(id));
      const rides = Rides.open(save).filter(id => !had.includes(id)).map(id => Rides.BY_ID.get(id).name);
      say([added ? `The way to the ${Areas.BY_ID.get(added).name.toLowerCase()} is open.`
        : area.toOpen === Infinity ? `Beaten! ${save.beaten[area.id]} in the ${area.name.toLowerCase()}.` : `Beaten! ${Math.min(save.beaten[area.id], area.toOpen)} of ${area.toOpen} in the ${area.name.toLowerCase()}.`,
      rides.length ? `New: ${rides.join(' and ')}. Pick it in the pause menu (Esc).` : ''].filter(Boolean).join(' '), rides.length ? 5000 : 3000);
    } else {
      game.world.respawn(); UI.Sound.play('lost');
      say('You were beaten, and wake in the village.');
    }
  }

  function pause(on) {
    paused = on; $('pause').hidden = !on; document.body.classList.toggle('paused', on);
    clock();
    if (on) {
      const open = Areas.open(save);
      $('progress').textContent = Areas.AREAS.map(a => `${a.name}: ${open.includes(a.id) ? `${save.beaten[a.id] || 0} beaten` : 'closed'}`).join(' · ');
      $('sound').textContent = `Sounds: ${save.sound ? 'on' : 'off'}`;
      showRides();
      $('resume').focus();
    } else if (screen?.typing()) $('answer').focus();
  }
  // The rides: the open ones can be picked; a locked one says how many more enemies it needs.
  function showRides() {
    const open = Rides.open(save), now = Rides.current(save).id, total = Rides.total(save);
    $('rides').replaceChildren(...Rides.RIDES.map(r => {
      const b = UI.el('button', { type: 'button', 'data-ride': r.id, 'aria-pressed': String(r.id === now) },
        open.includes(r.id) ? r.name : `${r.name} · ${r.need - total} more`);
      b.disabled = !open.includes(r.id);
      b.onclick = () => { save.ride = r.id; keep(); game.world.setRide(r.id); showRides(); };
      return b;
    }));
  }
  $('resume').onclick = () => pause(false);
  $('sound').onclick = () => { save.sound = UI.Sound.on = !save.sound; keep(); $('sound').textContent = `Sounds: ${save.sound ? 'on' : 'off'}`; };
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && playing) { if (!typing()) { e.preventDefault(); pause(!paused); } return; }
    if (paused || !game.duel || game.duel.over || typing() || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const q = game.duel.q;
    if (q?.items && /^[1-4]$/.test(e.key)) { e.preventDefault(); answered(Duel.answer(game.duel, Number(e.key) - 1)); }
    else if (q?.mode === 'listen' && e.key === ' ') { e.preventDefault(); hear(game.duel); }
  });
  // A hidden page, or another window in front, stops the question's clock until it is back.
  document.addEventListener('visibilitychange', () => { document.visibilityState === 'hidden' ? held.add('hidden') : held.delete('hidden'); clock(); });
  addEventListener('blur', () => { held.add('blur'); clock(); });
  addEventListener('focus', () => { held.delete('blur'); clock(); });

  async function start() {
    let people = [];
    try { const r = await fetch('/api/larp'); if (r.ok) people = (await r.json()).people || []; } catch { /* offline: faces from names */ }
    const me = people.find(p => p.me) || { username: 'you', face: null };
    const input = Input.attach(document.body, { typing });
    try {
      game.world = World.create($('world'), {
        me, people, save, open: () => Areas.open(save), calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
        onMeet: e => { game.met = e.id; startDuel(e); },
        onBlocked: id => say(`The ${Areas.BY_ID.get(id).name.toLowerCase()} opens once enough are beaten before it.`),
      });
      game.world.setRide(Rides.current(save).id);
    } catch {
      $('title').hidden = true;
      say('Watashiwa needs a browser that can draw 3D (WebGL), and it is turned off or missing here.', 0);
      return;
    }
    $('play').onclick = () => { $('title').hidden = true; playing = true; };
    $('play').focus();
    let last = performance.now(), savedAt = 0;
    const loop = now => {
      const dt = (now - last) / 1000; last = now;
      const c = input.read();
      game.world.step(paused ? 0 : dt, playing && !paused ? c : null);
      const d = game.duel;
      if (d && !d.over && !paused && screen) {
        if (c.choose !== null && d.q?.items) answered(Duel.answer(d, c.choose));
        const q = d.q, limit = q && !q.done && !q.fresh && !q.retyping && q.seconds ? q.seconds * 1000 : null;
        screen.time(limit ? 1 - Duel.elapsed(d) / limit : null);
        if (limit && Duel.elapsed(d) >= limit) answered(Duel.timeout(d));
      }
      if (now - savedAt > 5000) { savedAt = now; const p = game.world.position(); if (game.world.state === 'walk' && (save.at?.x !== p.x || save.at?.z !== p.z)) { save.at = p; keep(); } }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  start();
})();
