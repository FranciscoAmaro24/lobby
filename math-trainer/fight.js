/* The rules of UFC mode, the Ultimate Figures Championship: answers are punches. No DOM here, so node can test it. */
(function (root) {
  'use strict';
  const HEALTH = 100, ROUNDS = 3, STALL_MS = 8000;
  const FOES = ['The Subtractor', 'Long Division', 'Mean Median'];
  const HURT = { wrong: 12, skipped: 6, stall: 6 };

  const create = (rng = Math.random) => { const foe = Math.floor(rng() * FOES.length); return { me: HEALTH, foe: HEALTH, who: foe, name: FOES[foe], combo: 0 }; };
  /** Quick right answers hit harder, and every third right answer in a row is an uppercut, worth double. */
  const power = ms => (ms < 2000 ? 8 : ms < 4000 ? 6 : 4);
  /** One exchange. what: 'right', 'wrong', 'skipped', or 'stall' for taking too long. Returns who was hit, how hard, and whether it was an uppercut. */
  function blow(f, what, ms = 0) {
    if (over(f)) return null;
    if (what === 'right') {
      const big = ++f.combo % 3 === 0, hurt = power(ms) * (big ? 2 : 1);
      f.foe = Math.max(0, f.foe - hurt);
      return { hit: 'foe', hurt, big };
    }
    f.combo = 0;
    f.me = Math.max(0, f.me - HURT[what]);
    return { hit: 'me', hurt: HURT[what], big: false };
  }
  const over = f => f.me <= 0 || f.foe <= 0;
  /** Rounds share the time out evenly; without a limit each lasts a minute and there is no last one. */
  const round = (gone, limit) => (limit ? Math.min(ROUNDS, Math.floor(gone / (limit / ROUNDS)) + 1) : Math.floor(gone / 60000) + 1);
  /** Damage given less damage taken, and after a knockout a point for each second left. */
  const score = (f, left = 0) => f.me - f.foe + (f.foe <= 0 ? Math.floor(Math.max(0, left) / 1000) : 0);
  function verdict(f, atRound, stopped) {
    if (f.foe <= 0) return `Robaki wins by knockout in round ${atRound}`;
    if (f.me <= 0) return `${f.name} wins by knockout in round ${atRound}`;
    if (stopped) return 'Fight stopped';
    return f.me === f.foe ? 'A draw' : `${f.me > f.foe ? 'Robaki' : f.name} wins on points`;
  }
  const api = { HEALTH, ROUNDS, STALL_MS, FOES, create, blow, over, round, score, verdict };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Fight = api;
})(typeof window !== 'undefined' ? window : globalThis);
