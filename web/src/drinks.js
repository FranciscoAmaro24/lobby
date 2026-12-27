/** Drinks: everyone counts their own, everyone sees the leaderboard, and everyone can change the kinds and their points.
 *  Points are worked out from the kinds as they are now, so a change counts for every drink so far. */
import { Problem, reply } from './http.js';

const HOUR = 3_600_000, MAX_NAME = 30, MAX_POINTS = 100, MAX_COUNT = 99, MAX_KINDS = 60, LATE = 14 * 24 * HOUR;
/** Noon to noon in Japan (UTC+9), so a drink after midnight belongs to the evening before it. */
export const nightOf = ms => Math.floor((ms - 3 * HOUR) / (24 * HOUR));

async function board(db, user, night) {
  const [kinds, rows, users] = await Promise.all([
    db.prepare('SELECT id, name, icon, points, removed FROM drink_kinds ORDER BY created_at, id').all(),
    db.prepare('SELECT user_id, kind, sum(count) AS total, sum(CASE WHEN night = ? THEN count ELSE 0 END) AS tonight FROM drinks GROUP BY user_id, kind').bind(night).all(),
    db.prepare('SELECT u.id, u.username, f.face FROM users u LEFT JOIN faces f ON f.user_id = u.id WHERE u.id = ? OR u.id IN (SELECT user_id FROM drinks) ORDER BY u.username').bind(user.id).all(),
  ]);
  const people = new Map(users.results.map(u => [u.id, { username: u.username, mine: u.id === user.id, face: u.face && JSON.parse(u.face), tonight: {}, all: {} }]));
  for (const r of rows.results) {
    const p = people.get(r.user_id);
    if (!p) continue; // joined in between
    p.all[r.kind] = Number(r.total);
    if (r.tonight) p.tonight[r.kind] = Number(r.tonight);
  }
  return reply({ kinds: kinds.results.map(k => ({ ...k, removed: Boolean(k.removed) })), people: [...people.values()] });
}
/** One more, or one fewer: of tonight's, or else of the latest night that has one. */
async function count(db, user, night, { kind, change, tonight }) {
  if (typeof kind !== 'string' || ![1, -1].includes(change) || typeof tonight !== 'boolean') throw new Problem(400, 'bad request');
  if (change === 1) {
    if (!await db.prepare('SELECT id FROM drink_kinds WHERE id = ? AND removed = 0').bind(kind).first()) throw new Problem(404, 'that drink was removed');
    const { meta } = await db.prepare('INSERT INTO drinks (user_id, night, kind, count) VALUES (?, ?, ?, 1) ON CONFLICT (user_id, night, kind) DO UPDATE SET count = count + 1 WHERE count < ?').bind(user.id, night, kind, MAX_COUNT).run();
    if (!meta.changes) throw new Problem(400, `${MAX_COUNT} in one night is the most this counts`);
    return;
  }
  const from = tonight ? night : (await db.prepare('SELECT max(night) AS night FROM drinks WHERE user_id = ? AND kind = ?').bind(user.id, kind).first()).night;
  if (from === null) return;
  // A count of 0 is not kept: the last one goes with its row, and then the second finds nothing.
  await db.batch([
    db.prepare('DELETE FROM drinks WHERE user_id = ? AND night = ? AND kind = ? AND count = 1').bind(user.id, from, kind),
    db.prepare('UPDATE drinks SET count = count - 1 WHERE user_id = ? AND night = ? AND kind = ? AND count > 1').bind(user.id, from, kind),
  ]);
}
function checkedKind({ name, icon, points }) {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > MAX_NAME) throw new Problem(400, `a name has 1 to ${MAX_NAME} characters`);
  if (typeof icon !== 'string' || !/^[a-z]{1,20}$/.test(icon)) throw new Problem(400, 'choose an icon');
  if (typeof points !== 'number' || !(points >= 0 && points <= MAX_POINTS)) throw new Problem(400, `points go from 0 to ${MAX_POINTS}`);
  return [name.trim(), icon, Math.round(points * 100) / 100];
}

export async function drinks(request, db, user, id) {
  const { method } = request, night = nightOf(Date.now());
  const read = async () => { const d = await request.json().catch(() => null); if (!d || typeof d !== 'object') throw new Problem(400, 'bad request'); return d; };
  const taken = () => { throw new Problem(409, 'there is already a drink with that name'); };
  if (id === null) {
    if (method === 'POST') {
      // One counted without a connection comes later (offline/outbox.js), and says when it was.
      const drink = await read(), { at = Date.now() } = drink, ago = typeof at === 'number' ? Date.now() - at : NaN;
      if (!(ago > -HOUR && ago < LATE)) throw new Problem(400, 'that was too long ago');
      await count(db, user, nightOf(at), drink);
    }
    else if (method !== 'GET') throw new Problem(405, 'not allowed');
  } else if (id === 'kinds') {
    if (method !== 'POST') throw new Problem(405, 'not allowed');
    const [name, icon, points] = checkedKind(await read());
    if ((await db.prepare('SELECT count(*) AS n FROM drink_kinds WHERE removed = 0').first()).n >= MAX_KINDS) throw new Problem(400, `there are already ${MAX_KINDS} kinds of drinks`);
    // Making a removed one again brings it back, with the drinks people had of it.
    const { meta } = await db.prepare(`INSERT INTO drink_kinds (id, name, icon, points, created_at) VALUES (?1, ?2, ?3, ?4, ?5)
      ON CONFLICT (name) DO UPDATE SET name = ?2, icon = ?3, points = ?4, removed = 0 WHERE removed = 1`).bind(crypto.randomUUID(), name, icon, points, Date.now()).run();
    if (!meta.changes) taken();
  } else {
    if (!['PUT', 'DELETE'].includes(method)) throw new Problem(405, 'not allowed');
    if (!await db.prepare('SELECT id FROM drink_kinds WHERE id = ? AND removed = 0').bind(id).first()) throw new Problem(404, 'that drink was removed');
    if (method === 'DELETE') await db.prepare('UPDATE drink_kinds SET removed = 1 WHERE id = ?').bind(id).run();
    else {
      const [name, icon, points] = checkedKind(await read());
      const { meta } = await db.prepare('UPDATE OR IGNORE drink_kinds SET name = ?, icon = ?, points = ? WHERE id = ?').bind(name, icon, points, id).run();
      if (!meta.changes) taken();
    }
  }
  return board(db, user, night);
}
