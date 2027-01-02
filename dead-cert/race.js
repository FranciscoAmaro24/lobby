/* The race itself: running, jumping, crashing, dying, exploding, and what a bet pays. No DOM, and no clock: step() moves
   it on by STEP seconds. The same horses, seed and cheers always give the same race, so one left half way can be finished. */
(root => {
  'use strict';
  const inNode = typeof module !== 'undefined' && module.exports;
  const { random, mix, QUIRK, isSam } = inNode ? require('./horses.js') : root.Horses;

  const STEP = 1 / 30, LENGTH = 700, FENCES = [110, 225, 340, 455, 570], LEAP = 9, BLAST = 16;
  const CHEERS = 3, MOST_DEATHS = 3, GIVE_UP = 100, LATE = 60;
  /** Things that get into a horse. pace multiplies its speed for a while. */
  const MOODS = {
    butterfly: { pace: 0.45, least: 1.1, most: 1.9, weight: 2 },
    phone: { pace: 0.35, least: 1, most: 1.5, weight: 1 },
    wrong: { pace: -0.35, least: 0.8, most: 1.2, weight: 0.6 },
    zoomies: { pace: 1.35, least: 1.2, most: 1.8, weight: 3 },
    beans: { pace: 1.5, least: 0.6, most: 0.9, weight: 0 },
  };
  /** Ways to go that have nothing to do with fences. */
  const ACTS = ['piano', 'lightning', 'meteor', 'ufo', 'hole', 'missile'], FATES = [...ACTS, 'missile']; // a missile comes twice as often as each of the others

  const NO_QUIRK = { id: 'plain', label: '', text: '', weight: 1, speed: 0, trip: 1, die: 1, act: 1, moods: null, cheer: 1, nose: 0 };
  const between = (rng, a, b) => a + rng() * (b - a);

  /** graves: [{ lane, x }], a stone in one lane that its horse has to jump as well. */
  function create(horses, graves, seed) {
    const rng = random(mix(seed, 202));
    return {
      rng, t: 0, over: false, deaths: 0, order: [], cheers: CHEERS, turn: horses.map((_, i) => i),
      runners: horses.map((horse, i) => {
        const q = { ...NO_QUIRK, ...QUIRK.get(horse.quirk) }, sam = isSam(horse.name), act = rng() < (sam && q.act ? 0.15 : 0.028 * q.act);
        return {
          horse, q, x: 0, v: 0, drift: 0, state: 'running', place: 0, jump: null, mood: null, trip: 0, boost: 0, thrown: 0, nerves: 1,
          base: 20 + (horse.speed - 3) * 0.33 + q.speed + between(rng, -0.25, 0.25),
          fences: [...FENCES.map(x => ({ x, stone: false })), ...graves.filter(g => g.lane === i).map(g => ({ x: g.x, stone: true }))].sort((a, b) => a.x - b.x),
          next: 0,
          fate: act ? { x: between(rng, 60, LENGTH - 60), how: sam ? 'missile' : FATES[Math.floor(rng() * FATES.length)] } : null,
          rocket: horse.quirk === 'rocket' ? between(rng, 0.35, 0.85) * LENGTH : Infinity,
        };
      }),
    };
  }

  /** How a jump will go, decided as the horse takes off. Speeding makes it stumble more, which is the price of cheering, but never die more:
      otherwise the best bet is a funeral, with a few cheers to help it along. */
  function attempt(race, r) {
    const f = r.horse.footing, rush = r.nerves * (r.boost > 0 ? 1.4 : 1);
    const die = (0.052 - 0.0072 * f) * r.q.die, trip = (0.15 - 0.022 * f) * r.q.trip * rush + die * (rush - 1), roll = race.rng();
    if (roll < die) return race.deaths < MOST_DEATHS ? 'die' : 'trip';
    return roll < die + trip ? 'trip' : 'clear';
  }
  function kill(race, r, i, how, events) {
    r.state = 'dead'; r.v = 0; r.jump = null; r.mood = null; r.how = how;
    race.deaths++;
    events.push({ type: 'death', i, how, x: r.x });
  }
  function finish(race, r, i, events) {
    race.order.push(i);
    r.state = 'home'; r.place = race.order.length; r.jump = null; r.mood = null;
    if (r.place > 1) { events.push({ type: 'home', i, place: r.place }); return; }
    r.state = 'exploded';
    events.push({ type: 'explode', i, x: LENGTH });
    // Whoever is close behind is blown over the line.
    race.runners.forEach((o, j) => {
      if (o.state !== 'running' || o.x < LENGTH - BLAST) return;
      o.thrown = 0.9; o.jump = null; o.trip = 0; o.mood = null;
      events.push({ type: 'thrown', i: j });
    });
  }

  function moveOne(race, r, i, events) {
    const { rng } = race;
    if (r.fate && r.x >= r.fate.x) {
      const { how } = r.fate; r.fate = null;
      if (race.deaths < MOST_DEATHS) return kill(race, r, i, how, events);
    }
    // Form wanders: a pull back to the middle, and a push either way.
    r.drift += -r.drift * STEP / 3 + (rng() - 0.5) * 0.62;
    if (r.mood && (r.mood.left -= STEP) <= 0) r.mood = null;
    if (!r.mood && !r.trip && !r.jump && race.t > 2.5 && rng() < STEP / 26 * (1 + (r.q.moods ? 0.9 : 0))) {
      const weights = Object.entries(MOODS).map(([id, m]) => [id, r.horse.quirk === 'blind' && id === 'butterfly' ? 0 : r.q.moods?.[id] ?? m.weight]);
      let at = rng() * weights.reduce((sum, [, w]) => sum + w, 0);
      const [id] = weights.find(([, w]) => (at -= w) < 0) || weights[0], m = MOODS[id];
      r.mood = { id, pace: m.pace, left: between(rng, m.least, m.most) };
      events.push({ type: 'mood', i, mood: id });
    }
    if (r.x >= r.rocket) {
      r.rocket = Infinity; r.trip = 0; r.mood = { id: 'rocket', pace: 1.85, left: 1.9 };
      events.push({ type: 'mood', i, mood: 'rocket' });
    }
    r.boost = Math.max(0, r.boost - STEP); r.trip = Math.max(0, r.trip - STEP);
    let want = (r.base + r.drift) * (r.mood ? r.mood.pace : 1) * (r.boost > 0 ? 1.075 : 1);
    if (r.trip > 0) want *= 0.3;
    if (r.thrown > 0) { r.thrown = Math.max(0, r.thrown - STEP); want = 38; }
    r.v += (want - r.v) * Math.min(1, STEP * (r.thrown > 0 ? 14 : r.x < 30 ? 1.8 : 5));
    r.x = Math.max(0, r.x + r.v * STEP);

    const fence = r.fences[r.next];
    if (!r.jump && fence && !r.thrown && r.x >= fence.x - LEAP / 2) {
      const how = r.horse.quirk === 'ghost' ? 'through' : attempt(race, r);
      r.nerves = 1; // the excitement of a cheer is over after the next fence
      if (how === 'through') r.next++; else r.jump = { from: r.x, to: r.x + LEAP, fence, how };
      if (how === 'clear') events.push({ type: 'jump', i });
      if (r.mood && r.mood.pace < 1) r.mood = null;
    }
    if (r.jump && r.jump.how !== 'clear' && r.x >= fence.x - 1) {
      const { how } = r.jump;
      r.next++; r.jump = null;
      if (how === 'die' && race.deaths < MOST_DEATHS) return kill(race, r, i, fence.stone ? 'stone' : 'fence', events);
      r.trip = between(rng, 0.8, 1.5);
      events.push({ type: 'trip', i, stone: fence.stone });
    } else if (r.jump && r.x >= r.jump.to) { r.next++; r.jump = null; }
    if (r.x + r.q.nose >= LENGTH) finish(race, r, i, events);
  }

  /** Moves everything on by STEP seconds, and tells what happened. */
  function step(race) {
    const events = [];
    if (race.over) return events;
    race.t += STEP;
    // The one in front goes first, so two that cross in the same step finish the right way round.
    // The list is kept from step to step and is nearly in order already, so it is put right by hand: prices() needs this quick.
    const { turn, runners } = race;
    for (let k = 1; k < turn.length; k++) {
      const i = turn[k]; let j = k;
      for (; j > 0 && runners[turn[j - 1]].x < runners[i].x; j--) turn[j] = turn[j - 1];
      turn[j] = i;
    }
    for (const i of turn) {
      const r = runners[i];
      if (r.state === 'running') {
        moveOne(race, r, i, events);
        if (r.state === 'running' && race.t > GIVE_UP) finish(race, r, i, events);
      } else if (r.state === 'home') { r.v *= 0.975; r.x += r.v * STEP; }
    }
    // Revenge for Uncle Sam: everyone still running is bombed at once, more than MOST_DEATHS or not. Those who are home are safe, and a ghost does not notice.
    if (events.some(e => e.type === 'death' && e.how === 'missile' && isSam(runners[e.i].horse.name))) {
      runners.forEach((r, i) => { if (r.state === 'running' && r.horse.quirk !== 'ghost') kill(race, r, i, 'bomb', events); });
      // A ghost cannot lose any more, so nobody has to watch it run all the way: it went on during the funerals, and has LATE metres left.
      const left = runners.filter(r => r.state === 'running'), on = LENGTH - LATE - Math.max(...left.map(r => r.x));
      if (on > 0) for (const r of left) { r.x += on; r.jump = null; while (r.fences[r.next]?.x <= r.x) r.next++; }
    }
    race.over = !runners.some(r => r.state === 'running');
    return events;
  }

  /** Shouting for a horse: faster for a while, and more likely to stumble at the next fence. */
  function cheer(race, i) {
    const r = race.runners[i];
    if (race.over || race.cheers < 1 || !r || r.state !== 'running') return false;
    const strength = r.q.cheer * (r.horse.heart ?? 1); // heart: only a career horse has one (stable.js)
    race.cheers--; r.boost = 1.4 * strength; r.nerves = 1.5; r.trip = Math.min(r.trip, 0.3);
    if (r.mood && r.mood.pace < 1) r.mood = null; // back to work
    return true;
  }

  /** Runs to the end. cheers: [{ step, i }], as they were made. */
  function run(horses, graves, seed, cheers = []) {
    const race = create(horses, graves, seed), deaths = [];
    for (let n = 0; !race.over; n++) {
      for (const c of cheers) if (c.step === n) cheer(race, c.i);
      for (const e of step(race)) if (e.type === 'death') deaths.push(e);
    }
    return { order: race.order, deaths, race };
  }

  // ---------- betting ----------
  const KINDS = ['win', 'place', 'funeral'], PLACES = 2, KEEP = 0.9, MOST = 50;
  /** The stake comes back times this. KEEP is what the bookmaker leaves for you on average. */
  const pays = chance => Math.max(1.05, Math.min(MOST, Math.floor(KEEP / chance * 20) / 20));
  /** Works out what each bet pays by running the race many times over with other luck. That takes about a millisecond a
   *  race, so a page can call more(n) a few at a time and stay awake; pays() is ready when done is true. */
  function bookmaker(horses, graves, seed, runs = 600) {
    const n = horses.map(() => ({ win: 0, place: 0, funeral: 0 })), chance = c => (c + 1) / (runs + horses.length);
    let k = 0;
    return {
      get done() { return k >= runs; },
      more(count) {
        for (const end = Math.min(runs, k + count); k < end; k++) {
          const { order, deaths } = run(horses, graves, mix(seed, 303, k));
          if (order.length) n[order[0]].win++; // after a bombing there may be no winner
          for (const i of order.slice(0, PLACES)) n[i].place++;
          for (const d of deaths) n[d.i].funeral++;
        }
      },
      prices: () => n.map((c, i) => ({ win: pays(chance(c.win)), place: pays(chance(c.place)), funeral: horses[i].quirk === 'ghost' ? null : pays(chance(c.funeral)) })),
    };
  }
  function prices(horses, graves, seed, runs) {
    const b = bookmaker(horses, graves, seed, runs);
    b.more(Infinity);
    return b.prices();
  }
  const wins = (bet, order, deaths) => (bet.kind === 'win' ? order[0] === bet.i : bet.kind === 'place' ? order.slice(0, PLACES).includes(bet.i) : deaths.some(d => d.i === bet.i));
  /** bets: [{ i, kind, stake, pays }]. Gives each one with what it returned, stake included. */
  const settle = (bets, order, deaths) => bets.map(b => ({ ...b, back: wins(b, order, deaths) ? Math.floor(b.stake * b.pays) : 0 }));

  const api = { STEP, LENGTH, FENCES, LEAP, CHEERS, MOST_DEATHS, MOODS, ACTS, KINDS, create, step, cheer, run, bookmaker, prices, settle };
  if (inNode) module.exports = api;
  else root.Race = api;
})(typeof window !== 'undefined' ? window : globalThis);
