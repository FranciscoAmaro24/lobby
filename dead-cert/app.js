/* Dead Cert's page: the race card and the bets, then the race with its funerals, then who gets what.
   All text goes in through textContent, never innerHTML. */
(function () {
  'use strict';
  const { pick, fill, QUIRK } = window.Horses, Race = window.Race, Season = window.Season, Clock = window.Clock, Rites = window.Rites, W = window.Words, Sound = window.Sound;
  const KEY = 'dead-cert.v1', $ = id => document.getElementById(id), KIND = { win: 'Win', place: 'Top 2', funeral: 'Funeral' };
  const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
  const count = n => n.toLocaleString('en-GB'), carrots = n => `${count(n)} ${n === 1 ? 'carrot' : 'carrots'}`, times = p => `${p.toFixed(2).replace(/0$/, '')}×`;
  const cloth = h => { const s = el('span', { className: 'cloth', textContent: h.number }); s.style.background = h.cloth.back; s.style.color = h.cloth.ink; return s; };

  let save = Season.load(localStorage.getItem(KEY), crypto.getRandomValues(new Uint32Array(1))[0]);
  // Together, everyone is at one racecourse, which the site keeps: `save` is then a copy of that.
  const alone = save, shared = location.hash === '#together'; let house = null, own = 0;
  // The carrots are the same ones alone and together, and are in the purse (purse.js). The saved races still hold the number from
  // before that, which must stay as it was: the site takes it into the purse once.
  const old = { carrots: save.carrots, best: save.best, begged: save.begged }, owner = localStorage.getItem('lobby.owner') || '', POCKET = `dead-cert.purse.${owner}`;
  const purse = window.Purse.create({
    start: old, user: owner, changed: recount,
    store: { get: () => localStorage.getItem(POCKET), set: text => localStorage.setItem(POCKET, text) },
    async send(body) {
      const r = await fetch('/api/carrots', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true, signal: AbortSignal.timeout(10_000) });
      return { status: r.status, data: await r.json().catch(() => ({})) };
    },
  });
  Object.assign(alone, purse.now());
  const keep = () => { alone.updated = Date.now(); localStorage.setItem(KEY, JSON.stringify({ ...alone, ...old })); };
  /** Does something that takes or gives carrots in a race alone, and puts it in the purse. The race names it, so two devices that finish the same one are paid once. */
  function pay(what, f) { const before = alone.carrots, out = f(); purse.add(what, alone.carrots - before); keep(); return out; }
  const raceId = part => `${alone.seed}:${alone.races}:${part}`;
  // The races are drawn from the side (scene.js), and in 3D for whoever walks around (walk3d.js), which hears the same.
  const flat = window.Scene.create($('course')); let walk = null, feelings = [];
  const both = name => (...what) => { flat[name](...what); walk?.[name](...what); };
  const scene = {
    say: both('say'), explode: both('explode'), hush: both('hush'), bury: both('bury'), dust: both('dust'),
    set(...what) { flat.set(...what); feelings = what[0].map(() => ({})); if (walk) arrive(); },
    mood(i, change) { Object.assign(feelings[i], change); flat.mood(i, change); walk?.mood(i, change); },
    frame(dt, v) { (walk || flat).frame(dt, v); },
  };

  let now = null;         // the race on the card: { seed, horses, graves, prices, into }
  let bets = [];          // the slip
  let mode = 'card';      // card, gate, race, suii, death, funeral, after, result
  let race = null, steps = 0, owed = 0, waiting = [], died = [], view = null, wait = 0, said = 0, shout = 0, talk = 0, books = null, held = [];
  let ride = null;        // a race of the career (career.js) instead of one to bet on: { horses, mine, title, onCheer, onEnd }

  // ---------- the race card ----------
  const intoOf = seed => Clock.into(W, seed);
  function show(name) { for (const id of ['card', 'live', 'result']) $(id).hidden = id !== name; }
  function newRace() {
    if (shared) take();
    ride = null; now = { ...Season.next(save), prices: shared ? house.card.prices : null };
    now.into = intoOf(now.seed);
    bets = shared ? [...(house.me?.bets || [])] : []; race = null; mode = 'card';
    view = { race: null, mine: -1, stops: {}, dim: 0 };
    scene.set(now.horses, now.graves, now.seed % 3);
    $('banner').hidden = $('service').hidden = true;
    show('card'); drawCard(); drawSlip(); drawPurse();
    if (shared) return drawTable();
    // The prices take half a second of racing in the head, a little at a time.
    const mine = now, maker = Race.bookmaker(now.horses, now.graves, now.seed);
    (function more() {
      if (now !== mine) return;
      const until = performance.now() + 10;
      while (!maker.done && performance.now() < until) maker.more(5);
      if (!maker.done) return void setTimeout(more, 4);
      now.prices = maker.prices(); drawCard(); drawSlip();
    })();
  }
  const slipTotal = () => bets.reduce((sum, b) => sum + b.stake, 0), left = () => save.carrots - slipTotal();
  /** The purse has changed: drinks were sent, an ad was watched, or the site knew of more. */
  function recount() {
    Object.assign(alone, purse.now()); drawEarn();
    career?.draw();
    if (shared || !now) return;
    if (mode === 'card') { if (left() < 0) { bets = []; drawCard(); } drawSlip(); }
    drawPurse();
  }
  function drawEarn() { $('earn-line').hidden = !window.LobbyAds || !purse.ads?.left; if (purse.ads) $('earn').textContent = `Watch an ad for ${carrots(purse.ads.each)}`; }
  let earning = false;
  $('earn').addEventListener('click', async () => {
    if (earning) return;
    earning = true; $('earn-says').textContent = '';
    try {
      const paid = await window.LobbyAds.earn(); // null if it was stopped
      if (paid) { purse.learn(paid); recount(); $('earn-says').textContent = `You earned ${carrots(paid.ads.each)}.`; Sound.wake(); Sound.play('coins'); }
    } catch (e) { $('earn-says').textContent = `That did not work: ${e.message}.`; }
    earning = false;
  });
  const drawPurse = () => { $('cucumbers').textContent = purse.cucumbers ? ` and ${purse.cucumbers} cucumbers` : ''; $('carrots').textContent = count(mode === 'card' ? left() : save.carrots); };

  function drawCard() {
    $('race-name').textContent = `Race ${save.races + 1}`;
    const n = now.graves.length;
    $('going').textContent = `700 metres, 5 fences${n ? `, ${n} ${n === 1 ? 'gravestone' : 'gravestones'}` : ', no gravestones yet'}`;
    $('runners').replaceChildren(...now.horses.map((_, i) => runner(i))); walk?.refresh();
  }
  /** All there is to know about a horse, and the bets on it: on the card, and in front of its stall in 3D. */
  function runner(i, tag = 'li') {
    const h = now.horses[i], q = QUIRK.get(h.quirk), picture = el('canvas', { width: 184, height: 160 }), stones = now.graves.filter(g => g.lane === i).length;
      picture.setAttribute('aria-hidden', 'true'); window.Scene.portrait(picture, h);
      const about = el('p', {}, el('b', { textContent: q.label }), `. ${h.parent ? `Child of ${h.parent}, who died here.` : q.text}`);
      const on = shared ? house.players.flatMap(p => p.bets.filter(b => b.i === i && p.id !== house.you).map(b => `${p.name} (${KIND[b.kind]})`)) : [];
      const rite = Rites.of(h.name); about.append(el('span', { className: 'faith', textContent: `${rite.label}. ${fill(rite.wish, h)}` }));
      if (rite.note) about.append(el('span', { className: 'faith', textContent: fill(rite.note, h) }));
      if (ride) about.append(h.mine ? ' Yours.' : ' Theirs.');
      if (on.length) about.append(el('span', { className: 'others', textContent: `On it: ${on.join(', ')}` }));
      if (stones) about.append(` ${stones === 1 ? 'A gravestone' : `${stones} gravestones`} in this lane.`);
      const pips = exact => { const v = Math.max(1, Math.min(5, Math.round(exact))), dd = el('dd'); dd.setAttribute('aria-label', `${v} out of 5`); for (let k = 1; k <= 5; k++) dd.append(el('i', { className: k <= v ? 'on' : '' })); return dd; };
      const prices = el('div', { className: 'prices' }, ...Race.KINDS.map(kind => {
        const price = now.prices?.[i][kind], bet = bets.find(b => b.i === i && b.kind === kind);
        const b = el('button', { type: 'button', disabled: !price }, el('span', { textContent: bet ? `${KIND[kind]}, ${count(bet.stake)} on` : KIND[kind] }), el('b', { textContent: price ? times(price) : now.prices ? 'No bets' : '…' }));
        b.dataset.bet = `${i} ${kind}`; b.setAttribute('aria-pressed', String(Boolean(bet)));
        b.setAttribute('aria-label', `${h.name}: ${KIND[kind]}${price ? `, pays ${times(price)}` : ''}${bet ? `, ${carrots(bet.stake)} on` : ''}`);
        b.addEventListener('click', () => toggle(i, kind));
        return b;
      }));
      return el(tag, { className: 'runner' }, picture, el('div', {}, el('h3', { textContent: `${h.number}. ${h.name}` }), about), el('dl', { className: 'stats' }, el('dt', { textContent: 'Speed' }), pips(h.speed), el('dt', { textContent: 'Footing' }), pips(h.footing)), ride ? '' : prices);
  }
  const stake = () => { const n = Math.floor(Number($('stake').value)); return Number.isFinite(n) ? n : 0; };
  let slipError = '';
  function toggle(i, kind) {
    const at = bets.findIndex(b => b.i === i && b.kind === kind); slipError = '';
    if (at >= 0) bets.splice(at, 1);
    else {
      const n = stake();
      if (n < 1) slipError = 'Bet at least one carrot.';
      else if (n > left()) slipError = left() ? `You have ${carrots(left())} left for this race.` : 'You have no carrots left for this race.';
      else bets.push({ i, kind, stake: n, pays: now.prices[i][kind] });
    }
    if (shared) house.send({ bets: bets.map(b => ({ i: b.i, kind: b.kind, stake: b.stake })) });
    drawCard(); drawSlip(); drawPurse();
    document.querySelector(`[data-bet="${i} ${kind}"]`)?.focus({ preventScroll: true });
  }
  function drawSlip() {
    const broke = Season.broke(save), grim = bets.some(b => b.kind === 'funeral');
    $('slip-says').textContent = slipError || (bets.length ? `${bets.length} ${bets.length === 1 ? 'bet' : 'bets'}, ${carrots(slipTotal())}.${grim ? ' The family can see your slip.' : ''}` : broke ? 'You are out of carrots.' : 'No bets yet.');
    $('beg').hidden = !broke; $('beg').textContent = `Look behind the stables for ${Season.GIFT}`;
    $('start').textContent = bets.length ? 'Start the race' : 'Just watch';
    if (shared) $('start').textContent = house.me?.ready ? 'Wait, not ready' : bets.length ? 'Ready' : 'Ready, just watching';
    $('start').disabled = !now.prices || (shared && house.lost);
  }
  for (const b of document.querySelectorAll('[data-stake]')) b.addEventListener('click', () => { $('stake').value = b.dataset.stake === 'all' ? Math.max(1, left()) : b.dataset.stake; });
  $('beg').addEventListener('click', () => { if (shared) { house.send({ beg: true }); Sound.wake(); Sound.play('coins'); } else if (Season.beg(save)) { purse.add(`beg ${crypto.randomUUID()}`, Season.GIFT, true); keep(); drawPurse(); drawSlip(); Sound.wake(); Sound.play('coins'); } });

  // ---------- the race ----------
  /** The horse you shout for: the one you have most on to do well. */
  const favourite = () => Clock.favourite(bets);
  function log(text, grim) { $('log').prepend(el('li', { textContent: text, className: grim ? 'grim' : '' })); while ($('log').children.length > 7) $('log').lastChild.remove(); said = 0; }
  const tell = (options, i, more, grim) => log(fill(typeof options === 'string' ? options : W.one(options), now.horses[i], more), grim);
  const shoutFrom = (i, options, seconds) => scene.say(i, fill(W.one(options), now.horses[i]).toUpperCase(), seconds);
  function banner(text) { $('banner').hidden = !text; $('banner').textContent = text || ''; }

  $('start').addEventListener('click', () => {
    if (mode !== 'card' || !now.prices) return;
    Sound.wake();
    if (shared) return house.send({ ready: !house.me?.ready });
    pay(raceId('in'), () => Season.begin(save, bets));
    begin(Race.create(now.horses, now.graves, now.seed));
  });
  function begin(fresh) {
    race = fresh; steps = owed = 0; waiting = []; held = []; died = []; shout = 0; talk = 0; books = null;
    view = { race, mine: ride ? ride.mine[0] : favourite(), stops: {}, dim: 0, frozen: false };
    mode = 'gate'; wait = Clock.GATE; drawPurse();
    $('log').replaceChildren(); show('live'); drawControls();
    $('my-bets').replaceChildren(...bets.map(b => el('li', { textContent: `${carrots(b.stake)} on ${now.horses[b.i].name}: ${KIND[b.kind]} at ${times(b.pays)}` })));
    if (ride) drawMine();
    banner(ride ? ride.title : 'To the start'); Sound.play('bugle');
    if (!walk) $('stage').scrollIntoView({ block: 'start' });
    if (view.mine >= 0 && !walk) $('cheer').focus({ preventScroll: true });
  }
  /** In a race of the career three of the horses are yours: which one to shout for is one tap away. */
  function drawMine() {
    $('my-bets').replaceChildren(...ride.mine.map(i => {
      const { state } = race.runners[i], b = el('button', { type: 'button', disabled: state !== 'running' }, cloth(now.horses[i]), ` ${now.horses[i].name}`, state === 'dead' ? ', on the way to the vet' : state === 'running' ? '' : ', home');
      b.dataset.mine = i; b.setAttribute('aria-pressed', String(view.mine === i)); b.addEventListener('click', () => { view.mine = i; cheerWas = ''; drawControls(); });
      return el('li', { className: 'pick' }, b);
    }));
  }
  /** A career race on the course: the same race, funerals and all, but nobody bets, and nothing of it goes into the books of the others. */
  function startRide(what) {
    if (!canRide()) return false;
    Sound.wake(); go('races'); ride = what; bets = [];
    now = { seed: what.seed, horses: what.horses, graves: [], prices: null, into: intoOf(what.seed) };
    view = { race: null, mine: -1, stops: {}, dim: 0 }; scene.set(now.horses, now.graves, now.seed % 3); $('service').hidden = true;
    begin(Race.create(now.horses, now.graves, now.seed)); return true;
  }
  const canRide = () => !shared && Boolean(now) && (mode === 'card' || mode === 'result');
  function showRide() {
    mode = 'result'; banner(''); Sound.crowd(0); drawPurse();
    const back = el('button', { type: 'button', className: 'primary', textContent: 'Back to your stable' }); back.addEventListener('click', () => { newRace(); go('career'); });
    $('result').replaceChildren(el('h2', { textContent: race.order.length ? `${now.horses[race.order[0]].name} won, and is now ${W.into[now.into]}` : W.nobody }), books, back); show('result'); back.focus({ preventScroll: true });
  }
  /** How many cheers you have left in this race. */
  const cheersLeft = () => (shared ? Race.CHEERS - Math.max(asked, house.cheers.filter(c => c.by === house.you).length) : race.cheers);
  function drawControls() {
    const service = mode === 'funeral' || mode === 'death';
    if (ride) { if (race.runners[view.mine]?.state !== 'running') view.mine = ride.mine.find(i => race.runners[i].state === 'running') ?? view.mine; const at = document.activeElement?.dataset?.mine; drawMine(); if (at) document.querySelector(`[data-mine="${at}"]`)?.focus({ preventScroll: true }); }
    const r = race.runners[view.mine];
    $('cheer').hidden = service || view.mine < 0; $('flower').hidden = !service; $('flower').textContent = (view.funeral?.rite || (view.death && Rites.of(now.horses[view.death.i].name)))?.tribute === 'stone' ? 'Leave a stone' : 'Throw a flower'; $('rush').hidden = !service || shared; // together, nobody hurries a funeral for the others
    $('flower').disabled = $('rush').disabled = mode !== 'funeral' || view.funeral?.rushed;
    if (view.mine < 0) { $('cheer-note').textContent = bets.length ? 'You only bet on funerals, so nobody wants you to cheer.' : 'You have nothing on this race. Enjoy the hats.'; $('cheer-note').hidden = service; return; }
    const { name } = now.horses[view.mine], can = r.state === 'running' && cheersLeft() > 0 && !race.over;
    $('cheer').disabled = !can || mode !== 'race'; $('cheer').replaceChildren(`Cheer for ${name} `, el('small', { textContent: `${cheersLeft()} left` }));
    $('cheer-note').hidden = service;
    $('cheer-note').textContent = r.state === 'dead' ? `${name} can't hear you any more.` : r.state === 'exploded' ? (mode === 'suii' ? `${name} is having a moment.` : `${name} is everywhere now.`) : 'A cheer makes a horse faster, and careless at the next fence.';
  }
  $('cheer').addEventListener('click', () => {
    if (shared) { if (mode === 'race' && cheersLeft() > 0) { asked = Race.CHEERS - cheersLeft() + 1; house.send({ cheer: true }); drawControls(); } return; }
    if (mode !== 'race' || !Race.cheer(race, view.mine)) return;
    if (ride) ride.onCheer(steps, view.mine); else { save.pending.cheers.push({ step: steps, i: view.mine }); keep(); }
    scene.mood(view.mine, { burst: 2.6 }); shoutFrom(view.mine, W.cheer.loud, 2); Sound.play('horn'); drawControls();
  });

  function heard(e) {
    const h = now.horses[e.i];
    if (e.type === 'mood') tell(W.mood[e.mood], e.i);
    else if (e.type === 'jump') { const { cheers } = Rites.of(h.name); if (cheers) shoutFrom(e.i, cheers); }
    else if (e.type === 'trip') { tell(e.stone ? W.tripStone : W.trip, e.i); shoutFrom(e.i, W.cheer.trip); Sound.play('trip'); }
    else if (e.type === 'explode') {
      scene.explode(e.i, now.into); Sound.play('boom'); tell(W.explode[now.into], e.i); banner(`${h.name} wins`);
      scene.mood(e.i, { burst: 60 }); shoutFrom(e.i, W.cheer.won, 3.5);
    } else if (e.type === 'thrown') tell(W.thrown, e.i);
    else if (e.type === 'home') tell(W.home, e.i, { place: e.place });
    else if (e.type === 'death') waiting.push(e);
  }
  /** How much hope each family has, from where their horse is; and now and then one of them shouts. */
  function families(dt) {
    const running = race.runners.map((r, i) => i).filter(i => race.runners[i].state === 'running').sort((a, b) => race.runners[b].x - race.runners[a].x);
    running.forEach((i, rank) => scene.mood(i, { hope: rank === 0 ? 0.95 : 0.65 - rank * 0.09 }));
    if ((shout -= dt) > 0) return;
    shout = 0.8 + Math.random() * 0.9;
    const grieving = died.map(d => d.i), i = Math.random() < 0.3 && view.mine >= 0 ? view.mine : Math.random() < 0.12 && grieving.length ? pick(Math.random, grieving) : running[Math.floor(Math.random() * running.length)];
    if (i === undefined || race.runners[i].state === 'exploded') return;
    if (race.runners[i].state === 'dead') return shoutFrom(i, W.cheer.sad);
    const h = now.horses[i], own = pick(Math.random, h.family).role, rank = running.indexOf(i);
    shoutFrom(i, rank === 0 && Math.random() < 0.6 ? W.cheer.lead : rank === running.length - 1 && rank > 0 && Math.random() < 0.6 ? W.cheer.last : W.cheer[own] && Math.random() < 0.6 ? W.cheer[own] : W.cheer.any);
  }
  let hoof = 0;
  /** The winner has something to do before it explodes. The race waits, and what else happened in this step is told after it. */
  function startSuii(i, events) {
    mode = 'suii'; held = events; view.suii = { i, t: 0, text: W.one(W.cheer.suii), ...Clock.suii(0) }; view.frozen = true; view.focus = Race.LENGTH;
    tell(W.suii, i); banner(`${now.horses[i].name} wins`); scene.mood(i, { burst: 60 }); Sound.crowd(0.35); drawControls();
  }
  function suii(dt) {
    const s = view.suii, before = s.t; s.t += dt; Object.assign(s, Clock.suii(s.t));
    if (before < Clock.LANDS && s.t >= Clock.LANDS) {
      scene.dust(Race.LENGTH, s.i); Sound.play('thud'); Sound.play('suii'); Sound.crowd(1);
      // Even the other families join in.
      const others = race.runners.map((_, i) => i).filter(i => i !== s.i && race.runners[i].state !== 'dead');
      for (const i of [s.i, pick(Math.random, others.length ? others : [s.i])]) { scene.mood(i, { burst: i === s.i ? 60 : 1.6 }); shoutFrom(i, W.cheer.suii, 1.6); }
    }
    if (s.t < Clock.SUII) return;
    view.suii = null; view.frozen = false; view.focus = undefined; mode = 'race';
    const events = held; held = []; events.forEach(heard); drawControls();
  }
  function run(dt) {
    owed += dt;
    while (owed >= Race.STEP && !race.over && !waiting.length) { owed -= Race.STEP; if (shared) cheersNow(); steps++; const events = Race.step(race), won = events.find(e => e.type === 'explode'); if (won) return startSuii(won.i, events); events.forEach(heard); }
    if (waiting.length) return startDeath(waiting.shift());
    families(dt);
    if ((hoof -= dt) < 0) { hoof = 0.075 + Math.random() * 0.03; Sound.play('hoof'); }
    if (race.order.length === 1 && (talk += dt) > 2.2) banner('');
    if ((said += dt) > 5 && !race.order.length) { const lead = race.runners.reduce((a, r, i) => (r.state === 'running' && (a < 0 || r.x > race.runners[a].x) ? i : a), -1); if (lead >= 0) tell(W.quiet, lead); }
    Sound.crowd(race.order.length ? 0.9 : 0.35 + 0.4 * Math.min(1, race.runners.reduce((m, r) => Math.max(m, r.x), 0) / Race.LENGTH));
    drawCheer();
    if (race.over) {
      if (ride) books = ride.onEnd(race.order, died);
      else if (!shared) books = pay(raceId('out'), () => Season.end(save, now.horses, race.order, died, { into: now.into, epitaph }));
      mode = 'after'; wait = 2.4; drawControls();
    }
  }
  let cheerWas = '';
  function drawCheer() { const s = `${cheersLeft()} ${(ride ? ride.mine : [view.mine]).map(i => race.runners[i]?.state)} ${mode}`; if (s !== cheerWas) { cheerWas = s; drawControls(); } }
  /** The same words on the stone, in the cemetery and in the results. */
  const epitaph = (h, how) => Clock.epitaph(W, save.fallen, now.seed, h, how);

  // ---------- funerals ----------
  const HEARD = { piano: 'piano', lightning: 'zap', meteor: 'crash', ufo: 'ufo', hole: 'fall', missile: 'missile', bomb: 'planes' };
  function startDeath(e) {
    // The bombed go together: the one in the middle is buried, with the others around it.
    const all = e.how === 'bomb' ? [e, ...waiting.filter(o => o.how === 'bomb')] : [e]; waiting = waiting.filter(o => !all.includes(o)); died.push(...all); mode = 'death';
    e = [...all].sort((a, b) => a.x - b.x)[all.length >> 1];
    view.death = { i: e.i, how: e.how, spot: Season.plot(e.x), k: 0, last: Clock.dying(e.how), also: all.filter(o => o !== e).map(o => ({ i: o.i, spot: Season.plot(o.x) })) };
    view.frozen = true; view.focus = view.death.spot;
    tell(W.death[e.how], e.i, {}, true); banner('The race has stopped'); Sound.crowd(0); Sound.play('gasp'); Sound.play(HEARD[e.how] || 'crash'); if (e.how !== 'ufo') Sound.play('neigh');
    scene.dust(e.x, e.i); drawControls();
    now.horses.forEach((_, i) => { if (race.runners[i].state !== 'dead') scene.mood(i, { burst: 0 }); });
    scene.hush(); scene.say(e.i, W.one(['NO!', 'OH NO', 'NOT AGAIN', 'NOOOO']), 1.4);
  }
  const MUSIC = { jewish: 'fiddle', muslim: 'quiet', buddhist: 'bowl', shinto: 'flute' };
  function startFuneral() {
    const { i, how, spot, also } = view.death, h = now.horses[i], speaker = h.family[0], other = now.horses[(i + 1) % 6].number, against = bets.some(b => b.i === i && b.kind === 'funeral'), on = bets.some(b => b.i === i && b.kind !== 'funeral');
    const rite = Rites.of(h.name);
    const lines = [fill(W.one(W.rites[rite.faith]), h, { other }), `${fill(W.one(W.eulogy[speaker.role]), h)} (${speaker.role})`, window.Horses.isSam(h.name) && how === 'missile' ? fill(W.sam, h) : against ? W.betAgainst : on ? fill(W.betOn, h) : fill(W.acts[how] || W.one(W.ways[rite.way] || W.second), h)];
    view.funeral = { i, how, spot, t: 0, bury: 7.4, leave: 9.2, end: Clock.FUNERAL, corpse: how !== 'ufo' && how !== 'hole', flowers: [], rite, lines, line: -1, rushed: false };
    for (const o of also) { scene.bury({ name: now.horses[o.i].name, lane: o.i, x: o.spot }); scene.mood(o.i, { dead: true }); view.stops[o.i] = o.spot; }
    view.death = null; view.away = i; mode = 'funeral'; banner('');
    const s = $('service'); s.className = i % 6 >= 3 ? 'left' : 'right'; s.hidden = false; s.querySelector('.small').textContent = also.length ? 'A joint service, in memory of' : `${rite.title}, in memory of`; s.querySelector('.who').textContent = also.length ? `${h.name} and ${also.length} ${also.length === 1 ? 'other' : 'others'}` : h.name; s.querySelector('.line').textContent = '';
    Sound.play(MUSIC[rite.faith] || 'march'); drawControls();
  }
  function funeral(dt) {
    const f = view.funeral, before = f.t; f.t += dt;
    view.dim = Math.min(1, f.t / 0.6, Math.max(0, (f.end - f.t) / 0.6));
    if (before < 1.8 && f.t >= 1.8) Sound.play('thud');
    if (f.rite.way !== 'burial' && before < f.bury && f.t >= f.bury) Sound.play(f.rite.way === 'science' ? 'wheels' : 'fire');
    if (before < f.bury + 0.7 && f.t >= f.bury + 0.7) Sound.play('thud');
    const line = f.rushed ? f.line : f.t < 1.3 ? -1 : Math.min(f.lines.length - 1, Math.floor((f.t - 1.3) / 2.15));
    if (line !== f.line) { f.line = line; $('service').querySelector('.line').textContent = f.lines[line]; log(f.lines[line]); }
    if (f.t > f.leave) $('service').hidden = true;
    if (f.t < f.end) return;
    const h = now.horses[f.i];
    scene.bury({ name: h.name, lane: f.i, x: f.spot }); scene.mood(f.i, { dead: true });
    view.stops[f.i] = f.spot; view.funeral = null; view.away = undefined; view.focus = undefined; view.dim = 0;
    if (waiting.length) { const e = waiting.shift(); return startDeath(e); }
    if (race.over) { mode = 'race'; banner(race.order.length ? 'That was everyone' : 'Nobody won'); tell(W.empty, f.i, {}, true); return run(0); } // nobody is left to run on
    const ghost = died.some(d => d.how === 'bomb') ? race.runners.findIndex(r => r.state === 'running') : -1; if (ghost >= 0) tell(W.alone, ghost);
    mode = 'gate'; wait = Clock.AGAIN; banner(f.rushed ? 'Off again' : 'Thank you all for coming'); tell(f.rushed ? W.rushed : W.again, f.i); drawControls();
  }
  $('flower').addEventListener('click', () => { if (shared && mode === 'funeral') house.send({ flower: true }); throwFlower(); });
  function throwFlower() {
    const f = view?.funeral; if (!f || f.flowers.length > 40) return;
    f.flowers.push({ dx: (Math.random() - 0.5) * 110, y: 60 + Math.random() * 60, colour: pick(Math.random, ['#d3222a', '#f6f4ec', '#c4457a', '#f4c61e', '#8a52c9']) }); Sound.play('flower');
  }
  $('rush').addEventListener('click', () => {
    const f = view?.funeral; if (!f || f.rushed) return;
    f.rushed = true; f.t = Math.max(f.t, 1.9); f.bury = Math.min(f.bury, f.t); f.leave = Math.min(f.leave, f.bury + 1.3); f.end = f.leave + 1.7;
    $('service').querySelector('.line').textContent = 'Fine.'; Sound.hush(); Sound.play('horn'); drawControls();
  });

  // ---------- who gets what ----------
  function showResult({ horses, order, deaths, settled, back, staked, away, into, everyone }) {
    if (shared) take();
    mode = 'result'; banner(''); Sound.crowd(0); drawPurse(); if (shared) drawTable();
    const net = back - staked, winner = horses[order[0]];
    const money = el('p', { className: 'money' });
    if (!staked) money.textContent = 'You had nothing on it.';
    else money.append(el('span', { className: net >= 0 ? 'up' : 'down', textContent: net > 0 ? `You won ${carrots(net)}.` : net < 0 ? `You lost ${carrots(-net)}.` : 'You broke even.' }), ` ${count(staked)} staked, ${count(back)} back.`);
    const prize = window.Bag.win(horses, settled), xp = levels?.won(settled, horses.map(h => h.name).join('|')), next = el('button', { type: 'button', className: 'primary', textContent: 'Next race' });
    next.addEventListener('click', () => { newRace(); $('stage').scrollIntoView({ block: 'start' }); });
    const row = (h, text, more) => el('li', {}, cloth(h), el('span', { textContent: text }), el('span', { textContent: more }));
    const columns = el('div', { className: 'columns' });
    if (settled.length) columns.append(el('div', {}, el('h3', { textContent: 'Your bets' }), el('ul', {}, ...settled.map(b => { const li = row(horses[b.i], `${horses[b.i].name}, ${KIND[b.kind]} at ${times(b.pays)}`, b.back ? `+${count(b.back)}` : `−${count(b.stake)}`); li.lastChild.className = b.back ? 'up' : 'down'; return li; }))));
    columns.append(el('div', {}, el('h3', { textContent: 'Finish' }), el('ol', {}, ...order.map((i, k) => row(horses[i], horses[i].name, k ? ['', '2nd', '3rd', '4th', '5th', '6th'][k] : '1st, exploded')), ...deaths.map(d => row(horses[d.i], horses[d.i].name, `killed by ${W.how[d.how]}`)))));
    if (everyone?.length) columns.append(el('div', {}, el('h3', { textContent: 'Everyone' }), el('ol', {}, ...everyone.map(b => { const n = b.back - b.staked, li = el('li', {}, el('span', { textContent: b.name }), el('span', { textContent: n > 0 ? `+${count(n)}` : n < 0 ? `−${count(-n)}` : '0' })); li.lastChild.className = n < 0 ? 'down' : 'up'; return li; }))));
    const heirs = deaths.length ? el('p', { textContent: deaths.length === 1 ? `${horses[deaths[0].i].name}'s ${Rites.of(horses[deaths[0].i].name).memorial} stays on the track, and a relative wants revenge.` : `${deaths.length} new gravestones stay on the track, and their relatives want revenge.` }) : '';
    $('result').replaceChildren(...(away ? [el('p', { textContent: 'You left during the race, so it finished without you.' })] : []), el('h2', { textContent: winner ? `${winner.name} won, and is now ${W.into[into]}` : W.nobody }), money, ...(prize ? [window.Bag.card(prize, walk ? null : () => { if (!walk) comeIn(); })] : []), ...(xp ? [xp] : []), next, columns, heirs);
    show('result'); if (net > 0) Sound.play('coins');
    next.focus({ preventScroll: true });
  }

  /** One grave in the cemetery, in the shape of its faith, with the urn beside it if there is one. */
  function grave(f) {
    const rite = Rites.of(f.name), science = rite.way === 'science', sign = science ? 'flask' : rite.symbol, top = el('canvas', { width: 128, height: 88 }), c = top.getContext('2d'); top.setAttribute('aria-hidden', 'true'); c.scale(2, 2);
    if (sign) window.Draw.symbol(c, sign, 32, 23, 17, science ? '#1f4fb4' : rite.faith === 'shinto' ? '#a83222' : '#30363c');
    else { c.fillStyle = '#30363c'; c.font = '700 24px Rockwell, Georgia, serif'; c.textAlign = 'center'; c.fillText('RIP', 32, 32); }
    if (rite.way === 'cremation') window.Draw.urn(c, 56, 43, 1.05);
    return el('li', { className: science ? 'science' : rite.faith }, top, el('h3', { textContent: f.name }), el('p', {}, el('q', { textContent: f.words })), el('p', { textContent: `Race ${f.race}, ${W.how[f.how] || 'the track'}` }), el('p', { textContent: rite.label + ({ cremation: ', cremated', science: ', given to science' }[rite.way] || ', buried') }));
  }
  function drawCemetery() {
    const { fallen, hall } = save, graves = [...fallen].reverse(), jars = [...hall].reverse();
    $('cemetery').replaceChildren(
      el('h2', { textContent: 'Cemetery' }), el('p', { textContent: fallen.length ? 'The newest eight stones are still on the track. Please jump over them.' : 'Nobody has died yet. Give it a race or two.' }),
      el('ul', { className: 'graves' }, ...graves.map(grave)),
      el('h2', { textContent: 'Winners, in jars' }), el('p', { textContent: hall.length ? 'Every winner explodes. The family gets the jar.' : 'No winners yet. The jars are ready.' }),
      el('ul', { className: 'jars' }, ...jars.map(h => el('li', {}, h.name, el('span', { textContent: ` won race ${h.race}. The jar holds ${W.into[h.into] || h.into}.` })))),
      el('h2', { textContent: 'Your record' }), el('p', { textContent: `${count(save.races)} ${save.races === 1 ? 'race' : 'races'}. Most carrots at once: ${count(save.best)}. Times found looking behind the stables: ${count(save.begged)}.` }));
  }
  let career = null, levels = null;
  function go(page) {
    // The career's races are your own, so from the shared course one goes back to racing alone.
    if (page === 'career' && shared) { location.hash = 'career'; return; }
    if (page !== 'races' && walk) leave();
    if (page === 'cemetery') drawCemetery(); else if (page === 'career') career.draw(); else if (page === 'levels') levels.draw();
    for (const id of ['races', 'career', 'levels', 'cemetery']) $(id).hidden = id !== page;
    for (const b of document.querySelectorAll('[data-go]')) b.toggleAttribute('aria-current', b.dataset.go === page);
  }
  for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => go(b.dataset.go));

  // ---------- the career and the levels ----------
  /** What career.js and levelup.js may do here. Carrots on the slip for the next race are not free to spend. */
  const host = {
    // The same on all of someone's devices, and another for everyone else: it decides what is in their packs, and who they race.
    seed: [...owner].reduce((h, c) => window.Horses.mix(h, c.codePointAt(0)), 11),
    count, carrots: () => (shared ? left() : mode === 'card' ? left() : save.carrots),
    spend(id, n) { if (!(n > 0) || n > host.carrots()) return false; purse.add(id, -n); recount(); return true; },
    earn(id, n) { purse.add(id, n); recount(); },
    grant: (id, kind) => career.grant(id, kind), goCareer: () => { if (mode === 'result') newRace(); go('career'); },
    canRace: canRide, race: startRide, sound(name) { Sound.wake(); Sound.play(name); },
  };
  career = window.Career.create($('career'), host); levels = window.LevelUp.create({ page: $('levels'), badge: $('level'), host });
  const drawSound = () => { $('sound').textContent = save.sound ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', String(save.sound)); Sound.set(save.sound); };
  $('sound').addEventListener('click', () => { save.sound = !save.sound; alone.sound = save.sound; keep(); drawSound(); });

  // ---------- together ----------
  let seen = ''; // the others' bets, as last drawn
  let asked = 0; // cheers asked for, some perhaps still on their way
  /** The shared racecourse as it is now, with your carrots there. */
  function take() { const me = house.me; save = { ...house.card.season, carrots: me?.carrots ?? 0, best: me?.best ?? 0, begged: me?.begged ?? 0, pending: null, sound: alone.sound }; if (me) purse.learn(me); }
  /** The race everyone is in, from its start; keepUp() runs to where the others are. */
  function enter() {
    newRace(); asked = own = 0;
    begin(Clock.create(now.horses, now.graves, now.seed)); drawTable();
  }
  function cheersNow() {
    for (const c of house.cheers) {
      if (c.step !== steps || !Race.cheer(race, c.i)) continue;
      const mine = c.by === house.you;
      scene.mood(c.i, { burst: 2.6 }); shoutFrom(c.i, W.cheer.loud, 2); Sound.play('horn'); if (!mine) log(`${c.name} cheers for ${now.horses[c.i].name}.`);
    }
  }
  /** Runs on to where the race is for everyone, quickly and silently if this page was away. */
  function keepUp(dt) {
    if (!['gate', 'race', 'suii', 'death', 'funeral'].includes(mode)) return tick(dt);
    let left = house.elapsed() - own; const away = left > 1;
    if (away) Sound.set(false);
    while (left > 0.001 && mode !== 'after') { const d = Math.min(0.05, left); tick(d); own += d; left -= d; }
    if (away) { Sound.set(save.sound); banner(''); }
  }
  function drawTable() {
    const { players, card, closes, lost } = house, waitingFor = players.filter(p => p.here && !p.ready).map(p => (p.id === house.you ? 'you' : p.name)), secs = closes === null ? 0 : Math.max(0, Math.ceil((closes - performance.now()) / 1000));
    const text = lost ? 'The connection was lost. Trying again.' : closes === null ? 'The race starts when everyone here is ready, or 30 seconds after the first.' : `Starts in ${secs} seconds, or when ${waitingFor.join(' and ')} ${waitingFor.length === 1 && waitingFor[0] !== 'you' ? 'is' : 'are'} ready.`;
    $('table').classList.toggle('idle', closes === null && !lost); // nothing to hurry for: not worth the room while walking around
    $('table').hidden = Boolean(card.running) && !lost; // during a race the cheer button matters more
    if ($('table-says').textContent !== text) $('table-says').textContent = text;
    $('players').replaceChildren(...players.map(p => el('li', { className: p.id === house.you ? 'you' : '' }, el('b', { textContent: p.name }), ` ${carrots(p.carrots)}${p.cucumbers ? `, ${p.cucumbers} cucumbers` : ''}`,
      el('span', { textContent: [p.bets.length ? `${p.bets.length} ${p.bets.length === 1 ? 'bet' : 'bets'}` : '', card.running ? '' : p.ready ? 'ready' : '', p.here ? '' : 'gone'].filter(Boolean).join(', ') }))));
  }
  function join() {
    $('table').hidden = false; show('table');
    house = window.Together.connect((what, m) => {
      const racing = ['gate', 'race', 'suii', 'death', 'funeral', 'after'].includes(mode) && race;
      if (what === 'off') enter();
      else if (what === 'over' && racing && m.seed === now.seed) {
        const mine = m.books[house.you] || { settled: [], back: 0, staked: 0 };
        books = { ...mine, order: m.order, deaths: m.deaths, everyone: Object.values(m.books).sort((a, b) => b.back - b.staked - a.back + a.staked) };
      } else if (what === 'card') {
        if (m.running) { if (!racing || Season.next(m.season).seed !== now.seed) enter(); }
        else if (!(racing && books) && mode !== 'result') newRace();
      } else if (what === 'cheer' && racing && m.step < steps) {
        // It came too late for this page, which has run past it: the race is run again to here, with it.
        const again = Clock.create(now.horses, now.graves, now.seed);
        for (let n = 0; n < steps; n++) { for (const c of house.cheers) if (c.step === n) Race.cheer(again, c.i); Race.step(again); }
        race = view.race = again;
      } else if (what === 'flower') throwFlower();
      if (what === 'players' && mode === 'card' && now) {
        const theirs = JSON.stringify(house.players.map(p => p.id !== house.you && p.bets)), at = document.activeElement?.dataset?.bet;
        take(); if (left() < 0) { bets = [...(house.me?.bets || [])]; drawCard(); } drawSlip(); drawPurse(); // spent elsewhere, the site tore up the slip
        if (theirs !== seen) { seen = theirs; drawCard(); if (at) document.querySelector(`[data-bet="${at}"]`)?.focus({ preventScroll: true }); }
      }
      if (what === 'lost' && mode === 'card' && now) drawSlip();
      if (house.card) drawTable(); else if (what === 'lost') $('table-says').textContent = 'The others cannot be reached without a connection. Trying again; you can race alone meanwhile.';
      if (what === 'card') backIn(); if (what === 'did') walk?.did(m);
    });
    setInterval(() => { if (house.card && house.closes !== null) drawTable(); }, 500);
  }

  // ---------- time ----------
  let last = performance.now(), idle = 1;
  /** Moves everything on by dt seconds. */
  function tick(dt) {
    if (mode === 'gate') { if ((wait -= dt) <= 0) { mode = 'race'; view.frozen = false; view.focus = undefined; if (!steps) { log(W.one(W.off)); banner('They\'re off!'); setTimeout(() => { if (steps && mode === 'race' && !race.order.length) banner(''); }, 1200); } else banner(''); drawControls(); } }
    else if (mode === 'race') run(dt);
    else if (mode === 'suii') suii(dt);
    else if (mode === 'death') { view.death.k += dt / view.death.last; if (view.death.k > Clock.FADE) startFuneral(); }
    else if (mode === 'funeral') funeral(dt);
    else if (mode === 'after') { if ((wait -= dt) <= 0 && books) ride ? showRide() : showResult({ horses: now.horses, order: race.order, deaths: died, into: now.into, ...books }); }
    else if (mode === 'card' && (idle -= dt) < 0) { idle = 1.6 + Math.random() * 1.6; shoutFrom(Math.floor(Math.random() * 6), W.warm, 1.8); }
  }
  function frame(at) {
    // Looking at the cemetery, or at another tab, stops the race: nobody misses a funeral.
    const dt = Math.min(0.05, Math.max(0, (at - last) / 1000)); last = at;
    if (!$('races').hidden && now) { if (shared) keepUp(dt); else tick(dt); view.late = mode === 'race' && !race.over ? Math.min(owed, Race.STEP) : 0; scene.frame(dt, view); }
    requestAnimationFrame(frame);
  }

  // ---------- walking around in 3D ----------
  /** The place as it is now: also half way through a race, with those who have died in it. */
  function arrive() {
    const buried = Object.entries(view.stops).filter(([i]) => !now.graves.some(g => g.lane === Number(i) && g.x === view.stops[i])).map(([i, x]) => ({ name: now.horses[i].name, lane: Number(i), x }));
    walk.set(now.horses, [...now.graves, ...buried], now.seed % 3, { seed: now.seed, fallen: save.fallen, hall: save.hall });
    feelings.forEach((f, i) => walk.mood(i, f));
  }
  /** Someone else at the shared course: their carrots, and what they have on this race. */
  function about(name) {
    const p = house?.players.find(q => q.name === name); if (!p) return el('p', { textContent: 'Looking around.' });
    return el('p', { textContent: `Has ${carrots(p.carrots)}. ${p.bets.length ? `On this race: ${p.bets.map(b => `${b.stake} on ${now.horses[b.i].name} (${KIND[b.kind]})`).join(', ')}.` : 'Nothing on this race.'}` });
  }
  /** From walking around alone to the shared course, and straight in again there. */
  const INSIDE = 'dead-cert.walk';
  function together() { try { sessionStorage.setItem(INSIDE, '1'); } catch { /* then one goes in by hand */ } location.hash = 'together'; }
  function backIn() { try { if (!sessionStorage.getItem(INSIDE)) return; sessionStorage.removeItem(INSIDE); } catch { return; } comeIn(); }
  const loadScript = src => new Promise((ok, no) => { const s = el('script', { src, async: false, onload: ok, onerror: () => { s.remove(); no(new Error(src)); } }); document.body.append(s); });
  let coming = false;
  async function comeIn() {
    if (coming) return;
    if (walk) return leave();
    coming = true; $('walk-says').hidden = false; $('walk-says').textContent = 'Opening the gate';
    try {
      if (!window.Walk3D) for (const src of $('walk').dataset.scripts.split(' ')) await loadScript(src);
      document.body.classList.add('walking'); $('walk').textContent = 'Back to the card';
      walk = window.Walk3D.create($('stage'), { horse: i => runner(i, 'div'), house: () => house, me: () => window.Lobby?.name || house?.me?.name || 'you', person: about, worn: window.Bag.worn, advice: () => (now.prices ? window.Wizard.advice(now.horses, now.graves, now.prices) : null), join: together, act: name => { Sound.wake(); Sound.play(name === 'pat' ? 'snort' : name); }, closed: () => { leave(); $('walk-says').hidden = false; $('walk-says').textContent = 'The 3D view stopped. The races go on here.'; } });
      arrive(); $('walk-says').hidden = true; $('walk').blur();
    } catch (e) {
      console.warn(e); leave(); $('walk-says').hidden = false;
      $('walk-says').textContent = window.Walk3D ? 'This browser cannot show 3D.' : 'The 3D view could not be loaded. Check the connection and try again.';
    }
    coming = false;
  }
  function leave() { walk?.close(); walk = null; delete view.visitor; document.body.classList.remove('walking'); $('walk').textContent = 'Visit the stables'; $('walk-says').hidden = true; }
  $('walk').addEventListener('click', comeIn);
  /** All six horses and their prices, to bet on from wherever you stand. Open or closed, it stays so for the next race. */
  function board(open) { document.body.classList.toggle('betting', open); $('board').setAttribute('aria-expanded', String(open)); $('board').textContent = open ? 'Hide the prices' : 'Place bets'; }
  const boarding = () => document.body.classList.contains('betting');
  $('board').addEventListener('click', () => { board(!boarding()); $('board').blur(); });
  // Escape only closes what lies open. It does not leave the place: in a full screen it is also the key that ends that.
  addEventListener('keydown', e => {
    if (!walk || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { if (walk.back()) e.preventDefault(); else if (boarding() && mode === 'card') { board(false); e.preventDefault(); } }
    else if (e.code === 'KeyB' && mode === 'card' && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) board(!boarding());
  });

  $('together').textContent = shared ? 'Race alone' : 'Race together';
  $('together').addEventListener('click', () => { location.hash = shared ? '' : 'together'; });
  addEventListener('hashchange', () => { if ((location.hash === '#together') !== shared) location.reload(); });
  drawSound(); go(location.hash === '#career' ? 'career' : 'races');
  const told = purse.sync();
  window.addEventListener('online', () => purse.sync()); setInterval(() => { if (purse.waiting && !document.hidden) purse.sync(); }, 30_000);
  window.addEventListener('focus', () => { if (!shared && mode === 'card') purse.sync(); });
  if (shared) told.finally(join); // what was won alone counts here too
  else if (save.pending) {
    const left = Season.next(save), r = Season.finishPending(save), into = intoOf(left.seed); now = left;
    const sums = pay(raceId('out'), () => Season.end(save, r.horses, r.order, r.deaths, { into, epitaph }));
    newRace(); showResult({ horses: r.horses, order: r.order, deaths: r.deaths, into, away: true, ...sums });
  } else newRace();
  if (!shared && career.finishPending()) go('career'); // left half way, that race has been run without you
  requestAnimationFrame(frame);
  window.DeadCert = { get save() { return save; }, get house() { return house; }, get steps() { return steps; }, scene, tick, get mode() { return mode; }, get walk() { return walk; }, get race() { return race; }, get now() { return now; }, get view() { return view; }, get ride() { return ride; }, go };
})();
