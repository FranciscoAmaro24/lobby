/* The page: practice settings, a session, and the chart of every kana. What is learned comes from window.Kana: Japanese,
   or Turkish for whoever turkish.js picks. K.LANGUAGE has the words the page uses for it. */
(function () {
  'use strict';
  const K = window.Kana, L = K.LANGUAGE, P = window.KanaPhrases;
  /** The scripts to choose from, and 'both' only if there are two. */
  const SCRIPT_IDS = Object.keys(K.SCRIPTS), CHOICES = SCRIPT_IDS.length > 1 ? [...SCRIPT_IDS, 'both'] : SCRIPT_IDS;
  const cap = t => t[0].toUpperCase() + t.slice(1);
  document.title = L.title;
  document.querySelector('header .name').textContent = L.title;
  // Japanese or Turkish, for this device. The page starts again in the other one; each keeps its own progress.
  const other = L.id === 'tr' ? { id: 'ja', title: '日本語', name: 'Japanese' } : { id: 'tr', title: 'Türkçe', name: 'Turkish' };
  Object.assign(document.getElementById('language'), { textContent: other.title, lang: other.id, title: `Practise ${other.name} instead`,
    onclick: () => { if (window.Turkish?.choose(localStorage, other.id)) location.reload(); } });
  const { el, figures, secs, clock, chart } = window.UI;
  const $ = id => document.getElementById(id);
  /** replaceChildren, leaving out empty parts (replaceChildren itself would write "null"). */
  const put = (node, ...parts) => node.replaceChildren(...parts.filter(p => p != null && p !== false));

  // ---------- storage ----------
  const KEY = L.store;
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
  function load() {
    let d = {};
    try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { d = {}; }
    const facts = {};
    for (const [k, v] of Object.entries(d.facts || {})) {
      const p = K.parseKey(k);
      if (p.item && K.MODES[p.mode] && K.SCRIPTS[p.script] && Array.isArray(v) && v.every(t => isNum(t) && t >= -1)) facts[k] = v.slice(-6);
    }
    const stats = {};
    for (const [k, v] of Object.entries(d.stats || {})) if (facts[k] && K.validCount(v)) stats[k] = v;
    for (const [k, h] of Object.entries(facts)) {
      if (stats[k]) continue;
      const rights = h.filter(t => t >= 0);
      stats[k] = { seen: h.length, right: rights.length, wrong: h.length - rights.length, best: rights.length ? Math.min(...rights) : null, last: null };
    }
    const rows = Array.isArray(d.rows) ? d.rows.filter(r => K.ROW_BY_ID.has(r)) : ['a'];
    return {
      facts,
      stats,
      rows,
      script: oneOf(d.script, CHOICES, SCRIPT_IDS[0]),
      mode: oneOf(d.mode, Object.keys(K.MODES), 'read'),
      minutes: oneOf(d.minutes, [1, 3, 5, 0], 3),
      speak: d.speak !== false,
      sounds: d.sounds === true,
      view: { script: oneOf(d.view?.script, SCRIPT_IDS, SCRIPT_IDS[0]), mode: oneOf(d.view?.mode, Object.keys(K.MODES), 'read') },
      // What was said in Speak, by word. The rules are in words.js.
      words: Object.fromEntries(Object.entries(d.words || {}).filter(([id, r]) => window.KanaWords.BY_ID.has(id) && window.KanaWords.validResult(r))),
      history: Array.isArray(d.history) ? d.history.filter(h => h && isNum(h.at) && isNum(h.known) && K.MODES[h.mode] && K.SCRIPTS[h.script]) : [],
      // The Words tab: its settings and each session's speed and accuracy, apart from the facts the larp meter counts.
      reading: (r => ({
        script: oneOf(r.script, Object.keys(P.SCRIPTS), 'h'),
        kinds: Array.isArray(r.kinds) ? Object.keys(P.KINDS).filter(k => r.kinds.includes(k)) : ['w'],
        count: oneOf(r.count, [5, 10, 20], 10),
        speak: r.speak !== false,
        runs: Array.isArray(r.runs) ? r.runs.filter(P.validRun) : [],
        seen: Array.isArray(r.seen) ? [...new Set(r.seen.filter(id => P.BY_ID.has(id)))] : [],
        themes: Array.isArray(r.themes) ? P.THEME_IDS.filter(t => r.themes.includes(t)) : [P.THEME_IDS[0]],
        quiz: r.quiz !== false,
      }))(d.reading && typeof d.reading === 'object' ? d.reading : {}),
    };
  }
  const state = load();
  let saveFailed = false;
  function save() {
    // Another tab (Watashiwa's duels, or Kana itself) may have saved answers since: join them in, each kana keeping its
    // latest practice, as two devices are joined (merge.js). Settings stay this page's own.
    if (window.LobbyMerge && localStorage.getItem(KEY)) {
      const joined = window.LobbyMerge.merge(KEY, state, load());
      for (const k of ['facts', 'stats', 'words', 'history', 'reading']) if (joined[k]) state[k] = joined[k];
    }
    state.history = state.history.slice(-2000);
    try { localStorage.setItem(KEY, JSON.stringify(state)); saveFailed = false; } catch { saveFailed = true; }
  }

  // ---------- speech ----------
  // Uses the system's voice for the language if there is one. Without it, Listen is off and nothing is spoken.
  let voice = null;
  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  function findVoice() {
    const own = synth ? synth.getVoices().filter(v => new RegExp(`^${L.id}\\b`, 'i').test(v.lang)) : [];
    const found = own.find(v => L.voice.test(v.name)) || own.find(v => v.localService) || own[0] || null;
    if (found !== voice) { voice = found; if (!run) render(); }
  }
  function say(text, onstart) {
    if (!voice) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = 0.8;
    if (onstart) u.onstart = onstart;
    synth.speak(u);
  }
  if (synth) synth.addEventListener?.('voiceschanged', findVoice);

  const hush = () => synth?.cancel(), hasVoice = () => !!voice;
  /** The choice to see how every letter is said, shared by Speak and Talk. Pointing at a letter always works. */
  const sounds = () => {
    for (const id of ['speak', 'talk']) $(id).classList.toggle('sounds', state.sounds);
    return el('p', {}, el('label', {}, el('input', { type: 'checkbox', 'data-act': 'sounds', checked: state.sounds, onchange: e => { state.sounds = e.target.checked; save(); sounds(); } }), 'Show how every letter is said'));
  };
  const speak = window.KanaSpeak.create({ sounds, node: $('speak'), results: () => state.words, save, say, hush, hasVoice });
  const talk = window.KanaTalk.create({ sounds, node: $('talk'), say, hush, hasVoice });
  const grammar = window.KanaGrammar.create({ node: $('grammar'), say, hush, hasVoice });
  const reading = window.KanaReading.create({ node: $('reading'), data: () => state.reading, save, say, hush, hasVoice });
  /** Tabs that draw themselves and take their own keys. Grammar and Words are Japanese only, so they are not there in Turkish. */
  const TABS = { reading, speak, talk, grammar };
  if (L.id !== 'ja') for (const t of ['grammar', 'reading']) document.querySelector(`nav [data-go=${t}]`).hidden = true;

  // ---------- views ----------
  let view = 'practice';
  function show(name) {
    if (name !== view) TABS[view]?.leave();
    view = name;
    for (const m of document.querySelectorAll('main')) m.hidden = m.id !== name;
    for (const b of document.querySelectorAll('nav button')) b.toggleAttribute('aria-current', b.dataset.go === name);
  }
  function render() {
    if (run) return;
    if (view === 'chart') renderChart(); else if (TABS[view]) TABS[view].render(); else renderPractice();
  }
  for (const b of document.querySelectorAll('nav button')) b.addEventListener('click', () => {
    if (run) finish();
    show(b.dataset.go); render();
    $(b.dataset.go).querySelector('h1')?.focus({ preventScroll: true });
  });

  const scriptsOf = s => (s === 'both' ? ['h', 'k'] : [s]);
  const BANDS = [[1000, 'under 1 s'], [1500, '1 to 1.5 s'], [2500, '1.5 to 2.5 s'], [4000, '2.5 to 4 s'], [Infinity, 'over 4 s']];
  const band = ms => BANDS.findIndex(([top]) => ms <= top);
  const jp = (text, props = {}) => el('span', { lang: L.id, ...props }, text);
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
    const shown = SCRIPT_IDS.includes(state.script) ? state.script : SCRIPT_IDS[0];
    const keys = K.poolKeys(state.mode, scriptsOf(state.script), state.rows);
    const sum = K.summary(state.facts, keys);
    if (state.mode === 'listen' && !voice) state.mode = 'read';

    const rowField = g => {
      const rows = K.ROWS.filter(r => r.group === g.id);
      const all = rows.every(r => state.rows.includes(r.id));
      return field(g.name, el('div', { class: 'rows' },
        ...rows.map(r => el('label', { title: r.cells.filter(Boolean).map(c => c.romaji).join(' ') },
          el('input', { type: 'checkbox', checked: state.rows.includes(r.id), onchange: e => {
            set('rows', K.ROWS.map(x => x.id).filter(id => (id === r.id ? e.target.checked : state.rows.includes(id))));
          } }), jp(K.kana(K.BY_ID.get(r.label), shown)))),
        el('button', { type: 'button', class: 'link', onclick: () => set('rows', all
          ? state.rows.filter(id => !rows.some(r => r.id === id))
          : K.ROWS.map(x => x.id).filter(id => state.rows.includes(id) || rows.some(r => r.id === id))) }, all ? 'None' : 'All')));
    };

    const allKnown = keys.length && sum.known === keys.length, next = K.nextRow(state.rows);
    const suggestion = allKnown && next
      ? el('p', { class: 'right' }, 'You know all of these. ',
        el('button', { type: 'button', class: 'link', onclick: () => set('rows', [...state.rows, next.id]) },
          'Add the ', jp(K.kana(K.BY_ID.get(next.label), shown)), ' row'), ' next.')
      : allKnown ? el('p', { class: 'right' }, `You know every ${L.unit} in this mode.`) : null;

    put($('practice'), 
      el('h1', { tabindex: '-1' }, 'Practice'),
      el('p', { class: 'soft' }, `New ${L.units} come in one in every three questions until all are met; after that, the least asked, longest ago, slow and missed ones come most. A ${L.unit} counts as known after three right answers with a median under ${secs(K.GOAL)} and no recent miss.`),
      el('div', { class: 'block' },
        CHOICES.length > 1 && field('Script', el('div', {}, ...radios('script', CHOICES.map(s => [s, K.SCRIPTS[s] || 'Both']), state.script, v => set('script', v)))),
        field('Mode', el('div', {}, ...radios('mode', [['read', `Read: see ${L.unit}, type ${L.sound}`], ['recall', `Recall: see ${L.sound}, choose ${L.unit}`], ['listen', `Listen: hear it, choose ${L.unit}`, !voice]], state.mode, v => set('mode', v))),
          voice ? null : el('p', { class: 'note' }, `Listen needs a ${L.name} voice: ${L.voiceHelp}.`)),
        ...K.GROUPS.map(rowField),
        field('Length', el('div', {}, ...radios('minutes', [[1, '1 min'], [3, '3 min'], [5, '5 min'], [0, 'No limit']], state.minutes, v => set('minutes', v)))),
        ...(voice && state.mode !== 'listen' ? [field('Sound', el('div', {}, el('label', {},
          el('input', { type: 'checkbox', checked: state.speak, onchange: e => set('speak', e.target.checked) }), `Say each ${L.unit} after you answer`)))] : [])),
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
    const keys = K.poolKeys(state.mode, scriptsOf(state.script), state.rows);
    if (!keys.length) return;
    run = {
      mode: state.mode, keys, check, log: [], recent: [], due: [], sinceFresh: Infinity,
      queue: check ? K.shuffle(Math.random, keys) : null,
      limit: check ? 0 : state.minutes * 60000, began: performance.now(),
      before: K.summary(state.facts, keys),
    };
    const typed = run.mode === 'read';
    show('run');
    put($('run'), 
      el('div', { class: 'status' }, el('span', { class: 'clock', id: 'k-clock' }), el('span', { class: 'count', id: 'k-count' }),
        el('button', { type: 'button', onclick: () => finish() }, 'End', el('kbd', {}, 'Esc'))),
      el('div', { class: 'bar', id: 'k-bar' }, el('div')),
      el('div', { id: 'k-prompt', 'aria-live': 'polite' }),
      el('p', { class: 'hint', id: 'k-hint' }),
      typed
        ? el('form', { class: 'typed', autocomplete: 'off', onsubmit: e => e.preventDefault() },
          el('input', { id: 'k-answer', type: 'text', spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off', 'aria-label': cap(L.sound), oninput: onInput }))
        : el('div', { class: 'options', id: 'k-options', role: 'group', 'aria-label': `Choose the ${L.unit}` }),
      el('p', { class: 'run-keys' }, el('button', { type: 'button', onclick: giveUp }, 'Show answer', el('kbd', {}, 'Enter')),
        typed ? `Type the ${L.sound}; it moves on when right. A wrong letter shows the answer, which you then type.`
          : [el('span', { class: 'keys' }, 'Press 1 to 4 or click. '), 'A wrong choice shows the answer, which you then choose.']),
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
      // A missed kana comes back three questions later.
      const due = run.due.findIndex(d => d.at <= run.log.length);
      if (due >= 0) key = run.due.splice(due, 1)[0].key;
      else ({ key, fresh } = K.pickNext(state.facts, state.stats, run.keys, { recent: run.recent, sinceFresh: run.sinceFresh }));
    }
    const { item, script } = K.parseKey(key);
    if (fresh) K.introduce(state.facts, key);
    K.count(state.stats, key, 'seen');
    run.sinceFresh = fresh ? 0 : run.sinceFresh + 1;
    run.recent = [...run.recent, key].slice(-4);
    const q = run.q = { key, item, script, fresh, retyping: false, text: K.kana(item, script) };
    const both = run.keys.some(k => k.split(':')[1] !== script);

    const prompt = $('k-prompt');
    feedback('', '');
    if (run.mode === 'read') {
      put(prompt, el('p', { class: 'prompt', lang: L.id }, q.text));
      hint(fresh ? [`New ${L.unit}. It is read `, el('b', {}, item.romaji), '. Type it.'] : []);
      const input = $('k-answer');
      input.value = ''; input.classList.remove('wrong'); input.focus();
    } else {
      if (run.mode === 'recall') {
        put(prompt, el('p', { class: 'prompt romaji' }, item.romaji, both ? el('span', { class: 'which' }, K.SCRIPTS[script]) : null));
      } else {
        put(prompt, el('button', { type: 'button', class: 'play', onclick: () => say(q.text) }, 'Play again', el('kbd', {}, 'Space')),
          both ? el('span', { class: 'which soft' }, ` ${K.SCRIPTS[script]}`) : null);
      }
      q.options = K.options(item, script, run.keys.map(k => K.parseKey(k).item));
      put($('k-options'), ...q.options.map((o, i) => el('button', {
        type: 'button', lang: L.id, class: fresh && o === item ? 'new' : '', 'aria-label': `${i + 1}: ${K.kana(o, script)}`, onclick: () => choose(i),
      }, el('kbd', {}, String(i + 1)), K.kana(o, script))));
      hint(fresh ? [`New ${L.unit}: `, jp(q.text), ` is ${item.romaji}. Choose it.`] : []);
      document.activeElement?.blur?.();
    }
    run.asked = performance.now();
    if (run.mode === 'listen') say(q.text, () => { if (run && run.q === q && !q.done) run.asked = performance.now(); });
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

  function onInput(e) {
    if (!run) return;
    const input = e.target, typed = input.value.toLowerCase().replace(/[^a-z]/g, ''), q = run.q;
    if (typed !== input.value) input.value = typed;
    const result = K.check(q.item, typed);
    input.classList.toggle('wrong', result === 'wrong');
    if (result === 'right') return right();
    if (result === 'wrong' && !q.retyping && !q.fresh) miss();
  }
  function choose(i) {
    if (!run || !run.q.options) return;
    const q = run.q, picked = q.options[i], buttons = $('k-options').children;
    if (picked === q.item) return right();
    buttons[i].classList.add('chosen');
    if (!q.retyping && !q.fresh) miss();
  }
  /** The right answer: timed unless it was the first sight of a new kana or a retype after a miss. */
  function right() {
    const q = run.q;
    q.done = true;
    if (!q.retyping && !q.fresh) {
      const ms = performance.now() - run.asked;
      K.record(state.facts, q.key, ms);
      K.count(state.stats, q.key, 'right', ms);
      run.log.push({ key: q.key, ms });
    }
    if (state.speak && run.mode !== 'listen') say(q.text);
    next();
  }
  /** A wrong answer is recorded and the answer shown; it must then be given before moving on. */
  function miss() {
    const q = run.q;
    K.record(state.facts, q.key, null);
    K.count(state.stats, q.key, 'wrong');
    run.log.push({ key: q.key, ms: null });
    if (!run.queue) run.due.push({ key: q.key, at: run.log.length + 3 });
    q.retyping = true;
    if (run.mode === 'read') {
      const input = $('k-answer');
      input.value = ''; input.classList.add('wrong');
      feedback('wrong', jp(q.text), ` is ${q.item.romaji}. Type it to go on.`);
    } else {
      $('k-options').children[q.options.indexOf(q.item)].classList.add('answer');
      feedback('wrong', jp(q.text), ` is ${q.item.romaji}. Choose it to go on.`);
      if (run.mode === 'listen') say(q.text);
    }
  }
  function giveUp() { if (run && !run.q.retyping && !run.q.fresh) miss(); }

  document.addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!run) {
      if (TABS[view]) { TABS[view].key(e); return; }
      if (e.key === 'Enter' && view === 'practice' && !e.target.closest('button')) {
        e.preventDefault(); start(false);
      }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); finish(); }
    else if (e.key === 'Enter') { e.preventDefault(); giveUp(); }
    else if (run.q.options && /^[1-9]$/.test(e.key) && Number(e.key) <= run.q.options.length) { e.preventDefault(); choose(Number(e.key) - 1); }
    else if (run.mode === 'listen' && e.key === ' ') { e.preventDefault(); say(run.q.text); }
  });

  function finish() {
    const r = run;
    if (!r) return;
    clearInterval(r.timer); run = null;
    synth?.cancel();
    const scripts = [...new Set(r.keys.map(k => k.split(':')[1]))];
    if (r.log.length) {
      for (const s of scripts) {
        const all = K.ITEMS.map(i => K.factKey(r.mode, s, i));
        state.history.push({ at: Date.now(), mode: r.mode, script: s, known: K.summary(state.facts, all).known });
      }
    }
    save();
    lastSession = r.log.length ? summarise(r) : null;
    show('practice'); renderPractice();
    lastSession?.querySelector('h2').focus({ preventScroll: true });
  }
  function summarise(r) {
    const right = r.log.filter(l => l.ms !== null);
    const avg = right.length ? right.reduce((t, l) => t + l.ms, 0) / right.length : null;
    const after = K.summary(state.facts, r.keys);
    const name = key => { const { item, script } = K.parseKey(key); return [jp(K.kana(item, script)), ` ${item.romaji}`]; };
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
    const { script, mode } = state.view;
    const set = (k, v) => { state.view[k] = v; save(); renderChart(); };
    const all = K.ITEMS.map(i => K.factKey(mode, script, i));
    const sum = K.summary(state.facts, all);
    const history = state.history.filter(h => h.mode === mode && h.script === script).slice(-80);
    put($('chart'), 
      el('h1', { tabindex: '-1' }, 'Chart'),
      el('p', { class: 'soft' }, `Each ${L.unit} shows its median time over its last five right answers in the chosen mode.${voice ? ' Choose one to hear it.' : ''}`),
      el('div', { class: 'toggles' },
        SCRIPT_IDS.length > 1 && el('div', { role: 'group', 'aria-label': 'Script' }, ...radios('view-script', Object.entries(K.SCRIPTS), script, v => set('script', v))),
        el('div', { role: 'group', 'aria-label': 'Mode' }, ...radios('view-mode', Object.entries(K.MODES), mode, v => set('mode', v)))),
      figures([['Known', `${sum.known} of ${sum.total}`], ['Seen', `${sum.seen} of ${sum.total}`], ['Average time', sum.average === null ? '–' : secs(sum.average)]]),
      el('div', { class: 'grids' }, ...K.GROUPS.map(g => grid(g, mode, script))),
      el('p', { class: 'legend' }, ...BANDS.map(([, text], i) => el('span', {}, el('i', { class: `b${i}` }), text)),
        el('span', {}, el('i', { class: 'seen' }), 'seen, no right answer yet'), el('span', {}, el('i', { class: 'unseen' }), 'not seen'),
        el('span', {}, el('i', { class: 'missed-key' }), 'missed recently')),
      statsTable(mode, script),
      history.length > 1 ? el('section', { class: 'block' }, el('h2', {}, `${cap(L.units)} known after each session, ${which(mode, script)}`),
        chart(history, { value: h => h.known, format: String, steps: [5, 10, 20, 25, 50], what: `${cap(L.units)} known` })) : null,
      Object.keys(state.facts).length || Object.keys(state.stats).length ? el('div', { class: 'actions' }, el('button', { type: 'button', onclick: () => {
        if (confirm(`Delete every ${L.unit} time, the history and your spoken words, for all modes${SCRIPT_IDS.length > 1 ? ' and both scripts' : ''}? This cannot be undone.`)) {
          state.facts = {}; state.stats = {}; state.history = []; state.words = {}; lastSession = null; save(); renderChart();
        }
      } }, `Delete all ${L.unit} history`)) : null);
  }
  function grid(group, mode, script) {
    const rows = K.ROWS.filter(r => r.group === group.id);
    return el('section', {}, el('h2', {}, group.name),
      el('table', { class: `kana${group.columns.length > 5 ? ' wide' : ''}`, 'aria-label': SCRIPT_IDS.length > 1 ? `${group.name}, ${K.SCRIPTS[script]}` : group.name },
        el('thead', {}, el('tr', {}, ...group.columns.map(c => el('th', { scope: 'col' }, c)))),
        el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.cells.map(item => {
          if (!item) return el('td', { class: 'empty' });
          const f = K.fact(state.facts, K.factKey(mode, script, item)), text = K.kana(item, script);
          const cls = !f.seen ? 'unseen' : f.median === null ? 'seen' : `b${band(f.median)}`;
          const lines = describe(mode, script, item);
          const showCard = e => card(e.currentTarget, lines);
          return el('td', { class: `${cls}${f.missed ? ' missed' : ''}${group.id === 'combo' ? ' combo' : ''}` },
            el('button', { type: 'button', 'aria-label': lines.join('. '), onclick: () => say(text),
              onpointerenter: showCard, onfocus: showCard, onpointerleave: hideCard, onblur: hideCard },
            el('b', { lang: L.id }, text), el('small', {}, item.romaji)));
        }))))));
  }

  // ---------- statistics per kana ----------
  /** The mode, and the script if there is more than one, for headings. */
  const which = (mode, script) => [K.MODES[mode], SCRIPT_IDS.length > 1 && K.SCRIPTS[script]].filter(Boolean).join(', ').toLowerCase();
  const pct = (a, b) => (b ? `${Math.round(100 * a / b)}%` : '–');
  const stamp = t => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  /** Everything known about one kana in one mode and script, as lines of text. */
  function describe(mode, script, item) {
    const key = K.factKey(mode, script, item), f = K.fact(state.facts, key), c = state.stats[key];
    const head = `${K.kana(item, script)} ${item.romaji}`;
    if (!f.seen || !c) return [head, `Not seen yet in ${K.MODES[mode].toLowerCase()}`];
    return [head,
      `Seen ${c.seen} ${c.seen === 1 ? 'time' : 'times'}`,
      `${c.right} right, ${c.wrong} wrong (${pct(c.right, c.right + c.wrong)} right)`,
      `Median ${f.median === null ? '–' : secs(f.median)} over the last five right, best ${c.best === null ? '–' : secs(c.best)}`,
      ...(c.last ? [`Last asked ${stamp(c.last)}`] : []),
      ...(f.known ? ['Known'] : f.missed ? ['Missed recently'] : [])];
  }
  function card(target, lines) {
    const box = $('k-card') || $('chart').appendChild(el('div', { id: 'k-card', class: 'card', 'aria-hidden': 'true' }));
    put(box, el('b', { lang: L.id }, lines[0]), ...lines.slice(1).map(l => el('span', {}, l)));
    box.hidden = false;
    const at = target.getBoundingClientRect(), base = $('chart').getBoundingClientRect();
    const left = Math.min(at.left - base.left, base.width - box.offsetWidth);
    box.style.left = `${Math.max(0, left)}px`;
    box.style.top = `${at.bottom - base.top + 6}px`;
  }
  function hideCard() { const box = $('k-card'); if (box) box.hidden = true; }

  // Sorting is kept while the page is open, not saved.
  let sortBy = { col: 'order', down: false };
  function statsTable(mode, script) {
    const rows = K.ITEMS.map((item, order) => {
      const key = K.factKey(mode, script, item), f = K.fact(state.facts, key), c = state.stats[key];
      return f.seen && c ? { item, order, ...c, answered: c.right + c.wrong, rate: c.right + c.wrong ? c.right / (c.right + c.wrong) : -1, median: f.median } : null;
    }).filter(Boolean);
    if (!rows.length) return null;
    const cols = [
      ['order', cap(L.unit)], ['seen', 'Seen', true], ['right', 'Right', true], ['wrong', 'Wrong', true],
      ['rate', 'Right %', true], ['median', 'Median', true], ['best', 'Best', true], ['last', 'Last asked', true],
    ];
    const value = (r, col) => (r[col] === null ? Infinity : r[col]);
    rows.sort((a, b) => (value(a, sortBy.col) - value(b, sortBy.col)) * (sortBy.down ? -1 : 1) || a.order - b.order);
    const head = cols.map(([col, text, num]) => {
      const on = sortBy.col === col;
      return el('th', { scope: 'col', class: num ? 'num' : '', 'aria-sort': on ? (sortBy.down ? 'descending' : 'ascending') : false },
        el('button', { type: 'button', class: 'sort', onclick: () => {
          // Counts and rates sort high to low first; times and the kana order low to high.
          sortBy = { col, down: on ? !sortBy.down : ['seen', 'right', 'wrong', 'last'].includes(col) };
          renderChart();
          $('chart').querySelector(`th[aria-sort] button`)?.focus();
        } }, text, on ? (sortBy.down ? ' ↓' : ' ↑') : ''));
    });
    const body = rows.map(r => el('tr', {},
      el('td', {}, jp(K.kana(r.item, script), { class: 'big' }), ` ${r.item.romaji}`),
      ...[r.seen, r.right, r.wrong].map(n => el('td', { class: 'num' }, String(n))),
      el('td', { class: 'num' }, pct(r.right, r.answered)),
      el('td', { class: 'num' }, r.median === null ? '–' : secs(r.median)),
      el('td', { class: 'num' }, r.best === null ? '–' : secs(r.best)),
      el('td', { class: 'num' }, r.last ? stamp(r.last) : '–')));
    return el('section', { class: 'block' },
      el('h2', {}, `Statistics per ${L.unit}, ${which(mode, script)}`),
      el('p', { class: 'soft' }, `${rows.length} of ${K.ITEMS.length} seen. Click a heading to sort.`),
      el('div', { class: 'scroll' }, el('table', { class: 'stats' }, el('thead', {}, el('tr', {}, ...head)), el('tbody', {}, ...body))));
  }

  findVoice();
  show('practice');
  render();
  // Tests reach in through this; the page itself does not use it.
  window.KanaApp = { state, start, finish, speak, talk, reading, get run() { return run; } };
})();
