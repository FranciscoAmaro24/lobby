/* What the page and the site have to agree on for a race run together: when each step of it happens, funerals included,
   whose horse a cheer is for, and what is written down after. No DOM, and no clock of its own. */
(root => {
  'use strict';
  const inNode = typeof module !== 'undefined' && module.exports;
  const { random, mix, pick, fill } = inNode ? require('./horses.js') : root.Horses, Race = inNode ? require('./race.js') : root.Race, Rites = inNode ? require('./rites.js') : root.Rites;

  /** In seconds: from the bugle to the start, a funeral, from the end of one to running again, and what the winner does before it explodes. */
  const GATE = 1.7, FUNERAL = 10.9, AGAIN = 1.1, SUII = 2.9, LANDS = 1.25, FADE = 1.12, SOON = 6;
  const LAST = { piano: 2, ufo: 2.6, meteor: 1.9, lightning: 1.9, hole: 1.8, missile: 2, bomb: 3 }, dying = how => LAST[how] || 1.6;

  /** A race for many: how often each person may cheer is counted by the site, not here. */
  const create = (horses, graves, seed) => Object.assign(Race.create(horses, graves, seed), { cheers: Infinity });
  const ease = t => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
  /** The winner's SUIIII, t seconds in, each from 0 to 1. run: still running; crouch: down for the jump, and on landing; lift: how high;
   *  turn: how far round; rear: up on its hind legs; fling: forelegs from up in the air to down and out; swell: about to go. */
  function suii(t) {
    const p = Math.max(0, Math.min(1, (t - 0.5) / (LANDS - 0.5))), dip = at => Math.max(0, 1 - Math.abs(t - at) / 0.16);
    return { run: 1 - ease(t / 0.35), crouch: Math.max(dip(0.42), dip(LANDS + 0.08)), lift: Math.sin(p * Math.PI), turn: ease(p), rear: ease((t - 0.45) / 0.3), fling: ease((t - LANDS + 0.12) / 0.16), swell: ease((t - SUII + 0.3) / 0.3) };
  }
  /** The whole race ahead of time. stops: [{ step, long }], the funerals and the winner's SUIIII. refused: cheers for a horse that was not running. */
  /** The bombed die together and share one funeral, so only the first of them takes time. */
  const scenes = deaths => deaths.filter((d, k) => d.how !== 'bomb' || deaths.findIndex(o => o.how === 'bomb') === k);
  function plan(horses, graves, seed, cheers = []) {
    const race = create(horses, graves, seed), deaths = [], stops = [], refused = [];
    let step = 0;
    for (; !race.over; step++) {
      for (const c of cheers) if (c.step === step && !Race.cheer(race, c.i)) refused.push(c);
      const events = Race.step(race), dead = events.filter(e => e.type === 'death');
      if (events.some(e => e.type === 'explode')) stops.push({ step: step + 1, long: SUII });
      if (dead.length) { deaths.push(...dead); stops.push({ step: step + 1, long: scenes(dead).reduce((sum, d) => sum + dying(d.how) * FADE + FUNERAL, race.over ? 0 : AGAIN) }); } // with nobody left, nobody runs again
    }
    return { order: race.order, deaths, stops, steps: step, refused, seconds: GATE + step * Race.STEP + stops.reduce((sum, s) => sum + s.long, 0) };
  }
  /** How many steps have been run after so many seconds. */
  function stepAt(planned, seconds) {
    let t = seconds - GATE;
    for (const s of planned.stops) {
      if (t < s.step * Race.STEP) break;
      t = Math.max(s.step * Race.STEP, t - s.long);
    }
    return Math.max(0, Math.min(planned.steps, Math.floor(t / Race.STEP + 1e-6)));
  }
  /** The horse someone shouts for: the one they have most on to do well, or -1. */
  function favourite(bets) { const good = bets.filter(b => b.kind !== 'funeral').sort((a, b) => b.stake - a.stake); return good.length ? good[0].i : -1; }
  /** What the winner explodes into. */
  const into = (words, seed) => pick(random(mix(seed, 404)), Object.keys(words.into));
  /** What the stone says: the same words on the track, in the cemetery and in the results. */
  function epitaph(words, fallen, seed, h, how) {
    const used = fallen.slice(-8).map(f => f.words), all = words.epitaphs(how, Rites.of(h.name).way), fresh = all.filter(e => !used.includes(fill(e, h))), options = fresh.length ? fresh : all;
    return fill(options[mix(seed, h.number) % options.length], h);
  }
  const api = { GATE, FUNERAL, AGAIN, SUII, LANDS, FADE, SOON, scenes, dying, suii, create, plan, stepAt, favourite, into, epitaph };
  if (inNode) module.exports = api;
  else root.Clock = api;
})(typeof window !== 'undefined' ? window : globalThis);
