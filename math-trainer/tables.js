/* Times tables 1×1 to 10×10: adaptive practice towards a 2-second average. */
(function () {
  'use strict';
  const E = window.Engine;
  const { el, table, figures, secs, clock, chart } = window.UI;
  const root = () => document.getElementById('tables');

  // ---------- storage ----------
  const KEY = 'math-trainer.tables.v1';
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY)) || {};
      const facts = {};
      for (const k of E.tableKeys()) if (Array.isArray(d.facts?.[k]) && d.facts[k].every(isNum)) facts[k] = d.facts[k].slice(-6);
      const history = Array.isArray(d.history) ? d.history.filter(h => h && isNum(h.at) && isNum(h.average) && isNum(h.under) && isNum(h.tried)) : [];
      return { facts, history, minutes: [1, 3, 5, 0].includes(d.minutes) ? d.minutes : 3 };
    } catch { return { facts: {}, history: [], minutes: 3 }; }
  }
  const state = load();
  let saveFailed = false;
  function save() {
    state.history = state.history.slice(-1000);
    try { localStorage.setItem(KEY, JSON.stringify(state)); saveFailed = false; } catch { saveFailed = true; }
  }

  // ---------- overview ----------
  const BANDS = [[1500, 'under 1.5 s'], [2000, '1.5 to 2 s'], [3000, '2 to 3 s'], [4000, '3 to 4 s'], [Infinity, 'over 4 s']];
  const band = ms => BANDS.findIndex(([top]) => ms <= top);

  function render() {
    if (run) return;
    const sum = E.tableSummary(state);
    const goal = sum.done ? 'Goal reached: your average over all 100 facts is 2 seconds or less.'
      : sum.tried < 100 ? `Answer every fact right at least once to get a full average. ${100 - sum.tried} to go.`
      : `${secs(sum.average - E.TABLE_GOAL)} above the 2-second goal on average.`;
    const minutes = el('div', { class: 'choice', role: 'group', 'aria-label': 'Practice length' },
      ...[[1, '1 min'], [3, '3 min'], [5, '5 min'], [0, 'No limit']].map(([m, text]) => el('label', {},
        el('input', { type: 'radio', name: 'tables-minutes', checked: state.minutes === m, onchange: () => { state.minutes = m; save(); } }), text)));
    root().replaceChildren(
      el('h1', {}, 'Times tables'),
      el('p', { class: 'soft' }, 'Each fact from 1×1 to 10×10 shows your median time over its last five right answers. Practice asks the slow and missed ones most. Times include reading the question and typing the answer.'),
      figures([['Average, all facts', sum.average === null ? '–' : secs(sum.average)], ['Under 2 s', `${sum.under} of 100`], ['Answered right', `${sum.tried} of 100`]]),
      el('p', { class: sum.done ? 'right' : '' }, goal),
      el('div', { class: 'actions' },
        el('button', { class: 'primary', type: 'button', onclick: () => start('practice') }, 'Practise'), minutes,
        el('button', { type: 'button', onclick: () => start('check') }, 'Check all 100')),
      grid(),
      ...(state.history.length > 1 ? [el('section', { class: 'block' }, el('h2', {}, 'Average over facts answered right, after each session'),
        chart(state.history.slice(-60), { value: h => h.average / 1000, format: v => `${v.toFixed(1)} s`, steps: [0.5, 1, 2, 5], what: 'Average time' }))] : []),
      ...(Object.keys(state.facts).length ? [el('div', { class: 'actions' }, el('button', { type: 'button', onclick: () => {
        if (confirm('Delete all times-table times and history? This cannot be undone.')) { state.facts = {}; state.history = []; save(); render(); }
      } }, 'Delete times-table history'))] : []));
  }

  function grid() {
    const head = [el('th', { scope: 'col' }, '×'), ...Array.from({ length: 10 }, (_, i) => el('th', { scope: 'col' }, String(i + 1)))];
    const rows = Array.from({ length: 10 }, (_, r) => el('tr', {}, el('th', { scope: 'row' }, String(r + 1)),
      ...Array.from({ length: 10 }, (_, c) => {
        const key = `${r + 1}×${c + 1}`, f = E.tableFact(state, key);
        const name = `${r + 1} × ${c + 1} = ${(r + 1) * (c + 1)}`;
        if (f.median === null) return el('td', { class: 'untried', title: `${name}: no right answer yet` }, '–');
        const detail = `${name}: ${secs(f.median)}${f.missed ? ', missed recently' : ''}`;
        return el('td', { class: `b${band(f.median)}${f.missed ? ' missed' : ''}`, title: detail, 'aria-label': detail }, (f.median / 1000).toFixed(1));
      })));
    return el('section', { class: 'block' },
      el('div', { class: 'scroll' }, el('table', { class: 'facts', 'aria-label': 'Median seconds for each fact. Rows are the first number, columns the second.' },
        el('thead', {}, el('tr', {}, ...head)), el('tbody', {}, ...rows))),
      el('p', { class: 'legend' }, ...BANDS.map(([, text], i) => el('span', {}, el('i', { class: `b${i}` }), text)),
        el('span', {}, el('i', { class: 'untried' }), 'no right answer yet'), el('span', {}, el('i', { class: 'missed-key' }), 'missed recently')));
  }

  // ---------- a session ----------
  let run = null;
  function start(mode) {
    window.Scene?.suffer(0);
    run = {
      mode, log: [], recent: [], due: [], began: performance.now(),
      limit: mode === 'check' ? 0 : state.minutes * 60000,
      queue: mode === 'check' ? shuffle(E.tableKeys()) : null,
      before: E.tableSummary(state),
    };
    root().replaceChildren(
      el('div', { class: 'status' }, el('span', { id: 't-clock' }), el('span', { id: 't-count' }),
        el('button', { type: 'button', onclick: () => finish() }, 'End', el('kbd', {}, 'Esc'))),
      el('div', { id: 't-bar', class: 'bar' }, el('div')),
      el('p', { id: 't-prompt', class: 'prompt', 'aria-live': 'polite' }),
      el('form', { id: 't-form', class: 'typed', autocomplete: 'off', onsubmit: e => e.preventDefault() },
        el('input', { id: 't-answer', type: 'text', inputmode: 'numeric', spellcheck: 'false', 'aria-label': 'Your answer' })),
      el('p', { class: 'run-keys' }, el('button', { type: 'button', onclick: () => giveUp() }, 'Show answer', el('kbd', {}, 'S')),
        ' Type the answer; it moves on when right. A wrong digit shows the answer, which you then type.'),
      el('p', { id: 't-feedback', 'aria-live': 'polite' }));
    document.getElementById('t-answer').addEventListener('input', onInput);
    run.timer = setInterval(tick, 200);
    next();
  }
  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function next() {
    let key;
    if (run.queue) {
      if (run.log.length >= run.queue.length) return finish();
      key = run.queue[run.log.length];
    } else {
      // A missed fact comes back three questions later.
      const due = run.due.findIndex(d => d.at <= run.log.length);
      key = due >= 0 ? run.due.splice(due, 1)[0].key : E.tablePick(state, Math.random, run.recent);
    }
    const [a, b] = key.split('×').map(Number);
    run.fact = { key, answer: String(a * b), retyping: false };
    run.recent = [...run.recent, key].slice(-4);
    run.asked = performance.now();
    document.getElementById('t-prompt').textContent = `${a} × ${b}`;
    const input = document.getElementById('t-answer');
    input.value = ''; input.classList.remove('wrong'); input.focus();
    tick();
  }
  function tick() {
    if (!run) return;
    const gone = performance.now() - run.began;
    if (run.limit && gone >= run.limit && !run.fact.retyping) return finish();
    document.getElementById('t-clock').textContent = clock(run.limit ? run.limit - gone : gone);
    document.getElementById('t-count').textContent = run.queue ? `${Math.min(run.log.length + 1, 100)} of 100` : `${run.log.length} answered`;
    document.getElementById('t-bar').firstElementChild.style.width = `${100 * (run.limit ? 1 - gone / run.limit : run.queue ? run.log.length / 100 : 0)}%`;
  }
  function onInput(e) {
    if (!run) return;
    const input = e.target, typed = input.value.replace(/\D/g, ''), f = run.fact;
    if (typed !== input.value) input.value = typed;
    if (typed === f.answer) {
      if (!f.retyping) answered(performance.now() - run.asked);
      return next();
    }
    if (!f.retyping && !f.answer.startsWith(typed)) miss();
  }
  function answered(ms) {
    E.tableRecord(state, run.fact.key, ms);
    run.log.push({ key: run.fact.key, ms });
    feedback('', '');
    window.Scene?.react('right');
  }
  /** A wrong answer is recorded, the answer shown, and it must be typed before moving on. */
  function miss() {
    const f = run.fact;
    E.tableRecord(state, f.key, null);
    run.log.push({ key: f.key, ms: null });
    if (!run.queue) run.due.push({ key: f.key, at: run.log.length + 3 });
    f.retyping = true;
    const input = document.getElementById('t-answer');
    input.value = ''; input.classList.add('wrong');
    feedback('wrong', `${f.key.replace('×', ' × ')} = ${f.answer}. Type it to go on.`);
    window.Scene?.react('wrong');
  }
  function giveUp() { if (run && !run.fact.retyping) miss(); }
  function feedback(cls, text) {
    const p = document.getElementById('t-feedback');
    p.className = cls; p.textContent = text;
  }
  document.addEventListener('keydown', e => {
    if (!run || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); finish(); }
    else if (e.key.toLowerCase() === 's') { e.preventDefault(); giveUp(); }
  });

  function finish() {
    const r = run;
    if (!r) return;
    clearInterval(r.timer); run = null;
    const right = r.log.filter(l => l.ms !== null);
    if (r.log.length) {
      const after = E.tableSummary(state);
      if (after.average !== null) state.history.push({ at: Date.now(), average: Math.round(after.average), under: after.under, tried: after.tried, mode: r.mode });
      save();
    }
    render();
    if (!r.log.length) return;
    const avg = right.length ? right.reduce((t, l) => t + l.ms, 0) / right.length : null;
    const after = E.tableSummary(state);
    const missed = [...new Set(r.log.filter(l => l.ms === null).map(l => l.key))];
    const slow = right.slice().sort((a, b) => b.ms - a.ms).slice(0, 5);
    const said = r.mode === 'check' && r.log.length === 100 ? 'Full check of all 100 facts.' : `${r.log.length} answers.`;
    const change = r.before.average !== null && after.average !== null ? ` Overall average ${secs(r.before.average)} → ${secs(after.average)}.` : '';
    const summary = el('section', { class: 'block session' }, el('h2', { tabindex: '-1' }, 'Last session'),
      el('p', {}, `${said} ${right.length} right, ${r.log.length - right.length} missed${avg !== null ? `, ${secs(avg)} each on average` : ''}.${change}${saveFailed ? ' The browser refused to save.' : ''}`),
      ...[[missed, 'Missed', k => `${k.replace('×', ' × ')} = ${k.split('×').reduce((a, b) => a * b)}`],
        [slow, 'Slowest right answers', l => `${l.key.replace('×', ' × ')}, ${secs(l.ms)}`]]
        .filter(([list]) => list.length)
        .map(([list, title, text]) => el('p', {}, el('span', { class: 'soft' }, `${title}: `), list.map(text).join(' · '))));
    root().querySelector('.actions').after(summary);
    summary.querySelector('h2').focus({ preventScroll: true });
  }

  window.Tables = { render };
})();
