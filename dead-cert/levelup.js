/* Your level on the page: the XP after a race, what a level gives you, the badge in the header, and the Levels page with every
   reward there is. The numbers are in levels.js. Stable is looked up when it is used, as it may be loaded later. */
(root => {
  'use strict';
  const { Levels, Horses, Prizes } = root, KEY = 'dead-cert.levels.v1', DEVICE = 'dead-cert.device';
  const DONE = 'dead-cert.levelled', REMEMBER = 40, INSTEAD = 500; // DONE: races this device has given XP for. INSTEAD: carrots, once every prize is won
  const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
  const read = () => Levels.load(localStorage.getItem(KEY)), owner = () => localStorage.getItem('lobby.owner') || '';
  const write = save => { save.updated = Date.now(); localStorage.setItem(KEY, JSON.stringify(save)); };
  function device() {
    let id = localStorage.getItem(DEVICE); if (!Levels.isDevice(id)) localStorage.setItem(DEVICE, id = crypto.randomUUID());
    return id;
  }
  /** True the first time for each race. Two people may use this browser, and each has their own races. */
  function first(raceKey) {
    const race = `${owner()} ${raceKey}`; let done = null; try { done = JSON.parse(localStorage.getItem(DONE)); } catch { /* none yet */ }
    if (!Array.isArray(done)) done = []; if (done.includes(race)) return false;
    localStorage.setItem(DONE, JSON.stringify([...done, race].slice(-REMEMBER))); return true;
  }
  const packName = kind => root.Stable?.PACKS?.get(kind)?.name;
  function bar({ into, need }, before = null) {
    const fill = el('i'), box = el('span', { className: 'xp-bar' }, fill); box.setAttribute('aria-hidden', 'true'); // the numbers are always next to it
    fill.style.width = `${100 * into / need}%`; if (before !== null) { fill.className = 'grows'; fill.style.setProperty('--before', `${before}%`); }
    return box;
  }

  function create({ page, badge, host }) {
    const count = n => host.count(n), carrots = n => `${count(n)} carrots`, pack = kind => (packName(kind) ? `${packName(kind)} (a pack of horses)` : 'A pack of horses');
    let late = [], shown = null; // late: paid on opening the page, for levels reached elsewhere. shown: the part of the track on the page

    /** Gives what a level gives. Says what was really given: { level, title, carrots, pack, prize }. */
    function pay(level) {
      const { title, ...reward } = Levels.rewardFor(level), got = { level, title };
      const attempt = f => { try { f(); } catch (e) { console.error(e); } }; // one that fails must not take the others, or the page, with it
      if (reward.carrots) attempt(() => { host.earn(`level ${level}`, reward.carrots); got.carrots = reward.carrots; });
      if (reward.pack) attempt(() => { host.grant(`level-${level}`, reward.pack); got.pack = reward.pack; });
      if (reward.prize) attempt(() => {
        // The seed is the same on each of someone's devices, so two that both reach a level apart mostly give the same thing.
        got.prize = root.Bag.give(Horses.mix(level, ...[...owner()].map(c => c.codePointAt(0))));
        if (!got.prize) { host.earn(`level ${level} prize`, INSTEAD); got.carrots = (got.carrots || 0) + INSTEAD; }
      });
      return got;
    }
    /** Claimed first and paid after, one level at a time: a page that stops in between has paid too little, never twice. */
    function claim() {
      const got = [];
      for (const level of Levels.due(read())) { const save = read(); if (save.claimed[level]) continue; save.claimed[level] = 1; write(save); got.push(pay(level)); }
      return got;
    }

    function given({ level, title, carrots: n, pack: kind, prize }) {
      const list = el('ul'); if (n) list.append(el('li', { textContent: carrots(n) })); if (kind) list.append(el('li', { textContent: pack(kind) }));
      if (prize) { const rarity = Prizes.RARITY.get(prize.rarity), word = el('span', { className: 'rarity', textContent: rarity.name }); word.style.color = rarity.color; list.append(el('li', {}, el('b', { textContent: prize.name }), ' ', word, ` ${prize.text}`)); }
      return el('div', { className: 'level-up' }, el('h3', { textContent: `Level ${level}` }), ...(title ? [el('p', { textContent: `New title: ${title}` })] : []), list);
    }
    function toStable(got) {
      const packs = got.filter(g => g.pack).length; if (!packs) return [];
      const b = el('button', { type: 'button', textContent: packs === 1 ? 'Open it in your stable' : `Open all ${packs} in your stable` }); b.addEventListener('click', () => host.goCareer()); return [b];
    }

    function won(settled, raceKey) {
      const xp = Levels.xpFor(settled); if (!xp || !first(raceKey)) return null;
      const id = device(), save = read(), before = Levels.at(Levels.total(save)); Levels.add(save, id, xp); write(save);
      const now = Levels.at(Levels.total(save)), got = claim(); draw(); if (got.length) host.sound?.('bugle');
      return el('section', { className: 'level-won' },
        el('p', {}, el('b', { textContent: `+${count(xp)} XP` }), ` Level ${count(now.level)}, ${count(now.need - now.into)} XP to the next`),
        bar(now, now.level === before.level ? 100 * before.into / before.need : 0), ...got.map(given), ...toStable(got));
    }

    // ---------- the Levels page ----------
    function describe(level) {
      const { carrots: n, pack: kind, prize, title } = Levels.rewardFor(level);
      const list = [n && carrots(n), kind && pack(kind), prize && 'a prize for your things', title && `the title "${title}"`].filter(Boolean).join(', ');
      return list[0].toUpperCase() + list.slice(1);
    }
    function row(level, now, xp) {
      const reached = level <= now.level, next = level === now.level + 1, left = Levels.from(level) - xp;
      const li = el('li', { className: [reached ? 'reached' : next ? 'next' : '', level % 10 ? '' : 'milestone'].filter(Boolean).join(' ') },
        el('b', { className: 'number', textContent: `Level ${count(level)}` }), el('span', { className: 'gives', textContent: describe(level) }), el('span', { className: 'state', textContent: reached ? 'Yours' : next ? `Next, in ${count(left)} XP` : `In ${count(left)} XP` }));
      if (next) li.setAttribute('aria-current', 'step');
      return li;
    }
    function more(id, text, f) {
      const b = el('button', { type: 'button', className: 'more', textContent: text }); b.dataset.more = id;
      b.addEventListener('click', () => { f(); draw(); (page.querySelector(`[data-more="${id}"]`) || page.querySelector('.track-title'))?.focus({ preventScroll: true }); }); return b;
    }
    function draw() {
      const xp = Levels.total(read()), now = Levels.at(xp), left = `${count(now.need - now.into)} XP to level ${count(now.level + 1)}`;
      badge.replaceChildren(el('span', { textContent: `Level ${count(now.level)}` }), bar(now)); badge.title = left;
      // Follows your level, and stays as far open as it was made.
      const base = Levels.track(now.level); shown = shown ? { first: Math.min(shown.first, base.first), last: Math.max(shown.last, base.last) } : base;
      const track = el('ol', { className: 'track' }), title = el('h3', { className: 'track-title', textContent: 'What each level gives', tabIndex: -1 }), focus = page.contains(document.activeElement) ? document.activeElement.dataset.more : null;
      for (let level = shown.first; level <= shown.last; level++) track.append(row(level, now, xp));
      page.replaceChildren(
        el('div', { className: 'level-now' }, el('h2', { textContent: `Level ${count(now.level)}` }), el('p', { className: 'level-title', textContent: Levels.titleAt(now.level) }), bar(now), el('p', { textContent: `${count(now.into)} of ${count(now.need)} XP. ${left}.` })),
        el('p', { className: 'how', textContent: 'Come out of a race with a profit, alone or together, and you get XP: more for a bigger profit and for longer odds.' }),
        ...(late.length ? [el('section', { className: 'level-won' }, el('p', { textContent: 'Paid out when you came in:' }), ...late.map(given), ...toStable(late))] : []),
        title, ...(shown.first > 2 ? [more('back', 'Earlier levels', () => { shown.first = Math.max(2, shown.first - 20); })] : []), track, more('ahead', 'Further ahead', () => { shown.last += 20; }));
      if (focus) page.querySelector(`[data-more="${focus}"]`)?.focus({ preventScroll: true });
    }

    late = claim(); draw();
    root.addEventListener('storage', e => { if (e.key === KEY) draw(); }); // won in another tab
    return { won, draw };
  }
  root.LevelUp = { create };
})(window);
