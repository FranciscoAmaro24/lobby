/* Levels, for betting: a race that ends in a profit gives XP, and each level gives something. Kept in the account as
   dead-cert.levels.v1: { xp: { device: n }, claimed: { level: 1 }, updated }. Each device counts only its own XP, so two copies are
   joined by taking the larger count for each device, and nothing is lost or doubled. No DOM; levelup.js is the page's part. */
(root => {
  'use strict';
  const MOST = 1e7, DEVICES = 200, ENOUGH = 25; // ENOUGH: with fewer carrots than this on a race, it counts for less
  const FIRST = 80, STEP = 15; // XP from level 1 to 2, and how much more each level after it takes
  const object = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), whole = (n, least, most) => Number.isInteger(n) && n >= least && n <= most;
  /** A device's name. No underscores, so nothing that means something to an object gets in. */
  const isDevice = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/i.test(id);

  /** The XP at which a level begins. */
  const from = level => FIRST * (level - 1) + STEP * (level - 1) * (level - 2) / 2;
  function at(xp) {
    const have = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0, b = FIRST - STEP / 2;
    let level = 1 + Math.floor((Math.sqrt(b * b + 2 * STEP * have) - b) / STEP);
    while (from(level + 1) <= have) level++; while (from(level) > have) level--; // the root may be a hair off at a threshold
    return { level, into: have - from(level), need: from(level + 1) - from(level) };
  }
  const TOP = at(MOST).level;

  /** Reads a saved copy. Anything odd in it is dropped. */
  function load(text) {
    let d = null; try { d = JSON.parse(text); } catch { /* none, or broken */ }
    d = object(d);
    return {
      xp: Object.fromEntries(Object.entries(object(d.xp)).filter(([id, n]) => isDevice(id) && whole(n, 1, MOST)).slice(0, DEVICES)),
      claimed: Object.fromEntries(Object.entries(object(d.claimed)).filter(([k, v]) => v === 1 && /^[1-9]\d*$/.test(k) && whole(+k, 2, TOP))),
      updated: whole(d.updated, 0, 1e15) ? d.updated : 0,
    };
  }
  const total = save => Math.min(MOST, Object.values(save.xp).reduce((a, b) => a + b, 0));
  function add(save, device, xp) { save.xp[device] = Math.min(MOST, (save.xp[device] || 0) + xp); }

  /** What a race was worth, from the bets as Race.settle gives them. */
  function xpFor(settled) {
    const staked = settled.reduce((sum, b) => sum + b.stake, 0), profit = settled.reduce((sum, b) => sum + b.back, 0) - staked;
    if (!(profit > 0)) return 0;
    const odds = Math.max(1, ...settled.filter(b => b.back > 0).map(b => b.pays));
    return Math.max(1, Math.round(22 * Math.log2(1 + profit / 20) * (1 + Math.log2(odds) / 4) * Math.min(1, staked / ENOUGH)));
  }

  const TITLES = [[1, 'Someone in the crowd'], [5, 'Beginner with a system'], [10, 'Regular'], [15, 'Carrot investor'], [20, 'Expert, by own account'], [25, 'Known to the bookmaker'],
    [30, 'Owner of a lucky sock'], [35, 'Banned from one racecourse'], [40, 'Professional mourner'], [45, 'Banned from three racecourses'], [50, 'The bookmaker\'s problem'],
    [60, 'Dead cert'], [70, 'Has a bench named after them'], [80, 'Has the racecourse named after them'], [90, 'Older than the grass'], [100, 'Still here']];
  const titleAt = level => (TITLES.findLast(([from]) => from <= level) || TITLES[0])[1];

  /** What the levels between the milestones give, by their last digit. 0 is a milestone. */
  const ROUND = [null, 'carrots', 'paper', 'prize', 'carrots', 'nosebag', 'prize', 'paper', 'carrots', 'prize'];
  function rewardFor(level) {
    if (!Number.isInteger(level) || level < 2) return {};
    const title = TITLES.find(([from]) => from === level)?.[1], carrots = Math.min(1000, 100 + 10 * level), kind = ROUND[level % 10];
    const reward = !kind ? { carrots: Math.min(5000, 50 * level), pack: level < 20 ? 'horsebox' : 'velvet', prize: true }
      : kind === 'carrots' ? { carrots } : kind === 'prize' ? { prize: true }
        : kind === 'nosebag' ? { carrots, pack: level < 25 ? 'nosebag' : 'horsebox' } : { pack: level < 30 ? 'paper' : 'nosebag' };
    return title ? { ...reward, title } : reward;
  }
  /** The levels reached and not claimed yet, in order. */
  function due(save) {
    const { level } = at(total(save)), out = [];
    for (let n = 2; n <= level; n++) if (!save.claimed[n]) out.push(n);
    return out;
  }
  /** The part of the reward track to show at first: a few levels back, and on to a milestone. */
  function track(level) { const first = Math.max(2, level - 5); return { first, last: Math.ceil((first + 14) / 10) * 10 }; }

  const api = { MOST, isDevice, load, total, add, xpFor, from, at, rewardFor, titleAt, due, track };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Levels = api;
})(typeof window !== 'undefined' ? window : globalThis);
