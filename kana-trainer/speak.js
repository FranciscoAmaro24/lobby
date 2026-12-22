/* The Speak tab: hear a word, say it, hear yourself, and see whether you were understood.
   Being listened to needs the website, which provides window.Lobby.hear. Elsewhere the tab only says the words. */
(function () {
  'use strict';
  const W = window.KanaWords, L = window.Kana.LANGUAGE, { el, figures } = window.UI;
  const Rec = window.KanaRecorder, LONGEST = 5000, QUIET = 800;
  const site = 'https://kiko-lobby.dev/kana-trainer/';

  function create({ sounds, node, results, save, say, hush, hasVoice }) {
    let word = null, recent = [], phase = 'idle', mine = null, message = null, recording = null, turn = 0;
    const can = () => !!window.Lobby?.hear && Rec.can();
    const jp = text => el('span', { lang: L.id }, text);

    function set(id) {
      word = W.BY_ID.get(id); recent = [...recent, id].slice(-12);
      mine = null; message = null;
    }
    function next() { if (phase !== 'idle') return; set(W.pick(results(), recent).id); render(); }
    function hear() { if (phase !== 'idle') return; quiet(); say(word.id); }
    function quiet() { hush(); Rec.silence(); }
    function hearMine() { if (mine && phase === 'idle') { quiet(); Rec.play(mine); } }

    async function speak() {
      if (phase === 'recording') return recording.stop();
      if (phase !== 'idle' || !can()) return;
      quiet();
      const t = ++turn, said = word, here = () => t === turn;
      const to = (p, m = null) => { phase = p; message = m; render(); };
      to('opening');
      try {
        recording = Rec.start({ longest: LONGEST, quiet: QUIET, onstart: () => to('recording'), onstop: () => to('checking'),
          onlevel: l => { const bar = node.querySelector('.level div'); if (bar) bar.style.width = `${100 * l}%`; } });
        const cut = await recording.done;
        if (!here()) return;
        if (!cut) return to('idle', ['wrong', 'Nothing was heard. Check that the right microphone is on.']);
        mine = cut;
        const { heard, understood } = await window.Lobby.hear(said.id, Rec.bytes(cut), L.id);
        // The answer counts even if you have moved to another tab.
        if (heard) { W.record(results(), said.id, understood); save(); }
        if (!here()) return;
        to('idle', !heard ? ['wrong', 'No word was made out. Try again, a little louder.']
          : understood ? ['right', 'Understood: ', jp(said.id)] : ['wrong', 'It sounded like ', jp(heard), '. Listen again and compare.']);
      } catch (e) { if (here()) to('idle', ['wrong', Rec.problem(e)]); }
    }
    /** Another tab was opened: the microphone goes off and nothing more is said. */
    function leave() { turn++; recording?.cancel(); if (phase !== 'idle') { phase = 'idle'; message = null; } Rec.silence(); }

    function render() {
      if (!word) set(W.pick(results()).id);
      const had = document.activeElement?.dataset?.act, idle = phase === 'idle', all = Object.entries(results());
      const again = all.filter(([, r]) => !r.ok).sort((a, b) => b[1].last - a[1].last).slice(0, 12);
      const button = (act, text, kbd, onclick, props = {}) => el('button', { type: 'button', 'data-act': act, onclick, ...props }, text, kbd && el('kbd', {}, kbd));
      const status = { opening: ['', 'Opening the microphone'], recording: ['', 'Say it now. It stops when you do.'], checking: ['', 'Checking'] }[phase] || message || ['', ''];
      node.replaceChildren(...[
        el('h1', { tabindex: '-1' }, 'Speak'),
        el('p', { class: 'soft' }, can() ? 'Listen to the word, then say it. You see what it sounded like, and you can play yourself back.' : 'Listen to the word and repeat it.'),
        el('p', { class: 'said-word' }, window.KanaLetters.draw(word.id)),
        sounds(),
        el('p', {}, word.romaji, el('span', { class: 'soft' }, `${word.romaji ? ' · ' : ''}${word.meaning}`)),
        el('div', { class: 'actions' },
          button('hear', 'Listen', 'L', hear, { disabled: !hasVoice() || !idle }),
          can() && button('speak', phase === 'recording' ? 'Stop' : 'Speak', 'Space', speak, { class: 'primary', disabled: !['idle', 'recording'].includes(phase) }),
          can() && button('mine', 'Play mine', 'M', hearMine, { disabled: !mine || !idle }),
          button('next', 'Next word', 'Enter', next, { disabled: !idle })),
        can() && el('div', { class: 'level', 'aria-hidden': 'true' }, el('div')),
        el('p', { class: `feedback ${status[0]}`, role: 'status' }, ...status.slice(1)),
        !hasVoice() && el('p', { class: 'soft' }, `Listen needs a ${L.name} voice on this device.`),
        window.Lobby?.hear ? !can() && el('p', { class: 'soft' }, 'This browser cannot record, so you can only listen here.')
          : el('p', { class: 'soft' }, `To have your own voice checked, open ${L.title} on `, el('a', { href: site, target: '_blank', rel: 'noopener' }, 'the website'), '.'),
        can() && figures([['Words understood', `${all.filter(([, r]) => r.right).length} of ${W.WORDS.length}`], ['Times said', String(all.reduce((t, [, r]) => t + r.said, 0))]]),
        again.length > 0 && el('p', {}, el('span', { class: 'soft' }, 'To try again: '), ...again.flatMap(([id], i) => [i ? ' · ' : '',
          el('button', { type: 'button', class: 'link', lang: L.id, disabled: !idle, onclick: () => { set(id); render(); } }, id)])),
        can() && el('p', { class: 'soft' }, 'It checks whether the word can be recognised, not your accent. Your recording is sent to Cloudflare to be recognised; the lobby does not keep it.'),
      ].filter(Boolean));
      if (had) node.querySelector(`[data-act="${had}"]:not(:disabled)`)?.focus({ preventScroll: true });
    }
    function key(e) {
      // A focused button or link keeps its own Enter and Space.
      if ([' ', 'Enter'].includes(e.key) && e.target.closest('button, a')) return;
      const act = { ' ': speak, Enter: next, l: hear, m: hearMine }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (act) { e.preventDefault(); act(); }
    }
    return { render, key, leave, set: id => { set(id); render(); }, get phase() { return phase; } };
  }
  window.KanaSpeak = { create };
})();
