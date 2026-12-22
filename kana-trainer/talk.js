/* The Talk tab: a spoken conversation. You say a phrase, the site writes down what it heard, and a model answers.
   It needs the website (window.Lobby). The conversation is only on this page until you save it to the notebook. */
(function () {
  'use strict';
  const { TOPICS } = window.KanaTopics, { el } = window.UI, Rec = window.KanaRecorder, L = window.Kana.LANGUAGE;
  const LONGEST = 15000, QUIET = 1500;

  /** The conversation as a note. Marks that mean something in the notebook are left out of the lines. */
  function noteOf(topic, lines, name, date) {
    const plain = t => t.replace(/[*<>{}[\]]/g, '').replace(/\s+/g, ' ').trim();
    return [`# Talk: ${topic.name}`, date, ...lines.flatMap(l => ['', `**${plain(l.who === 'me' ? name : topic.who)}:** ${plain(l.text)}`, ...(plain(l.english) ? [`*${plain(l.english)}*`] : [])])].join('\n');
  }

  function create({ sounds, node, say, hush, hasVoice }) {
    let topic = TOPICS[0], lines = [], phase = 'idle', message = null, recording = null, turn = 0, phrase = null, typed = '', helping = true, example = false;
    let review = null; // while saving: { english: [], saved: address }
    const jp = window.KanaLetters.draw;
    const quiet = () => { hush(); Rec.silence(); };
    const to = (p, m = null) => { phase = p; message = m; render(); };
    const them = () => lines.findLast(l => l.who === 'them');
    // In Japanese, text without Japanese letters is English to learn to say. Turkish looks too much like English for that,
    // so it has its own button.
    const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u, guesses = L.id === 'ja';

    function begin() {
      lines = [{ who: 'them', ...topic.opening }]; phrase = null; typed = ''; review = null; example = false;
      to('idle'); say(topic.opening.text);
    }
    const listen = () => { if (phase === 'idle' && lines.length) { quiet(); say(them().text); } };
    const sent = extra => ({ lang: L.id, topic: topic.id, lines: lines.map(({ who, text }) => ({ who, text })), ...extra });

    async function answer(text, here) {
      const mine = { who: 'me', text, kana: '', english: '' };
      lines.push(mine); phrase = null; typed = '';
      to('thinking');
      try {
        const r = await window.Lobby.talk(sent());
        if (!here()) return;
        mine.english = r.you; mine.kana = r.youKana;
        lines.push({ who: 'them', text: r.text, kana: r.kana, english: r.english, ideas: r.ideas });
        to('idle'); say(r.text);
      } catch (e) {
        if (!here()) return;
        // What you said stays in the box, so it can be sent again.
        lines.pop(); typed = text;
        to('idle', ['wrong', Rec.problem(e)]);
      }
    }
    async function speak() {
      if (phase === 'recording') return recording.stop();
      if (phase !== 'idle' || !lines.length || review || !Rec.can()) return;
      quiet();
      const t = ++turn, here = () => t === turn;
      to('opening');
      try {
        recording = Rec.start({ longest: LONGEST, quiet: QUIET, onstart: () => to('recording'), onstop: () => to('checking'),
          onlevel: l => { const bar = node.querySelector('.level div'); if (bar) bar.style.width = `${100 * l}%`; } });
        const cut = await recording.done;
        if (!here()) return;
        const heard = cut && (await window.Lobby.hear(null, Rec.bytes(cut), L.id)).heard;
        if (!here()) return;
        if (!heard) return to('idle', ['wrong', cut ? 'No words were made out. Try again, a little louder.' : 'Nothing was heard. Check that the right microphone is on.']);
        await answer(heard, here);
      } catch (e) { if (here()) to('idle', ['wrong', Rec.problem(e)]); }
    }
    function send(e) {
      e.preventDefault();
      const text = typed.trim();
      if (phase !== 'idle' || !text) return;
      quiet();
      if (guesses && !JAPANESE.test(text)) return howToSay();
      const t = ++turn; answer(text, () => t === turn);
    }
    /** How to say what is typed, in the language being learned. */
    function howToSay() {
      const text = typed.trim();
      if (phase !== 'idle' || !text) return;
      quiet();
      ask({ want: 'japanese', english: text }, r => { phrase = r; typed = ''; });
    }
    async function ask(question, use) {
      const t = ++turn;
      to('thinking');
      try { const r = await window.Lobby.talk(sent(question)); if (t !== turn) return; use(r); to('idle'); } catch (e) { if (t === turn) to('idle', ['wrong', Rec.problem(e)]); }
    }
    /** Other things you could say. */
    function suggest() {
      if (phase !== 'idle' || !lines.length || review) return;
      ask({ want: 'ideas' }, r => { them().ideas = r.ideas; helping = true; });
    }
    /** Takes back your last line and the answer to it, for when it was misheard. */
    function undo() { if (phase !== 'idle' || lines.length < 3) return; quiet(); lines.splice(-2); phrase = null; to('idle'); }

    // ---------- saving ----------
    async function store() {
      if (phase !== 'idle' || review.saved) return;
      const t = ++turn;
      to('saving');
      try {
        const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        const address = await window.Lobby.addNote(noteOf(topic, lines.map((l, i) => ({ ...l, english: review.english[i] })), window.Lobby.name || 'Me', date));
        review.saved = address;
        if (t === turn) to('idle');
      } catch (e) { if (t === turn) to('idle', ['wrong', Rec.problem(e)]); }
    }
    function drawReview(button) {
      const idle = phase === 'idle';
      return [
        el('h1', { tabindex: '-1' }, 'Save to the notebook'),
        el('p', { class: 'soft' }, `Write the translations you want, or let the model fill in the empty ones. Lines without one are saved in ${L.name} only.`),
        el('ol', { class: 'lines' }, ...lines.map((l, i) => el('li', { class: l.who },
          el('p', { class: 'said' }, jp(l.text, l.kana)),
          el('input', { type: 'text', maxlength: '300', 'aria-label': `Translation of: ${l.text}`, placeholder: 'Translation', value: review.english[i], disabled: !idle || !!review.saved, oninput: e => { review.english[i] = e.target.value; } })))),
        el('p', { class: 'soft' }, 'Everyone in the lobby can read the notebook.'),
        el('div', { class: 'actions' },
          !review.saved && button('store', 'Save', null, store, { class: 'primary', disabled: !idle }),
          !review.saved && button('fill', 'Fill in with the model', null, () => { lines.forEach((l, i) => { if (!review.english[i].trim()) review.english[i] = l.english; }); render(); }, { disabled: !idle }),
          button('back', 'Back to the conversation', null, () => { review = null; to('idle'); }, { disabled: !idle })),
        el('p', { class: `feedback ${message?.[0] || ''}`, role: 'status' }, ...(review.saved ? ['Saved. ', el('a', { href: review.saved }, 'Open the notebook')] : phase === 'saving' ? ['Saving'] : message?.slice(1) || [])),
      ];
    }

    // ---------- the page ----------
    function drawTalk(button) {
      const idle = phase === 'idle';
      const status = { opening: ['', 'Opening the microphone'], recording: ['', 'Go ahead. It stops when you do.'], checking: ['', 'Writing down what you said'], thinking: ['', 'Thinking'] }[phase] || message || ['', ''];
      const link = (text, onclick) => el('button', { type: 'button', class: 'link', onclick }, text);
      const option = o => el('li', {}, el('p', {}, jp(o.text, o.kana), ' ', hasVoice() && link('Listen', () => { if (phase === 'idle') { quiet(); say(o.text); } })), o.kana && el('p', { class: 'soft' }, jp(o.kana)), o.english && el('p', { class: 'soft' }, o.english));
      const extra = l => [l.kana && el('p', {}, jp(l.kana)), l.english && el('p', { class: 'soft' }, l.english)];
      return [
        el('h1', { tabindex: '-1' }, topic.name),
        sounds(),
        el('ol', { class: 'lines' }, ...lines.map(l => el('li', { class: l.who },
          el('span', { class: 'who' }, l.who === 'me' ? 'You' : topic.who),
          el('p', { class: 'said' }, jp(l.text, l.kana)),
          ...(l.open ? extra(l) : []),
          l.who === 'them' && hasVoice() && link('Listen', () => { if (phase === 'idle') { quiet(); say(l.text); } }),
          (l.kana || l.english) && link(l.open ? 'Hide' : l.kana ? 'Reading and English' : 'English', () => { l.open = !l.open; render(); })))),
        phrase && el('section', { class: 'help', 'aria-label': 'How to say it' }, el('p', { class: 'soft' }, 'You can say it like this:'), el('ul', {}, option(phrase))),
        el('section', { class: 'help', 'aria-label': 'Suggestions' }, el('p', { class: 'soft' }, helping ? 'You could answer: ' : 'Suggestions are hidden. ', link(helping ? 'Hide' : 'Show', () => { helping = !helping; render(); })),
          helping && them().ideas?.length > 0 && el('ul', {}, ...them().ideas.map(option))),
        el('div', { class: 'actions' },
          Rec.can() && button('speak', phase === 'recording' ? 'Stop' : 'Speak', 'Space', speak, { class: 'primary', disabled: !['idle', 'recording'].includes(phase) }),
          button('listen', 'Listen again', 'L', listen, { disabled: !idle || !hasVoice() }),
          button('idea', 'Other suggestions', 'H', suggest, { disabled: !idle }),
          button('undo', 'Undo my last line', 'U', undo, { disabled: !idle || lines.length < 3 })),
        Rec.can() && el('div', { class: 'level', 'aria-hidden': 'true' }, el('div')),
        el('p', { class: `feedback ${status[0]}`, role: 'status' }, ...status.slice(1)),
        el('form', { class: 'type', autocomplete: 'off', onsubmit: send },
          el('input', { type: 'text', lang: L.id, maxlength: '300', 'data-act': 'type', 'aria-label': `Type ${L.name} to answer, or English to learn how to say it`, placeholder: `${L.name} to answer, or English to learn how to say it`, value: typed, disabled: !idle, oninput: e => { typed = e.target.value; } }),
          el('button', { type: 'submit', disabled: !idle }, 'Send'),
          !guesses && el('button', { type: 'button', 'data-act': 'say', disabled: !idle, onclick: howToSay }, 'How do I say this?')),
        el('div', { class: 'actions' },
          button('save', 'Save to the notebook', null, () => { quiet(); review = { english: lines.map(() => ''), saved: null }; to('idle'); }, { disabled: !idle || lines.length < 3 }),
          button('new', 'New conversation', null, () => { if (lines.length < 3 || confirm('Start again? This conversation is lost unless you saved it.')) { quiet(); lines = []; to('idle'); } }, { disabled: !idle })),
      ];
    }
    function toggleExample() { quiet(); example = !example; render(); }
    function drawStart(button) {
      return [
        el('h1', { tabindex: '-1' }, 'Talk'),
        el('p', { class: 'soft' }, `Have a short conversation in simple ${L.name}. Say something, read and hear the answer, and answer back.`),
        el('div', { class: 'block' }, el('div', { class: 'field', role: 'group', 'aria-label': 'Situation' }, el('span', { class: 'field-name' }, 'Situation'),
          el('div', {}, ...TOPICS.map(t => el('label', {}, el('input', { type: 'radio', name: 'topic', checked: t === topic, onchange: () => { topic = t; render(); } }), t.name))))),
        el('div', { class: 'actions' }, button('begin', 'Start', 'Enter', begin, { class: 'primary' }), button('example', example ? 'Hide the example' : 'See an example', 'E', toggleExample)),
        example && sounds(),
        example && el('section', { 'aria-label': 'Example' }, el('h2', {}, `Example: ${topic.name}`), el('ol', { class: 'lines' }, ...topic.example.map(l => el('li', { class: l.who },
          el('span', { class: 'who' }, l.who === 'me' ? 'You' : topic.who), el('p', { class: 'said' }, jp(l.text, l.kana)), el('p', {}, jp(l.kana)), el('p', { class: 'soft' }, l.english),
          hasVoice() && el('button', { type: 'button', class: 'link', onclick: () => { quiet(); say(l.text); } }, 'Listen'))))),
        el('p', { class: 'soft' }, `The answers come from a language model, so the ${L.name} and the translations can be wrong. It also guesses past your mistakes: being understood does not mean it was correct.`),
        el('p', { class: 'soft' }, 'What you say is sent to Cloudflare to be recognised, and the text to Cloudflare or Anthropic to be answered. The lobby keeps nothing unless you save the conversation to the notebook.'),
      ];
    }
    function render() {
      const had = document.activeElement?.dataset?.act;
      const button = (act, text, kbd, onclick, props = {}) => el('button', { type: 'button', 'data-act': act, onclick, ...props }, text, kbd && el('kbd', {}, kbd));
      const parts = !window.Lobby?.talk
        ? [el('h1', { tabindex: '-1' }, 'Talk'), el('p', {}, 'Conversations need the website. Open ', L.title, ' on ', el('a', { href: 'https://kiko-lobby.dev/kana-trainer/', target: '_blank', rel: 'noopener' }, 'the website'), '.')]
        : review ? drawReview(button) : lines.length ? drawTalk(button) : drawStart(button);
      node.replaceChildren(...parts.filter(Boolean));
      if (had) node.querySelector(`[data-act="${had}"]:not(:disabled)`)?.focus({ preventScroll: true });
    }
    function key(e) {
      if (!window.Lobby?.talk || review || e.target.closest('input[type=text]')) return;
      if ([' ', 'Enter'].includes(e.key) && e.target.closest('button, a')) return;
      const act = lines.length ? { ' ': speak, l: listen, h: suggest, u: undo }[e.key.toLowerCase()] : { enter: begin, e: toggleExample }[e.key.toLowerCase()];
      if (act) { e.preventDefault(); act(); }
    }
    /** Another tab was opened: the microphone goes off. The conversation stays, without a line that was still unanswered. */
    function leave() {
      turn++; recording?.cancel(); quiet();
      if (phase !== 'idle') { if (lines.at(-1)?.who === 'me') typed = lines.pop().text; phase = 'idle'; message = null; }
    }
    return { render, key, leave, get phase() { return phase; }, get lines() { return lines; } };
  }
  window.KanaTalk = { create, noteOf };
})();
