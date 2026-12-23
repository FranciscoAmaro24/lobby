/** The larp meters: how far everyone is in an app, by the app's own rules. Kana and Kanji have one so far. */
import Kana from '../../kana-trainer/kana.js';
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

const SCORED = APPS.filter(a => a.score);
export async function larp(db, user) {
  const marks = SCORED.map(() => '?').join(), keys = SCORED.map(a => a.score.key);
  const { results: todo } = await db.prepare(`SELECT user_id, key, value, version FROM progress WHERE score IS NULL AND key IN (${marks}) LIMIT 10`).bind(...keys).all();
  for (const r of todo) {
    await db.prepare('UPDATE progress SET score = ? WHERE user_id = ? AND key = ? AND version = ?').bind(scoreOf(r.key, JSON.parse(r.value)), r.user_id, r.key, r.version).run();
  }
  const { results: people } = await db.prepare('SELECT u.id, u.username, f.face FROM users u LEFT JOIN faces f ON f.user_id = u.id').all();
  const { results: rows } = await db.prepare(`SELECT user_id, key, score FROM progress WHERE score IS NOT NULL AND key IN (${marks})`).bind(...keys).all();
  const scores = new Map(rows.map(r => [`${r.user_id} ${r.key}`, r.score]));
  return reply({
    apps: SCORED.map(a => ({ id: a.id, name: a.name, what: a.score.what, of: RULES[a.score.key].of })),
    people: people.map(p => ({
      username: p.username, face: p.face && JSON.parse(p.face), me: p.id === user.id,
      done: Object.fromEntries(SCORED.map(a => [a.id, scores.get(`${p.id} ${a.score.key}`) ?? 0])),
    })),
  });
}
