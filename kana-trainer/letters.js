/* How each letter of a Japanese text is said, for the Speak and Talk tabs. A kanji's sound comes from the reading of the whole
   text, by lining the two up. The first part has no DOM, so node can test it. */
(function (root) {
  'use strict';
  const K = typeof module !== 'undefined' && module.exports ? require('./kana.js') : root.Kana;
  // Sounds written with a small vowel, which are not on the kana chart.
  const EXTRA = { ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo', てぃ: 'ti', でぃ: 'di', とぅ: 'tu', どぅ: 'du', ちぇ: 'che', しぇ: 'she', じぇ: 'je', うぃ: 'wi', うぇ: 'we', うぉ: 'wo', ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo', ゔ: 'vu' };
  const isKana = c => /[ぁ-ゖァ-ヺー]/u.test(c), isOther = c => /[\p{Script=Han}々\p{N}\p{Script=Latin}]/u.test(c);

  /** Kana in the pieces they are said in: きょ, って and コー are one each. ends(i) says whether a word ends at letter i. */
  function pieces(text, ends = () => false) {
    const s = K.toHira(text), out = [];
    let double = 0;
    for (let i = 0; i < s.length;) {
      if (s[i] === 'っ' && i + 1 < s.length) { double++; i++; continue; }
      if (s[i] === 'ー' && out.length && !double) { const p = out.at(-1); p.text += text[i++]; p.sound += p.sound.at(-1) || ''; continue; }
      const two = s.slice(i, i + 2), long = two.length === 2 && (EXTRA[two] || K.BY_ID.get(two)?.romaji);
      let sound = long || EXTRA[s[i]] || K.BY_ID.get(s[i])?.romaji || '';
      const n = long ? 2 : 1;
      // は and へ are said wa and e where they mark a word, and を is said o.
      if (n === 1 && ends(i)) sound = { は: 'wa', へ: 'e' }[s[i]] || sound;
      if (s[i] === 'を') sound = 'o';
      if (double && sound) sound = (sound.startsWith('ch') ? 't' : sound[0]) + sound;
      out.push({ text: text.slice(i - double, i + n), sound });
      double = 0; i += n;
    }
    if (double) out.push({ text: text.slice(-double), sound: '' });
    return out;
  }
  function split(text) {
    const parts = [];
    for (const c of text) {
      const kind = isKana(c) ? 'kana' : isOther(c) ? 'other' : 'mark';
      if (parts.at(-1)?.kind === kind) parts.at(-1).text += c; else parts.push({ kind, text: c });
    }
    return parts;
  }
  /** Where each part begins in the reading, or null if the two do not fit. */
  function lineUp(parts, said) {
    const dead = new Set(), at = [];
    const go = (p, i) => {
      if (p === parts.length) return i === said.length;
      if (dead.has(`${p} ${i}`)) return false;
      const { kind, text } = parts[p], own = K.toHira(text);
      const tries = kind === 'kana' ? (said.startsWith(own, i) ? [own.length] : []) : Array.from({ length: Math.min(said.length - i, text.length * 6) }, (_, n) => n + 1);
      for (const n of tries) { at[p] = [i, i + n]; if (go(p + 1, i + n)) return true; }
      dead.add(`${p} ${i}`);
      return false;
    };
    return go(0, 0) ? at : null;
  }
  /** The text in pieces, each with its sound ('' if not known) and, for kanji, its kana. */
  function letters(text, reading = '') {
    const parts = split(text), words = parts.filter(p => p.kind !== 'mark');
    let said = '';
    const ends = new Set(), mark = () => { if (said) ends.add(said.length - 1); };
    for (const c of K.toHira(reading || (words.every(p => p.kind === 'kana') ? text : ''))) { if (isKana(c)) said += c; else mark(); }
    mark();
    const at = said && lineUp(words, said);
    return parts.flatMap(p => {
      if (p.kind === 'mark') return [{ text: p.text, sound: '' }];
      const place = at && at[words.indexOf(p)];
      if (p.kind === 'other') {
        if (!place) return [{ text: p.text, sound: '' }];
        const kana = said.slice(...place);
        return [{ text: p.text, sound: pieces(kana).map(x => x.sound).join(''), kana }];
      }
      // Without a reading that fits, は straight after a kanji or katakana word is most likely the marker.
      const before = parts[parts.indexOf(p) - 1];
      return pieces(p.text, i => (place ? place[0] + i > 0 && ends.has(place[0] + i) : i === 0 && before?.kind === 'other'));
    });
  }

  /** The text for the page. Pointing at a letter shows its sound; inside .sounds it is always there (style.css). */
  function draw(text, reading) {
    const all = document.createElement('span');
    all.lang = 'ja';
    all.append(...letters(text, reading).map(l => {
      if (!l.sound) return l.text;
      const s = document.createElement('span');
      s.className = 'sound'; s.dataset.sound = l.sound; s.dataset.tip = l.kana ? `${l.kana} ${l.sound}` : l.sound; s.textContent = l.text;
      return s;
    }));
    return all;
  }
  const api = { letters, draw };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KanaLetters = api;
})(typeof window !== 'undefined' ? window : globalThis);
