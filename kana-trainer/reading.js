/* The Words tab: read whole words, phrases and sentences in kana. Type the romaji (a wrong letter is refused and counted),
   then choose the meaning. Only speed and accuracy are kept, apart from the per-kana progress, so the larp meter never moves. */
(function () {
  'use strict';
  const P = window.KanaPhrases, { el, figures, chart } = window.UI;
  const COUNTS = [5, 10, 20];

  function create({ node, data, save, say, hush, hasVoice }) {
    let run = null, last = null, recent = [];
    const jp = (text, props = {}) => el('span', { lang: 'ja', ...props }, text);
    const pct = v => `${Math.round(100 * v)}%`;

    // ---------- a session ----------
    function start() {
      const d = data(), list = P.choose(d.script, d.kinds, d.themes);
      if (!list.length) return;
      run = { items: P.deal(list, d.count, recent), at: 0, log: [] };
      recent = [...recent, ...run.items.map(i => i.id)].slice(-60);
      last = null;
      show(0);
    }
    function show(i) {
      run.at = i;
      const item = run.items[i];
      // Never finished before: its meaning is shown from the start, and the meaning step does not count.
      const fresh = !data().seen.includes(item.id);
      run.q = { item, fresh, phase: 'typing', typed: '', done: 0, letters: 0, mistakes: 0, helped: false, wrongMeaning: false, shown: performance.now(), options: null };
      render();
      node.querySelector('#r-answer')?.focus();
    }
    /** Each letter as it is typed: a wrong one does not go in, and counts as a mistake. */
    function onInput(e) {
      const q = run?.q;
      if (!q || q.phase !== 'typing') return;
      const input = e.target, value = input.value, r = P.progress(q.item.parts, value);
      if (r.state === 'wrong') {
        input.value = q.typed;
        q.mistakes++;
        input.classList.remove('flash'); void input.offsetWidth; input.classList.add('flash');
        return;
      }
      q.letters += Math.max(0, P.clean(value).length - P.clean(q.typed).length);
      q.typed = value; q.done = r.done;
      mark();
      if (r.state === 'right') {
        q.ms = performance.now() - q.shown;
        if (data().quiz) { q.phase = 'meaning'; q.options = P.meanings(q.item); }
        else { q.phase = 'shown'; if (data().speak) say(q.item.text); }
        render();
      }
    }
    /** The kana typed so far, faded, and the next one underlined. */
    function mark() {
      const spans = node.querySelectorAll('.line > span');
      spans.forEach((s, i) => { s.classList.toggle('done', i < run.q.done); s.classList.toggle('next', i === run.q.done); });
    }
    function help() {
      const q = run?.q;
      if (!q || q.phase !== 'typing' || q.helped) return;
      q.helped = true;
      render();
      node.querySelector('#r-answer')?.focus();
    }
    function choose(i) {
      const q = run?.q;
      if (!q || q.phase !== 'meaning') return;
      if (q.options[i] !== q.item) {
        q.wrongMeaning = true;
        node.querySelectorAll('.options button')[i]?.classList.add('chosen');
        node.querySelectorAll('.options button')[q.options.indexOf(q.item)]?.classList.add('answer');
        return;
      }
      if (data().speak) say(q.item.text);
      advance(!q.wrongMeaning);
    }
    /** Done with this one: meaningRight is true or false after the quiz, null when the meaning was only shown. */
    function advance(meaningRight) {
      const q = run.q, { item } = q;
      run.log.push({ id: item.id, kana: item.kana, ms: q.ms, letters: q.letters, mistakes: q.mistakes, helped: q.helped, fresh: q.fresh, meaningRight });
      const d = data();
      if (!d.seen.includes(item.id)) d.seen = [...d.seen, item.id];
      run.previous = item;
      if (run.at + 1 < run.items.length) show(run.at + 1); else finish();
    }
    function next() { if (run?.q.phase === 'shown') advance(null); }
    function finish() {
      if (!run) return;
      const log = run.log;
      run = null;
      if (log.length) {
        const r = P.result(log), d = data();
        d.runs = [...d.runs, { at: Date.now(), ...r }].slice(-500);
        save();
        last = { r, log };
      }
      render();
      node.querySelector('h2')?.focus({ preventScroll: true });
    }
    function leave() { if (run) finish(); hush(); }

    // ---------- drawing ----------
    function render() { if (run) drawItem(); else drawSettings(); }

    function drawItem() {
      const q = run.q, item = q.item, typing = q.phase === 'typing';
      const line = el('p', { class: `line ${item.kind === 'w' ? 'word' : 'long'}`, lang: 'ja' },
        ...item.parts.map((p, i) => el('span', { class: i < q.done ? 'done' : i === q.done ? 'next' : '' }, p.text)));
      const prev = run.previous;
      node.replaceChildren(...[
        el('div', { class: 'status' }, el('span', { class: 'count' }, `${run.at + 1} of ${run.items.length}`),
          el('span', { class: 'soft' }, P.KINDS[item.kind].replace(/s$/, '').toLowerCase()),
          el('button', { type: 'button', onclick: finish }, 'End', el('kbd', {}, 'Esc'))),
        el('div', { class: 'bar' }, Object.assign(el('div'), { style: `width: ${100 * run.at / run.items.length}%` })),
        line,
        q.phase === 'shown' ? el('p', { class: 'new-meaning' }, el('span', { class: 'soft' }, q.fresh ? 'New. It means ' : 'It means '), el('b', {}, item.meaning))
          : q.fresh ? el('p', { class: 'new-meaning' }, el('span', { class: 'soft' }, 'New. It means '), el('b', {}, item.meaning)) : null,
        typing && q.helped ? el('p', { class: 'hint' }, item.romaji) : null,
        !typing ? el('p', { class: 'hint' }, item.romaji, q.mistakes ? el('span', { class: 'soft' }, ` · ${q.mistakes} ${q.mistakes === 1 ? 'mistake' : 'mistakes'}`) : null) : null,
        typing
          ? el('form', { class: 'typed', autocomplete: 'off', onsubmit: e => e.preventDefault() },
            el('input', { id: 'r-answer', type: 'text', class: 'reading', value: q.typed, spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off', 'aria-label': 'Romaji', oninput: onInput }))
          : q.phase === 'shown' ? el('div', { class: 'actions' }, el('button', { type: 'button', class: 'primary', 'data-act': 'next', onclick: next }, run.at + 1 < run.items.length ? 'Next' : 'Finish', el('kbd', {}, 'Enter')))
          : el('div', { class: 'options meanings', role: 'group', 'aria-label': 'Choose the meaning' },
            ...q.options.map((o, i) => el('button', { type: 'button', class: q.fresh && o === item ? 'new' : '', onclick: () => choose(i) }, el('kbd', {}, String(i + 1)), o.meaning))),
        el('p', { class: 'run-keys' }, typing
          ? [el('button', { type: 'button', onclick: help, disabled: q.helped }, 'Show romaji', el('kbd', {}, 'Enter')),
            'Type it in romaji; spaces do not matter. A wrong letter does not go in. は and へ that mark a word can be wa and e.']
          : q.phase === 'shown' ? null
          : [el('span', { class: 'keys' }, 'Press 1 to 4 or click. '), q.fresh ? 'Choose its meaning, marked.' : 'What does it mean?']),
        prev ? el('p', { class: 'soft previous' }, 'Last: ', jp(prev.text), ` ${prev.romaji}, ${prev.meaning}`) : null,
      ].filter(Boolean));
      if (q.phase === 'shown') node.querySelector('[data-act=next]')?.focus({ preventScroll: true });
      else if (!typing) document.activeElement?.blur?.();
    }

    function drawSettings() {
      const d = data(), set = (k, v) => { d[k] = v; save(); drawSettings(); };
      const list = P.choose(d.script, d.kinds, d.themes), runs = d.runs;
      const allThemes = P.THEME_IDS.every(t => d.themes.includes(t));
      const radios = (name, pairs, current, onchange) => pairs.map(([value, text]) => el('label', {},
        el('input', { type: 'radio', name, checked: current === value, onchange: () => onchange(value) }), text));
      const field = (name, ...content) => el('div', { class: 'field', role: 'group', 'aria-label': name }, el('span', { class: 'field-name' }, name), el('div', {}, ...content));
      const best = runs.length ? Math.max(...runs.map(r => r.kpm)) : null, lastRun = runs.at(-1), board = P.speed(runs);
      node.replaceChildren(...[
        el('h1', { tabindex: '-1' }, 'Words'),
        el('p', { class: 'soft' }, 'Read whole words, phrases and sentences in kana. Type each in romaji, then choose what it means. This is practice only: it does not change your kana progress or the larp meter.'),
        el('div', { class: 'block' },
          field('Script', ...radios('r-script', Object.entries(P.SCRIPTS), d.script, v => set('script', v))),
          field('Topics', ...P.THEMES.map(t => el('label', {},
            el('input', { type: 'checkbox', checked: d.themes.includes(t.id), onchange: e => set('themes', P.THEME_IDS.filter(x => (x === t.id ? e.target.checked : d.themes.includes(x)))) }),
            `${t.name} (${P.choose(d.script, d.kinds, [t.id]).length})`)),
            el('button', { type: 'button', class: 'link', onclick: () => set('themes', allThemes ? [P.THEME_IDS[0]] : [...P.THEME_IDS]) }, allThemes ? 'Only the first' : 'All')),
          field('Include', ...Object.entries(P.KINDS).map(([k, name]) => el('label', {},
            el('input', { type: 'checkbox', checked: d.kinds.includes(k), onchange: e => set('kinds', Object.keys(P.KINDS).filter(x => (x === k ? e.target.checked : d.kinds.includes(x)))) }),
            `${name} (${P.choose(d.script, [k], d.themes).length})`))),
          field('After typing', ...radios('r-quiz', [[true, 'Choose the meaning from four'], [false, 'Show the meaning; Enter goes on']], d.quiz, v => set('quiz', v))),
          field('Length', ...radios('r-count', COUNTS.map(n => [n, `${n} at a time`]), d.count, v => set('count', v))),
          hasVoice() ? field('Sound', el('label', {}, el('input', { type: 'checkbox', checked: d.speak, onchange: e => set('speak', e.target.checked) }), 'Say it after you answer')) : null),
        runs.length ? figures([['Seen', `${d.seen.length} of ${P.ITEMS.length}`], ['Sessions', String(runs.length)], ['Best speed', `${best} kana a minute`], ['Last accuracy', pct(lastRun.accuracy)],
          ['Speed board record', board.best ? `${board.best} kana a minute` : '–']]) : null,
        el('p', { class: 'soft' }, `On the larp page's Kana speed board, sessions of ${P.SPEED.least} or more read, with ${P.SPEED.accuracy * 100}% or more of letters right first time, count${board.average === null ? '.' : `; your last five average ${board.average} kana a minute.`}`),
        el('div', { class: 'actions' },
          el('button', { class: 'primary', type: 'button', disabled: !list.length, onclick: start }, 'Start', el('kbd', {}, 'Enter')),
          list.length ? el('span', { class: 'soft' }, `${list.length} to choose from`) : el('span', { class: 'soft' }, 'Nothing fits: choose at least one topic and kind.')),
        last ? summary(last) : null,
        runs.length > 1 ? el('section', { class: 'block' }, el('h2', {}, 'Kana a minute, each session'),
          chart(runs.slice(-80), { value: r => r.kpm, format: String, steps: [10, 20, 25, 50, 100], what: 'Kana a minute' })) : null,
        runs.length ? el('div', { class: 'actions' }, el('button', { type: 'button', onclick: () => {
          if (confirm('Delete the speed and accuracy of every Words session? This cannot be undone.')) { d.runs = []; last = null; save(); drawSettings(); }
        } }, 'Delete Words history')) : null,
      ].filter(Boolean));
    }
    function summary({ r, log }) {
      const item = id => P.BY_ID.get(id);
      const list = (title, entries) => (entries.length ? el('ul', { class: 'review' }, ...entries.map(l => el('li', {},
        jp(item(l.id).text, { class: 'big' }), ` ${item(l.id).romaji}, ${item(l.id).meaning}`,
        el('span', { class: 'soft' }, [l.mistakes ? `${l.mistakes} ${l.mistakes === 1 ? 'mistake' : 'mistakes'}` : '', l.helped ? 'romaji shown' : '', l.meaningRight === false && !l.fresh ? 'meaning missed' : ''].filter(Boolean).map(t => ` · ${t}`).join(''))))) : null);
      const hard = log.filter(l => l.mistakes || l.helped || (l.meaningRight === false && !l.fresh));
      return el('section', { class: 'block' }, el('h2', { tabindex: '-1' }, 'Last session'),
        el('p', {}, `${r.n} read${r.fresh ? `, ${r.fresh} of them new` : ''}. ${r.kpm ? `${r.kpm} kana a minute, ` : ''}${pct(r.accuracy)} of letters right first time${r.asked ? `, ${r.meanings} of ${r.asked} meanings right first time` : ''}.`),
        hard.length ? el('p', { class: 'soft' }, 'To look at again:') : el('p', { class: 'right' }, 'No mistakes.'),
        list('', hard));
    }

    function key(e) {
      if (run) {
        if (e.key === 'Escape') { e.preventDefault(); finish(); return; }
        const q = run.q;
        if (q.phase === 'typing' && e.key === 'Enter') { e.preventDefault(); help(); }
        else if (q.phase === 'meaning' && /^[1-4]$/.test(e.key)) { e.preventDefault(); choose(Number(e.key) - 1); }
        else if (q.phase === 'shown' && e.key === 'Enter') { e.preventDefault(); next(); }
        return;
      }
      if (e.key === 'Enter' && !e.target.closest?.('button, a, input')) { e.preventDefault(); start(); }
    }
    return { render, key, leave, start, get run() { return run; } };
  }
  window.KanaReading = { create };
})();
