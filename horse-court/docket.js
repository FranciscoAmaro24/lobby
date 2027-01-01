/* What is remembered, kept in the account as horse-court.v1: the cases won, and the day a case last paid for being won again.
   And what Felix is paid. The carrots themselves are in the lobby's one purse (dead-cert/purse.js). No DOM. */
(root => {
  'use strict';
  const inNode = typeof module !== 'undefined' && module.exports;
  const { CASES } = inNode ? require('./cases.js') : root.Cases, { LIVES } = inNode ? require('./trial.js') : root.Trial;
  const KEY = 'horse-court.v1';
  /** For a case won the first time, for each life left then, and for winning one again, once a day. */
  const FEE = 150, LIFE = 20, AGAIN = 50;

  /** Anything odd in a saved copy is dropped. */
  function load(text) {
    let d; try { d = JSON.parse(text); } catch { /* nothing saved */ }
    const won = {};
    for (const c of CASES) { const fee = d?.won?.[c.id]; if (Number.isInteger(fee) && fee > 0) won[c.id] = Math.min(fee, FEE + LIFE * LIVES); }
    return { won, again: /^\d{4}-\d\d-\d\d$/.test(d?.again) ? d.again : '', sound: d?.sound !== false };
  }
  /** Each case opens when the one before it is won. */
  const open = (save, i) => i === 0 || !!save.won[CASES[i].id] || !!save.won[CASES[i - 1].id];
  const most = FEE + LIFE * LIVES;
  /** Writes a won case down, and gives what it pays: { id, carrots }. The id names it in the purse, so that it is paid once however
   *  many devices say so. clean: won without losing on the way, which is the only time that lives are paid for. */
  function win(save, id, { lives, clean, day }) {
    if (!save.won[id]) {
      const carrots = FEE + (clean ? LIFE * lives : 0);
      save.won[id] = carrots;
      return { id: `court:${id}`, carrots };
    }
    if (save.again >= day) return { id: null, carrots: 0 };
    save.again = day;
    return { id: `court:again:${day}`, carrots: AGAIN };
  }

  const api = { KEY, FEE, LIFE, AGAIN, most, load, open, win };
  if (inNode) module.exports = api;
  else root.Docket = api;
})(typeof window !== 'undefined' ? window : globalThis);
