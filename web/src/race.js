/** Watashiwa's duels between two players: a race, judged here so neither page can cheat. Each question shows a kana and
 *  four readings; the first right answer hits the other for 25, a wrong one is out for that question, and four hits win.
 *  It is fair to the one who knows less: the questions come from the kana they have met, and they see each one first. */
import K from '../../kana-trainer/kana.js';

export const HIT = 25, HEAD_START = 1500, SECONDS = 8;
const MODES = new Set(['read', 'recall', 'listen']);

/** The kana someone has answered at least once, in any way, from their Kana progress: [{ script, item }], each once. */
export function met(progress) {
  const facts = progress && typeof progress.facts === 'object' && progress.facts ? progress.facts : {}, seen = new Map();
  for (const [key, tries] of Object.entries(facts)) {
    if (!Array.isArray(tries) || !tries.length) continue;
    const [mode, script, id] = key.split(':'), item = K.BY_ID.get(id);
    if (MODES.has(mode) && Object.hasOwn(K.SCRIPTS, script) && item) seen.set(`${script}:${id}`, { script, item });
  }
  return [...seen.values()];
}

/** a, b: { name, kana: their Kana progress }. The one who has met fewer kana goes first; the questions come from theirs. */
export function start(a, b, rng = Math.random) {
  const [ma, mb] = [met(a.kana), met(b.kana)];
  const weaker = ma.length < mb.length || (ma.length === mb.length && rng() < 0.5) ? a : b;
  let pool = weaker === a ? ma : mb;
  if (!pool.length) pool = K.ITEMS.filter(i => i.row === K.ROWS[0].id).map(item => ({ script: 'h', item }));
  return { players: [a.name, b.name], first: weaker.name, pool, health: { [a.name]: 100, [b.name]: 100 }, n: 0, q: null };
}

/** The next question: a kana from the pool, and four readings in a random order. */
export function ask(f, rng = Math.random) {
  const { script, item } = f.pool[Math.floor(rng() * f.pool.length)];
  const options = K.options(item, script, f.pool.filter(p => p.script === script).map(p => p.item), rng).map(o => o.romaji);
  f.q = { n: ++f.n, text: K.kana(item, script), key: K.factKey('read', script, item), answer: item.romaji, options, out: new Set(), done: false };
  return f.q;
}
/** What the pages are sent: everything but the answer. */
export const shown = q => ({ n: q.n, text: q.text, key: q.key, options: q.options, seconds: SECONDS });

/** An answer: { done, by } once the question is over, by whoever got it right (null when both were wrong). */
export function answer(f, name, n, reading) {
  const q = f.q;
  if (!q || q.done || q.n !== n || !f.players.includes(name) || q.out.has(name)) return { done: false };
  if (reading === q.answer) {
    q.done = true;
    const other = f.players.find(p => p !== name);
    f.health[other] = Math.max(0, f.health[other] - HIT);
    return { done: true, by: name };
  }
  q.out.add(name);
  if (q.out.size === f.players.length) { q.done = true; return { done: true, by: null }; }
  return { done: false };
}
/** Time is up on the question being asked. */
export function timeUp(f, n) { if (!f.q || f.q.done || f.q.n !== n) return false; f.q.done = true; return true; }

/** Who has won, once someone is out of health. */
export const winner = f => { const out = f.players.find(p => f.health[p] <= 0); return out ? f.players.find(p => p !== out) : null; };
