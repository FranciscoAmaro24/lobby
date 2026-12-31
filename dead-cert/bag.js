/* What you have won (prizes.js): keeping it, showing it off after a race, and the bag it is all in while you walk around in 3D. */
(root => {
  'use strict';
  const { Prizes, Horses } = root, KEY = 'dead-cert.prizes.v1', DONE = 'dead-cert.prized'; // DONE: races this device has already given a prize for
  const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
  const read = () => Prizes.load(localStorage.getItem(KEY)), listeners = new Set();
  function write(save) { save.updated = Date.now(); localStorage.setItem(KEY, JSON.stringify(save)); for (const f of listeners) f(save.worn); }
  /** Puts something on, or takes it off if it is on. */
  function wear(id, on = null) { const save = read(), { slot } = Prizes.BY_ID.get(id); if (save.worn[slot] === id && on !== true) delete save.worn[slot]; else if (save.items[id]) save.worn[slot] = id; write(save); }

  /** The prize of a race, for the bets on it, or null. The same race gives the same thing, once. */
  function win(horses, settled) {
    const pays = Prizes.worth(settled); if (!pays) return null;
    const race = horses.map(h => h.name).join('|'); let done = []; try { done = JSON.parse(localStorage.getItem(DONE)) || []; } catch { /* none yet */ }
    if (!Array.isArray(done) || done.includes(race)) return null; localStorage.setItem(DONE, JSON.stringify([...done, race].slice(-20)));
    let seed = 7; for (const c of race) seed = Horses.mix(seed, c.codePointAt(0));
    const save = read(), prize = Prizes.roll(Horses.random(seed), pays, Prizes.owned(save)); if (!prize) return null;
    save.items[prize.id] = 1; if (prize.slot === 'tool' && !save.worn.tool) save.worn.tool = prize.id; write(save); return prize;
  }
  /** Something that is not won with a bet, such as for a level (levelup.js): one thing not owned yet, or null when there is nothing left. The odds are those of a bet at 3 times. */
  function give(seed) {
    const save = read(), prize = Prizes.roll(Horses.random(seed), 3, Prizes.owned(save)); if (!prize) return null;
    save.items[prize.id] = 1; if (prize.slot === 'tool' && !save.worn.tool) save.worn.tool = prize.id; write(save); return prize;
  }
  /** go: called to try it in 3D, or null when already there. */
  function card(prize, go) {
    const rarity = Prizes.RARITY.get(prize.rarity), box = el('div', { className: 'prize' }), wears = prize.slot !== 'thing' && prize.slot !== 'tool', does = el('p');
    box.style.borderColor = rarity.color; const kind = el('span', { textContent: rarity.name }); kind.style.color = rarity.color;
    if (go) does.append(el('button', { type: 'button', textContent: prize.slot === 'thing' ? 'Put it down somewhere' : wears ? 'Put it on and look' : 'Go and try it' }));
    else if (prize.slot !== 'thing') does.append(el('button', { type: 'button', textContent: wears ? 'Put it on' : 'Take it in your hand' }));
    does.firstChild?.addEventListener('click', e => { if (prize.slot !== 'thing') wear(prize.id, true); if (go) go(); else e.target.disabled = true; });
    box.append(el('p', { className: 'small' }, 'A prize in your winnings: ', kind), el('h3', { textContent: prize.name }), el('p', { textContent: prize.text }), does); return box;
  }

  /** The bag, laid open. on: { put(kind), clear(), close() }. */
  function open(box, on) {
    const panel = el('section', { className: 'bag' }); panel.setAttribute('aria-label', 'Your things'); box.append(panel);
    function draw() {
      const save = read(), have = new Set(Prizes.owned(save)), focus = document.activeElement?.dataset?.prize, top = panel.scrollTop, shut = el('button', { type: 'button', textContent: 'Close' }), clear = el('button', { type: 'button', textContent: 'Tidy up what I put down' });
      shut.addEventListener('click', on.close); clear.addEventListener('click', on.clear);
      const groups = Prizes.SLOTS.map(slot => {
        const all = Prizes.ITEMS.filter(x => x.slot === slot.id), mine = [...(slot.id === 'thing' ? Prizes.FREE : []), ...all.filter(x => have.has(x.id))], missing = all.filter(x => !have.has(x.id)).length;
        const items = mine.map(x => {
          const b = el('button', { type: 'button', title: x.text }, el('span', { textContent: x.name })); b.dataset.prize = x.id; b.style.borderLeftColor = Prizes.RARITY.get(x.rarity).color;
          if (slot.id !== 'thing') b.setAttribute('aria-pressed', String(save.worn[slot.id] === x.id)); b.addEventListener('click', () => (slot.id === 'thing' ? on.put(x.id) : wear(x.id))); return b;
        });
        return el('div', {}, el('h4', { textContent: slot.name }), el('div', { className: 'items' }, ...items, ...(missing ? [el('span', { className: 'missing', textContent: `${missing} still to win` })] : [])));
      });
      panel.replaceChildren(el('div', { className: 'top' }, el('h3', { textContent: 'Your things' }), shut), el('p', { textContent: have.size === Prizes.ITEMS.length ? 'You have won everything there is.' : `${have.size} of ${Prizes.ITEMS.length} won. A race with ${Prizes.LEAST} carrots or more on it that ends in a profit gives one more. Longer odds, better things.` }), ...groups, clear);
      if (focus) panel.querySelector(`[data-prize="${focus}"]`)?.focus({ preventScroll: true }); panel.scrollTop = top;
    }
    draw(); listeners.add(draw); return { panel, close() { listeners.delete(draw); panel.remove(); } };
  }
  root.Bag = { win, give, card, open, wear, worn: () => read().worn, tools: () => { const { items } = read(); return Prizes.ITEMS.filter(x => x.slot === 'tool' && items[x.id]).map(x => x.id); }, changed(f) { listeners.add(f); return () => listeners.delete(f); } };
})(window);
