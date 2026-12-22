/* A Watashiwa duel: each question is Kana practice, and each answer is an attack. Answers are kept in Kana's own progress
   exactly as Kana's Practice keeps them (kana-trainer/app.js: next, right, miss, finish), so Kana's chart and the larp
   meter see them: a new kana is shown with its answer and neither timed nor recorded; after a miss the answer must be
   given before going on, and that is not recorded either; a missed kana comes back three questions later. Running out of
   time is a miss. Time is measured from when the question can be read (or heard) to the answer, without pauses.
   No page here: it runs in node for the tests and in the page as window.Duel. */
(root => {
  const inNode = typeof module !== 'undefined' && module.exports;
  const Areas = () => inNode ? require('./areas.js') : root.Areas;
  const HEALTH = 100, BASE = 25;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  /** Quicker answers hit harder: about 36 at 0.9 seconds, 23 at 3.5, never under 10. */
  const hurtFor = ms => Math.round(BASE * clamp(1.6 - ms / 5000, 0.4, 1.5));

  /**
   * store: { read() -> Kana's saved progress (an object), write(change) } where write reads the progress again, lets
   * change(progress) alter it, and saves it, so another tab's answers in between are kept.
   */
  function create({ K, W, area, enemy, store, rng = Math.random, now = () => performance.now() }) {
    return { K, W, area, enemy, store, rng, now, me: HEALTH, foe: enemy.health, q: null, over: null, ended: false,
      log: [], asked: [], recent: [], due: [], lastFresh: false, start: 0, pausedAt: null,
      keys: enemy.mode === 'word' ? [] : Areas().keys(area, enemy.mode) };
  }
  const filled = s => {
    s.facts = s.facts && typeof s.facts === 'object' ? s.facts : {};
    s.stats = s.stats && typeof s.stats === 'object' ? s.stats : {};
    s.words = s.words && typeof s.words === 'object' ? s.words : {};
    s.history = Array.isArray(s.history) ? s.history : [];
    return s;
  };
  const read = d => filled(d.store.read() || {});
  const write = (d, change) => d.store.write(s => change(filled(s)));
  const startClock = d => { d.start = d.now(); d.pausedAt = null; };

  /** The question to answer now: the same one until it is answered right. */
  function ask(d) {
    if (d.over) return null;
    if (d.q && !d.q.done) return d.q;
    const { K, W, enemy } = d, base = { mode: enemy.mode, fresh: false, retyping: false, done: false, seconds: enemy.seconds };
    if (enemy.mode === 'word') {
      const word = W.pick(read(d).words, d.recent, d.rng);
      d.recent = [...d.recent, word.id].slice(-4);
      d.q = { ...base, key: word.id, text: word.id, romaji: word.romaji, meaning: word.meaning, word };
      note(d);
    } else {
      let key, fresh = false;
      const due = d.due.findIndex(x => x.at <= d.log.length);
      if (due >= 0) key = d.due.splice(due, 1)[0].key;
      else ({ key, fresh } = K.pick(read(d).facts, d.keys, { rng: d.rng, recent: d.recent, lastFresh: d.lastFresh }));
      const { item, script } = K.parseKey(key);
      write(d, s => { if (fresh) K.introduce(s.facts, key); K.count(s.stats, key, 'seen'); });
      d.lastFresh = fresh;
      d.recent = [...d.recent, key].slice(-4);
      d.q = { ...base, key, item, script, fresh, seconds: fresh ? null : enemy.seconds, text: K.kana(item, script), romaji: item.romaji };
      note(d);
      if (enemy.mode !== 'read') {
        d.q.items = K.options(item, script, d.keys.map(k => K.parseKey(k).item), d.rng);
        d.q.options = d.q.items.map(o => K.kana(o, script));
      }
    }
    ready(d); // a pause, if any, goes on
    return d.q;
  }
  /** How long the question has been readable, in ms, leaving out pauses. */
  const elapsed = d => (d.pausedAt ?? d.now()) - d.start;
  function pause(d) { if (d.pausedAt === null) d.pausedAt = d.now(); }
  function resume(d) { if (d.pausedAt !== null) { d.start += d.now() - d.pausedAt; d.pausedAt = null; } }
  /** The question can be read or heard from now on (after an animation, or once it has been said). */
  function ready(d) { const paused = d.pausedAt !== null; startClock(d); if (paused) d.pausedAt = d.start; }

  /** right, wrong, or partial while the typed answer is still the start of a right one. */
  function judge(d, q, given) {
    if (q.items) return Number.isInteger(given) && q.items[given] === q.item ? 'right' : 'wrong';
    const t = String(given ?? '').toLowerCase().replace(/[^a-z]/g, '');
    if (q.mode === 'word') return t === q.romaji ? 'right' : q.romaji.startsWith(t) ? 'partial' : 'wrong';
    return d.K.check(q.item, t);
  }
  // Every question asked, for the summary when the fight ends.
  function note(d) { d.q.entry = d.asked.push({ text: d.q.text, romaji: d.q.romaji, meaning: d.q.meaning || null, missed: false }) - 1; }
  const result = (outcome, hit, d) => ({ outcome, hit, over: d.over });

  /** An answer: typed text (read, words) or the chosen option's index (recall, listen). */
  function answer(d, given) {
    const q = d.q;
    if (!q || q.done || d.over) return null;
    const outcome = judge(d, q, given);
    if (outcome === 'partial') return result('partial', null, d);
    if (outcome === 'wrong') return q.retyping || q.fresh ? result('wrong', null, d) : miss(d);
    q.done = true;
    if (q.retyping) return result('right', null, d);
    let hurt;
    if (q.fresh) hurt = Math.round(BASE * 0.6);
    else {
      const ms = Math.round(elapsed(d));
      write(d, s => {
        if (q.mode === 'word') d.W.record(s.words, q.key, true);
        else { d.K.record(s.facts, q.key, ms); d.K.count(s.stats, q.key, 'right', ms); }
      });
      d.log.push({ key: q.key, ms });
      hurt = hurtFor(ms);
    }
    d.foe = Math.max(0, d.foe - hurt);
    if (!d.foe) d.over = 'won';
    return result('right', { who: 'enemy', hurt }, d);
  }
  function miss(d) {
    const q = d.q;
    write(d, s => {
      if (q.mode === 'word') d.W.record(s.words, q.key, false);
      else { d.K.record(s.facts, q.key, null); d.K.count(s.stats, q.key, 'wrong'); }
    });
    d.log.push({ key: q.key, ms: null });
    if (q.mode !== 'word') d.due.push({ key: q.key, at: d.log.length + 3 });
    q.retyping = true;
    if (d.asked[q.entry]) d.asked[q.entry].missed = true;
    d.me = Math.max(0, d.me - d.enemy.hit);
    if (!d.me) d.over = 'lost';
    return result('wrong', { who: 'me', hurt: d.enemy.hit }, d);
  }
  /** The enemy's time ran out: a miss, unless the question is new or being retyped (those have no time limit). */
  function timeout(d) {
    const q = d.q;
    if (!q || q.done || q.fresh || q.retyping || d.over) return null;
    return miss(d);
  }
  /** Once, when the duel is left: what Kana's chart remembers after a session, if anything was answered. */
  function end(d) {
    if (d.ended) return;
    d.ended = true;
    if (!d.log.length || d.enemy.mode === 'word') return;
    const { K } = d, mode = d.enemy.mode, scripts = [...new Set(d.log.map(l => K.parseKey(l.key).script))];
    write(d, s => {
      for (const script of scripts) s.history.push({ at: Date.now(), mode, script, known: K.summary(s.facts, K.ITEMS.map(i => K.factKey(mode, script, i))).known });
      s.history = s.history.slice(-2000);
    });
  }

  /** One answer given somewhere else (a duel with another player): ms for a right one, null for a wrong one. */
  function practice(K, store, key, ms) {
    const { mode, script, item } = K.parseKey(String(key));
    if (!item || !Object.hasOwn(K.SCRIPTS, script) || !Object.hasOwn(K.MODES, mode)) return;
    store.write(s => { const f = filled(s); K.record(f.facts, key, ms); K.count(f.stats, key, ms === null ? 'wrong' : 'right', ms ?? undefined); });
  }
  const api = { HEALTH, hurtFor, create, ask, answer, timeout, elapsed, pause, resume, ready, end, practice };
  if (inNode) module.exports = api;
  else root.Duel = api;
})(typeof window !== 'undefined' ? window : globalThis);
