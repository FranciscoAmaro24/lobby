/** The larp meters: how far everyone is in an app, by the app's own rules. Kana and Kanji have one so far, and Kana a second,
 *  for speed. */
import Kana from '../../kana-trainer/kana.js';
import Phrases from '../../kana-trainer/phrases.js';
import Kanji from '../../kanji-trainer/kanji.js';
import { APPS } from './apps.js';
import { reply } from './http.js';

/** Only lists of numbers, since this comes from a browser. */
const facts = v => Object.fromEntries(Object.entries(v?.facts && typeof v.facts === 'object' ? v.facts : {})
  .filter(([, h]) => Array.isArray(h) && h.length <= 50 && h.every(Number.isFinite)));
const everyKana = Object.keys(Kana.SCRIPTS).flatMap(s => Kana.ITEMS.map(i => Object.keys(Kana.MODES).map(m => Kana.factKey(m, s, i))));

const RULES = {
  // A kana counts once, whichever way it was learned: read, recall or listen.
  'kana-trainer.v1': { of: everyKana.length, count: v => { const f = facts(v); return everyKana.filter(keys => keys.some(k => Kana.fact(f, k).known)).length; } },
  // A kanji counts once too: meaning, reading, recall or listen.
  'kanji-trainer.v1': { of: Kanji.ITEMS.length, count: v => Kanji.knownAnywhere(facts(v)) },
};
export const scoreOf = (key, value) => (RULES[key] ? RULES[key].count(value) : null);

/** Boards beside an app's own meter, worked out from the same store and kept in progress.extra as { board: { best, average } }.
 *  They have no total, so the bar is against whoever is first. */
const { least, accuracy, most } = Phrases.SPEED;
const EXTRA = {
  'kana-trainer.v1': [{ id: 'kana-speed', name: 'Kana speed', unit: 'kana a minute', count: v => Phrases.speed(v?.reading?.runs),
    what: `kana a minute in Kana's Words tab, from the fastest session of at least ${least} read with ${accuracy * 100}% of letters right first time (over ${most} is not counted). Beside it, the average of the last five such sessions` }],
};
export const extraOf = (key, value) => (EXTRA[key] ? JSON.stringify(Object.fromEntries(EXTRA[key].map(b => [b.id, b.count(value)]))) : null);
const BOARDS = Object.entries(EXTRA).flatMap(([key, list]) => list.map(b => ({ ...b, key })));
const UNITS = { 'kana-trainer': 'kana', 'kanji-trainer': 'kanji' };

const SCORED = APPS.filter(a => a.score);
export async function larp(db, user) {
  const marks = SCORED.map(() => '?').join(), keys = SCORED.map(a => a.score.key);
  const { results: todo } = await db.prepare(`SELECT user_id, key, value, version FROM progress WHERE score IS NULL AND key IN (${marks}) LIMIT 10`).bind(...keys).all();
  for (const r of todo) {
    await db.prepare('UPDATE progress SET score = ? WHERE user_id = ? AND key = ? AND version = ?').bind(scoreOf(r.key, JSON.parse(r.value)), r.user_id, r.key, r.version).run();
  }
  // The same for the extra boards: progress saved before they existed is worked out when the board is read.
  const extraKeys = Object.keys(EXTRA), extraMarks = extraKeys.map(() => '?').join();
  const { results: later } = await db.prepare(`SELECT user_id, key, value, version FROM progress WHERE extra IS NULL AND key IN (${extraMarks}) LIMIT 10`).bind(...extraKeys).all();
  for (const r of later) {
    await db.prepare('UPDATE progress SET extra = ? WHERE user_id = ? AND key = ? AND version = ?').bind(extraOf(r.key, JSON.parse(r.value)), r.user_id, r.key, r.version).run();
  }
  const { results: people } = await db.prepare('SELECT u.id, u.username, f.face FROM users u LEFT JOIN faces f ON f.user_id = u.id').all();
  const all = [...new Set([...keys, ...extraKeys])];
  const { results: rows } = await db.prepare(`SELECT user_id, key, score, extra FROM progress WHERE key IN (${all.map(() => '?').join()})`).bind(...all).all();
  const scores = new Map(rows.filter(r => r.score !== null).map(r => [`${r.user_id} ${r.key}`, r.score]));
  const extras = new Map(rows.filter(r => r.extra).map(r => [`${r.user_id} ${r.key}`, JSON.parse(r.extra)]));
  const extra = (p, b) => extras.get(`${p.id} ${b.key}`)?.[b.id] || { best: 0, average: null };
  return reply({
    apps: [...SCORED.map(a => ({ id: a.id, name: a.name, what: a.score.what, of: RULES[a.score.key].of, unit: UNITS[a.id] || '' })),
      ...BOARDS.map(b => ({ id: b.id, name: b.name, what: b.what, unit: b.unit, of: Math.max(1, ...people.map(p => extra(p, b).best)), speed: true }))],
    people: people.map(p => ({
      username: p.username, face: p.face && JSON.parse(p.face), me: p.id === user.id,
      done: Object.fromEntries([...SCORED.map(a => [a.id, scores.get(`${p.id} ${a.score.key}`) ?? 0]), ...BOARDS.map(b => [b.id, extra(p, b).best])]),
      average: Object.fromEntries(BOARDS.map(b => [b.id, extra(p, b).average])),
    })),
  });
}
