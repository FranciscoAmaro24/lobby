/** Requests: someone asks for a change, and a job on GitHub (.github/workflows/requests.yml) has Claude build it, tests it and puts
 *  it online. Here is only the list: who may ask, what waits, and how each one went. The job asks for the next one itself (builder()),
 *  so nothing but what is in this list is ever built.
 *  Needs two secrets: GITHUB_TOKEN, which may only start jobs in this repository, and REQUESTS_KEY, which the job shows here.
 *  And one or both of: SUBSCRIBER, the username of whoever's Claude subscription it runs on, and REQUESTS_PAID = yes, when there is an
 *  API key. A subscription is for the person who has it, so it builds only what that person asks for; everyone else's needs the API key. */
import { digest } from './auth.js';
import { Problem, reply } from './http.js';

const DAY = 86_400_000, REPO = 'FranciscoAmaro24/lobby', JOB = 'requests.yml';
export const A_DAY = 5, LONGEST = 2000, LOST = 3 * 3_600_000, ASLEEP = 10 * 60_000, AGAIN = 50_000; // LOST: a job that says nothing for so long is given up. AGAIN: after GitHub refused to start one
const GOING = "('building', 'checking')", STATES = new Set(['building', 'checking', 'ask', 'live', 'failed', 'declined']);
const on = env => Boolean(env.GITHUB_TOKEN && env.REQUESTS_KEY);
const subscriber = (env, username) => Boolean(username) && username === env.SUBSCRIBER;
const covered = (env, user) => env.REQUESTS_PAID === 'yes' || subscriber(env, user.username);

