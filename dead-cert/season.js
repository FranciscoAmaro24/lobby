/* What Dead Cert remembers, kept in the account as dead-cert.v1: the carrots, the graves on the track, who died, who
   exploded, and whose children are coming back. Which horses run next follows from it. No DOM. */
(root => {
  'use strict';
  const inNode = typeof module !== 'undefined' && module.exports;
  const { mix, field, heirName, RUNNERS, COATS } = inNode ? require('./horses.js') : root.Horses;
  const { LENGTH, FENCES, KINDS, settle, run } = inNode ? require('./race.js') : root.Race;

  const START = 1000, GIFT = 200, LEAST = 10, MOST_GRAVES = 8, REMEMBER = 60;
  const blank = seed => ({ carrots: START, best: START, races: 0, seed: seed >>> 0, graves: [], fallen: [], hall: [], heirs: [], begged: 0, sound: true, pending: null, updated: 0 });

  const object = v => v && typeof v === 'object' && !Array.isArray(v);
  const whole = (n, least = 0, most = 1e12) => Number.isInteger(n) && n >= least && n <= most;
  const name = v => typeof v === 'string' && v.length > 0 && v.length <= 60;
  const list = (v, good, most) => (Array.isArray(v) ? v.filter(x => object(x) && good(x)).slice(-most) : []);
  /** Reads a saved copy. Anything odd in it is dropped. */
  function load(text, seed) {
    let d; try { d = JSON.parse(text); } catch { return blank(seed); }
    if (!object(d)) return blank(seed);
    const s = blank(whole(d.seed, 0, 4294967295) ? d.seed : seed);
    if (whole(d.carrots)) s.carrots = d.carrots;
    s.best = Math.max(s.carrots, whole(d.best) ? d.best : 0);
    for (const k of ['races', 'begged', 'updated']) if (whole(d[k], 0, 1e15)) s[k] = d[k];
    if (typeof d.sound === 'boolean') s.sound = d.sound;
    s.graves = list(d.graves, g => name(g.name) && whole(g.lane, 0, RUNNERS - 1) && Number.isFinite(g.x) && g.x >= 0 && g.x <= LENGTH, MOST_GRAVES);
    s.fallen = list(d.fallen, f => name(f.name) && name(f.how) && whole(f.race) && typeof f.words === 'string', REMEMBER);
    s.hall = list(d.hall, h => name(h.name) && name(h.into) && whole(h.race), REMEMBER);
    s.heirs = list(d.heirs, h => name(h.name) && name(h.parent) && Array.isArray(h.coat) && COATS.some(c => c[0] === h.coat[0] && c[1] === h.coat[1]), RUNNERS);
    if (object(d.pending)) {
      s.pending = {
        bets: list(d.pending.bets, b => whole(b.i, 0, RUNNERS - 1) && KINDS.includes(b.kind) && whole(b.stake, 1) && Number.isFinite(b.pays) && b.pays >= 1 && b.pays <= 100, RUNNERS * KINDS.length),
        cheers: list(d.pending.cheers, c => whole(c.step) && whole(c.i, 0, RUNNERS - 1), 3),
      };
    }
    return s;
  }

  /** The next race: always the same one until it has been run. At most two horses come for revenge at a time. */
  function next(save) {
    const seed = mix(save.seed, save.races);
    return { seed, graves: save.graves, horses: field(seed, { heirs: save.heirs.slice(0, 2), used: [...save.fallen, ...save.hall].map(h => h.name) }) };
  }

  /** Where a horse that died at x is buried: clear of the fences, so there is room to land and take off again. */
  function plot(x) {
    let at = Math.round(x);
    for (const f of FENCES) if (Math.abs(at - f) < 13) at = f + 13;
    return Math.max(30, Math.min(LENGTH - 35, at));
  }
  const bury = (graves, grave) => [...graves.filter(g => g.lane !== grave.lane || Math.abs(g.x - grave.x) >= 13), grave].slice(-MOST_GRAVES);

  /** Takes the stakes, before the race, so leaving in the middle does not give them back. */
  function begin(save, bets) {
    const total = bets.reduce((sum, b) => sum + b.stake, 0);
    if (total > save.carrots) throw new Error('not enough carrots');
    save.carrots -= total;
    save.pending = { bets, cheers: [] };
  }
  /** Puts a race that has been run into the books. into: what the winner exploded into. epitaph(horse, how): what the stone says. */
  function end(save, horses, order, deaths, { into, epitaph }) {
    const settled = settle(save.pending?.bets || [], order, deaths), back = settled.reduce((sum, b) => sum + b.back, 0);
    const race = save.races + 1;
    save.carrots += back; save.best = Math.max(save.best, save.carrots);
    save.heirs = save.heirs.slice(2);
    for (const d of deaths) {
      const h = horses[d.i];
      save.graves = bury(save.graves, { name: h.name, lane: d.i, x: plot(d.x) });
      save.fallen = [...save.fallen, { name: h.name, how: d.how, race, words: epitaph(h, d.how) }].slice(-REMEMBER);
      save.heirs = [...save.heirs, { name: heirName(h.name), parent: h.name, coat: h.coat }].slice(-RUNNERS);
    }
    if (order.length) save.hall = [...save.hall, { name: horses[order[0]].name, into, race }].slice(-REMEMBER);
    save.races = race;
    save.pending = null;
    return { settled, back, staked: settled.reduce((sum, b) => sum + b.stake, 0) };
  }
  /** A race that was left half way is run to its end, cheers and all. */
  const finishPending = save => { const r = next(save); return { horses: r.horses, ...run(r.horses, r.graves, r.seed, save.pending.cheers) }; };

  const broke = save => save.carrots < LEAST && !save.pending;
  function beg(save) { if (!broke(save)) return false; save.carrots += GIFT; save.begged++; return true; }

  const api = { START, GIFT, LEAST, MOST_GRAVES, blank, load, next, plot, begin, end, finishPending, broke, beg };
  if (inNode) module.exports = api;
  else root.Season = api;
})(typeof window !== 'undefined' ? window : globalThis);
