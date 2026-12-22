/* Watashiwa's screens over the world: the duel (question, answers, both health bars, the time left), sounds and the
   Japanese voice. The rules are in duel.js; this only shows them and passes answers on. */
(root => {
  const $ = id => document.getElementById(id);
  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) k.startsWith('on') ? (e[k] = v) : e.setAttribute(k, v);
    e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
    return e;
  }
  const put = (node, ...kids) => { node.replaceChildren(...kids.flat().filter(Boolean)); };
  const jp = text => el('span', { lang: 'ja' }, text);

  /** Short sounds made on the spot, so there are no files to load. */
  const Sound = {
    on: true, ctx: null,
    play(what) {
      if (!this.on) return;
      try {
        this.ctx ||= new AudioContext();
        const notes = { hit: [[660, 0.06], [880, 0.08]], hurt: [[220, 0.12], [160, 0.14]], won: [[523, 0.1], [659, 0.1], [784, 0.18]], lost: [[392, 0.15], [311, 0.15], [233, 0.3]], step: [[440, 0.05]] }[what] || [];
        let t = this.ctx.currentTime;
        for (const [f, d] of notes) {
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
          o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + d); t += d;
        }
      } catch { /* no sound here */ }
    },
  };

  /** The Mac's or browser's Japanese voice, if there is one. */
  const Voice = {
    has: () => !!root.speechSynthesis && speechSynthesis.getVoices().some(v => /^ja/i.test(v.lang)),
    say(text, done = () => {}) {
      const voice = root.speechSynthesis && speechSynthesis.getVoices().find(v => /^ja/i.test(v.lang));
      if (!voice) return done();
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.voice = voice; u.lang = voice.lang; u.rate = 0.9;
      let called = false; const once = () => { if (!called) { called = true; done(); } };
      u.onend = once; u.onerror = once; setTimeout(once, 3000);
      speechSynthesis.speak(u);
    },
  };

  const HOW = { pick: 'Choose how it is read: first right answer hits', read: 'Type how it is read', recall: 'Choose the kana', listen: 'Choose the kana you hear', word: 'Type the word in romaji' };

  /**
   * The duel screen. who: { name, kind, foeMax }. onAnswer(given): typed text, or the index of a choice. onPlay(): hear
   * the kana again. Returns { ask(q), show(result, q), health(me, foe), time(fraction), close() }.
   */
  function duelScreen(who, { onAnswer, onPlay }) {
    const box = $('duel');
    const bar = (label, cls) => { const fill = el('span'); return { node: el('div', { class: `health ${cls}` }, el('span', { class: 'label' }, label), el('span', { class: 'track' }, fill)), fill }; };
    const mine = bar('You', 'mine'), theirs = bar(who.name, 'theirs');
    const timer = el('div', { class: 'timer' }, el('span'));
    const prompt = el('div', { class: 'prompt' }), how = el('p', { class: 'how' }), feedback = el('p', { class: 'feedback', 'aria-live': 'polite' });
    const answer = el('input', { id: 'answer', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Answer' });
    const options = el('div', { id: 'options' });
    answer.oninput = () => {
      const typed = answer.value.toLowerCase().replace(/[^a-z]/g, '');
      if (typed !== answer.value) answer.value = typed;
      onAnswer(typed);
    };
    put(box, el('div', { class: 'bars' }, mine.node, theirs.node), timer, how, prompt, answer, options, feedback);
    box.hidden = false;
    let current = null;
    return {
      ask(q) {
        current = q;
        feedback.textContent = ''; feedback.className = 'feedback';
        how.textContent = HOW[q.mode];
        if (q.mode === 'read' || q.mode === 'pick') put(prompt, el('p', { class: 'big', lang: 'ja' }, q.text));
        else if (q.mode === 'word') put(prompt, el('p', { class: 'big', lang: 'ja' }, q.text));
        else if (q.mode === 'recall') put(prompt, el('p', { class: 'big romaji' }, q.romaji));
        else put(prompt, el('button', { type: 'button', class: 'play', onclick: onPlay }, '♪ Play again ', el('kbd', {}, 'Space')));
        const typed = !q.items;
        answer.hidden = !typed; answer.value = ''; answer.classList.remove('wrong');
        put(options, ...(q.options || []).map((o, i) => el('button', { type: 'button', lang: 'ja', class: q.fresh && q.items[i] === q.item ? 'new' : '', 'aria-label': `${i + 1}: ${o}`, onclick: () => onAnswer(i) }, el('kbd', {}, String(i + 1)), o)));
        if (q.fresh) { feedback.className = 'feedback new'; put(feedback, 'New: ', jp(q.text), ` is ${q.romaji}. ${typed ? 'Type it.' : 'Choose it.'}`); }
        if (typed) answer.focus(); else document.activeElement?.blur?.();
        this.time(1);
      },
      show(r, q) {
        if (r.outcome === 'right') { feedback.className = 'feedback right'; put(feedback, r.hit ? `Hit! −${r.hit.hurt}` : 'Right.'); if (q.mode === 'word') feedback.append(` ${q.text} means “${q.meaning}”.`); return; }
        if (r.outcome !== 'wrong') return;
        if (!q.items) { answer.classList.add('wrong'); if (!q.fresh) answer.value = ''; }
        else { const b = options.children[q.items.indexOf(q.item)]; b?.classList.add('answer'); }
        if (r.hit) { feedback.className = 'feedback wrong'; put(feedback, jp(q.text), ` is ${q.romaji}. ${q.items ? 'Choose' : 'Type'} it to go on. −${r.hit.hurt}`); }
      },
      health(me, foe) {
        mine.fill.style.width = `${Math.max(0, me)}%`;
        theirs.fill.style.width = `${Math.max(0, (100 * foe) / who.foeMax)}%`;
      },
      time(fraction) { timer.hidden = fraction === null; if (fraction !== null) timer.firstChild.style.width = `${Math.max(0, fraction) * 100}%`; },
      typing: () => current && !current.items,
      /** For a duel with a player: mark a choice ('wrong', 'answer'), and say how it went. */
      mark(i, cls) { options.children[i]?.classList.add(cls); },
      note(text, cls = '') { feedback.className = `feedback ${cls}`; put(feedback, text); },
      /** The fight is over: what was asked, each with its answer and meaning (the missed ones marked), until Continue. */
      summary(asked, over, onDone, title = over === 'won' ? `You beat ${who.name}!` : `${who.name} beat you.`, more = null) {
        current = null;
        let done = false; const go = () => { if (!done) { done = true; onDone(); } };
        const list = el('ul', { class: 'summary' }, ...asked.map(a => el('li', { class: a.missed ? 'missed' : '' },
          jp(a.text), el('span', { class: 'romaji' }, a.romaji), a.meaning ? el('span', { class: 'meaning' }, `“${a.meaning}”`) : null,
          a.missed ? el('span', { class: 'mark' }, 'missed') : null)));
        const next = el('button', { type: 'button', id: 'continue', class: 'primary', onclick: go }, 'Continue ', el('kbd', {}, 'Enter'));
        put(box, el('h3', {}, title), more, list, next);
        next.focus();
        return go;
      },
      close() { box.hidden = true; put(box); current = null; },
    };
  }
  root.UI = { el, put, Sound, Voice, duelScreen };
})(window);