/** A request becomes code on the site, so a name anyone can choose is not enough: it takes a password. */
async function may(db, user) {
  return Boolean(user.password && (user.owner || await db.prepare('SELECT 1 AS yes FROM request_people WHERE user_id = ?').bind(user.id).first()));
}
/** What GitHub's refusals mean, for whoever has to mend it. */
const REFUSED = { 401: 'the GitHub token is wrong or has run out', 403: 'the GitHub token may not start jobs: it needs Actions, read and write', 404: 'the GitHub token does not reach this repository: choose it under Repository access' };
/** Starts the job. It builds the oldest that waits, so it does no harm to start it once too often. What went wrong is shown with what waits. */
async function wake(env) {
  let wrong = '';
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${JOB}/dispatches`, {
      method: 'POST', body: JSON.stringify({ ref: 'main' }), signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'lobby', 'X-GitHub-Api-Version': '2022-11-28' },
    });
    if (!r.ok) wrong = `GitHub answered ${r.status}${REFUSED[r.status] ? `, ${REFUSED[r.status]}` : ''}`;
  } catch (e) { wrong = `GitHub could not be reached (${e.name})`; }
  if (wrong) console.error(`The requests job did not start: ${wrong}`);
  await env.DB.prepare(`UPDATE requests SET note = ? WHERE state = 'waiting'`).bind(wrong && `The job did not start: ${wrong}. It is tried again every minute while this page is open.`).run();
}
const giveUp = (db, now) => db.prepare(`UPDATE requests SET state = 'failed', note = 'The job stopped without a word.', updated = ?1 WHERE state IN ${GOING} AND updated < ?2`).bind(now, now - LOST).run();
const used = async (db, now) => Number((await db.prepare('SELECT count(*) AS n FROM requests WHERE undoes IS NULL AND created > ?').bind(now - DAY).first()).n);

async function list(env, user, now) {
  const db = env.DB, allowed = await may(db, user);
  await giveUp(db, now);
  const { results } = await db.prepare(`SELECT r.id, r.text, r.undoes, r.state, r.note, r.pr, r.sha IS NOT NULL AS built, r.created, r.updated, r.user_id, u.username AS by
    FROM requests r LEFT JOIN users u ON u.id = r.user_id ORDER BY r.created DESC, r.rowid DESC LIMIT 50`).all();
  // Starting the job can fail. Whoever looks at the list again later tries once more.
  const going = results.some(r => ['building', 'checking'].includes(r.state)), slept = results.filter(r => r.state === 'waiting' && r.updated < now - (r.note ? AGAIN : ASLEEP));
  if (allowed && on(env) && !going && slept.length) { await db.prepare(`UPDATE requests SET updated = ? WHERE state = 'waiting'`).bind(now).run(); await wake(env); }
  const undoing = new Set(results.filter(r => r.undoes && !['failed', 'declined'].includes(r.state)).map(r => r.undoes));
  const people = user.owner && user.password
    ? (await db.prepare(`SELECT u.id, u.username, u.owner, u.hash <> '' AS password, p.user_id IS NOT NULL AS allowed FROM users u LEFT JOIN request_people p ON p.user_id = u.id ORDER BY u.username`).all()).results
      .map(p => ({ id: p.id, username: p.username, owner: Boolean(p.owner), password: Boolean(p.password), allowed: Boolean(p.owner || p.allowed) })) : null;
  return reply({
    on: on(env), may: allowed, covered: covered(env, user), password: Boolean(user.password), owner: Boolean(user.owner), left: Math.max(0, A_DAY - await used(db, now)), aDay: A_DAY, people,
    requests: results.map(({ user_id: id, built, ...r }) => ({ ...r, link: r.pr ? `https://github.com/${REPO}/pull/${r.pr}` : null,
      undo: allowed && r.state === 'live' && Boolean(built) && !undoing.has(r.id) && (id === user.id || Boolean(user.owner)), withdraw: r.state === 'waiting' && allowed && (id === user.id || Boolean(user.owner)) })),
  });
}
async function add(env, user, { text }, now) {
  if (typeof text !== 'string' || text.trim().length < 5) throw new Problem(400, 'say a little more about what you want');
  if (text.trim().length > LONGEST) throw new Problem(400, `a request has at most ${LONGEST} characters`);
  // Counted in the same statement, so two at the same moment cannot both be the last.
  const { meta } = await env.DB.prepare(`INSERT INTO requests (id, user_id, text, created, updated) SELECT ?1, ?2, ?3, ?4, ?4
    WHERE (SELECT count(*) FROM requests WHERE undoes IS NULL AND created > ?5) < ?6`).bind(crypto.randomUUID(), user.id, text.trim(), now, now - DAY, A_DAY).run();
  if (!meta.changes) throw new Problem(429, `that is all for now: ${A_DAY} requests a day, for everyone together`);
}
async function undo(env, user, id, now) {
  const r = await env.DB.prepare('SELECT user_id, text, state, sha FROM requests WHERE id = ?').bind(id).first();
  if (!r) throw new Problem(404, 'not found');
  if (r.user_id !== user.id && !user.owner) throw new Problem(403, 'only whoever asked for it, or an owner, can undo it');
  if (r.state !== 'live' || !r.sha) throw new Problem(409, 'only something that is live can be undone');
  const { meta } = await env.DB.prepare(`INSERT INTO requests (id, user_id, text, undoes, created, updated) SELECT ?1, ?2, ?3, ?4, ?5, ?5
    WHERE NOT EXISTS (SELECT 1 FROM requests WHERE undoes = ?4 AND state NOT IN ('failed', 'declined'))`).bind(crypto.randomUUID(), user.id, r.text, id, now).run();
  if (!meta.changes) throw new Problem(409, 'it is being undone already');
}

