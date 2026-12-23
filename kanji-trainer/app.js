/* The page: practice settings, a session, and the chart of every kanji. What is learned comes from window.Kanji. */
(function () {
  'use strict';
  const K = window.Kanji;
  const { el, figures, secs, clock, chart } = window.UI;
  const $ = id => document.getElementById(id);
  /** replaceChildren, leaving out empty parts (replaceChildren itself would write "null"). */
  const put = (node, ...parts) => node.replaceChildren(...parts.filter(p => p != null && p !== false));
  const MODE_IDS = Object.keys(K.MODES);

  // ---------- storage ----------
  const KEY = 'kanji-trainer.v1';
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
  function load() {
    let d = {};
    try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { d = {}; }
    const facts = {};
    for (const [k, v] of Object.entries(d.facts || {})) {
      const p = K.parseKey(k);
      if (p.item && K.MODES[p.mode] && Array.isArray(v) && v.every(t => isNum(t) && t >= -1)) facts[k] = v.slice(-6);
    }
    const stats = {};
    for (const [k, v] of Object.entries(d.stats || {})) if (facts[k] && K.validCount(v)) stats[k] = v;
    for (const [k, h] of Object.entries(facts)) {
      if (stats[k]) continue;
      const rights = h.filter(t => t >= 0);
      stats[k] = { seen: h.length, right: rights.length, wrong: h.length - rights.length, best: rights.length ? Math.min(...rights) : null, last: null };
    }
    return {
      facts,
      stats,
      rows: Array.isArray(d.rows) ? d.rows.filter(r => K.ROW_BY_ID.has(r)) : [K.ROWS[0].id],
      mode: oneOf(d.mode, MODE_IDS, 'meaning'),
      minutes: oneOf(d.minutes, [1, 3, 5, 0], 3),
      speak: d.speak !== false,
      view: { mode: oneOf(d.view?.mode, MODE_IDS, 'meaning') },
      history: Array.isArray(d.history) ? d.history.filter(h => h && isNum(h.at) && isNum(h.known) && K.MODES[h.mode]) : [],
    };
  }
  const state = load();
  let saveFailed = false;
  function save() {
    // Another tab may have saved answers since: join them in, each kanji keeping its latest practice, as two devices
    // are joined (merge.js, on the website). Settings stay this page's own.
    if (window.LobbyMerge && localStorage.getItem(KEY)) {
      const joined = window.LobbyMerge.merge(KEY, state, load());
      for (const k of ['facts', 'stats', 'history']) if (joined[k]) state[k] = joined[k];
    }
    state.history = state.history.slice(-2000);
    try { localStorage.setItem(KEY, JSON.stringify(state)); saveFailed = false; } catch { saveFailed = true; }
  }

  // ---------- speech ----------
  // Uses the system's Japanese voice if there is one. Without it, Listen is off and nothing is spoken.
  let voice = null;
  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  function findVoice() {
    const own = synth ? synth.getVoices().filter(v => /^ja\b/i.test(v.lang)) : [];
    const found = own.find(v => /kyoko|otoya/i.test(v.name)) || own.find(v => v.localService) || own[0] || null;
    if (found !== voice) { voice = found; if (!run) render(); }
  }
  /** Says a kanji's word, in kana, so the voice cannot choose another reading. */
  function say(item, onstart) {
    if (!voice) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(item.word.kana);
    u.voice = voice; u.lang = voice.lang; u.rate = 0.8;
    if (onstart) u.onstart = onstart;
    synth.speak(u);
  }
  if (synth) synth.addEventListener?.('voiceschanged', findVoice);

  // ---------- views ----------
  let view = 'practice';
  function show(name) {
    view = name;
    for (const m of document.querySelectorAll('main')) m.hidden = m.id !== name;
    for (const b of document.querySelectorAll('nav button')) b.toggleAttribute('aria-current', b.dataset.go === name);
  }
  function render() {
    if (run) return;
    if (view === 'chart') renderChart(); else renderPractice();
  }
  for (const b of document.querySelectorAll('nav button')) b.addEventListener('click', () => {
    if (run) finish();
    show(b.dataset.go); render();
    $(b.dataset.go).querySelector('h1')?.focus({ preventScroll: true });
  });

  const BANDS = [[1500, 'under 1.5 s'], [2500, '1.5 to 2.5 s'], [4000, '2.5 to 4 s'], [6000, '4 to 6 s'], [Infinity, 'over 6 s']];
  const band = ms => BANDS.findIndex(([top]) => ms <= top);
  const jp = (text, props = {}) => el('span', { lang: 'ja', ...props }, text);
  /** A kanji's word: 山 (やま), mountain. */
  const word = item => [jp(item.word.text), ' (', jp(item.word.kana), `), ${item.word.en}`];
  /** Its readings with their romaji: サン san, やま yama. */
  const readings = item => item.readings.flatMap((r, i) => [i ? ', ' : '', jp(r), ` ${K.romaji(r)[0]}`]);
  function radios(name, list, current, onchange) {
    return list.map(([value, text, disabled]) => el('label', {},
      el('input', { type: 'radio', name, checked: current === value, disabled: !!disabled, onchange: () => onchange(value) }), text));
  }
  const field = (name, ...content) => el('div', { class: 'field', role: 'group', 'aria-label': name },
    el('span', { class: 'field-name' }, name), ...content);

  // ---------- practice settings ----------
  let lastSession = null;
  function renderPractice() {
    const set = (k, v) => { state[k] = v; save(); renderPractice(); };
    if (state.mode === 'listen' && !voice) state.mode = 'meaning';
    const keys = K.poolKeys(state.mode, state.rows);
    const sum = K.summary(state.facts, keys);

    const rowField = g => {
      const rows = K.ROWS.filter(r => r.group === g.id);
      const all = rows.every(r => state.rows.includes(r.id));
      return field(g.name, el('div', { class: 'rows' },
        ...rows.map(r => el('label', { title: r.cells.map(c => `${c.id} ${c.meanings[0]}`).join(', ') },
          el('input', { type: 'checkbox', checked: state.rows.includes(r.id), onchange: e => {
            set('rows', K.ROWS.map(x => x.id).filter(id => (id === r.id ? e.target.checked : state.rows.includes(id))));
          } }), jp(r.label), r.name)),
        el('button', { type: 'button', class: 'link', onclick: () => set('rows', all
          ? state.rows.filter(id => !rows.some(r => r.id === id))
          : K.ROWS.map(x => x.id).filter(id => state.rows.includes(id) || rows.some(r => r.id === id))) }, all ? 'None' : 'All')));
    };

    const allKnown = keys.length && sum.known === keys.length, next = K.nextRow(state.rows);
    const suggestion = allKnown && next
      ? el('p', { class: 'right' }, 'You know all of these. ',
        el('button', { type: 'button', class: 'link', onclick: () => set('rows', [...state.rows, next.id]) }, `Add ${next.name}`), ' next.')
      : allKnown ? el('p', { class: 'right' }, 'You know every kanji in this mode.') : null;

    put($('practice'),
      el('h1', { tabindex: '-1' }, 'Practice'),
      el('p', { class: 'soft' }, `The kanji of JLPT N5 and N4, in rows. New ones come in one in every three questions until all are met, each shown with its meaning, readings and a word. A kanji counts as known after three right answers with a median under ${secs(K.GOALS[state.mode])} and no recent miss. After that, the least asked, longest ago, slow and missed ones come most.`),
      el('div', { class: 'block' },
        field('Mode', el('div', {}, ...radios('mode', [
          ['meaning', 'Meaning: see kanji, type English'], ['reading', 'Reading: see kanji, type a reading'],
          ['recall', 'Recall: see meaning, choose kanji'], ['listen', 'Listen: hear a word, choose kanji', !voice],
        ], state.mode, v => set('mode', v))),
        voice ? null : el('p', { class: 'note' }, 'Listen needs a Japanese voice: System Settings, Accessibility, Spoken Content, System voice, Manage Voices, Japanese.')),
        ...K.GROUPS.map(rowField),
        field('Length', el('div', {}, ...radios('minutes', [[1, '1 min'], [3, '3 min'], [5, '5 min'], [0, 'No limit']], state.minutes, v => set('minutes', v)))),
        ...(voice && state.mode !== 'listen' ? [field('Sound', el('div', {}, el('label', {},
          el('input', { type: 'checkbox', checked: state.speak, onchange: e => set('speak', e.target.checked) }), 'Say its word after you answer')))] : [])),
      figures([['Known', `${sum.known} of ${sum.total}`], ['Seen', `${sum.seen} of ${sum.total}`], ['Average time', sum.average === null ? '–' : secs(sum.average)]]),
      suggestion,
      el('div', { class: 'actions' },
        el('button', { class: 'primary', type: 'button', disabled: !keys.length, onclick: () => start(false) }, 'Start', el('kbd', {}, 'Enter')),
        el('button', { type: 'button', disabled: !keys.length, onclick: () => start(true) }, `Check each once (${keys.length})`),
        keys.length ? null : el('span', { class: 'soft' }, 'Choose at least one row.')),
      lastSession);
  }

  // ---------- a session ----------
  let run = null;
  function start(check) {
    const keys = K.poolKeys(state.mode, state.rows);
    if (!keys.length) return;
    run = {
      mode: state.mode, keys, check, log: [], recent: [], due: [], sinceFresh: Infinity,
      queue: check ? K.shuffle(Math.random, keys) : null,
      limit: check ? 0 : state.minutes * 60000, began: performance.now(),
      before: K.summary(state.facts, keys),
    };
    const typed = K.TYPED[run.mode];
    show('run');
    put($('run'),
      el('div', { class: 'status' }, el('span', { class: 'clock', id: 'k-clock' }), el('span', { class: 'count', id: 'k-count' }),
        el('button', { type: 'button', onclick: () => finish() }, 'End', el('kbd', {}, 'Esc'))),
      el('div', { class: 'bar', id: 'k-bar' }, el('div')),
      el('div', { id: 'k-prompt', 'aria-live': 'polite' }),
      el('p', { class: 'hint', id: 'k-hint' }),
      typed
        ? el('form', { class: 'typed', autocomplete: 'off', onsubmit: e => { e.preventDefault(); submit(); } },
          el('input', { id: 'k-answer', type: 'text', class: run.mode, spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off',
            'aria-label': run.mode === 'meaning' ? 'Meaning in English' : 'Reading in romaji', oninput: onInput }))
        : el('div', { class: 'options', id: 'k-options', role: 'group', 'aria-label': 'Choose the kanji' }),
      el('p', { class: 'run-keys' }, typed
        ? [el('button', { type: 'button', onclick: giveUp }, 'Show answer'),
          `Type ${run.mode === 'meaning' ? 'a meaning in English' : 'a reading in romaji, on or kun'} and press Enter; it moves on by itself once it can only be right. Enter on an empty box shows the answer.`]
        : [el('button', { type: 'button', onclick: giveUp }, 'Show answer', el('kbd', {}, 'Enter')),
          el('span', { class: 'keys' }, 'Press 1 to 4 or click. '), 'A wrong choice shows the answer, which you then choose.']),
      el('p', { class: 'feedback', id: 'k-feedback', 'aria-live': 'polite' }));
    run.timer = setInterval(tick, 200);
    next();
  }

  function next() {
    let key, fresh = false;
    if (run.queue) {
      if (run.log.length >= run.queue.length) return finish();
      key = run.queue[run.log.length];
    } else {
      // A missed kanji comes back three questions later.
      const due = run.due.findIndex(d => d.at <= run.log.length);
      if (due >= 0) key = run.due.splice(due, 1)[0].key;
      else ({ key, fresh } = K.pickNext(state.facts, state.stats, run.keys, { recent: run.recent, sinceFresh: run.sinceFresh }));
    }
    const { item } = K.parseKey(key);
    if (fresh) K.introduce(state.facts, key);
    K.count(state.stats, key, 'seen');
    run.sinceFresh = fresh ? 0 : run.sinceFresh + 1;
    run.recent = [...run.recent, key].slice(-4);
    const q = run.q = { key, item, fresh, retyping: false };

    const prompt = $('k-prompt');
    feedback('', '');
    if (K.TYPED[run.mode]) {
      put(prompt, el('p', { class: 'prompt', lang: 'ja' }, item.id));
      hint(!fresh ? [] : run.mode === 'meaning'
        ? ['New kanji. It means ', el('b', {}, item.meanings.join(', ')), '; as in ', ...word(item), '. Type a meaning.']
        : ['New kanji. It is read ', ...readings(item), '; as in ', ...word(item), '. Type a reading.']);
      const input = $('k-answer');
      input.value = ''; input.classList.remove('wrong'); input.focus();
    } else {
      if (run.mode === 'recall') put(prompt, el('p', { class: 'prompt meaning' }, item.meanings.join(', ')));
      else {
        put(prompt, el('p', { class: 'prompt gap', lang: 'ja' }, K.gap(item)),
          el('button', { type: 'button', class: 'play', onclick: () => say(item) }, 'Play again', el('kbd', {}, 'Space')));
      }
      q.options = K.options(item, run.mode, run.keys.map(k => K.parseKey(k).item));
      put($('k-options'), ...q.options.map((o, i) => el('button', {
        type: 'button', lang: 'ja', class: fresh && o === item ? 'new' : '', 'aria-label': `${i + 1}: ${o.id}`, onclick: () => choose(i),
      }, el('kbd', {}, String(i + 1)), o.id)));
      hint(fresh ? ['New kanji: ', jp(item.id), ` is ${item.meanings.join(', ')}; as in `, ...word(item), '. Choose it.'] : []);
      document.activeElement?.blur?.();
    }
    run.asked = performance.now();
    if (run.mode === 'listen') say(item, () => { if (run && run.q === q && !q.done) run.asked = performance.now(); });
    tick();
  }
  function hint(parts) { put($('k-hint'), ...parts); }
  function feedback(cls, ...parts) { const p = $('k-feedback'); p.className = `feedback ${cls}`; put(p, ...parts); }

  function tick() {
    if (!run) return;
    const gone = performance.now() - run.began;
    if (run.limit && gone >= run.limit && !run.q.retyping) return finish();
    $('k-clock').textContent = clock(run.limit ? run.limit - gone : gone);
    $('k-count').textContent = run.queue ? `${Math.min(run.log.length + 1, run.queue.length)} of ${run.queue.length}` : `${run.log.length} answered`;
    $('k-bar').firstElementChild.style.width = `${100 * (run.limit ? 1 - gone / run.limit : run.queue ? run.log.length / run.queue.length : 0)}%`;
  }

  /** As you type: red once no answer can come of it, and on at once when it can only be right. */
  function onInput(e) {
    if (!run) return;
    const input = e.target, q = run.q;
    input.classList.toggle('wrong', K.check(q.item, run.mode, input.value) === 'wrong');
    if (K.complete(q.item, run.mode, input.value)) right();
  }
  /** Enter: right, or a miss. An empty box shows the answer. */
  function submit() {
    if (!run) return;
    const q = run.q, text = $('k-answer').value;
    if (K.check(q.item, run.mode, text) === 'right') return right();
    if (!q.retyping && !q.fresh) miss();
  }
  function choose(i) {
    if (!run || !run.q.options) return;
    const q = run.q, picked = q.options[i], buttons = $('k-options').children;
    if (picked === q.item) return right();
    buttons[i].classList.add('chosen');
    if (!q.retyping && !q.fresh) miss();
  }
  /** The right answer: timed unless it was the first sight of a new kanji or a retype after a miss. */
  function right() {
    const q = run.q;
    q.done = true;
    if (!q.retyping && !q.fresh) {
      const ms = performance.now() - run.asked;
      K.record(state.facts, q.key, ms);
      K.count(state.stats, q.key, 'right', ms);
      run.log.push({ key: q.key, ms });
    }
    if (state.speak && run.mode !== 'listen') say(q.item);
    next();
  }
  /** A wrong answer is recorded and the answer shown; it must then be given before moving on. */
  function miss() {
    const q = run.q, item = q.item;
    K.record(state.facts, q.key, null);
    K.count(state.stats, q.key, 'wrong');
    run.log.push({ key: q.key, ms: null });
    if (!run.queue) run.due.push({ key: q.key, at: run.log.length + 3 });
    q.retyping = true;
    const about = [jp(item.id), `: ${item.meanings.join(', ')}. `, ...readings(item), '. As in ', ...word(item), '. '];
    if (K.TYPED[run.mode]) {
      const input = $('k-answer');
      input.value = ''; input.classList.add('wrong'); input.focus();
      feedback('wrong', ...about, `Type a ${run.mode} to go on.`);
    } else {
      $('k-options').children[q.options.indexOf(item)].classList.add('answer');
      feedback('wrong', ...about, 'Choose it to go on.');
      if (run.mode === 'listen') say(item);
    }
  }
  function giveUp() { if (run && !run.q.retyping && !run.q.fresh) miss(); }

  document.addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!run) {
      if (e.key === 'Enter' && view === 'practice' && !e.target.closest('button')) { e.preventDefault(); start(false); }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); finish(); }
    else if (K.TYPED[run.mode]) {
      // The form takes Enter; an empty box shows the answer.
      if (e.key === 'Enter' && !$('k-answer').value.trim()) { e.preventDefault(); giveUp(); }
    }
    else if (e.key === 'Enter') { e.preventDefault(); giveUp(); }
    else if (run.q.options && /^[1-9]$/.test(e.key) && Number(e.key) <= run.q.options.length) { e.preventDefault(); choose(Number(e.key) - 1); }
    else if (run.mode === 'listen' && e.key === ' ') { e.preventDefault(); say(run.q.item); }
  });

  function finish() {
    const r = run;
    if (!r) return;
    clearInterval(r.timer); run = null;
    synth?.cancel();
    if (r.log.length) state.history.push({ at: Date.now(), mode: r.mode, known: K.summary(state.facts, K.poolKeys(r.mode, K.ROWS.map(x => x.id))).known });
    save();
    lastSession = r.log.length ? summarise(r) : null;
    show('practice'); renderPractice();
    lastSession?.querySelector('h2').focus({ preventScroll: true });
  }
  function summarise(r) {
    const right = r.log.filter(l => l.ms !== null);
    const avg = right.length ? right.reduce((t, l) => t + l.ms, 0) / right.length : null;
    const after = K.summary(state.facts, r.keys);
    const name = key => { const { item } = K.parseKey(key); return [jp(item.id), ` ${item.meanings[0]}`]; };
    const list = (title, entries, text) => (entries.length ? el('p', {}, el('span', { class: 'soft' }, `${title}: `),
      ...entries.flatMap((e, i) => [i ? ' · ' : '', ...text(e)])) : null);
    const missed = [...new Set(r.log.filter(l => l.ms === null).map(l => l.key))];
    const slow = right.slice().sort((a, b) => b.ms - a.ms).slice(0, 5);
    return el('section', { class: 'block' }, el('h2', { tabindex: '-1' }, 'Last session'),
      el('p', {}, `${r.check && r.log.length >= r.queue.length ? `Checked all ${r.queue.length}.` : `${r.log.length} answers.`} ${right.length} right, ${r.log.length - right.length} missed${avg === null ? '' : `, ${secs(avg)} each on average`}. Known ${r.before.known} → ${after.known} of ${after.total}.${saveFailed ? ' The browser refused to save.' : ''}`),
      list('Missed', missed, name),
      list('Slowest right answers', slow, l => [...name(l.key), `, ${secs(l.ms)}`]));
  }

  // ---------- the chart ----------
  function renderChart() {
    const { mode } = state.view;
    const set = (k, v) => { state.view[k] = v; save(); renderChart(); };
    const all = K.ITEMS.map(i => K.factKey(mode, i));
    const sum = K.summary(state.facts, all);
    const history = state.history.filter(h => h.mode === mode).slice(-80);
    put($('chart'),
      el('h1', { tabindex: '-1' }, 'Chart'),
      el('p', { class: 'soft' }, `Each kanji shows its median time over its last five right answers in the chosen mode.${voice ? ' Choose one to hear its word.' : ''}`),
      el('div', { class: 'toggles' }, el('div', { role: 'group', 'aria-label': 'Mode' }, ...radios('view-mode', Object.entries(K.MODES), mode, v => set('mode', v)))),
      figures([['Known', `${sum.known} of ${sum.total}`], ['Seen', `${sum.seen} of ${sum.total}`], ['Known in any mode', `${K.knownAnywhere(state.facts)} of ${K.ITEMS.length}`],
        ['Average time', sum.average === null ? '–' : secs(sum.average)]]),
      el('div', { class: 'grids' }, ...K.GROUPS.map(g => grid(g, mode))),
      el('p', { class: 'legend' }, ...BANDS.map(([, text], i) => el('span', {}, el('i', { class: `b${i}` }), text)),
        el('span', {}, el('i', { class: 'seen' }), 'seen, no right answer yet'), el('span', {}, el('i', { class: 'unseen' }), 'not seen'),
        el('span', {}, el('i', { class: 'missed-key' }), 'missed recently')),
      statsTable(mode),
      history.length > 1 ? el('section', { class: 'block' }, el('h2', {}, `Kanji known after each session, ${K.MODES[mode].toLowerCase()}`),
        chart(history, { value: h => h.known, format: String, steps: [5, 10, 20, 25, 50], what: 'Kanji known' })) : null,
      Object.keys(state.facts).length || Object.keys(state.stats).length ? el('div', { class: 'actions' }, el('button', { type: 'button', onclick: () => {
        if (confirm('Delete every kanji time and the history, for all modes? This cannot be undone.')) {
          state.facts = {}; state.stats = {}; state.history = []; lastSession = null; save(); renderChart();
        }
      } }, 'Delete all kanji history')) : null);
  }
  function grid(group, mode) {
    return el('section', {}, el('h2', {}, group.name), ...K.ROWS.filter(r => r.group === group.id).map(r => el('div', { class: 'kanji-row' },
      el('h3', {}, r.name),
      el('ul', { 'aria-label': r.name }, ...r.cells.map(item => {
        const f = K.fact(state.facts, K.factKey(mode, item));
        const cls = !f.seen ? 'unseen' : f.median === null ? 'seen' : `b${band(f.median)}`;
        const lines = describe(mode, item);
        const showCard = e => card(e.currentTarget, lines);
        return el('li', { class: `${cls}${f.missed ? ' missed' : ''}` },
          el('button', { type: 'button', 'aria-label': lines.join('. '), onclick: () => say(item),
            onpointerenter: showCard, onfocus: showCard, onpointerleave: hideCard, onblur: hideCard },
          el('b', { lang: 'ja' }, item.id), el('small', {}, item.meanings[0])));
      })))));
  }

  // ---------- statistics per kanji ----------
  const pct = (a, b) => (b ? `${Math.round(100 * a / b)}%` : '–');
  const stamp = t => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  /** Everything known about one kanji in one mode, as lines of text. */
  function describe(mode, item) {
    const key = K.factKey(mode, item), f = K.fact(state.facts, key), c = state.stats[key];
    const head = [`${item.id} ${item.meanings.join(', ')}`, K.readingText(item), `${item.word.text} (${item.word.kana}), ${item.word.en}`];
    if (!f.seen || !c) return [...head, `Not seen yet in ${K.MODES[mode].toLowerCase()}`];
    return [...head,
      `Seen ${c.seen} ${c.seen === 1 ? 'time' : 'times'}`,
      `${c.right} right, ${c.wrong} wrong (${pct(c.right, c.right + c.wrong)} right)`,
      `Median ${f.median === null ? '–' : secs(f.median)} over the last five right, best ${c.best === null ? '–' : secs(c.best)}`,
      ...(c.last ? [`Last asked ${stamp(c.last)}`] : []),
      ...(f.known ? ['Known'] : f.missed ? ['Missed recently'] : [])];
  }
  function card(target, lines) {
    const box = $('k-card') || $('chart').appendChild(el('div', { id: 'k-card', class: 'card', 'aria-hidden': 'true' }));
    put(box, el('b', { lang: 'ja' }, lines[0]), ...lines.slice(1).map((l, i) => el('span', i < 2 ? { lang: 'ja' } : {}, l)));
    box.hidden = false;
    const at = target.getBoundingClientRect(), base = $('chart').getBoundingClientRect();
    const left = Math.min(at.left - base.left, base.width - box.offsetWidth);
    box.style.left = `${Math.max(0, left)}px`;
    box.style.top = `${at.bottom - base.top + 6}px`;
  }
  function hideCard() { const box = $('k-card'); if (box) box.hidden = true; }

  // Sorting is kept while the page is open, not saved.
  let sortBy = { col: 'order', down: false };
  function statsTable(mode) {
    const rows = K.ITEMS.map((item, order) => {
      const key = K.factKey(mode, item), f = K.fact(state.facts, key), c = state.stats[key];
      return f.seen && c ? { item, order, ...c, answered: c.right + c.wrong, rate: c.right + c.wrong ? c.right / (c.right + c.wrong) : -1, median: f.median } : null;
    }).filter(Boolean);
    if (!rows.length) return null;
    const cols = [
      ['order', 'Kanji'], ['seen', 'Seen', true], ['right', 'Right', true], ['wrong', 'Wrong', true],
      ['rate', 'Right %', true], ['median', 'Median', true], ['best', 'Best', true], ['last', 'Last asked', true],
    ];
    const value = (r, col) => (r[col] === null ? Infinity : r[col]);
    rows.sort((a, b) => (value(a, sortBy.col) - value(b, sortBy.col)) * (sortBy.down ? -1 : 1) || a.order - b.order);
    const head = cols.map(([col, text, num]) => {
      const on = sortBy.col === col;
      return el('th', { scope: 'col', class: num ? 'num' : '', 'aria-sort': on ? (sortBy.down ? 'descending' : 'ascending') : false },
        el('button', { type: 'button', class: 'sort', onclick: () => {
          // Counts and rates sort high to low first; times and the list order low to high.
          sortBy = { col, down: on ? !sortBy.down : ['seen', 'right', 'wrong', 'last'].includes(col) };
          renderChart();
          $('chart').querySelector(`th[aria-sort] button`)?.focus();
        } }, text, on ? (sortBy.down ? ' ↓' : ' ↑') : ''));
    });
    const body = rows.map(r => el('tr', {},
      el('td', {}, jp(r.item.id, { class: 'big' }), ` ${r.item.meanings[0]}`),
      ...[r.seen, r.right, r.wrong].map(n => el('td', { class: 'num' }, String(n))),
      el('td', { class: 'num' }, pct(r.right, r.answered)),
      el('td', { class: 'num' }, r.median === null ? '–' : secs(r.median)),
      el('td', { class: 'num' }, r.best === null ? '–' : secs(r.best)),
      el('td', { class: 'num' }, r.last ? stamp(r.last) : '–')));
    return el('section', { class: 'block' },
      el('h2', {}, `Statistics per kanji, ${K.MODES[mode].toLowerCase()}`),
      el('p', { class: 'soft' }, `${rows.length} of ${K.ITEMS.length} seen. Click a heading to sort.`),
      el('div', { class: 'scroll' }, el('table', { class: 'stats' }, el('thead', {}, el('tr', {}, ...head)), el('tbody', {}, ...body))));
  }

  findVoice();
  show('practice');
  render();
  // Tests reach in through this; the page itself does not use it.
  window.KanjiApp = { state, start, finish, get run() { return run; } };
})();
