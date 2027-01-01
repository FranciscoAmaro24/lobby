/* Joins two copies of an app's progress, when two devices both changed it. No DOM here, so node can test it. */
(function (root) {
  'use strict';
  const list = v => (Array.isArray(v) ? v : []), object = v => (v && typeof v === 'object' ? v : {});
  const byTime = (a, b) => [...new Map([...list(b), ...list(a)].map(x => [x.at, x])).values()].sort((x, y) => x.at - y.at);
  const latest = v => Math.max(0, ...list(v).map(h => h.at));
  const keysOf = (a, b) => new Set([...Object.keys(object(a)), ...Object.keys(object(b))]);

  const MERGE = {
    'math-trainer.v1': (a, b) => ({ ...b, ...a, sessions: byTime(a.sessions, b.sessions) }),
    // A fact holds its last six times, so the two lists cannot be joined: keep the longer, or the more recently used copy.
    'math-trainer.tables.v1': (a, b) => {
      const facts = {}, aIsNewer = latest(a.history) >= latest(b.history);
      for (const k of keysOf(a.facts, b.facts)) {
        const x = list(a.facts?.[k]), y = list(b.facts?.[k]);
        facts[k] = x.length === y.length ? (aIsNewer ? x : y) : x.length > y.length ? x : y;
      }
      return { ...b, ...a, facts, history: byTime(a.history, b.history) };
    },
    // Each kana keeps the copy that was practised last.
    'kana-trainer.v1': (a, b) => {
      const facts = {}, stats = {};
      const rank = (d, k) => (d.facts?.[k] ? [d.stats?.[k]?.last || 0, d.stats?.[k]?.seen || 0] : [-1, -1]);
      for (const k of keysOf(a.facts, b.facts)) {
        const [x, y] = [rank(a, k), rank(b, k)], from = x[0] > y[0] || (x[0] === y[0] && x[1] >= y[1]) ? a : b;
        facts[k] = from.facts[k];
        if (from.stats?.[k]) stats[k] = from.stats[k];
      }
      const words = {};
      for (const k of keysOf(a.words, b.words)) words[k] = (a.words?.[k]?.last ?? -1) >= (b.words?.[k]?.last ?? -1) ? a.words[k] : b.words[k];
      // The Words tab's sessions, and what was seen, from both devices; its settings from this one.
      const reading = a.reading || b.reading ? { reading: { ...object(b.reading), ...object(a.reading), runs: byTime(a.reading?.runs, b.reading?.runs),
        seen: [...new Set([...list(a.reading?.seen), ...list(b.reading?.seen)])] } } : {};
      return { ...b, ...a, facts, stats, ...(a.words || b.words ? { words } : {}), ...reading, history: byTime(a.history, b.history) };
    },
  };
  // Watashiwa: the most beaten in each area, and the most of each thing found, from either device; where you stood, what
  // is worn and the settings from the later copy.
  const most = (x, y) => { const out = {}; for (const k of keysOf(x, y)) out[k] = Math.max(Number(object(x)[k]) || 0, Number(object(y)[k]) || 0); return out; };
  MERGE['watashiwa.v1'] = (a, b) => {
    const later = (b.updated || 0) > (a.updated || 0) ? b : a;
    return { ...a, ...later, beaten: most(a.beaten, b.beaten), ...(a.items || b.items ? { items: most(a.items, b.items) } : {}) };
  };
  // Dead Cert: carrots won on one device cannot be added to those lost on another, so the later copy is the one that counts.
  MERGE['dead-cert.v1'] = (a, b) => ((b.updated || 0) > (a.updated || 0) ? b : a);
  // Its prizes: everything won on either device, worn as on the later one.
  MERGE['dead-cert.prizes.v1'] = (a, b) => ({ ...((b.updated || 0) > (a.updated || 0) ? b : a), items: most(a.items, b.items) });
  // Its levels: each device counts its own XP, so the larger copy of each count is the newer one, and they add up. A reward claimed on either is claimed.
  MERGE['dead-cert.levels.v1'] = (a, b) => ({ ...((b.updated || 0) > (a.updated || 0) ? b : a), xp: most(a.xp, b.xp), claimed: most(a.claimed, b.claimed) });
  // Its career: packs and horses from both. 0 is a pack that was opened or a horse that was sold, and that is for good, or it would come
  // back from the other device to be sold again. The league, as the carrots above, is the later copy's.
  const gone = (x, y) => { const out = {}; for (const k of keysOf(x, y)) out[k] = object(x)[k] === 0 || object(y)[k] === 0 ? 0 : object(x)[k] ?? object(y)[k]; return out; };
  MERGE['dead-cert.career.v1'] = (a, b) => ({ ...((b.updated || 0) > (a.updated || 0) ? b : a), packs: gone(a.packs, b.packs), cards: gone(a.cards, b.cards) });
  // Neigh, Your Honour: a case won on either device is won, and the later day on which an old one paid.
  MERGE['horse-court.v1'] = (a, b) => ({ ...b, ...a, won: most(a.won, b.won), again: [a.again, b.again].map(d => String(d || '')).sort().at(-1) });
  // The prompting course: lessons done on either device are done.
  MERGE['prompt-course.v1'] = (a, b) => ({ ...b, ...a, done: [...new Set([...list(b.done), ...list(a.done)])] });
  // Kana in Turkish, for whoever gets it (kana-trainer/turkish.js), and Kanji keep the same shape.
  MERGE['kana-trainer.tr.v1'] = MERGE['kana-trainer.v1'];
  MERGE['kanji-trainer.v1'] = MERGE['kana-trainer.v1'];
  /** mine wins where the two cannot be joined, such as settings. */
  function merge(key, mine, theirs) {
    if (!theirs) return mine;
    if (!mine) return theirs;
    return MERGE[key] ? MERGE[key](mine, theirs) : mine;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { merge };
  else root.LobbyMerge = { merge };
})(globalThis);