export async function requests(request, env, user, id) {
  const { method } = request, db = env.DB, now = Date.now(), data = async () => await request.json().catch(() => null) ?? {};
  if (method === 'GET' && id === null) return list(env, user, now);
  if (method === 'PUT' && id !== null) {
    if (!user.owner) throw new Problem(403, 'only an owner can do this');
    if (!user.password) throw new Problem(403, 'Set a password for yourself first');
    const { allowed } = await data(), person = await db.prepare("SELECT hash <> '' AS password FROM users WHERE id = ?").bind(id).first();
    if (typeof allowed !== 'boolean') throw new Problem(400, 'bad request');
    if (!person) throw new Problem(404, 'not found');
    if (allowed && !person.password) throw new Problem(400, 'they need a password first');
    await db.prepare(allowed ? 'INSERT INTO request_people (user_id) VALUES (?) ON CONFLICT DO NOTHING' : 'DELETE FROM request_people WHERE user_id = ?').bind(id).run();
    return list(env, user, now);
  }
  if (!['POST', 'DELETE'].includes(method)) throw new Problem(405, 'not allowed');
  if (!await may(db, user)) throw new Problem(403, user.password ? 'an owner has to let you ask for things first' : 'set a password for yourself first');
  if (method === 'DELETE') {
    const { meta } = await db.prepare(`DELETE FROM requests WHERE id = ?1 AND state = 'waiting' AND (user_id = ?2 OR ?3)`).bind(id, user.id, user.owner ? 1 : 0).run();
    if (!meta.changes) throw new Problem(409, 'it is not waiting any more');
    return list(env, user, now);
  }
  if (!on(env)) throw new Problem(503, 'requests are not switched on yet');
  if (id === null && !covered(env, user)) throw new Problem(403, 'for now only the person whose Claude subscription it runs on can ask');
  if (id === null) await add(env, user, await data(), now); else await undo(env, user, id, now);
  await wake(env);
  return list(env, user, now);
}

/** What the job on GitHub says and asks. It has no sign-in, only the key. */
export async function builder(request, env) {
  const given = /^Bearer (.+)$/.exec(request.headers.get('Authorization') || '')?.[1];
  // The digests are compared, so how long that takes says nothing about the key.
  if (!env.REQUESTS_KEY || !given || await digest(given) !== await digest(env.REQUESTS_KEY)) throw new Problem(401, 'not allowed');
  if (request.method !== 'POST') throw new Problem(405, 'not allowed');
  const db = env.DB, now = Date.now(), d = await request.json().catch(() => null) ?? {};
  const waiting = async () => Number((await db.prepare(`SELECT count(*) AS n FROM requests WHERE state = 'waiting'`).first()).n);
  if (d.act === 'left') return reply({ waiting: await waiting() });
  if (d.act === 'claim') {
    await giveUp(db, now);
    const r = await db.prepare(`UPDATE requests SET state = 'building', note = '', updated = ?1 WHERE id = (SELECT id FROM requests WHERE state = 'waiting' ORDER BY created, rowid LIMIT 1)
      AND NOT EXISTS (SELECT 1 FROM requests WHERE state IN ${GOING}) RETURNING id, text, undoes, (SELECT username FROM users WHERE id = user_id) AS by`).bind(now).first();
    if (!r) return reply({ request: null });
    const undone = r.undoes && await db.prepare('SELECT sha FROM requests WHERE id = ?').bind(r.undoes).first();
    return reply({ request: { id: r.id, text: r.text, undoes: undone?.sha || null, subscription: subscriber(env, r.by) } });
  }
  if (d.act !== 'report' || !STATES.has(d.state) || typeof d.id !== 'string') throw new Problem(400, 'bad request');
  const note = typeof d.note === 'string' ? d.note.slice(0, 1500) : '', pr = Number.isSafeInteger(d.pr) && d.pr > 0 ? d.pr : null, sha = /^[0-9a-f]{40}$/.test(d.sha) ? d.sha : null;
  // What is over stays as it was, however late something is said about it.
  const r = await db.prepare(`UPDATE requests SET state = ?1, note = CASE WHEN ?2 = '' THEN note ELSE ?2 END, pr = coalesce(?3, pr), sha = coalesce(?4, sha), updated = ?5
    WHERE id = ?6 AND state IN ('building', 'checking', 'ask') RETURNING undoes`).bind(d.state, note, pr, sha, now, d.id).first();
  if (r?.undoes && d.state === 'live') await db.prepare(`UPDATE requests SET state = 'undone', updated = ? WHERE id = ?`).bind(now, r.undoes).run();
  return reply({ kept: Boolean(r) });
}
