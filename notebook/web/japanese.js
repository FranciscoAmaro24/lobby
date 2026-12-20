/* A Japanese keyboard for the editor: kana keys on the screen, and romaji typed on a normal keyboard. Kana only; for kanji
   there is the keyboard of the computer or phone. */
(function (root) {
  'use strict';

  // ---------- romaji to kana, without the DOM, so node can test it ----------
  const ROMAJI = {};
  const add = (romaji, kana) => { const ks = kana.split(' '); romaji.split(' ').forEach((r, i) => { for (const one of r.split('/')) ROMAJI[one] = ks[i]; }); };
  add('a i u e o', 'あ い う え お');
  add('ka ki ku ke ko', 'か き く け こ'); add('ga gi gu ge go', 'が ぎ ぐ げ ご');
  add('sa shi/si su se so', 'さ し す せ そ'); add('za ji/zi zu ze zo', 'ざ じ ず ぜ ぞ');
  add('ta chi/ti tsu/tu te to', 'た ち つ て と'); add('da di du/dzu de do', 'だ ぢ づ で ど');
  add('na ni nu ne no', 'な に ぬ ね の');
  add('ha hi fu/hu he ho', 'は ひ ふ へ ほ'); add('ba bi bu be bo', 'ば び ぶ べ ぼ'); add('pa pi pu pe po', 'ぱ ぴ ぷ ぺ ぽ');
  add('ma mi mu me mo', 'ま み む め も'); add('ya yu yo', 'や ゆ よ'); add('ra ri ru re ro', 'ら り る れ ろ'); add("wa wo n'", 'わ を ん');
  for (const [start, kana] of Object.entries({ ky: 'き', gy: 'ぎ', sy: 'し', zy: 'じ', jy: 'じ', ty: 'ち', cy: 'ち', dy: 'ぢ', ny: 'に', hy: 'ひ', by: 'び', py: 'ぴ', my: 'み', ry: 'り' }))
    add(['a', 'u', 'o'].map(v => start + v).join(' '), `${kana}ゃ ${kana}ゅ ${kana}ょ`);
  add('sha shu sho she', 'しゃ しゅ しょ しぇ'); add('cha chu cho che', 'ちゃ ちゅ ちょ ちぇ'); add('ja ju jo je', 'じゃ じゅ じょ じぇ');
  add('fa fi fe fo', 'ふぁ ふぃ ふぇ ふぉ'); add('va vi vu ve vo', 'ゔぁ ゔぃ ゔ ゔぇ ゔぉ'); add('wi we tsa tse tso thi dhi', 'うぃ うぇ つぁ つぇ つぉ てぃ でぃ');
  add('xa xi xu xe xo xya xyu xyo xtu/xtsu xwa', 'ぁ ぃ ぅ ぇ ぉ ゃ ゅ ょ っ ゎ');
  const STARTS = new Set(Object.keys(ROMAJI).flatMap(r => [...r].map((_, i) => r.slice(0, i))).filter(Boolean));
  const SIGNS = { '.': '。', ',': '、', '[': '「', ']': '」', '?': '？', '!': '！', '~': '〜' };

  const toKata = s => s.replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
  const toHira = s => s.replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  /** What unfinished letters become when the word ends: a last n is ん, the rest stay letters. */
  const finish = pending => (/^nn?$/.test(pending) ? 'ん' : pending);
  /** One more character after the unfinished letters. Returns the finished text and the letters still waiting. */
  function type(pending, char, before = '') {
    if (!/^[a-z']$/.test(char) || (char === "'" && pending !== 'n')) {
      const done = finish(pending), last = (before + done).slice(-1);
      return { done: done + (char === '-' && /[\u3041-\u30ff]/.test(last) ? 'ー' : SIGNS[char] || char), pending: '' };
    }
    let done = '', rest = pending + char;
    while (rest) {
      if (ROMAJI[rest]) return { done: done + ROMAJI[rest], pending: '' };
      if (STARTS.has(rest) || rest === 'nn' || rest === 'tc') break;
      if (rest[0] === 'n') {
        // 'konna' is こんな, and 'honnto' is ほんと.
        done += 'ん'; rest = rest.slice(rest[1] === 'n' && !/[aiueoy]/.test(rest[2]) ? 2 : 1);
      } else if ((rest[0] === rest[1] && !/[aiueo']/.test(rest[0])) || rest.startsWith('tch')) { done += 'っ'; rest = rest.slice(1); } else { done += rest[0]; rest = rest.slice(1); }
    }
    return { done, pending: rest };
  }

  // The keys that change the kana before the caret, as on a phone: か to が, は to ば to ぱ, や to ゃ.
  const cycle = (c, rings) => {
    const h = toHira(c), ring = rings.find(r => r.includes(h));
    if (!ring) return c;
    const next = ring[(ring.indexOf(h) + 1) % ring.length];
    return h === c ? next : toKata(next);
  };
  const VOICES = ['うゔ', ...'かきくけこさしすせそたちつてと'.split('').map(c => c + String.fromCharCode(c.charCodeAt(0) + 1)), 'はばぱ', 'ひびぴ', 'ふぶぷ', 'へべぺ', 'ほぼぽ'];
  const voice = c => cycle(c, VOICES), small = c => cycle(c, ['あぁ', 'いぃ', 'うぅ', 'えぇ', 'おぉ', 'つっ', 'やゃ', 'ゆゅ', 'よょ', 'わゎ']);

  // ---------- the keyboard on the page ----------
  // One string per column, top to bottom; '·' leaves a gap.
  const COLUMNS = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'や·ゆ·よ', 'らりるれろ', 'わをんー〜'];

  function attach(editor, toggle, panel) {
    let on = false, katakana = false, pending = '', busy = false;
    const key = (text, label, press, props = {}) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, ...props });
      if (label) { b.title = label; b.setAttribute('aria-label', label); }
      b.addEventListener('mousedown', e => e.preventDefault()); // keeps the caret in the note
      b.addEventListener('click', press);
      return b;
    };
    function ready() {
      const s = getSelection();
      if (!editor.contains(s.anchorNode)) { s.selectAllChildren(editor); s.collapseToEnd(); }
      editor.focus();
    }
    const before = () => { const s = getSelection(); return s.anchorNode?.nodeType === 3 ? s.anchorNode.data.slice(0, s.anchorOffset) : ''; };
    /** Puts text in place of the last characters before the caret. One step for undo. */
    function put(text, instead = 0) {
      busy = true;
      try {
        if (text && !instead) editor.beforeTyping?.();
        const s = getSelection();
        for (let i = 0; i < instead; i++) s.modify('extend', 'backward', 'character');
        if (text) document.execCommand('insertText', false, text); else if (instead) document.execCommand('delete');
      } finally { busy = false; }
    }
    const script = text => (katakana ? toKata(text) : text);
    const waiting = () => { if (!getSelection().isCollapsed || !before().endsWith(pending)) pending = ''; return pending; };
    function end() {
      const p = waiting();
      if (p && finish(p) !== p) put(script(finish(p)), p.length);
      pending = '';
    }
    const press = text => () => { ready(); end(); put(script(text)); };
    const change = rule => () => {
      ready(); end();
      const last = before().slice(-1);
      if (last && getSelection().isCollapsed && rule(last) !== last) put(rule(last), 1);
    };

    function render() {
      const chart = document.createElement('div'), extra = document.createElement('div');
      chart.className = 'chart'; extra.className = 'extra';
      for (let row = 0; row < 5; row++) for (const column of COLUMNS) {
        const c = [...column][row];
        chart.append(c === '·' ? document.createElement('span') : key(script(c), '', press(c), { lang: 'ja' }));
      }
      extra.append(key(katakana ? 'ひらがな' : 'カタカナ', katakana ? 'Change to hiragana' : 'Change to katakana', () => { end(); katakana = !katakana; render(); }, { lang: 'ja' }),
        key('゛゜', 'Voiced: ka to ga, ha to ba to pa', change(voice), { lang: 'ja' }), key('小', 'Small: ya, yu, yo, tsu', change(small), { lang: 'ja' }),
        ...['、', '。', '「', '」'].map(c => key(c, '', press(c), { lang: 'ja' })),
        key('Space', '', press(' ')), key('Delete', 'Delete the character before', () => { ready(); pending = ''; document.execCommand('delete'); }));
      const help = Object.assign(document.createElement('p'), { textContent: `Or type romaji: ka becomes ${script('か')}. Capital letters stay as they are.` });
      panel.replaceChildren(chart, extra, help);
    }
    function set(value) {
      if (on) end();
      on = value;
      toggle.setAttribute('aria-pressed', String(on));
      panel.hidden = !on;
      // The phone's own keyboard would cover this one.
      if (on) editor.inputMode = 'none'; else editor.removeAttribute('inputmode');
      if (on) { render(); ready(); }
    }
    toggle.addEventListener('mousedown', e => e.preventDefault());
    toggle.addEventListener('click', () => set(!on));
    editor.addEventListener('beforeinput', e => {
      if (!on || busy || e.isComposing) return;
      if (e.inputType === 'deleteContentBackward') { pending = waiting().slice(0, -1); return; }
      if (e.inputType !== 'insertText' || !e.data || e.data.length !== 1) return;
      const p = waiting(), next = type(p, e.data, before().slice(0, before().length - p.length));
      e.preventDefault();
      put(script(next.done) + next.pending, p.length);
      pending = next.pending;
    });
    editor.addEventListener('keydown', e => { if (on && !e.isComposing && ['Enter', 'Tab', ' '].includes(e.key)) end(); }, true);
  }

  const api = { type, finish, voice, small, toKata, attach };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Japanese = api;
})(typeof window !== 'undefined' ? window : globalThis);
