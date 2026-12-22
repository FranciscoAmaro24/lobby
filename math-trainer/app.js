/* Interface. All text goes in through textContent, never innerHTML. */
(function () {
  'use strict';
  const E = window.Engine, F = window.Fight;
  const $ = id => document.getElementById(id);
  const { el, svg, table, mathText, figures, secs, signed, share, clock, day, stamp, fitted, chart } = window.UI;

  // ---------- configuration ----------
  const ARITH = E.OPS;
  const PRESETS = [
    { id: 'warmup', name: 'Warm-up', blurb: '2 min, + and −, multiple choice',
      note: 'Whole-number addition and subtraction, four options, as many as you can in two minutes.',
      cfg: { topics: ['add', 'sub'], types: ['integer'], level: 'medium', missing: false, input: 'choice', choices: 4, minutes: 2, count: 0, penalty: 0, feedback: true, focus: false, fight: false } },
    { id: 'sprint', name: 'Arithmetic sprint', blurb: '2 min, typed, speed only',
      note: 'The Zetamac format: correct answers are accepted as soon as you type them. Candidates commonly report 50 or more as competitive. That is folklore, not a published cutoff.',
      cfg: { topics: ARITH, types: ['integer'], level: 'medium', missing: false, input: 'auto', choices: 4, minutes: 2, count: 0, penalty: 0, feedback: false, focus: false, fight: false } },
    { id: '80in8', name: '80 in 8', blurb: '8 min, 80 questions, −1 for wrong',
      note: 'Modelled on candidate reports of the Optiver test. Firms do not publish the format; some candidates report −2 for a wrong answer. Prep sites suggest aiming for a net score of about 55.',
      cfg: { topics: ARITH, types: E.TYPES, level: 'medium', missing: true, input: 'choice', choices: 4, minutes: 8, count: 80, penalty: 1, feedback: false, focus: false, fight: false } },
    { id: '75in10', name: '75 in 10', blurb: '10 min, 75 questions, typed, −1 for wrong',
      note: 'Modelled on candidate reports from Flow Traders: larger products and decimals, negative marking.',
      cfg: { topics: ARITH, types: ['integer', 'decimal'], level: 'hard', missing: false, input: 'typed', choices: 4, minutes: 10, count: 75, penalty: 1, feedback: false, focus: false, fight: false } },
    { id: 'desk', name: 'Trading desk', blurb: '5 min, P&L, odds, EV, percentages',
      note: 'The sums a trader does out loud: P&L, mid prices, expected value, break-even rates, odds, basis points, average price and delta hedges.',
      cfg: { topics: ['percent', 'trading'], types: ['integer'], level: 'medium', missing: false, input: 'typed', choices: 4, minutes: 5, count: 0, penalty: 0, feedback: true, focus: false, fight: false } },
    { id: 'sequences', name: 'Sequences', blurb: '10 min, 20 questions, typed',
      note: 'Find the next term. Often a separate section in trading assessments.',
      cfg: { topics: ['sequence'], types: ['integer'], level: 'medium', missing: false, input: 'typed', choices: 4, minutes: 10, count: 20, penalty: 0, feedback: true, focus: false, fight: false } },
    { id: 'weak', name: 'Weak spots', blurb: 'No clock, 30 questions, with feedback',
      note: 'Asks more of whatever you have been getting wrong or answering slowly in your recent sessions.',
      cfg: { topics: [...ARITH, 'percent'], types: E.TYPES, level: 'medium', missing: true, input: 'typed', choices: 4, minutes: 0, count: 30, penalty: 0, feedback: true, focus: true, fight: false } },
    { id: 'ufc', name: 'UFC mode', blurb: '3 rounds of 1 min, answers are punches',
      note: 'Ultimate Figures Championship. Right answers punch the other robot, quicker ones harder, and every third in a row is an uppercut. Wrong answers, skips and 8 seconds of thinking get Robaki punched. Your score is damage given less damage taken, plus the seconds left after a knockout.',
      cfg: { topics: ARITH, types: ['integer'], level: 'medium', missing: false, input: 'choice', choices: 4, minutes: 3, count: 0, penalty: 0, feedback: true, focus: false, fight: true } },
  ];
  const FIELDS = [
    { key: 'topics', label: 'Topics', many: true, options: [['add', 'Addition'], ['sub', 'Subtraction'], ['mul', 'Multiplication'], ['div', 'Division'], ['percent', 'Percentages'], ['trading', 'Trading'], ['sequence', 'Sequences']] },
    { key: 'types', label: 'Numbers', many: true, options: [['integer', 'Whole numbers'], ['decimal', 'Decimals'], ['fraction', 'Fractions']], off: c => !c.topics.some(t => ARITH.includes(t)) },
    { key: 'level', label: 'Difficulty', options: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
    { key: 'missing', label: 'Find the gap', options: [[false, 'Off'], [true, 'Mix in ? + 17 = 43']], off: c => !c.topics.some(t => ARITH.includes(t)) },
    { key: 'input', label: 'Answering', options: [['choice', 'Multiple choice'], ['typed', 'Type, then Enter'], ['auto', 'Type, accepted when right']] },
    { key: 'choices', label: 'Options', options: [[3, '3'], [4, '4'], [5, '5'], [6, '6']], off: c => c.input !== 'choice' },
    { key: 'minutes', label: 'Time', options: [[1, '1 min'], [2, '2 min'], [5, '5 min'], [8, '8 min'], [10, '10 min'], [0, 'No limit']] },
    { key: 'count', label: 'Questions', options: [[10, '10'], [20, '20'], [30, '30'], [75, '75'], [80, '80'], [0, 'No limit']] },
    { key: 'penalty', label: 'Wrong answer', options: [[0, 'No penalty'], [1, '−1'], [2, '−2']], off: c => c.input === 'auto' },
    { key: 'feedback', label: 'Feedback', options: [[false, 'At the end'], [true, 'After each question']] },
    { key: 'focus', label: 'Weak spots', options: [[false, 'Off'], [true, 'Ask them more often']] },
    { key: 'fight', label: 'UFC mode', options: [[false, 'Off'], [true, 'Answers are punches']] },
  ];
  const clone = v => JSON.parse(JSON.stringify(v));

  /** Returns a valid configuration whatever was stored. */
  function cleanConfig(raw) {
    const out = clone(PRESETS[0].cfg);
    if (!raw || typeof raw !== 'object') return out;
    for (const f of FIELDS) {
      const allowed = f.options.map(o => o[0]);
      if (f.many) { if (Array.isArray(raw[f.key])) out[f.key] = allowed.filter(v => raw[f.key].includes(v)); }
      else if (allowed.includes(raw[f.key])) out[f.key] = raw[f.key];
    }
    return out;
  }
  const sameConfig = (a, b) => FIELDS.every(f => JSON.stringify(f.many ? [...a[f.key]].sort() : a[f.key]) === JSON.stringify(f.many ? [...b[f.key]].sort() : b[f.key]));
  const presetOf = cfg => PRESETS.find(p => sameConfig(p.cfg, cfg));
  const optionLabel = (key, value) => FIELDS.find(f => f.key === key).options.find(o => o[0] === value)[1];
  function describe(cfg) {
    const p = presetOf(cfg);
    if (p) return p.name;
    const ops = cfg.topics.map(t => E.SYMBOL[t] || optionLabel('topics', t).toLowerCase()).join(' ');
    const types = cfg.topics.some(t => ARITH.includes(t)) ? cfg.types.map(t => optionLabel('types', t).toLowerCase()).join(', ') : '';
    const bits = [ops, types, cfg.level, cfg.missing && 'gaps', cfg.input === 'choice' ? `${cfg.choices} options` : cfg.input,
      cfg.minutes ? `${cfg.minutes} min` : 'untimed', cfg.count && `${cfg.count} questions`, cfg.penalty && `−${cfg.penalty}`, cfg.feedback && 'feedback', cfg.focus && 'weak spots', cfg.fight && 'UFC'];
    return `Custom: ${bits.filter(Boolean).join(', ')}`;
  }

  // ---------- storage ----------
  const KEY = 'math-trainer.v1';
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  const validSession = s => s && typeof s === 'object' && isNum(s.at) && isNum(s.score) && isNum(s.right) && isNum(s.wrong) && isNum(s.skipped) && isNum(s.ms)
    && typeof s.name === 'string' && s.cats && typeof s.cats === 'object' && Object.values(s.cats).every(c => c && isNum(c.n) && isNum(c.right) && isNum(c.ms) && (c.times === undefined || (Array.isArray(c.times) && c.times.every(isNum))));
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY)) || {};
      return { cfg: cleanConfig(d.cfg), sessions: Array.isArray(d.sessions) ? d.sessions.filter(validSession) : [] };
    } catch { return { cfg: cleanConfig(null), sessions: [] }; }
  }
  const store = load();
  let saveFailed = false;
  function save() {
    store.sessions = store.sessions.slice(-2000);
    try { localStorage.setItem(KEY, JSON.stringify(store)); saveFailed = false; } catch { saveFailed = true; }
  }
  function categoryTotals(sessions) {
    const t = {};
    for (const s of sessions) for (const [k, c] of Object.entries(s.cats)) {
      const r = t[k] || (t[k] = { n: 0, right: 0, ms: 0 });
      r.n += c.n; r.right += c.right; r.ms += c.ms;
    }
    return t;
  }
  const RECENT = 20;

  function catName(key) {
    const [t, type] = key.split(':');
    const find = (k, v) => (FIELDS.find(f => f.key === k).options.find(o => o[0] === v) || [0, v])[1];
    return type ? `${find('topics', t)}, ${find('types', type).toLowerCase()}` : find('topics', t);
  }

  const VIEWS = ['setup', 'run', 'results', 'progress', 'tables'];
  let view = '';
  function show(name) {
    view = name;
    for (const v of VIEWS) $(v).hidden = v !== name;
    document.querySelector('header').hidden = name === 'run';
    for (const b of document.querySelectorAll('nav button')) {
      if (b.dataset.go === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    if (name === 'progress') renderProgress();
    if (name === 'setup') renderSetup();
    if (name === 'tables') window.Tables.render();
    window.scrollTo(0, 0);
  }

  // ---------- setup ----------
  function buildSetup() {
    $('preset-list').append(...PRESETS.map(p => el('button', { type: 'button', 'data-preset': p.id, onclick: () => { store.cfg = clone(p.cfg); save(); renderSetup(); } },
      p.name, el('small', {}, p.blurb))));
    $('fields').append(...FIELDS.map(f => el('div', { class: 'field', role: 'group', 'aria-labelledby': `field-${f.key}`, 'data-field': f.key }, el('span', { class: 'field-name', id: `field-${f.key}` }, f.label),
      el('div', {}, ...f.options.map(([, label], i) => el('label', {}, el('input', { type: f.many ? 'checkbox' : 'radio', name: f.key, value: i }), label))))));
    $('fields').addEventListener('change', () => {
      for (const f of FIELDS) {
        const on = [...document.querySelectorAll(`input[name="${f.key}"]:checked`)].map(i => f.options[+i.value][0]);
        store.cfg[f.key] = f.many ? on : on[0];
      }
      save(); renderSetup();
    });
    $('config').addEventListener('submit', e => { e.preventDefault(); start(); });
  }
  function renderSetup() {
    const cfg = store.cfg, p = presetOf(cfg);
    for (const b of $('preset-list').children) b.setAttribute('aria-pressed', String(!!p && b.dataset.preset === p.id));
    $('preset-note').textContent = p ? p.note : 'Custom settings. Each combination gets its own progress chart.';
    for (const f of FIELDS) {
      const set = document.querySelector(`[data-field="${f.key}"]`);
      const off = !!f.off && f.off(cfg);
      set.classList.toggle('off', off);
      set.querySelectorAll('input').forEach((input, i) => {
        const v = f.options[i][0];
        input.disabled = off;
        input.checked = f.many ? cfg[f.key].includes(v) : cfg[f.key] === v;
      });
    }
    $('config-error').textContent = E.categories(cfg).length ? '' : cfg.topics.length ? 'Choose at least one kind of number.' : 'Choose at least one topic.';
  }

  // ---------- a session ----------
  let run = null;
  function start(redo) {
    const cfg = clone(redo ? { ...store.cfg, ...redo.cfg } : store.cfg);
    if (!redo && !E.categories(cfg).length) return renderSetup();
    run = {
      cfg, queue: redo ? redo.questions.slice() : null, log: [], last: '',
      weights: cfg.focus ? E.weakSpotWeights(categoryTotals(store.sessions.slice(-RECENT))) : null,
      began: performance.now(), limit: cfg.minutes * 60000, score: 0,
    };
    if (run.queue) cfg.count = run.queue.length;
    window.Scene?.suffer(0);
    run.fight = cfg.fight ? F.create() : null;
    run.jab = run.began;
    $('run').classList.toggle('fight', cfg.fight);
    $('arena').hidden = !cfg.fight;
    window.Scene?.fight(run.fight);
    if (run.fight) { $('foe-name').textContent = run.fight.name; drawHealth(); }
    $('choices').hidden = cfg.input !== 'choice';
    $('typed').hidden = cfg.input === 'choice';
    $('bar').style.visibility = run.limit || cfg.count ? '' : 'hidden';
    $('hint').className = cfg.input === 'choice' ? 'keys' : '';
    $('hint').textContent = cfg.input === 'choice' ? `Press 1–${cfg.choices} to answer` : cfg.input === 'typed' ? 'Enter to submit. Fractions as 3/4' : 'Moves on when you are right';
    $('feedback').replaceChildren();
    show('run');
    run.timer = setInterval(tick, 100);
    next();
  }
  // ---------- UFC mode ----------
  function drawHealth() {
    for (const who of ['me', 'foe']) {
      const hp = run.fight[who];
      $(`${who}-health`).textContent = String(hp);
      $(`${who}-bar`).style.width = `${100 * hp / F.HEALTH}%`;
      $(`${who}-bar`).className = hp <= 30 ? 'low' : '';
    }
  }
  /** One punch, and what to say about it. After a knockout the ring stays up for a moment before the results. */
  function exchange(what, ms) {
    const f = run.fight, b = F.blow(f, what, ms);
    run.jab = performance.now();
    drawHealth();
    window.Scene?.fight(f, b);
    if (F.over(f)) {
      const r = run;
      r.ended = performance.now();
      r.hold = setTimeout(() => run === r && finish(true), 2200);
      return ' Knockout!';
    }
    return b.hit === 'foe' ? ` ${b.big ? 'Uppercut' : 'Punch'}, ${b.hurt} damage.` : ` ${f.name} hits Robaki for ${b.hurt}.`;
  }

  function next() {
    if (run.cfg.count && run.log.length >= run.cfg.count) return finish(true);
    let q;
    if (run.queue) q = run.queue[run.log.length];
    else do q = E.question(run.cfg, { weights: run.weights }); while (q.prompt === run.last);
    run.q = q; run.last = q.prompt; run.asked = performance.now();
    $('prompt').className = q.prompt.length > 22 ? 'long' : '';
    $('prompt').replaceChildren(...mathText(q.prompt));
    $('unit').textContent = q.unit || '';
    if (run.cfg.input === 'choice') {
      $('choices').replaceChildren(...q.options.map((o, i) => el('button', { type: 'button', onclick: () => choose(i) }, el('kbd', {}, String(i + 1)), ...mathText(o.text))));
    } else { $('answer').value = ''; $('answer').focus(); }
    tick();
  }
  function tick() {
    if (!run || run.ended) return;
    const gone = performance.now() - run.began, { cfg, log, limit } = run;
    if (limit && gone >= limit) return finish(true);
    if (run.fight && performance.now() - run.jab >= F.STALL_MS) {
      const said = exchange('stall');
      $('feedback').replaceChildren(el('span', { class: 'wrong' }, 'Too slow.'), said);
      if (run.ended) return;
    }
    $('clock').textContent = clock(limit ? limit - gone : gone);
    $('count').textContent = cfg.count ? `Question ${Math.min(log.length + 1, cfg.count)} of ${cfg.count}` : run.fight ? `Round ${F.round(gone, limit)}` : `Question ${log.length + 1}`;
    $('score').textContent = run.fight ? `Combo ${run.fight.combo}` : cfg.feedback || cfg.input === 'auto' ? `Score ${signed(run.score)}` : '';
    $('bar').firstElementChild.style.width = `${100 * (limit ? 1 - gone / limit : cfg.count ? log.length / cfg.count : 0)}%`;
  }
  function record(outcome, given = '') {
    if (run.ended) return; // knocked out: waiting for the results
    const now = performance.now();
    if (run.limit && now - run.began >= run.limit) return finish(true);
    const { q } = run;
    run.log.push({ q, outcome, given, ms: now - run.asked });
    // Tests that hide results until the end must not have the robot give them away.
    const said = run.fight ? exchange(outcome, now - run.asked) : '';
    if (!run.fight) window.Scene?.react(run.cfg.feedback || run.cfg.input === 'auto' ? outcome : 'next');
    run.score += outcome === 'right' ? 1 : outcome === 'wrong' ? -run.cfg.penalty : 0;
    if (run.cfg.feedback || run.fight) {
      const label = { right: 'Right', wrong: 'Wrong', skipped: 'Skipped' }[outcome];
      $('feedback').replaceChildren(el('span', { class: outcome }, `${label}. `), solved(q), said && `.${said}`, ...(outcome !== 'right' && q.how ? [el('br'), el('span', { class: 'soft' }, q.how)] : []));
    }
    if (!run.ended) next();
  }
  const solved = q => {
    const a = q.answerText + (q.unit || '');
    return /\?$/.test(q.prompt) ? `${q.prompt.replace(/,\s+\?$/, '  →')} ${a}` : q.prompt.includes('?') ? q.prompt.replace('?', `[${a}]`) : `${q.prompt} = ${a}`;
  };
  function choose(i) {
    const o = run && run.q.options[i];
    if (o) record(E.equal(o.value, run.q.answer) ? 'right' : 'wrong', o.text);
  }
  function finish(complete) {
    const r = run;
    if (!r) return;
    clearInterval(r.timer); clearTimeout(r.hold); run = null;
    window.Scene?.fight(null);
    if (!r.log.length) return show('setup');
    const spent = Math.min((r.ended || performance.now()) - r.began, r.limit || Infinity);
    complete ||= !!r.ended;
    const tally = k => r.log.filter(l => l.outcome === k).length;
    const cats = {};
    for (const l of r.log) {
      const c = cats[l.q.cat] || (cats[l.q.cat] = { n: 0, right: 0, ms: 0 });
      c.n++; c.ms += l.ms;
      if (l.outcome === 'right') { c.right++; (c.times ||= []).push(Math.round(l.ms)); }
    }
    if (r.fight) r.score = F.score(r.fight, r.limit && r.limit - spent);
    const session = {
      at: Date.now(), name: describe(r.cfg), score: r.score, right: tally('right'), wrong: tally('wrong'), skipped: tally('skipped'),
      ms: spent, complete: !!complete, cats, level: r.cfg.level, input: r.cfg.input,
    };
    let best = null;
    if (!r.queue) {
      const before = store.sessions.filter(s => s.name === session.name && s.complete);
      best = before.length ? Math.max(...before.map(s => s.score)) : null;
      store.sessions.push(session); save();
    }
    if (r.fight) r.verdict = F.verdict(r.fight, F.round(spent, r.limit), !complete);
    renderResults(r, session, best);
    // The robot kept a straight face during these; now it may show how it went. Half wrong is the worst it gets.
    if (r.fight) window.Scene?.suffer(5 * (1 - r.fight.me / F.HEALTH));
    else if (!r.cfg.feedback && r.cfg.input !== 'auto') window.Scene?.suffer(Math.ceil(10 * session.wrong / r.log.length));
    show('results');
    $('results').querySelector('h1').focus({ preventScroll: true }); // not the button: a late Enter must not restart
  }

  // ---------- results ----------
  const CAT_HEADS = [{ text: 'Category' }, { text: 'Asked', num: true }, { text: 'Right', num: true }, { text: 'Time each', num: true }];
  const catTable = cats => table(CAT_HEADS, Object.entries(cats).sort((a, b) => b[1].ms / b[1].n - a[1].ms / a[1].n)
    .map(([k, c]) => [catName(k), String(c.n), share(c.right, c.n), secs(c.ms / c.n)]));
  function renderResults(r, s, best) {
    const n = r.log.length;
    const missed = r.log.filter(l => l.outcome !== 'right');
    const slow = r.log.filter(l => l.outcome === 'right').sort((a, b) => b.ms - a.ms).slice(0, 5);
    let note = '';
    if (r.queue) note = 'Repeat questions are not added to your progress.';
    else if (!s.complete) note = 'Ended early, so this is left out of the score chart.';
    else if (best === null) note = 'First full run at these settings.';
    else if (s.score > best) note = `New best. Previous best was ${signed(best)}.`;
    else note = `Best at these settings: ${signed(best)}.`;
    if (saveFailed) note += ' The browser refused to save this result.';
    const again = r.queue ? () => start({ cfg: r.cfg, questions: r.queue }) : () => start();
    const repeat = missed.length ? missed : slow;
    const heads = [{ text: 'Question' }, { text: 'You' }, { text: 'Time', num: true }, { text: 'Quicker way' }];
    const rows = list => list.map(l => [solved(l.q), l.outcome === 'skipped' ? 'skipped' : el('span', { class: l.outcome }, l.given), secs(l.ms), l.q.how || '–']);
    $('results').replaceChildren(
      el('h1', { tabindex: '-1' }, r.verdict ? `${r.verdict}. Score ${signed(s.score)}` : `Score ${signed(s.score)}`),
      el('p', { class: 'soft' }, `${s.name}. ${note}`),
      figures([['Right', String(s.right)], ['Wrong', String(s.wrong)], ['Skipped', String(s.skipped)], ['Accuracy', share(s.right, s.right + s.wrong)], ['Time each', secs(r.log.reduce((t, l) => t + l.ms, 0) / n)]]),
      el('div', { class: 'actions' },
        el('button', { class: 'primary', type: 'button', onclick: again }, 'Go again'),
        el('button', { type: 'button', onclick: () => start({ cfg: { ...r.cfg, minutes: 0, focus: false, feedback: true, fight: false }, questions: repeat.map(l => l.q) }) }, missed.length ? `Repeat the ${missed.length} missed` : 'Repeat the slowest'),
        el('button', { type: 'button', onclick: () => show('setup') }, 'Change settings')),
      ...(missed.length ? [el('section', { class: 'block' }, el('h2', {}, 'Missed'), table(heads, rows(missed)))] : []),
      ...(slow.length ? [el('section', { class: 'block' }, el('h2', {}, 'Slowest right answers'), table(heads, rows(slow)))] : []),
      el('section', { class: 'block' }, el('h2', {}, 'By category'), catTable(s.cats)));
  }

  // ---------- progress ----------
  let charted = null;
  function renderProgress() {
    const all = store.sessions, root = $('progress');
    if (!all.length) {
      root.replaceChildren(el('h1', {}, 'Progress'), el('p', {}, 'Finish a session and your scores will appear here.'),
        el('div', { class: 'actions' }, el('button', { class: 'primary', type: 'button', onclick: () => show('setup') }, 'Choose a test')));
      return;
    }
    const names = [...new Set(all.slice().reverse().map(s => s.name))];
    if (!names.includes(charted)) charted = names[0];
    const mine = all.filter(s => s.name === charted), full = mine.filter(s => s.complete);
    const select = el('select', { 'aria-label': 'Test', onchange: e => { charted = e.target.value; renderProgress(); $('progress').querySelector('select').focus(); } },
      ...names.map(n => el('option', { value: n, selected: n === charted }, n)));
    const scores = full.map(s => s.score), recent = scores.slice(-5);
    root.replaceChildren(
      el('h1', {}, 'Progress'), select,
      full.length ? figures([['Best', signed(Math.max(...scores))], ['Average of last 5', signed(Math.round(recent.reduce((a, b) => a + b, 0) / recent.length))], ['Full runs', String(full.length)]]) : el('p', { class: 'note' }, 'No full runs of this test yet.'),
      ...(full.length > 1 ? [el('h2', {}, 'Score per full run'), chart(full.slice(-60))] : []),
      speedSection(all),
      el('section', { class: 'block' }, el('h2', {}, `Where the time goes, last ${Math.min(RECENT, all.length)} sessions of any test`), catTable(categoryTotals(all.slice(-RECENT)))),
      el('section', { class: 'block' }, el('h2', {}, 'Sessions of this test'),
        table([{ text: 'When' }, { text: 'Score', num: true }, { text: 'Right', num: true }, { text: 'Wrong', num: true }, { text: 'Skipped', num: true }, { text: 'Length', num: true }],
          mine.slice(-30).reverse().map(s => [stamp(s.at) + (s.complete ? '' : ' (ended early)'), signed(s.score), String(s.right), String(s.wrong), String(s.skipped), clock(s.ms)]))),
      el('div', { class: 'actions' }, el('button', { type: 'button', onclick: () => {
        if (confirm(`Delete all ${all.length} saved sessions? This cannot be undone.`)) { store.sessions = []; save(); renderProgress(); }
      } }, 'Delete history')));
  }

  // ---------- speed by question type ----------
  const speedView = { typed: null, key: null };
  const LEVELS = ['easy', 'medium', 'hard'];
  /** Right answers only, oldest first, as { "add:integer|medium": [ms, ...] }. Anything over a minute was a pause. */
  function timesByType(sessions, typed) {
    const out = {};
    for (const s of sessions) {
      if (!LEVELS.includes(s.level) || (s.input !== 'choice') !== typed) continue;
      for (const [cat, c] of Object.entries(s.cats)) {
        const times = (c.times || []).filter(t => t > 0 && t <= 60000);
        if (times.length) (out[`${cat}|${s.level}`] ||= []).push(...times);
      }
    }
    return out;
  }
  function speedSection(all) {
    const root = el('section', { class: 'block', id: 'speed' }, el('h2', {}, 'Your speed by question type'));
    const both = { true: timesByType(all, true), false: timesByType(all, false) };
    const total = t => Object.values(both[t]).reduce((a, l) => a + l.length, 0);
    if (!total(true) && !total(false)) {
      root.append(el('p', { class: 'note' }, 'Individual answer times are recorded from now on. Do a session and they will appear here.'));
      return root;
    }
    if (speedView.typed === null || !total(speedView.typed)) speedView.typed = total(true) >= total(false);
    const data = both[speedView.typed];
    const order = [...E.categories({ topics: [...E.OPS, ...E.TOPICS], types: E.TYPES })];
    const keys = Object.keys(data).sort((a, b) => {
      const [ca, la] = a.split('|'), [cb, lb] = b.split('|');
      return order.indexOf(ca) - order.indexOf(cb) || LEVELS.indexOf(la) - LEVELS.indexOf(lb);
    });
    if (!keys.includes(speedView.key)) speedView.key = keys.reduce((a, b) => (data[b].length > data[a].length ? b : a));
    const redraw = focus => { const fresh = speedSection(all); root.replaceWith(fresh); fresh.querySelector(focus)?.focus(); };
    const label = key => { const [c, l] = key.split('|'); return `${catName(c)}, ${l}`; };
    const [cat, level] = speedView.key.split('|');
    const stats = E.speed(data[speedView.key]), marks = E.paces(cat, level, speedView.typed);

    const answering = el('select', { 'aria-label': 'Answering', class: 'answering', onchange: e => { speedView.typed = e.target.value === 'typed'; redraw('.answering'); } },
      ...[['typed', true, 'Typed answers'], ['choice', false, 'Multiple choice']].filter(([, t]) => total(t)).map(([v, t, text]) => el('option', { value: v, selected: t === speedView.typed }, text)));
    const type = el('select', { 'aria-label': 'Question type', class: 'type', onchange: e => { speedView.key = e.target.value; redraw('.type'); } },
      ...keys.map(k => el('option', { value: k, selected: k === speedView.key }, label(k))));
    root.append(el('div', { class: 'filters' }, type, answering),
      figures([['Your median', secs(stats.median)], ['8 in 10 answers', `${secs(stats.low)} to ${secs(stats.high)}`], ['Answers', String(stats.n)],
        ...marks.map(m => [`Within the ${m.label} pace`, `${Math.round(100 * stats.within(m.ms))}%`])]),
      distribution(stats, marks),
      el('p', { class: 'note' }, stats.n < 20 ? `The curve appears after 20 right answers; you have ${stats.n}.`
        : 'Bars are your right answers; the line is the bell curve that fits them, stretched to the right as answer times always are.',
        marks.length ? ' Test paces are the time allowed divided by the number of questions, not other people\'s times.' : ''),
      table([{ text: 'Question type' }, { text: 'Difficulty' }, { text: 'Answers', num: true }, { text: 'Median', num: true }, { text: '8 in 10 answers', num: true }, { text: 'Last 30 vs 30 before', num: true }],
        keys.map(k => {
          const s = E.speed(data[k]), [c, l] = k.split('|');
          const change = s.change === null ? '–' : Math.abs(s.change) < 50 ? 'same' : `${secs(Math.abs(s.change))} ${s.change < 0 ? 'faster' : 'slower'}`;
          return [catName(c), l, String(s.n), secs(s.median), `${secs(s.low)} to ${secs(s.high)}`, change];
        })));
    return root;
  }
  function distribution(s, marks) {
    const H = 270, L = 40, R = 16, B = 40, T = 16 + 18 * (marks.length + 1);
    const span = Math.min(60000, Math.max(s.sorted[Math.floor((s.n - 1) * 0.98)], ...marks.map(m => m.ms)) * 1.12);
    const bin = [250, 500, 1000, 2000, 5000].find(b => span / b <= 24) || 5000;
    const count = Math.ceil(span / bin), end = count * bin;
    const bins = Array(count).fill(0);
    let beyond = 0;
    for (const t of s.sorted) { if (t < end) bins[Math.floor(t / bin)]++; else beyond++; }
    const curve = s.n >= 20 && s.sigma > 0;
    const fit = t => E.logNormal(t, s) * s.n * bin;
    const top = Math.max(...bins, curve ? fit(Math.exp(s.mu - s.sigma ** 2)) : 0);
    const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(v => top / v <= 4) || 1000;
    const max = Math.ceil(top / step) * step;
    const g = svg('svg', { role: 'img', 'aria-label': `Distribution of ${s.n} answer times, median ${secs(s.median)}.` });
    const tip = el('div', { class: 'tip', hidden: true });
    const wrap = el('div', { class: 'chart tall' }, g, tip);
    fitted(wrap, w => {
      const x = t => L + (w - L - R) * t / end, y = n => T + (H - T - B) * (1 - n / max);
      g.setAttribute('viewBox', `0 0 ${w} ${H}`);
      g.replaceChildren();
      for (let n = 0; n <= max; n += step) g.append(svg('line', { class: 'grid', x1: L, x2: w - R, y1: y(n), y2: y(n) }), svg('text', { x: L - 8, y: y(n) + 4, 'text-anchor': 'end' }, String(n)));
      const tick = [1000, 2000, 5000, 10000, 20000].find(v => (w - L - R) * v / end >= 46) || 20000;
      for (let t = 0; t <= end; t += tick) g.append(svg('text', { x: x(t), y: H - B + 18, 'text-anchor': 'middle' }, String(t / 1000)));
      g.append(svg('text', { x: L, y: H - 4 }, `Seconds per answer${beyond ? ` (${beyond} slower than ${end / 1000} s not shown)` : ''}`));
      bins.forEach((n, i) => { if (n) g.append(svg('rect', { class: 'bar', x: x(i * bin) + 1, width: Math.max(1, x(bin) - L - 2), y: y(n), height: y(0) - y(n) })); });
      if (curve) g.append(svg('polyline', { class: 'fit', points: Array.from({ length: 161 }, (_, i) => end * i / 160).map(t => `${x(t)},${y(fit(t))}`).join(' ') }));
      // One label row each, so labels cannot collide.
      [{ ms: s.median, label: 'your median', mine: true }, ...marks].forEach((m, i) => {
        const at = x(m.ms), row = 14 + 18 * i, flip = at > w * 0.65;
        g.append(svg('line', { class: m.mine ? 'mark mine' : 'mark', x1: at, x2: at, y1: row - 10, y2: y(0) }),
          svg('text', { x: at + (flip ? -6 : 6), y: row, 'text-anchor': flip ? 'end' : 'start' }, `${m.label}, ${secs(m.ms)}`));
      });
      wrap.onpointermove = e => {
        const px = e.clientX - wrap.getBoundingClientRect().left, i = Math.floor((px - L) / (w - L - R) * count);
        tip.hidden = i < 0 || i >= count;
        if (tip.hidden) return;
        tip.textContent = `${i * bin / 1000} to ${(i + 1) * bin / 1000} s: ${bins[i]} ${bins[i] === 1 ? 'answer' : 'answers'}`;
        const right = px > w / 2;
        tip.style.top = `${T}px`; tip.style.left = right ? '' : `${px + 12}px`; tip.style.right = right ? `${w - px + 12}px` : '';
      };
      wrap.onpointerleave = () => { tip.hidden = true; };
    });
    return wrap;
  }
  // ---------- input ----------
  $('typed').addEventListener('submit', e => {
    e.preventDefault();
    if (!run) return;
    const text = $('answer').value;
    if (run.cfg.input === 'auto') { if (E.isCorrect(text, run.q.answer)) record('right', text); return; }
    if (E.parse(text).length) record(E.isCorrect(text, run.q.answer) ? 'right' : 'wrong', text.trim());
    else $('answer').select();
  });
  $('answer').addEventListener('input', () => {
    if (run && run.cfg.input === 'auto' && E.isCorrect($('answer').value, run.q.answer)) record('right', $('answer').value);
  });
  $('skip').addEventListener('click', () => run && record('skipped'));
  $('end').addEventListener('click', () => finish(false));
  document.addEventListener('keydown', e => {
    if (view !== 'run' || !run || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    else if (e.key.toLowerCase() === 's') { e.preventDefault(); record('skipped'); }
    else if (run.cfg.input === 'choice' && /^[1-6]$/.test(e.key)) { e.preventDefault(); choose(+e.key - 1); }
  });
  for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => show(b.dataset.go));
  // On the setup screen Enter starts, including when the chosen test still has focus from a click.
  document.addEventListener('keydown', e => {
    if (view === 'setup' && e.key === 'Enter' && !e.repeat && (e.target === document.body || e.target.getAttribute('aria-pressed') === 'true')) { e.preventDefault(); start(); }
  });

  buildSetup();
  show('setup');
})();
