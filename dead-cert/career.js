/* Your stable's page: the next race, the horses, the packs. What may happen is in stable.js; this draws it and keeps the save.
   All text goes in through textContent, never innerHTML. */
(root => {
  'use strict';
  const { Stable, Prizes, Horses } = root, KEY = 'dead-cert.career.v1', NS = 'http://www.w3.org/2000/svg';
  const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children.filter(c => c !== null && c !== undefined && c !== false)); return e; };
  const svg = (box, ...shapes) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', box); s.setAttribute('aria-hidden', 'true'); for (const [tag, at, text] of shapes) { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text) e.textContent = text; s.append(e); } return s; };
  const P = (d, fill, line, width = 3) => ['path', { d, fill: fill || 'none', ...(line ? { stroke: line, 'stroke-width': width, 'stroke-linejoin': 'round' } : {}) }], INK = '#17171c';
  const SHOE = 'M38 30c-14 26-10 58 14 58s28-32 14-58l-9 4c9 20 7 42-5 42s-14-22-5-42z';

  // ---------- pictures ----------
  const PARCELS = {
    starter: () => [P('M12 26h96v20H12z', '#5b3f22', INK), P('M54 44c-2-16 0-28 0-42h13c0 14-2 26 0 42z', '#7a4526', INK), P('M53 0h15v9H52z', INK), P('M12 44h96v64H12z', '#b98a55', INK), P('M12 44 2 26h50l8 18zM108 44l10-18H68l-8 18z', '#d3a56d', INK), P('M52 44h16v64H52z', '#e6cfa3'), P('M22 62a5 5 0 1 0 .1 0M38 62a5 5 0 1 0 .1 0M82 62a5 5 0 1 0 .1 0M98 62a5 5 0 1 0 .1 0', INK)],
    paper: () => [P('M22 18l8-7 8 7 8-7 8 7 8-7 8 7 8-7 8 7 8-7 6 7v98H16V18z', '#c9a56b', INK), P('M16 30h84', '', INK, 2), P('M28 46h60v52H28z', '#fbfbf8', INK, 2), P('M48 54c-9 15-6 34 10 34s19-19 10-34l-6 3c6 11 5 23-4 23s-10-12-4-23z', '#b3202a')],
    nosebag: () => [P('M24 46C22 12 38 4 60 4s38 8 36 42', '', '#6d4a22', 7), P('M22 44h76c10 20 12 40 4 54-10 18-74 18-84 0-8-14-6-34 4-54z', '#4d7a8c', INK), P('M22 44h76l5 14H17z', '#355a69', INK), P('M40 78h40v18H40z', '#c96a0a', INK, 2), P('M44 82l4 0M72 92l4 0', '', '#fbfbf8', 2), P('M30 44c4-12 10-4 14-10 6-6 8 4 14-2 8-6 10 4 16 2 8-2 10 4 14 10z', '#e6c36a', INK, 2)],
    horsebox: () => [P('M8 30 20 14h78l10 16v58H8z', '#b3202a', INK), P('M8 30h100v10H8z', '#fbfbf8', INK, 2), P('M22 48h36v24H22z', INK), P('M30 72c0-12 4-20 12-21l3-5 3 7 9 9-3 5-9-2v7z', '#a8683a'), P('M68 48h30v40H68z', '#7d141c', INK), P('M108 82h12', '', INK, 5), P('M34 82a13 13 0 1 0 .1 0M62 82a13 13 0 1 0 .1 0', '#3a3a42', INK), P('M34 91a4 4 0 1 0 .1 0M62 91a4 4 0 1 0 .1 0', '#fbfbf8')],
    velvet: () => [P('M12 58h96v46H12z', '#5a1030', INK), P('M12 58 24 22h72l12 36z', '#8f1d4d', INK), P('M26 54l8-26h52l8 26z', '#e8d6df'), P('M50 30c-7 11-5 20 10 20s17-9 10-20l-6 2c4 8 2 12-4 12s-8-4-4-12z', '#d99a1c', INK, 2), P('M52 70h16v18H52z', '#d99a1c', INK, 2), P('M59 76h2v7h-2z', INK), P('M12 66h40M68 66h40', '', '#d99a1c', 2)],
  };
  const parcel = kind => { const s = svg('0 0 120 118', ...(PARCELS[kind] || PARCELS.paper)()); s.setAttribute('class', 'career-parcel-picture'); return s; };
  function rosette() {
    const ring = (n, r, d) => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * i / n, q = i % 2 ? d : r; return `${(50 + Math.cos(a) * q).toFixed(1)} ${(50 + Math.sin(a) * q).toFixed(1)}`; }).join('L');
    const s = svg('0 0 100 100', P(`M${ring(16, 49, 38)}z`, '#b3202a', INK, 2), P(`M${ring(16, 34, 28)}z`, '#fbfbf8', INK, 2), P(`M${ring(5, 22, 9)}z`, '#e07b12')); s.setAttribute('class', 'career-rosette'); return s;
  }
  const carrot = () => svg('0 0 30 56', P('M4 16h22L15 54z', '#ee7a1d', INK, 1.5), P('M15 16 7 2M15 16V0M15 16l8-14', '', '#5fbf58', 4));

  const rarityOf = c => Prizes.RARITY.get(c.rarity) || Prizes.RARITIES[0], quirkOf = c => Horses.QUIRK.get(c.quirk) || Horses.QUIRKS[0];
  const studAt = c => Stable.STUDS.findIndex(s => s.id === c.stud), studOf = c => Stable.STUD.get(c.stud)?.name || '';
  const kindOf = id => Stable.PACKS.get(id);
  /** The horse alone, its stud's initial on the cloth. */
  function picture(c) {
    const canvas = el('canvas', { width: 276, height: 240 }); canvas.setAttribute('aria-hidden', 'true');
    root.Scene.portrait(canvas, { name: c.name, coat: c.coat, quirk: c.quirk, cloth: { back: '#fbfbf8', ink: INK }, number: studOf(c).replace(/^The /, '')[0] || '' }); return canvas;
  }
  const stats = c => el('dl', { className: 'career-stats' }, ...[['Speed', c.speed], ['Footing', c.footing], ['Heart', c.heart]].map(([name, v]) => el('div', {}, el('dt', { textContent: name }), el('dd', { textContent: Math.round(v) }))));
  const numbers = c => `Speed ${Math.round(c.speed)}, footing ${Math.round(c.footing)}, heart ${Math.round(c.heart)}`;
  /** A horse as a lot in the catalogue. small: three fit next to each other on a phone. out: why it cannot run. */
  function card(c, { small = false, out = '', fresh = false } = {}) {
    const q = quirkOf(c), r = rarityOf(c), box = el('div', { className: `career-card${small ? ' small' : ''}${fresh ? ' career-new' : ''}` }); box.dataset.rarity = r.id; box.dataset.silk = studAt(c);
    const rating = el('span', { className: 'career-rating', textContent: Stable.rating(c) }); rating.setAttribute('aria-label', `Rating ${Stable.rating(c)}`); rating.setAttribute('role', 'img');
    box.append(el('div', { className: 'career-silk' }, rating, r.id === 'legendary' ? rosette() : null, picture(c), el('span', { className: 'career-rarity' }, out ? el('span', { className: 'career-out', textContent: out }) : null, r.name)),
      el('div', { className: 'career-print' }, el(small ? 'b' : 'h3', { className: 'career-name', textContent: c.name }), el('p', { className: 'career-stud', textContent: studOf(c) }),
        small ? null : el('p', {}, el('b', { textContent: `${q.label}. ` }), c.text || q.text), small ? null : stats(c)));
    return box;
  }

  function create(box, host) {
    const read = () => Stable.load(localStorage.getItem(KEY), host.seed);
    function write(save) { save.updated = Date.now(); localStorage.setItem(KEY, JSON.stringify(save)); }
    const carrots = n => `${host.count(n)} ${n === 1 ? 'carrot' : 'carrots'}`, share = p => `${(p * 100).toFixed(p * 100 % 1 > 0.04 ? 1 : 0)}%`;
    let view = 'race', slot = -1, form = false, rarity = 'all', selling = null, armed = 0, bought = -1e4, note = null, stage = null, drawn = '', going = null;
    const says = el('p', { className: 'career-says' }); says.setAttribute('role', 'status'); const body = el('div'); box.replaceChildren(says, body);

    /** A button that is still the same one after the page is drawn again: key says which. */
    function button(key, text, f, props = {}) { const b = el('button', { type: 'button', ...props }, ...[].concat(text)); b.dataset.key = key; b.addEventListener('click', f); return b; }
    /** Draws the page again if anything on it has changed, with the focus and the scrolling where they were. focus: the key to go to instead. */
    function draw(focus = null) {
      if (stage) return; // a pack is being opened, and that is drawn step by step
      const now = JSON.stringify([localStorage.getItem(KEY), host.carrots(), host.canRace(), view, slot, form, rarity, selling, note, going]); if (now === drawn && !focus) return; drawn = now;
      const at = box.contains(document.activeElement) ? document.activeElement.dataset.key : null, y = scrollY, list = body.querySelector('.career-rows')?.scrollTop || 0, save = read();
      const mine = Stable.owned(save), packs = Stable.unopened(save); body.className = '';
      if (!mine.length && packs.some(p => p.kind === 'starter')) body.replaceChildren(...first(packs.find(p => p.kind === 'starter')));
      else body.replaceChildren(...[...top(save, mine, packs), ...(view === 'race' ? race(save, mine) : view === 'horses' ? horses(save, mine) : shop(packs))].filter(Boolean));
      const rows = body.querySelector('.career-rows'); if (rows) rows.scrollTop = list; if (!box.hidden && scrollY !== y) scrollTo(0, y);
      const to = focus || at; if (to) (find(to) || find(`tab ${view}`))?.focus({ preventScroll: !focus });
    }
    const find = key => box.querySelector(`[data-key="${CSS.escape(key)}"]`);
    const say = text => { says.textContent = ''; says.textContent = text; };
    function change(f, focus) { say(''); f(); draw(focus); }
    function go(to) { change(() => { view = to; slot = -1; selling = null; }); }

    // ---------- the top of the page ----------
    function first(pack) {
      return [el('div', { className: 'career-stage' }, el('h2', { textContent: 'You have inherited a stable' }), el('p', { className: 'career-line', textContent: 'It is empty, apart from a box. Three horses make a team, and there is something moving in the box.' }), parcelIn(pack.kind), el('div', { className: 'career-does' }, button('first', 'Open the box', () => unpack(pack.id), { className: 'primary' })))];
    }
    function parcelIn(kind) { const p = parcel(kind); p.setAttribute('class', 'career-parcel'); return p; }
    function top(save, mine, packs) {
      const l = save.league, tab = (id, name) => { const b = button(`tab ${id}`, name, () => go(id)); if (view === id) b.setAttribute('aria-current', 'page'); return b; };
      const nav = el('div', { className: 'career-tabs' }, tab('race', 'Next race'), tab('horses', `Horses (${mine.length})`), tab('packs', packs.length ? `Packs (${packs.length} new)` : 'Packs')); nav.setAttribute('role', 'group'); nav.setAttribute('aria-label', 'Your stable');
      return [el('div', { className: 'career-top' }, el('h2', { textContent: 'Your stable' }), el('p', { textContent: `Division ${l.division}. ${l.won} won, ${l.drawn} drawn, ${l.lost} lost${l.titles ? `. ${l.titles} ${l.titles === 1 ? 'title' : 'titles'}` : ''}.` })), nav,
        note && el('div', { className: 'career-note' }, el('p', { textContent: note }), button('note', 'Noted', () => change(() => { note = null; })))];
    }

    // ---------- the next race ----------
    const vet = n => `At the vet, ${n} ${n === 1 ? 'race' : 'races'}`;
    function race(save, mine) {
      const l = save.league, fixture = Stable.fixture(save), rivals = fixture.rival.horses, team = Stable.squad(save), chem = Stable.chemistry(team), mean = Math.round(team.reduce((sum, c) => sum + Stable.rating(c), 0) / team.length) + chem.bonus, pays = Stable.prize(l.division);
      const played = el('div', { className: 'career-played' }, ...Array.from({ length: Stable.SEASON }, (_, i) => el('i', { className: i < l.played ? 'on' : i === l.played ? 'now' : '' }))); played.setAttribute('aria-hidden', 'true');
      const slots = team.map((c, i) => {
        const out = l.hurt[c.id] ? vet(l.hurt[c.id]) : '', b = button(`slot ${i}`, card(c, { small: true, out }), () => change(() => { slot = slot === i ? -1 : i; }), { className: 'career-slot' });
        b.setAttribute('aria-pressed', String(slot === i)); b.setAttribute('aria-label', `Place ${i + 1}: ${c.name}, rating ${Stable.rating(c)}, ${rarityOf(c).name}. ${out || 'Tap to change'}`); return b;
      });
      const fit = !l.pending && team.every(c => !l.hurt[c.id]), side = (name, rating, ...more) => el('section', { className: 'career-side' }, el('div', { className: 'career-head' }, el('h3', { textContent: name }), el('p', {}, 'Rating ', el('b', { textContent: rating }))), ...more);
      return [
        el('div', { className: 'career-top' }, el('h3', { textContent: `Season ${l.season}, race ${fixture.number} of ${Stable.SEASON}` }), played, el('p', { textContent: `${l.points} ${l.points === 1 ? 'point' : 'points'} so far. ${Stable.UP} ${l.division === 1 ? 'win the title' : 'go up'}${l.division < 8 ? `, ${Stable.DOWN} or fewer go down` : ''}.` })),
        el('div', { className: 'career-sides' },
          side('Your three', mean, el('div', { className: 'career-three' }, ...slots), slot >= 0 ? choose(save, mine, team) : null,
            el('div', { className: 'career-under' }, el('p', { textContent: `${chem.text}${chem.bonus ? ` +${chem.bonus} to the rating.` : ''}` }), button('best', 'Pick the best three', () => change(() => { const s = read(); Stable.bestSquad(s); write(s); slot = -1; })))),
          side(fixture.rival.name, fixture.rival.rating, el('div', { className: 'career-three' }, ...rivals.map(c => card(c, { small: true }))), el('div', { className: 'career-under' }, el('p', { textContent: 'Studying them first is allowed. They have studied you.' }), compare()))),
        form && table(team, rivals),
        el('div', { className: 'career-go' }, el('p', { textContent: l.pending && !going ? 'A race is still being run, perhaps in another tab.' : !host.canRace() ? 'There is a race on the course now. Yours is next.' : `First gets ${Stable.POINTS[0]} points, last ${Stable.POINTS.at(-1)}, the dead none. A win pays ${carrots(pays.won)}, a loss ${pays.lost}.` }),
          l.pending && !going ? button('finish', 'Finish it here', () => { const text = finishPending(); if (!text) say('That race has been counted.'); draw(); }) : button('start', 'Start the race', start, { className: 'primary', disabled: !fit || !host.canRace() })),
      ];
    }
    const compare = () => { const b = button('form', form ? 'Hide the numbers' : 'Compare the numbers', () => change(() => { form = !form; })); b.setAttribute('aria-expanded', String(form)); return b; };
    function table(team, rivals) {
      const row = (c, own) => el('tr', { className: own ? 'career-mine' : '' }, el('td', {}, c.name, el('small', { textContent: `${own ? 'Yours. ' : ''}${quirkOf(c).label}` })), ...[c.speed, c.footing, c.heart, Stable.rating(c)].map(v => el('td', { textContent: Math.round(v) })));
      return el('div', { className: 'career-form' }, el('table', {}, el('thead', {}, el('tr', {}, ...['Horse', 'Speed', 'Footing', 'Heart', 'Rating'].map(t => el('th', { scope: 'col', textContent: t })))), el('tbody', {}, ...[...team.map(c => [c, true]), ...rivals.map(c => [c, false])].sort((a, b) => Stable.rating(b[0]) - Stable.rating(a[0])).map(([c, own]) => row(c, own)))));
    }
    /** Everyone who could have the chosen place. */
    function choose(save, mine, team) {
      const put = id => change(() => { const s = read(), ids = Stable.squad(s).map(c => c.id), other = ids.indexOf(id); if (other >= 0) ids[other] = ids[slot]; ids[slot] = id; Stable.pickSquad(s, ids); write(s); slot = -1; }, `slot ${slot}`);
      const rows = mine.filter(c => c.id !== team[slot].id).map(c => {
        const away = save.league.hurt[c.id], place = team.findIndex(t => t.id === c.id);
        const b = button(`put ${c.id}`, [picture(c), el('span', {}, el('b', { textContent: c.name }), el('small', { textContent: `${rarityOf(c).name}, ${studOf(c)}${place >= 0 ? `. Changes places with number ${place + 1}` : ''}` }), el('small', { textContent: away ? vet(away) : numbers(c) })), el('strong', { textContent: Stable.rating(c) })], () => put(c.id), { className: 'career-row', disabled: Boolean(away) });
        b.dataset.rarity = rarityOf(c).id; return el('li', {}, b);
      });
      return el('div', { className: 'career-choose' }, el('p', { textContent: rows.length ? `Who takes place ${slot + 1}?` : 'There is nobody else in the stable.' }), el('ul', { className: 'career-rows' }, ...rows));
    }
    function start() {
      if (going || !host.canRace()) return draw();
      const save = read(); if (save.league.pending) return draw();
      const fixture = Stable.fixture(save), { horses } = Stable.lineup(save, fixture, Stable.squad(save).map(c => c.id)), seed = fixture.seed;
      if (!Stable.begin(save)) return draw();
      write(save); going = seed; slot = -1; note = null; say('');
      /** This race's save, or null when another tab has finished it. */
      const still = () => { const s = read(); return s.league.pending?.seed === seed ? s : null; };
      const ok = host.race({
        seed, horses, mine: horses.flatMap((h, i) => (h.mine ? [i] : [])), title: `You against ${fixture.rival.name}`,
        onCheer(step, i) { const s = still(); if (s) { Stable.cheered(s, { step, i }); write(s); } },
        onEnd(order, deaths) {
          going = null; const s = read(), sums = Stable.settle(s, order, deaths, seed);
          if (!sums) return el('div', { className: 'career-result' }, el('h2', { textContent: 'Already in the books' }), el('p', { textContent: 'This race was already counted in another tab.' }));
          write(s); if (sums.carrots) host.earn(`career ${seed}`, sums.carrots); return result(sums, horses);
        },
      });
      if (ok === false) { going = null; const s = still(); if (s) { s.league.pending = null; write(s); } say('The course is not free just now. Try again in a moment.'); }
      draw();
    }

    // ---------- the horses ----------
    function horses(save, mine) {
      if (!mine.length) return [el('p', { textContent: 'No horses. The loan horses will run for you, in their way.' })];
      const have = [...Prizes.RARITIES].reverse().filter(r => mine.some(c => c.rarity === r.id)); if (rarity !== 'all' && !have.some(r => r.id === rarity)) rarity = 'all';
      const filters = [{ id: 'all', name: 'All' }, ...have].map(r => { const n = r.id === 'all' ? mine.length : mine.filter(c => c.rarity === r.id).length, b = button(`only ${r.id}`, `${r.name} ${n}`, () => change(() => { rarity = r.id; selling = null; })); b.className = 'career-only'; if (r.id !== 'all') b.dataset.rarity = r.id; b.setAttribute('aria-pressed', String(rarity === r.id)); return b; });
      const running = save.league.squad, group = el('div', { className: 'career-filter' }, ...filters); group.setAttribute('role', 'group'); group.setAttribute('aria-label', 'Show');
      return [group, el('ul', { className: 'career-lots' }, ...mine.filter(c => rarity === 'all' || c.rarity === rarity).map(c => {
        const away = save.league.hurt[c.id], price = Stable.sellPrice(c), sure = selling === c.id;
        const does = running.includes(c.id) ? button(`horse ${c.id}`, 'In your three. Take out', () => change(() => { const s = read(); Stable.pickSquad(s, s.league.squad.map(id => (id === c.id ? null : id))); write(s); }), { disabled: Boolean(save.league.pending) })
          : button(`horse ${c.id}`, sure ? `Sure? Sell for ${host.count(price)}` : `Sell for ${host.count(price)}`, () => sell(c), { className: sure ? 'career-sure' : '' });
        does.setAttribute('aria-label', `${c.name}: ${does.textContent}`); return el('li', {}, card(c, { out: away ? vet(away) : '' }), does);
      }))];
    }
    function sell(c) {
      if (selling !== c.id) { armed = performance.now(); return change(() => { selling = c.id; }); }
      if (performance.now() - armed < 450) return; // the second half of a double click is not an answer
      const save = read(), got = Stable.sell(save, c.id); selling = null;
      if (!got) { if (read().cards[c.id]) say(`${c.name} cannot be sold just now.`); return draw(); }
      write(save); host.earn(`sold ${c.id}`, got); host.sound('coins'); say(`${c.name} went for ${carrots(got)}, and did not look back.`); draw();
    }

    // ---------- the packs ----------
    function shop(packs) {
      const purse = host.carrots(), inside = p => `${p.size} ${p.size === 1 ? 'horse' : 'horses'}`;
      const odds = p => { const list = Prizes.RARITIES.filter(r => p.odds[r.id] > 0), mark = (tag, r, props) => { const e = el(tag, props); e.dataset.rarity = r.id; e.className = 'career-chance'; return e; }; const bar = el('div', { className: 'career-odds' }, ...list.map(r => { const i = mark('i', r); i.style.flex = String(p.odds[r.id]); return i; })); bar.setAttribute('aria-hidden', 'true'); return [bar, el('ul', { className: 'career-chances' }, ...list.map(r => mark('li', r, { textContent: `${r.name} ${share(p.odds[r.id])}` })))]; };
      const row = (p, ...does) => el('li', {}, parcel(p.id), el('div', {}, el('h3', { textContent: p.name }), el('p', { textContent: p.text }), el('p', { className: 'career-inside', textContent: `${inside(p)}. Chances for each:` }), ...odds(p)), el('div', { className: 'career-buy' }, ...does));
      const kinds = [...Stable.PACKS.values()].filter(p => p.id !== 'starter');
      return [
        packs.length ? el('h3', { textContent: 'Waiting to be opened' }) : null,
        packs.length ? el('ul', { className: 'career-shelf' }, ...packs.map(({ id, kind }) => row(kindOf(kind), button(`open ${id}`, 'Open it', () => unpack(id), { className: 'primary' })))) : null,
        el('h3', { textContent: 'For sale' }),
        el('ul', { className: 'career-shelf' }, ...kinds.map(p => (p.price === null ? row(p, el('p', { textContent: 'Not for sale. Win it.' }))
          : row(p, button(`buy ${p.id}`, `Buy for ${host.count(p.price)}`, () => buy(p), { className: 'primary', disabled: purse < p.price }), purse < p.price ? el('p', { textContent: `You are ${carrots(p.price - purse)} short.` }) : null)))),
        el('p', { className: 'career-inside', textContent: 'Carrots are pretend money. They cannot be bought or cashed in, and neither can the horses.' }),
      ];
    }
    function buy(p) {
      if (performance.now() - bought < 800) return; bought = performance.now(); // one double click, one pack
      const id = crypto.randomUUID();
      if (!host.spend(`pack ${id}`, p.price)) { say('There are not enough carrots for that.'); return draw(); }
      try { put(id, p.id); } catch (e) { host.earn(`pack back ${id}`, p.price); console.warn(e); say('This browser would not keep the pack, so you have your carrots back.'); return draw(); }
      host.sound('coins'); sealed(id, p);
    }
    function put(id, kind) { const save = read(); Stable.grant(save, id, kind); write(save); }

    // ---------- opening one ----------
    /** Everything while a pack is open goes on the stage, and only its own buttons change it. */
    function show(...children) { stage.replaceChildren(...children); }
    function setStage() { say(''); stage = el('div', { className: 'career-stage' }); body.replaceChildren(stage); }
    function leave(to) { stage = null; drawn = ''; view = to; draw(`tab ${to}`); box.scrollIntoView({ block: 'start' }); }
    function sealed(id, p) {
      setStage(); const open = button('open', 'Open it', () => unpack(id), { className: 'primary' });
      show(el('h2', { textContent: p.name }), el('p', { className: 'career-line', textContent: 'Sold. No returns, no questions, and mind your fingers.' }), parcelIn(p.id), el('div', { className: 'career-does' }, open, button('later', 'Keep it for later', () => leave('packs'))));
      box.scrollIntoView({ block: 'start' }); open.focus({ preventScroll: true });
    }
    /** The cards are in the stable before the first is turned over, so leaving half way loses nothing. */
    function unpack(id) {
      const save = read(), kind = save.packs[id], cards = kind && Stable.open(save, id);
      if (!cards?.length) { stage = null; drawn = ''; say('That pack has been opened already.'); return draw(); }
      const news = !Stable.owned(save).some(c => !cards.some(n => n.id === c.id));
      write(save); setStage(); box.scrollIntoView({ block: 'start' }); host.sound('thud'); turn(cards, 0, false, kindOf(kind), news);
    }
    const LINES = {
      common: ['It is a horse. Nobody can take that away from you.', 'Four legs, on most days.', 'Comes with its own bucket.'],
      uncommon: ['Somebody has brushed this one.', 'Better than it had to be.', 'It has read the instructions.'],
      rare: ['The room goes quiet for a moment.', 'You try to look as if you expected this.', 'The auctioneer puts his sandwich down.'],
      epic: ['Several men in hats are on the telephone.', 'Its previous owner would like a word. Do not answer.', 'It has a solicitor.'],
      legendary: ['The auctioneer has fainted. Somebody is throwing carrots.'],
    };
    function turn(cards, at, open, pack, news) {
      const c = cards[at], r = rarityOf(c), last = at === cards.length - 1, grand = open && r.id === 'legendary';
      const pulls = el('ul', { className: 'career-pulls' }, ...cards.map((k, i) => { const li = el('li', { className: `career-pull${i === at ? ' now' : ''}` }), seen = i < at || (i === at && open); if (seen) li.dataset.rarity = rarityOf(k).id; li.append(el('span', { className: 'career-hidden', textContent: seen ? `${k.name}, ${rarityOf(k).name}` : 'Still face down' })); return li; }));
      const line = el('p', { className: 'career-line', textContent: open ? LINES[r.id][c.name.length % LINES[r.id].length] : r.id === 'legendary' ? 'Something in here is kicking.' : last && at ? 'The last one, and they saved the best.' : 'Face down, and breathing.' }); line.setAttribute('role', 'status');
      const next = () => (!open ? (host.sound({ common: 'thud', uncommon: 'flower', rare: 'coins', epic: 'horn', legendary: 'bugle' }[r.id]), turn(cards, at, true, pack, news)) : last ? all(cards, news) : turn(cards, at + 1, false, pack, news));
      const face = button('card', open ? card(c, { fresh: true }) : el('span', { className: `career-back${r.id === 'legendary' ? ' career-kicks' : ''}` }, svg('20 20 64 76', P(SHOE, '#fbfbf8')), el('b', { textContent: 'Dead Cert' }), `Lot ${at + 1} of ${cards.length}`), next, { className: 'career-turn' });
      if (!open) face.setAttribute('aria-label', `Turn over horse ${at + 1} of ${cards.length}`);
      stage.classList.toggle('grand', grand);
      show(...(grand ? [rain()] : []), el('h2', { textContent: open ? (r.id === 'legendary' ? 'A legend, apparently' : c.name) : pack.name }), line, face,
        el('div', { className: 'career-does' }, button('next', !open ? 'Turn it over' : last ? 'See them all' : 'Next horse', next, { className: 'primary' }), cards.length > 1 && !(last && open) ? button('all', 'Show all', () => all(cards, news)) : null), pulls);
      find('next').focus({ preventScroll: true });
    }
    function rain() { const box = el('div', { className: 'career-rain' }); for (let i = 0; i < 16; i++) { const c = carrot(); c.style.left = `${(i * 37 + 4) % 97}%`; c.style.animationDelay = `${-(i * 0.71 % 3.4)}s`; box.append(c); } return box; }
    function all(cards, news) {
      const best = [...cards].reverse(), legend = best[0].rarity === 'legendary'; stage.classList.toggle('grand', legend);
      const done = button('done', news ? 'To the first race' : 'To your horses', () => leave(news ? 'race' : 'horses'), { className: 'primary' }), more = Stable.unopened(read())[0], line = el('p', { className: 'career-line', textContent: news ? 'Your first horses. Be kind to them, as far as the fences allow.' : legend ? 'Build a bigger door.' : 'They are in the stable, arguing about beds.' }); line.setAttribute('role', 'status');
      show(el('h2', { textContent: cards.length === 1 ? 'One new horse' : `${cards.length} new horses` }), line, el('ul', { className: 'career-all' }, ...cards.map(c => el('li', {}, card(c)))), el('div', { className: 'career-does' }, done, more ? button('more', 'Open the next pack', () => unpack(more.id)) : null));
      done.focus({ preventScroll: true });
    }

    // ---------- after a race ----------
    const SEASON = { up: x => `Up to division ${x.division}`, down: x => `Down to division ${x.division}`, stay: x => `Another season in division ${x.division}`, champion: () => 'Champions of division 1' };
    const REST = { up: 'The hay is better there. So are the horses.', down: 'It is quieter there, and nobody knows you.', stay: 'You know where everything is.', champion: 'There is no division above this one. They looked.' };
    const packOf = x => (x.pack ? ` A ${kindOf(x.pack).name.toLowerCase()} is waiting in your stable.` : '');
    const away = ({ hurt, table }) => `${hurt.map(id => table.find(r => r.id === id).name).join(' and ').replace(/ and (?=.* and )/g, ', ')} ${hurt.length === 1 ? 'is' : 'are'} at the vet for the next ${Stable.AWAY} races.`;
    function result(sums, horses) {
      const cloth = h => { const c = el('span', { className: 'cloth', textContent: h.number }); c.style.background = h.cloth.back; c.style.color = h.cloth.ink; return c; }, x = sums.season;
      return el('div', { className: 'career-result' }, el('h2', { textContent: sums.result === 'won' ? 'Your stable wins' : sums.result === 'drawn' ? 'A draw' : `Beaten by ${sums.rival}` }),
        el('div', { className: 'career-score' }, el('p', { textContent: 'Your three' }), el('b', { textContent: `${sums.mine} : ${sums.theirs}` }), el('p', { textContent: sums.rival })),
        el('p', { className: 'career-pay' }, el('span', { className: 'up', textContent: `+${carrots(sums.carrots)}` }), sums.result === 'won' ? ' in prize money.' : sums.result === 'drawn' ? ', shared out of politeness.' : ' for turning up.'),
        el('ol', { className: 'career-places' }, ...sums.table.map(r => el('li', { className: r.mine ? 'career-mine' : '' }, el('b', { textContent: r.place || '-' }), cloth(horses[r.i]), el('span', {}, r.name, el('small', { textContent: `${r.mine ? 'Yours' : sums.rival}${r.place ? '' : ', died on the way'}` })), el('span', { textContent: `${r.points} ${r.points === 1 ? 'point' : 'points'}` })))),
        sums.hurt.length ? el('div', { className: 'career-vet' }, el('h3', { textContent: 'Not as dead as they looked' }), el('p', { textContent: away(sums) })) : null,
        x && el('div', { className: 'career-season' }, el('h3', { textContent: SEASON[x.result](x) }), el('p', { textContent: `The season ended with ${x.points} points. ${REST[x.result]}${packOf(x)}` })));
    }
    /** Runs a race that was left half way to its end and pays for it. Gives what to say about it, or null. */
    function finishPending() {
      const s = read(), r = Stable.finishPending(s), sums = r && Stable.settle(s, r.order, r.deaths, r.seed); if (!sums) return null;
      write(s); if (sums.carrots) host.earn(`career ${r.seed}`, sums.carrots);
      note = `The race you left was run without you. ${sums.result === 'won' ? 'You won' : sums.result === 'drawn' ? 'A draw' : 'You lost'}, ${sums.mine} to ${sums.theirs}, and got ${carrots(sums.carrots)}.${sums.hurt.length ? ` ${away(sums)}` : ''}${sums.season ? ` ${SEASON[sums.season.result](sums.season)}.${packOf(sums.season)}` : ''}`;
      return note;
    }

    return { draw: () => draw(), grant(id, kind) { put(id, kind); draw(); }, finishPending };
  }
  root.Career = { create };
})(window);
