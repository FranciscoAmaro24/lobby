/** Drinks sent to someone for carrots. Every kind costs the same. Whoever gets one says they drank it, which counts it
 *  among their drinks, or passes, and then the sender gets the carrots back. */
import { person, player, purse } from './carrots.js';
import { nightOf } from './drinks.js';
import { Problem, reply } from './http.js';

export const PRICE = 250, MOST_WAITING = 3;
const ROUNDS = `SELECT r.id, r.kind, k.name, k.icon, r.sent_at AS sent, r.answer, f.username AS "from", t.username AS "to"
  FROM rounds r JOIN users f ON f.id = r.from_id JOIN users t ON t.id = r.to_id JOIN drink_kinds k ON k.id = r.kind`;
const waiting = async (db, user) => (await db.prepare(`${ROUNDS} WHERE r.to_id = ? AND r.answer IS NULL ORDER BY r.sent_at`).bind(user.id).all()).results;

async function all(env, user) {
  const db = env.DB;
  const [mine, sent, recent, kinds, users, said] = await Promise.all([
    waiting(db, user),
    db.prepare(`${ROUNDS} WHERE r.from_id = ? AND r.answer IS NULL ORDER BY r.sent_at`).bind(user.id).all(),
    db.prepare(`${ROUNDS} WHERE r.answer IN ('drank', 'passed') ORDER BY r.answered_at DESC LIMIT 8`).all(),
    db.prepare('SELECT id, name, icon FROM drink_kinds WHERE removed = 0 ORDER BY created_at, id').all(),
    db.prepare('SELECT id, username FROM users ORDER BY username').all(),
    player(db, user).then(me => purse(env, [me], { act: 'look', all: true })),
  ]);
  const { purses, ...me } = said;
  return reply({ ...me, price: PRICE, waiting: mine, sent: sent.results, recent: recent.results, kinds: kinds.results,
    people: users.results.map(u => ({ username: u.username, mine: u.id === user.id, carrots: null, ...purses[u.id] })) });
}
async function send(env, user, { to, kind }) {
  const db = env.DB, friend = await person(db, to);
  if (friend.id === user.id) throw new Problem(400, 'you can only send a drink to someone else');
  if (typeof kind !== 'string' || !await db.prepare('SELECT id FROM drink_kinds WHERE id = ? AND removed = 0').bind(kind).first()) throw new Problem(404, 'that drink was removed');
  if ((await waiting(db, friend)).length >= MOST_WAITING) throw new Problem(400, `${friend.username} already has ${MOST_WAITING} drinks waiting`);
  const me = await player(db, user), id = crypto.randomUUID();
  await purse(env, [me], { act: 'spend', carrots: PRICE });
  try {
    await db.prepare('INSERT INTO rounds (id, from_id, to_id, kind, price, sent_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, user.id, friend.id, kind, PRICE, Date.now()).run();
  } catch (e) { await purse(env, [me], { act: 'pay', id: `round ${id}`, carrots: PRICE }); throw e; }
}
async function drank(db, user, id) {
  const now = Date.now();
  // Together, or not at all; and only while it waits, so a second tap does not count a second drink.
  const [, answered] = await db.batch([
    db.prepare(`INSERT INTO drinks (user_id, night, kind, count) SELECT to_id, ?, kind, 1 FROM rounds WHERE id = ? AND to_id = ? AND answer IS NULL
      ON CONFLICT (user_id, night, kind) DO UPDATE SET count = min(count + 1, 99)`).bind(nightOf(now), id, user.id),
    db.prepare(`UPDATE rounds SET answer = 'drank', answered_at = ? WHERE id = ? AND to_id = ? AND answer IS NULL`).bind(now, id, user.id),
  ]);
  return answered.meta.changes > 0;
}
/** The one it was for passes, or the one who sent it takes it back: the carrots go back to the sender. */
async function refund(env, user, id, answer) {
  const db = env.DB, whose = answer === 'passed' ? 'to_id' : 'from_id';
  const round = await db.prepare(`UPDATE rounds SET answer = ?, answered_at = ? WHERE id = ? AND ${whose} = ? AND answer IS NULL RETURNING from_id, price`).bind(answer, Date.now(), id, user.id).first();
  if (!round) return false;
  try {
    const sender = await db.prepare('SELECT id, username FROM users WHERE id = ?').bind(round.from_id).first();
    await purse(env, [await player(db, sender)], { act: 'pay', id: `round ${id}`, carrots: round.price });
  } catch (e) { await db.prepare('UPDATE rounds SET answer = NULL, answered_at = NULL WHERE id = ?').bind(id).run(); throw e; }
  return true;
}

export async function rounds(request, env, user, id) {
  const { method } = request, db = env.DB;
  const read = async () => { const d = await request.json().catch(() => null); if (!d || typeof d !== 'object') throw new Problem(400, 'bad request'); return d; };
  // Only what the home page needs.
  if (method === 'GET' && id === 'waiting') return reply({ waiting: await waiting(db, user) });
  if (id === null) {
    if (method === 'POST') await send(env, user, await read()); else if (method !== 'GET') throw new Problem(405, 'not allowed');
  } else {
    if (method !== 'PUT') throw new Problem(405, 'not allowed');
    const { answer } = await read();
    if (!['drank', 'passed', 'back'].includes(answer)) throw new Problem(400, 'bad request');
    if (!await (answer === 'drank' ? drank(db, user, id) : refund(env, user, id, answer))) throw new Problem(404, 'that drink is not waiting any more');
  }
  return all(env, user);
}
