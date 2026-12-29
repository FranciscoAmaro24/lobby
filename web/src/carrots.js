/** Carrots, as the pages ask for them: what someone has, races run alone, ads, and gifts. The purses are in track.js. */
import { Problem, reply } from './http.js';

/** Who someone is to the racecourse, with the carrots from their own races, from before there was one purse. */
export async function player(db, { id, username }) {
  const solo = await db.prepare(`SELECT json_extract(value, '$.carrots') AS carrots, json_extract(value, '$.best') AS best, json_extract(value, '$.begged') AS begged
    FROM progress WHERE user_id = ? AND key = 'dead-cert.v1'`).bind(id).first();
  return { id, name: username, solo };
}
/** Has the racecourse do something to the purse of the first of these people (purses.js). */
export async function purse(env, people, what) {
  const r = await env.TRACK.getByName('dead-cert').fetch(new Request('https://track/purse', { method: 'POST', body: JSON.stringify({ people, ...what }) }));
  const answer = await r.json();
  if (!r.ok) throw new Problem(r.status, answer.error);
  return answer;
}
export async function person(db, username) {
  const found = typeof username === 'string' && await db.prepare('SELECT id, username FROM users WHERE username = ?').bind(username).first();
  if (!found) throw new Problem(404, 'that person is not in the lobby');
  return found;
}

export async function carrots(request, env, user, id) {
  const db = env.DB, me = await player(db, user);
  if (request.method === 'GET' && id === null) return reply(await purse(env, [me], { act: 'look' }));
  if (request.method !== 'POST') throw new Problem(405, 'not allowed');
  const said = await request.json().catch(() => null);
  if (!said || typeof said !== 'object') throw new Problem(400, 'bad request');
  if (id === null) {
    // The browser says whose carrots these are, so a shared computer cannot mix two people's.
    if (said.user !== user.id) throw new Problem(403, 'these carrots belong to someone else');
    // The device may know of races alone that never reached the account.
    const most = k => Math.max(Number(me.solo?.[k]) || 0, Number(said.solo?.[k]) || 0);
    return reply(await purse(env, [{ ...me, solo: { carrots: most('carrots'), best: most('best'), begged: most('begged') } }], { act: 'change', changes: said.changes }));
  }
  if (id === 'ad') return reply(await purse(env, [me], said.token === undefined ? { act: 'ad' } : { act: 'claim', token: said.token }));
  if (id === 'gift') {
    const to = await person(db, said.to);
    if (to.id === user.id) throw new Problem(400, 'those are yours already');
    return reply(await purse(env, [me, await player(db, to)], { act: 'give', carrots: said.carrots }));
  }
  throw new Problem(404, 'not found');
}
