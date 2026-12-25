/** Bingo. The group's board: everyone signed in sees it and checks its boxes, and owners change what they say.
 *  Each person's own board (/api/bingo/mine): only they can read or change it. */
import { Problem, reply } from './http.js';

const PLACES = 25, MAX_TEXT = 60;

async function group(db, user) {
  const { results } = await db.prepare('SELECT b.text, b.checked_at IS NOT NULL AS checked, u.username AS by FROM bingo b LEFT JOIN users u ON u.id = b.checked_by ORDER BY b.place').all();
  return reply({ boxes: results.map(b => ({ ...b, checked: Boolean(b.checked) })), editable: Boolean(user.owner) });
}
async function own(db, user) {
  const { results } = await db.prepare('SELECT text, checked_at IS NOT NULL AS checked FROM own_bingo WHERE user_id = ? ORDER BY place').bind(user.id).all();
  return reply({ boxes: results.map(b => ({ ...b, checked: Boolean(b.checked), by: null })), editable: true, open: !user.password });
}
/** The first visit copies the group's boxes, unchecked. Later changes to the group's board do not reach the copy. */
async function start(db, user) {
  if (await db.prepare('SELECT 1 AS found FROM own_bingo WHERE user_id = ? LIMIT 1').bind(user.id).first()) return;
  await db.prepare('INSERT OR IGNORE INTO own_bingo (user_id, place, text) SELECT ?, place, text FROM bingo').bind(user.id).run();
}

export async function bingo(request, db, user, id) {
  if (id !== null && id !== 'mine') throw new Problem(404, 'not found');
  const mine = id === 'mine', { method } = request;
  if (!['GET', 'PUT'].includes(method)) throw new Problem(405, 'not allowed');
  if (mine) await start(db, user);
  if (method === 'PUT') {
    // One box at a time, and either its text or its check, so two people changing the board do not undo each other.
    const { place, text, checked } = await request.json().catch(() => ({})) ?? {};
    if (!Number.isInteger(place) || place < 0 || place >= PLACES || (text === undefined) === (checked === undefined)) throw new Problem(400, 'bad request');
    if (text !== undefined) {
      if (!mine && !user.owner) throw new Problem(403, 'only an owner can change these boxes');
      if (typeof text !== 'string' || !text.trim() || text.trim().length > MAX_TEXT) throw new Problem(400, `a box has 1 to ${MAX_TEXT} characters`);
      await (mine ? db.prepare('UPDATE own_bingo SET text = ? WHERE user_id = ? AND place = ?').bind(text.trim(), user.id, place)
        : db.prepare('UPDATE bingo SET text = ? WHERE place = ?').bind(text.trim(), place)).run();
    } else {
      if (typeof checked !== 'boolean') throw new Problem(400, 'bad request');
      const at = checked ? Date.now() : null;
      // Whoever checked a box first stays the one who did.
      await (mine ? db.prepare('UPDATE own_bingo SET checked_at = ? WHERE user_id = ? AND place = ?').bind(at, user.id, place)
        : db.prepare('UPDATE bingo SET checked_at = ?1, checked_by = ?2 WHERE place = ?3 AND (?1 IS NULL OR checked_at IS NULL)').bind(at, checked ? user.id : null, place)).run();
    }
  }
  return mine ? own(db, user) : group(db, user);
}
