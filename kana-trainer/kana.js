/* Kana data and the practice rules. No DOM here, so node can test it. */
(function (root) {
  'use strict';

  // ---------- the kana ----------
  // One line per row of the chart. Cells are separated by spaces, '-' is an empty cell,
  // and spellings after the first are other accepted romanisations (Kunrei and Nihon-shiki).
  const ROW_TEXT = [
    ['basic', 'あ い う え お', 'a i u e o'],
    ['basic', 'か き く け こ', 'ka ki ku ke ko'],
    ['basic', 'さ し す せ そ', 'sa shi/si su se so'],
    ['basic', 'た ち つ て と', 'ta chi/ti tsu/tu te to'],
    ['basic', 'な に ぬ ね の', 'na ni nu ne no'],
    ['basic', 'は ひ ふ へ ほ', 'ha hi fu/hu he ho'],
    ['basic', 'ま み む め も', 'ma mi mu me mo'],
    ['basic', 'や - ゆ - よ', 'ya - yu - yo'],
    ['basic', 'ら り る れ ろ', 'ra ri ru re ro'],
    ['basic', 'わ - - - を', 'wa - - - wo/o'],
    ['basic', 'ん - - - -', 'n/nn - - - -'],
    ['voiced', 'が ぎ ぐ げ ご', 'ga gi gu ge go'],
    ['voiced', 'ざ じ ず ぜ ぞ', 'za ji/zi zu ze zo'],
    ['voiced', 'だ ぢ づ で ど', 'da ji/di/zi zu/du de do'],
    ['voiced', 'ば び ぶ べ ぼ', 'ba bi bu be bo'],
    ['voiced', 'ぱ ぴ ぷ ぺ ぽ', 'pa pi pu pe po'],
    ['combo', 'きゃ きゅ きょ', 'kya kyu kyo'],
    ['combo', 'しゃ しゅ しょ', 'sha/sya shu/syu sho/syo'],
    ['combo', 'ちゃ ちゅ ちょ', 'cha/tya/cya chu/tyu/cyu cho/tyo/cyo'],
    ['combo', 'にゃ にゅ にょ', 'nya nyu nyo'],
    ['combo', 'ひゃ ひゅ ひょ', 'hya hyu hyo'],
    ['combo', 'みゃ みゅ みょ', 'mya myu myo'],
    ['combo', 'りゃ りゅ りょ', 'rya ryu ryo'],
    ['combo', 'ぎゃ ぎゅ ぎょ', 'gya gyu gyo'],
    ['combo', 'じゃ じゅ じょ', 'ja/zya/jya ju/zyu/jyu jo/zyo/jyo'],
    ['combo', 'びゃ びゅ びょ', 'bya byu byo'],
    ['combo', 'ぴゃ ぴゅ ぴょ', 'pya pyu pyo'],
  ];
  const GROUPS = [
    { id: 'basic', name: 'Basic', columns: ['a', 'i', 'u', 'e', 'o'] },
    { id: 'voiced', name: 'Dakuten and handakuten', columns: ['a', 'i', 'u', 'e', 'o'] },
    { id: 'combo', name: 'Combinations', columns: ['ya', 'yu', 'yo'] },
  ];

  /** Hiragana and katakana sit 0x60 apart in Unicode, ぁ..ゖ and ァ..ヶ. */
  const shift = (s, from, by) => [...s].map(c => { const n = c.codePointAt(0); return n >= from && n <= from + 0x55 ? String.fromCodePoint(n + by) : c; }).join('');
  const toKata = s => shift(s, 0x3041, 0x60);
  const toHira = s => shift(s, 0x30a1, -0x60);
  const SCRIPTS = { h: 'Hiragana', k: 'Katakana' };
  const kana = (item, script) => (script === 'k' ? toKata(item.id) : item.id);

  // Shapes that are easy to mix up, per script. They become the first wrong options in a choice question.
  const LOOKS = {
    h: ['あお', 'ぬめ', 'ねれわ', 'るろ', 'さちき', 'はほけ', 'いり', 'こに', 'しつ', 'まも', 'うら', 'くへ', 'たな', 'ゆよ'],
    k: ['シツ', 'ソン', 'ソリ', 'ンノ', 'クケタ', 'ウワフ', 'フヲラ', 'チテ', 'ナメ', 'スヌ', 'コロユ', 'アマ', 'ルレ', 'セサ', 'ホオ', 'エユ', 'ヤセ', 'ムヤ'],
  };
  const LOOK_IDS = Object.fromEntries(Object.entries(LOOKS).map(([s, groups]) => [s, groups.map(g => [...toHira(g)])]));
  function lookalikes(item, script, BY_ID) {
    // A combination looks like the combinations whose first kana looks like its first kana.
    const head = [...item.id][0], tail = item.id.slice(head.length);
    const heads = new Set(LOOK_IDS[script].filter(g => g.includes(head)).flat());
    heads.delete(head);
    return [...heads].map(h => BY_ID.get(h + tail)).filter(Boolean);
  }

  // ---------- the practice rules, for any chart ----------
  /**
   * Everything practice needs for one chart. language says how the page talks about it (see JAPANESE below).
   * kana(item, script) is how an item is written in a script; lookalikes(item, script, BY_ID) the items easy to mix it up with.
   */
  function build({ rows: rowText, groups: GROUPS, scripts: SCRIPTS, kana, lookalikes, language: LANGUAGE, goal: GOAL = 1500 }) {
    const ITEMS = [], ROWS = [];
    for (const [group, kana, romaji] of rowText) {
      const ks = kana.split(' '), rs = romaji.split(' ');
      if (ks.length !== rs.length) throw new Error(`Row ${kana} does not match ${romaji}`);
      const cells = ks.map((k, col) => {
        if (k === '-') return null;
        const spellings = rs[col].split('/');
        const item = { id: k, romaji: spellings[0], spellings, group, col, row: null };
        ITEMS.push(item);
        return item;
      });
      const first = cells.find(Boolean);
      const row = { id: first.romaji, group, label: first.id, cells };
      for (const c of cells) if (c) c.row = row.id;
      ROWS.push(row);
    }
    const BY_ID = new Map(ITEMS.map(i => [i.id, i]));
    const ROW_BY_ID = new Map(ROWS.map(r => [r.id, r]));

    /** Two items that share a spelling sound the same (じ and ぢ, お and を), so they never appear as options together. */
    const sameSound = (a, b) => a.spellings.some(s => b.spellings.includes(s));

    // ---------- typed answers ----------
    /** 'right' once the text is a full spelling, 'partial' while it can still become one, else 'wrong'. */
    function check(item, text) {
      const t = text.trim().toLowerCase();
      if (item.spellings.includes(t)) return 'right';
      return item.spellings.some(s => s.startsWith(t)) ? 'partial' : 'wrong';
    }

    // ---------- random helpers (rng is injectable, for tests) ----------
    function seeded(seed) {
      return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function shuffle(rng, list) {
      const a = list.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    }
    function weighted(rng, keys, weight) {
      const total = keys.reduce((t, k) => t + weight[k], 0);
      let r = rng() * total;
      for (const k of keys) { r -= weight[k]; if (r < 0) return k; }
      return keys[keys.length - 1];
    }

    /**
     * Four options for a choice question: up to two look-alikes first, then kana from the same row or column
     * and from what is being studied. Never a kana that sounds the same. The answer's place is uniform.
     */
    function options(item, script, pool, rng = Math.random, n = 4) {
      const ok = c => c !== item && !sameSound(c, item);
      const near = c => c.group === item.group && (c.row === item.row || c.col === item.col);
      const looks = shuffle(rng, lookalikes(item, script, BY_ID).filter(ok)).slice(0, 2);
      const close = shuffle(rng, [...new Set([...pool, ...ITEMS.filter(near)])].filter(ok));
      const rest = shuffle(rng, ITEMS.filter(c => ok(c) && c.group === item.group));
      const out = [];
      for (const c of [...looks, ...close, ...rest, ...shuffle(rng, ITEMS.filter(ok))]) {
        if (out.length === n - 1) break;
        if (!out.includes(c) && !out.some(o => sameSound(o, c))) out.push(c);
      }
      out.splice(Math.floor(rng() * (out.length + 1)), 0, item);
      return out;
    }

    // ---------- what has been learned ----------
    // A fact is one kana in one script and one mode, keyed "mode:script:kana". It keeps its last six
    // attempts: time in ms if right, -1 if wrong. An empty list means it has been introduced but not yet answered.
    const KEEP = 6, NEW_AT_ONCE = 4; // GOAL, the time in ms a known one must beat, comes from the language
    const MODES = { read: 'Read', recall: 'Recall', listen: 'Listen' };
    const factKey = (mode, script, item) => `${mode}:${script}:${item.id}`;
    function parseKey(key) {
      const [mode, script, id] = key.split(':');
      return { mode, script, item: BY_ID.get(id) };
    }
    function quantile(sorted, q) {
      const i = (sorted.length - 1) * q, lo = Math.floor(i);
      return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
    }
    function fact(facts, key) {
      const h = facts[key];
      if (!h) return { seen: false, tries: 0, median: null, missed: false, known: false };
      const rights = h.filter(t => t >= 0);
      const median = rights.length ? quantile(rights.slice(-5).sort((a, b) => a - b), 0.5) : null;
      const missed = h.slice(-2).includes(-1);
      return { seen: true, tries: h.length, median, missed, known: rights.length >= 3 && median <= GOAL && !missed };
    }
    function record(facts, key, ms) {
      const h = (facts[key] ||= []);
      h.push(ms === null ? -1 : Math.round(ms));
      if (h.length > KEEP) h.splice(0, h.length - KEEP);
    }
    const introduce = (facts, key) => { facts[key] ||= []; };

    // ---------- lifetime counts ----------
    // Facts keep only the last six attempts; these counts keep everything: times shown, right, wrong,
    // the best time and when it was last asked. stats[key] = { seen, right, wrong, best, last }.
    /** what is 'seen' when a kana is shown, then 'right' (with ms) or 'wrong' for the first answer to it. */
    function count(stats, key, what, ms = null, now = Date.now()) {
      const s = (stats[key] ||= { seen: 0, right: 0, wrong: 0, best: null, last: null });
      if (what === 'seen') { s.seen++; s.last = now; }
      else if (what === 'right') { s.right++; if (ms !== null && (s.best === null || ms < s.best)) s.best = Math.round(ms); }
      else if (what === 'wrong') s.wrong++;
      return s;
    }
    const validCount = s => s && ['seen', 'right', 'wrong'].every(k => Number.isInteger(s[k]) && s[k] >= 0)
      && ['best', 'last'].every(k => s[k] === null || (typeof s[k] === 'number' && Number.isFinite(s[k]) && s[k] >= 0));

    /** How much to ask a seen fact: missed and unanswered ones most, then by how far over the goal it is. */
    function weight(f) {
      if (f.median === null) return 6;
      const r = f.median / GOAL;
      return Math.min(8, Math.max(0.15, r ** 3)) + (f.missed ? 4 : 0) + (f.tries < 3 ? 1.5 : 0);
    }

    /**
     * The older rule, kept for Watashiwa's duels: a new kana comes in, in chart order, only while fewer than four seen ones
     * are still unknown, and never twice in a row once two are seen; otherwise a seen kana, weighted, avoiding the last few.
     */
    function pick(facts, keys, { rng = Math.random, recent = [], lastFresh = false } = {}) {
      const stats = keys.map(k => [k, fact(facts, k)]);
      const seen = stats.filter(([, f]) => f.seen);
      const shaky = seen.filter(([, f]) => !f.known).length;
      const fresh = stats.find(([, f]) => !f.seen);
      if (fresh && (seen.length < 2 || (shaky < NEW_AT_ONCE && !lastFresh))) return { key: fresh[0], fresh: true };
      const avoid = recent.slice(-Math.min(3, Math.floor(seen.length / 2)));
      const choice = seen.filter(([k]) => !avoid.includes(k));
      const list = choice.length ? choice : seen;
      return { key: weighted(rng, list.map(([k]) => k), Object.fromEntries(list.map(([k, f]) => [k, weight(f)]))), fresh: false };
    }

    // ---------- choosing the next one, for the Practice tab (Kanji has the same, kanji-trainer/kanji.js) ----------
    // pick above is the older rule, which held new kana back while four seen ones were unknown; Watashiwa's duels still use it.
    const EVERY = 3, HOUR = 3_600_000;
    /**
     * How much to ask a seen fact: three equal parts, each from 0 to 1. Seen few times (its lifetime count), not asked for a
     * long time (half after an hour, nearly all after a day), and slow or missed (half at the goal, all at twice the goal).
     */
    function balance(f, s, goal, now) {
      const few = 3 / (3 + (s?.seen ?? f.tries));
      const ago = typeof s?.last === 'number' ? Math.max(0, now - s.last) : Infinity;
      const stale = ago === Infinity ? 1 : ago / (ago + HOUR);
      const hard = f.missed || f.median === null ? 1 : Math.min(1, f.median / goal / 2);
      return few + stale + hard + 0.05;
    }
    /**
     * The next fact. New ones are never held back: the first two come in at once, then one in every three questions, in
     * chart order, until every chosen kana has been met. Otherwise a seen one, by balance, avoiding the last few asked.
     * sinceFresh is how many questions have been asked since the last new one.
     */
    function pickNext(facts, stats, keys, { rng = Math.random, recent = [], sinceFresh = Infinity, now = Date.now() } = {}) {
      const all = keys.map(k => [k, fact(facts, k)]);
      const seen = all.filter(([, f]) => f.seen), fresh = all.find(([, f]) => !f.seen);
      if (fresh && (seen.length < 2 || sinceFresh >= EVERY - 1)) return { key: fresh[0], fresh: true };
      const avoid = recent.slice(-Math.min(3, Math.floor(seen.length / 2)));
      const choice = seen.filter(([k]) => !avoid.includes(k));
      const list = choice.length ? choice : seen;
      return { key: weighted(rng, list.map(([k]) => k), Object.fromEntries(list.map(([k, f]) => [k, balance(f, stats[k], GOAL, now)]))), fresh: false };
    }

    function summary(facts, keys) {
      const fs = keys.map(k => fact(facts, k));
      const medians = fs.map(f => f.median).filter(m => m !== null);
      return {
        total: keys.length,
        seen: fs.filter(f => f.seen).length,
        known: fs.filter(f => f.known).length,
        average: medians.length ? medians.reduce((a, b) => a + b, 0) / medians.length : null,
      };
    }

    /** The facts for a practice set, in chart order: every chosen row in every chosen script. */
    function poolKeys(mode, scripts, rowIds) {
      const items = ROWS.filter(r => rowIds.includes(r.id)).flatMap(r => r.cells.filter(Boolean));
      return scripts.flatMap(s => items.map(i => factKey(mode, s, i)));
    }
    /** The first row in chart order that is not yet chosen, to suggest once the chosen ones are known. */
    const nextRow = rowIds => ROWS.find(r => !rowIds.includes(r.id)) || null;

    return { ROWS, ITEMS, GROUPS, SCRIPTS, MODES, GOAL, LANGUAGE, BY_ID, ROW_BY_ID, kana, lookalikes: (item, script) => lookalikes(item, script, BY_ID),
      sameSound, check, options, seeded, shuffle, factKey, parseKey, fact, record, introduce, count, validCount, weight, pick, balance, pickNext, summary, poolKeys, nextRow, build };
  }

  /** How the page talks about what is learned. Turkish has its own (turkish.js). */
  const JAPANESE = {
    id: 'ja', name: 'Japanese', title: 'Kana', store: 'kana-trainer.v1',
    unit: 'kana', units: 'kana', sound: 'romaji',
    voice: /kyoko|otoya/i, // the standard macOS voices; the others are novelty voices
    voiceHelp: 'System Settings, Accessibility, Spoken Content, System voice, Manage Voices, Japanese',
  };
  const api = { ...build({ rows: ROW_TEXT, groups: GROUPS, scripts: SCRIPTS, kana, lookalikes, language: JAPANESE, goal: 2000 }), toKata, toHira };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Kana = api;
})(typeof window !== 'undefined' ? window : globalThis);
