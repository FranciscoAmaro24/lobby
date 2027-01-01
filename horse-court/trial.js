/* One trial, step by step: who speaks now, which statement is being questioned, and what happens when Felix presses the witness or
   shows some evidence. It knows nothing of the screen: app.js shows `now` and calls the rest. No DOM. */
(root => {
  'use strict';
  const { CAST, WRONG, LOST } = typeof module !== 'undefined' && module.exports ? require('./cases.js') : root.Cases;
  const LIVES = 5, HINT = 2; // wrong evidence the judge accepts, and how many in one testimony before Felix thinks of a hint

  /** from: the testimony to begin at, for another try after losing. */
  function create(theCase, { from = 0 } = {}) {
    let part = from, at = 0, lives = LIVES, misses = 0, wrong = 0, queue = [], then = null, mode = 'talk';
    const pressed = new Set(), record = [...theCase.record];
    const evidence = id => [...theCase.record, ...theCase.later].find(e => e.id === id);
    const give = id => { if (!record.some(e => e.id === id)) record.push(evidence(id)); };
    const testimony = () => theCase.testimonies[part], given = lines => lines.filter(l => l[0] === '+').map(l => l[1]);
    for (const t of theCase.testimonies.slice(0, from)) for (const id of given([...t.before, ...t.right])) give(id);

    /** Lines to go through, and what comes after them. */
    function say(lines, after) { mode = 'talk'; queue = [...lines]; then = after; arrive(); }
    function arrive() { if (!queue.length) { const f = then; then = null; f(); } else if (queue[0][0] === '+') give(queue[0][1]); }
    function begin() { const t = testimony(); misses = 0; pressed.clear(); say([...t.before, ['*', t.title]], () => { mode = 'cross'; at = 0; }); }
    const go = by => { const n = testimony().statements.length; at = (at + by + n) % n; };
    const crossing = () => { if (mode !== 'cross') throw new Error('nobody is being questioned'); };

    const trial = {
      case: theCase, record,
      get mode() { return mode; }, get lives() { return lives; }, get part() { return part; },
      /** What to show: { kind: 'line' | 'shout' | 'evidence' | 'title' | 'statement' | 'won' | 'lost', who, text, mood }. */
      get now() {
        if (mode === 'won' || mode === 'lost') return { kind: mode };
        if (mode === 'cross') {
          const s = testimony().statements[at];
          return { kind: 'statement', who: testimony().witness, place: 'stand', text: s.becomes && pressed.has(at) ? s.becomes : s.text, mood: 'calm', at, of: testimony().statements.length };
        }
        const [who, text, mood = 'calm'] = queue[0];
        if (who === '+') return { kind: 'evidence', text: evidence(text).name, evidence: evidence(text) };
        if (who === '*') return { kind: 'title', text };
        const shout = who[0] === '!', id = shout ? who.slice(1) : who;
        // The Baron is the witness himself in the last case.
        const place = testimony()?.witness === id && then !== finish && (id !== 'baron' || stands()) ? 'stand' : CAST[id].place;
        return { kind: shout ? 'shout' : 'line', who: id, place, text, mood: shout ? 'point' : mood };
      },
      /** On to the next line, or the next statement. */
      next() { if (mode === 'cross') go(1); else if (mode === 'talk') { queue.shift(); arrive(); } },
      back() { if (mode === 'cross') go(-1); },
      press() {
        crossing();
        const s = testimony().statements[at], here = at;
        say([['!felix', 'HOLD IT!'], ...s.press], () => { mode = 'cross'; at = here; pressed.add(here); if (!s.becomes) go(1); });
      },
      /** Shows evidence against the statement. True if that is the lie it shows. */
      present(id) {
        crossing();
        if (!record.some(e => e.id === id)) throw new Error('that is not in the court record');
        const here = at, t = testimony(), good = [t.statements[at].lie].flat().includes(id);
        if (good) {
          say([['!felix', 'OBJECTION!'], ...t.right], () => { if (part + 1 < theCase.testimonies.length) { part++; begin(); } else say(theCase.end, finish); });
        } else {
          lives--; misses++;
          const lines = WRONG[wrong++ % WRONG.length], back = () => { mode = 'cross'; at = here; };
          if (!lives) say([['!felix', 'OBJECTION!'], ...lines, ...LOST], () => { mode = 'lost'; });
          else say([['!felix', 'OBJECTION!'], ...lines, ...(misses >= HINT ? [['felix', t.hint, 'think']] : [])], back);
        }
        return good;
      },
    };
    const stands = () => testimony().witness === 'baron';
    function finish() { mode = 'won'; }
    if (from) begin(); else say(theCase.intro, begin);
    return trial;
  }

  const api = { create, LIVES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Trial = api;
})(typeof window !== 'undefined' ? window : globalThis);
