/* Watashiwa: walk a pixel island and duel in Japanese. This joins the parts: the world (world.js), the controls
   (input.js), the duel rules (duel.js) and its screen (ui.js), and the saves: Watashiwa's own (save.js) and Kana's
   progress, which every answer goes into exactly as Kana's Practice would put it. */
(() => {
  const SAVE = 'watashiwa.v1', KANA = 'kana-trainer.v1', $ = id => document.getElementById(id);
  const game = window.Watashiwa = { world: null, met: null, duel: null, pvp: null };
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

  // The view locked to the mouse, if so set: only while walking about, so a duel and the menu have the pointer. The browser
  // takes Escape to unlock it, so losing the lock while walking is a pause.
  // A phone has no mouse to lock to, though the setting may have come to it from a computer.
  const lockable = () => save.mouse && !matchMedia('(pointer: coarse)').matches && playing && !paused && !game.inventory && !game.summary && !game.pvp && game.world?.state === 'walk';
  let lostAt = -Infinity, letGo = false; // letGo: the page itself gave the lock up, so its end is no pause
  const lock = () => { if (lockable() && !document.pointerLockElement) $('world').requestPointerLock?.()?.catch?.(() => { /* pointerlockerror says it */ }); };
  const unlock = () => { if (document.pointerLockElement) { letGo = true; document.exitPointerLock(); } };
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) { if (!lockable()) unlock(); return; }
    const own = letGo; letGo = false;
    if (!lockable()) return;
    if (own) lock(); // the inventory was closed again before the lock had ended
    else { lostAt = performance.now(); pause(true); }
  });
  // After Escape browsers refuse the lock until the next click, so while it is wanted and missing a hint says to click the
  // island, which asks again.
  const hint = () => { $('relock').hidden = !(lockable() && !document.pointerLockElement); };
  document.addEventListener('pointerlockerror', hint);
  document.addEventListener('pointerlockchange', hint);
  setInterval(hint, 250);
  $('world').addEventListener('click', lock);
  $('relock').addEventListener('click', () => { $('relock').blur(); lock(); }); // blur: Space is to jump, not to press it

  function startDuel(e) {
    unlock();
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
    // Long enough to read the answer and, for a word, its meaning.
    if (r.outcome === 'right') setTimeout(() => { if (game.duel === d && !d.over) next(d); }, 1200);
  }
  function finish(d) {
    if (game.duel !== d) return;
    Duel.end(d);
    const area = Areas.BY_ID.get(d.area.id);
    UI.Sound.play(d.over === 'won' ? 'won' : 'lost');
    let after, drop = null;
    if (d.over === 'won') {
      const opened = Areas.open(save), had = Rides.open(save);
      save.beaten[area.id] = (save.beaten[area.id] || 0) + 1;
      const have = Loot.owned(save), item = Loot.roll(Math.random, { area: area.id, boss: !!d.enemy.boss, have });
      if (item) {
        const rarity = Loot.RARITY.get(item.rarity);
        save.items[item.id] = 1;
        drop = UI.el('p', { class: `drop ${item.rarity}` }, 'Dropped: ', UI.el('b', {}, item.name), ` ${rarity.name.toLowerCase()} ${Loot.SLOTS.find(s => s.id === item.slot).name.toLowerCase()}`,
          UI.el('small', {}, 'New: wear it from the inventory (I)'));
      } else if (!Loot.left(area.id, have).length) {
        drop = UI.el('p', { class: 'drop' }, `You have everything there is to find in the ${area.name.toLowerCase()}.`, UI.el('small', {}, have.length < Loot.ITEMS.length ? 'Other areas have more' : 'And everywhere else'));
      }
      keep();
      const now = Areas.open(save), added = now.find(id => !opened.includes(id));
      const rides = Rides.open(save).filter(id => !had.includes(id)).map(id => Rides.BY_ID.get(id).name);
      const text = [added ? `The way to the ${Areas.BY_ID.get(added).name.toLowerCase()} is open.`
        : area.toOpen === Infinity ? `Beaten! ${save.beaten[area.id]} in the ${area.name.toLowerCase()}.` : `Beaten! ${Math.min(save.beaten[area.id], area.toOpen)} of ${area.toOpen} in the ${area.name.toLowerCase()}.`,
      rides.length ? `New: ${rides.join(' and ')}. See it in the inventory (I).` : ''].filter(Boolean).join(' ');
      after = () => { game.world.leave(true); say(text, rides.length ? 5000 : 3000); };
    } else after = () => { game.world.respawn(); say('You were beaten, and wake in the village.'); };
    // The fight stays on screen as a summary until Continue; the world waits too, so nobody else is met meanwhile.
    game.summary = screen.summary(d.asked, d.over, () => { game.summary = null; screen.close(); screen = null; after(); lock(); }, undefined, drop);
  }

  // Fights with other players (live.js): a race the site judges, on the duel screen. Only when free: walking, nothing open.
  const freeToFight = () => playing && !paused && !game.inventory && !game.summary && !(game.duel && !game.duel.over) && !game.pvp && game.world.state === 'walk';
  const fights = {
    fight(f) {
      if (!freeToFight() || !game.world.versus(f.tab)) return game.live?.decline(); // met an enemy at the same moment: off
      unlock();
      game.pvp = { against: f.against, q: null, asked: [] };
      screen = UI.duelScreen({ name: f.against, foeMax: 100 }, { onAnswer: i => pvpAnswer(i), onPlay: () => {} });
      screen.health(100, 100); screen.time(null); $('answer').hidden = true; // every question here is a choice
      screen.note(f.first ? 'You have met fewer kana, so you see each question first.' : `${f.against} has met fewer kana, and sees each question first.`);
    },
    ask(q) {
      const p = game.pvp;
      if (!p) return;
      p.q = { ...q, mode: 'pick', items: q.options, at: performance.now(), chose: null, done: false };
      p.asked.push({ n: q.n, text: q.text, romaji: '', meaning: null, missed: false });
      screen.ask(p.q);
    },
    out(o) {
      const q = game.pvp?.q;
      if (!q || q.n !== o.n) return;
      screen.mark(q.chose, 'wrong'); screen.note('Wrong: you are out of this one.', 'wrong');
      Duel.practice(Kana, kana, q.key, null);
    },
    result(r) {
      const p = game.pvp;
      if (!p) return;
      const me = game.me.username, q = p.q, mine = r.by === me;
      let entry = p.asked.find(a => a.n === r.n);
      if (!entry) p.asked.push(entry = { n: r.n, text: r.text, meaning: null }); // over before it reached you
      entry.romaji = r.answer; entry.missed = !mine;
      if (q && q.n === r.n) {
        q.done = true; screen.time(null);
        screen.mark(q.options.indexOf(r.answer), 'answer');
        if (mine) { screen.note(`Hit! −25`, 'right'); Duel.practice(Kana, kana, q.key, Math.round(q.ms)); }
        else screen.note(r.by ? `${r.by} got it first: ${r.answer}.` : `Nobody got it: ${r.answer}.`, r.by ? 'wrong' : '');
      }
      if (r.by) { game.world.hit(mine ? 'enemy' : 'me'); UI.Sound.play(mine ? 'hit' : 'hurt'); }
      screen.health(r.health[me] ?? 100, r.health[p.against] ?? 100);
    },
    over(o) {
      const p = game.pvp;
      if (!p || p.over) return;
      p.over = true;
      const won = o.winner === game.me.username;
      const title = { quiet: 'Nobody answered: the duel is off.', lost: 'The connection was lost: the duel is off.', busy: `${p.against} was busy: the duel is off.` }[o.why]
        || (o.why === 'left' ? (won ? `${p.against} left: you win.` : 'You left.') : won ? `You beat ${p.against}!` : `${p.against} beat you.`);
      if (o.winner) UI.Sound.play(won ? 'won' : 'lost');
      game.summary = screen.summary(p.asked.filter(a => a.romaji), won ? 'won' : 'lost', () => {
        game.summary = null; screen.close(); screen = null; game.pvp = null; game.world.apart(); lock();
      }, title);
    },
  };
  function pvpAnswer(i) {
    const q = game.pvp?.q;
    if (!q || q.done || q.chose !== null || paused || !q.options[i]) return;
    q.chose = i; q.ms = performance.now() - q.at;
    game.live?.answer(q.n, q.options[i]);
  }

  function pause(on) {
    paused = on; $('pause').hidden = !on; document.body.classList.toggle('paused', on);
    clock();
    if (on) {
      unlock();
      const open = Areas.open(save);
      $('progress').textContent = Areas.AREAS.map(a => `${a.name}: ${open.includes(a.id) ? `${save.beaten[a.id] || 0} beaten` : 'closed'}`).join(' · ');
      $('sound').textContent = `Sounds: ${save.sound ? 'on' : 'off'}`;
      showMouse();
      $('resume').focus();
    } else if (screen?.typing()) $('answer').focus();
    else lock();
  }
  // The inventory: rides to pick, things to wear, and everything found. The game stands still while it is open.
  function inventory() {
    if (game.inventory || !playing || (game.duel && !game.duel.over) || game.summary || game.pvp) return;
    if (paused) pause(false);
    unlock(); held.add('inventory'); clock();
    game.inventory = Inventory.open({
      save, me: game.me, progress: () => kana.read(),
      onPick: id => { save.ride = id; keep(); game.world.setRide(id); },
      onWear: worn => { save.worn = worn; keep(); game.world.wear(worn); game.live?.dressed(); },
      onSeen: id => { save.seen = [...new Set([...(save.seen || []), id])]; keep(); },
      // Focus goes back to the island, not to the Inventory button, where Space would open it again instead of jumping.
      onClose: () => { game.inventory = null; held.delete('inventory'); clock(); document.activeElement?.blur(); lock(); hint(); },
    });
  }
  const showMouse = () => { $('mouse').textContent = `Lock view to mouse: ${save.mouse ? 'on' : 'off'}`; };
  $('inv-button').onclick = () => inventory();
  $('pause-inv').onclick = () => inventory();
  $('resume').onclick = () => pause(false);
  $('mouse').onclick = () => { save.mouse = !save.mouse; keep(); showMouse(); };
  $('sound').onclick = () => { save.sound = UI.Sound.on = !save.sound; keep(); $('sound').textContent = `Sounds: ${save.sound ? 'on' : 'off'}`; };
  addEventListener('keydown', e => {
    if (game.inventory) {
      const inv = game.inventory;
      if (e.key === 'Escape' || e.code === 'KeyI' || e.key === 'Tab') { e.preventDefault(); inv.close(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); inv.nudge(e.key === 'ArrowLeft' ? -1 : 1); }
      else if (e.key === 'Enter' && e.target?.tagName !== 'BUTTON') { e.preventDefault(); inv.pick(); }
      return;
    }
    if ((e.code === 'KeyI' || e.key === 'Tab') && playing && !typing() && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); inventory(); return; }
    if (game.summary && !paused && (e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); game.summary(); return; }
    if (e.key === 'Escape' && playing) {
      if (performance.now() - lostAt < 300) return; // this Escape unlocked the mouse, which has paused already
      if (!typing()) { e.preventDefault(); pause(!paused); }
      return;
    }
    if (game.pvp?.q && !paused && !e.repeat && /^[1-4]$/.test(e.key)) { e.preventDefault(); pvpAnswer(Number(e.key) - 1); return; }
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
    const me = game.me = people.find(p => p.me) || { username: 'you', face: null };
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
    $('play').onclick = () => {
      $('title').hidden = true; playing = true; lock(); for (const id of ['inv-button', 'jump-button', 'pause-button']) $(id).hidden = false;
      if (people.length && !game.live) game.live = Live.connect({ world: game.world, free: freeToFight, on: fights }); // signed in: the others
    };
    $('jump-button').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); input.jump(); });
    $('pause-button').onclick = () => pause(!paused);
    $('play').focus();
    let last = performance.now(), savedAt = 0;
    const loop = now => {
      const dt = (now - last) / 1000; last = now;
      const c = input.read();
      game.world.step(paused ? 0 : dt, playing && !paused && !game.inventory ? c : null);
      // The controller in the inventory: the stick moves along the rides, the bottom button picks.
      if (game.inventory) {
        const x = c.move.x, was = loop.x || 0; loop.x = x;
        if (Math.abs(x) > 0.6 && Math.abs(was) <= 0.6) game.inventory.nudge(Math.sign(x));
        if (c.choose === 0) game.inventory.pick();
      }
      const p = game.pvp;
      if (p && !paused && screen) {
        if (c.choose !== null) game.summary ? game.summary() : pvpAnswer(c.choose);
        screen.time(p.q && !p.q.done ? 1 - (now - p.q.at) / (p.q.seconds * 1000) : null);
      }
      const d = game.duel;
      if (d && !d.over && !paused && screen) {
        if (c.choose !== null && d.q?.items) answered(Duel.answer(d, c.choose));
        else if (c.choose !== null && game.summary) game.summary();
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
