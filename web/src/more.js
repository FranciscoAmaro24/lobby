/** /more/: for the people its keeper lets in. For anyone else every answer is the one an unknown address gets. */
import { Problem, reply } from './http.js';

const MAX_TITLE = 60, LATEST = Date.UTC(2100, 0, 1);

/** Whether an address leads there, however it is written (%6Dore, /MORE). The file server may understand more spellings than this page uses. */
export function leadsToMore(path) {
  for (let i = 0; i < 5; i++) {
    let next;
    try { next = decodeURIComponent(path); } catch { break; }
    if (next === path) break;
    path = next;
  }
  return /(^|[\\/])more([\\/.]|$)/i.test(path);
}

export async function more(request, db, user, id) {
  const { method } = request, missing = () => { throw new Problem(404, 'not found'); };
  if (!user.more) missing();
  if (id === null) {
    if (method === 'PUT') {
      const { title, start } = await request.json().catch(() => ({})) ?? {};
      if (typeof title !== 'string' || title.trim().length > MAX_TITLE) throw new Problem(400, `the title has at most ${MAX_TITLE} characters`);
      if (!Number.isSafeInteger(start) || start < 0 || start > LATEST) throw new Problem(400, 'that is not a date this can count from');
      await db.prepare('UPDATE more SET title = ?, start = ? WHERE id = 1').bind(title.trim(), start).run();
    } else if (method !== 'GET') throw new Problem(405, 'not allowed');
    return reply(await db.prepare('SELECT title, start FROM more WHERE id = 1').first());
  }
  if (id === 'people' && method === 'GET') {
    if (!user.keeper) return reply({ people: null });
    const { results } = await db.prepare(`SELECT u.id, u.hash <> '' AS password, m.user_id IS NOT NULL AS allowed FROM users u LEFT JOIN more_people m ON m.user_id = u.id WHERE u.id <> ?`).bind(user.id).all();
    return reply({ people: results.map(p => ({ id: p.id, password: Boolean(p.password), allowed: Boolean(p.allowed) })) });
  }
  if (!user.keeper || method !== 'PUT') missing();
  const { allowed } = await request.json().catch(() => ({})) ?? {};
  if (typeof allowed !== 'boolean') throw new Problem(400, 'bad request');
  const person = await db.prepare("SELECT hash <> '' AS password FROM users WHERE id = ?").bind(id).first();
  if (!person) missing();
  // Anyone could sign in as someone without a password, and even set one.
  if (allowed && !person.password) throw new Problem(400, 'they need a password first');
  await db.prepare(allowed ? 'INSERT OR IGNORE INTO more_people (user_id) VALUES (?)' : 'DELETE FROM more_people WHERE user_id = ?').bind(id).run();
  return reply({ allowed });
}
