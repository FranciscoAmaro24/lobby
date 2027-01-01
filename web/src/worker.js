/** The lobby on the web: checks who is signed in, then serves the pages and each person's own data. */
import * as auth from './auth.js';
import { KEYS } from './apps.js';
import { bingo } from './bingo.js';
import { carrots, player } from './carrots.js';
import { drinks } from './drinks.js';
import { HEADERS, Problem, reply } from './http.js';
import { images } from './images.js';
import { extraOf, larp, scoreOf } from './larp.js';
import { leadsToMore, more } from './more.js';
import { photos } from './photos.js';
import { builder, requests } from './requests.js';
import { rounds } from './rounds.js';
import { speech } from './speech.js';
import { talk } from './talk.js';
import { onWindows, refuseWindows } from './windows.js';
export { Room } from './room.js';
export { Play } from './play.js';
export { Track } from './track.js';
import { look } from './play.js';

const MAX_VALUE = 1_500_000, MAX_FACE = 20_000, MAX_NAME = 30; // D1 holds at most 2 MB in a row
// The same rule as notebook/server.py.
const NOTE_ID = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}$/;
const NS = 1e6; // the notebook page counts in nanoseconds, the database in milliseconds

// What the sign-in page needs before anyone is signed in. Every other file needs a session.
const PUBLIC = new Set(['/login/', '/login/login.js', '/password.js', '/home.css', '/faces/face.js', '/icon.png', '/icon-large.png', '/manifest.webmanifest', '/sw.js']);
const page = (text, status) => new Response(`<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lobby</title><p>${text}</p>`,
  { status, headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });

async function body(request) {
  if (Number(request.headers.get('Content-Length')) > MAX_VALUE * 2) throw new Problem(413, 'too large');
  let data;
  try { data = await request.json(); } catch { throw new Problem(400, 'bad request'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Problem(400, 'bad request');
  return data;
}
const size = text => new TextEncoder().encode(text).length;

// ---------- face ----------
async function faceOf(db, user) {
  const row = await db.prepare('SELECT face FROM faces WHERE user_id = ?').bind(user.id).first();
  return row ? JSON.parse(row.face) : null;
}
/** The Faces page expects a list of users. On the web it gets one: yourself. */
async function faces(request, db, user, id) {
  if (request.method === 'GET' && id === null) {
    const face = await faceOf(db, user);
    return reply({ users: face ? [{ id: user.id, face }] : [], single: true, name: user.username });
  }
  if (request.method === 'POST' && id === null) return reply({ id: user.id });
  if (request.method === 'PUT' && id !== null) {
    if (id !== user.id) throw new Problem(404, 'not found');
    const { face } = await body(request);
    const name = face?.name;
    if (typeof name !== 'string' || !name.trim() || name.length > MAX_NAME) throw new Problem(400, `the name must be 1 to ${MAX_NAME} characters`);
    const text = JSON.stringify(face);
    if (size(text) > MAX_FACE) throw new Problem(400, 'the face is too large');
    await db.prepare('INSERT INTO faces (user_id, face, updated) VALUES (?1, ?2, ?3) ON CONFLICT (user_id) DO UPDATE SET face = ?2, updated = ?3')
      .bind(user.id, text, Date.now()).run();
    return reply({ saved: id });
  }
  throw new Problem(405, 'not allowed');
}

// ---------- progress ----------
async function progress(request, db, user, key) {
  if (!KEYS.includes(key)) throw new Problem(404, 'not found');
  const read = async () => {
    const row = await db.prepare('SELECT value, version FROM progress WHERE user_id = ? AND key = ?').bind(user.id, key).first();
    return row ? { value: JSON.parse(row.value), version: row.version } : { value: null, version: 0 };
  };
  if (request.method === 'GET') return reply(await read());
  if (request.method !== 'PUT') throw new Problem(405, 'not allowed');
  const { value, base, user: owner } = await body(request);
  // The browser says whose progress it holds, so a shared computer cannot mix two people's.
  if (owner !== user.id) throw new Problem(403, 'this progress belongs to someone else');
  if (!value || typeof value !== 'object' || Array.isArray(value) || !Number.isSafeInteger(base) || base < 0) throw new Problem(400, 'bad request');
  const text = JSON.stringify(value);
  if (size(text) > MAX_VALUE) throw new Problem(413, 'too large');
  const score = scoreOf(key, value), extra = extraOf(key, value);
  const { meta } = base === 0
    ? await db.prepare('INSERT INTO progress (user_id, key, value, version, updated, score, extra) VALUES (?, ?, ?, 1, ?, ?, ?) ON CONFLICT DO NOTHING').bind(user.id, key, text, Date.now(), score, extra).run()
    : await db.prepare('UPDATE progress SET value = ?, version = version + 1, updated = ?, score = ?, extra = ? WHERE user_id = ? AND key = ? AND version = ?').bind(text, Date.now(), score, extra, user.id, key, base).run();
  return meta.changes ? reply({ version: base + 1, ...(score === null || score === undefined ? {} : { score }) }) : reply(await read(), 409);
}

// ---------- notes, shared by everyone ----------
const NOTES = 'SELECT n.id, n.body, n.updated, u.username AS by FROM notes n LEFT JOIN users u ON u.id = coalesce(n.updated_by, n.user_id) WHERE n.deleted_at IS NULL';
const MAX_PUSH = 200_000;
/** Tells every open notebook. A note that saved is saved, so trouble here is only logged. */
async function tell(env, ctx, data) {
  const text = data.note && size(data.note.body) > MAX_PUSH ? '{"changed":true}' : JSON.stringify(data);
  const done = env.ROOM.getByName('notebook').fetch(new Request('https://room/tell', { method: 'POST', body: text })).catch(e => console.error(e));
  if (ctx) ctx.waitUntil(done); else await done;
}
/** The live connection (room.js). Browsers let any website try this, so it asks where the page is from. */
function room(request, url, env, user) {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') throw new Problem(426, 'this address is for live connections');
  if (request.headers.get('Origin') !== url.origin) throw new Problem(403, 'wrong origin');
  return env.ROOM.getByName('notebook').fetch(new Request('https://room/join', { headers: { Upgrade: 'websocket', 'X-User': encodeURIComponent(user.username) } }));
}
/** Watashiwa together (play.js). The rides and clothes someone may be seen in come from their own saved progress, not from the page. */
async function play(request, url, env, user) {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') throw new Problem(426, 'this address is for live connections');
  if (request.headers.get('Origin') !== url.origin) throw new Problem(403, 'wrong origin');
  const row = await env.DB.prepare(`SELECT value FROM progress WHERE user_id = ? AND key = 'watashiwa.v1'`).bind(user.id).first();
  const player = encodeURIComponent(JSON.stringify({ name: user.username, id: user.id, ...look(row?.value) }));
  return env.PLAY.getByName('watashiwa').fetch(new Request('https://play/join', { headers: { Upgrade: 'websocket', 'X-Player': player } }));
}
/** Dead Cert together (track.js). */
async function track(request, url, env, user) {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') throw new Problem(426, 'this address is for live connections');
  if (request.headers.get('Origin') !== url.origin) throw new Problem(403, 'wrong origin');
  return env.TRACK.getByName('dead-cert').fetch(new Request('https://track/join', { headers: { Upgrade: 'websocket', 'X-Player': encodeURIComponent(JSON.stringify(await player(env.DB, user))) } }));
}
/** The leaderboard of duels between players: most wins first. */
async function duels(db) {
  const { results } = await db.prepare(`SELECT u.username, (SELECT count(*) FROM duels WHERE winner_id = u.id) AS wins, (SELECT count(*) FROM duels WHERE loser_id = u.id) AS losses
    FROM users u WHERE EXISTS (SELECT 1 FROM duels WHERE winner_id = u.id OR loser_id = u.id) ORDER BY wins DESC, losses ASC, u.username LIMIT 100`).all();
  return reply({ people: results.map(r => ({ username: r.username, wins: Number(r.wins), losses: Number(r.losses) })) });
}
async function notes(request, db, user, id, changed) {
  if (id === null) {
    if (request.method === 'GET') {
      const { results } = await db.prepare(`${NOTES} ORDER BY n.updated DESC`).all();
      return reply({ notes: results.map(n => ({ ...n, updated: n.updated * NS })) });
    }
    if (request.method === 'POST') {
      const stamp = new Date().toISOString().slice(0, 19).replace('T', ' ').replaceAll(':', '');
      return reply({ id: `${stamp} ${crypto.randomUUID().slice(0, 4)}` });
    }
    throw new Problem(405, 'not allowed');
  }
  if (!NOTE_ID.test(id)) throw new Problem(400, 'bad note id');
  if (request.method === 'DELETE') {
    const { meta } = await db.prepare('UPDATE notes SET deleted_at = ?, updated_by = ? WHERE id = ? AND deleted_at IS NULL').bind(Date.now(), user.id, id).run();
    if (meta.changes) await changed({ deleted: id, by: user.username });
    return reply({ deleted: meta.changes > 0 }, meta.changes ? 200 : 404);
  }
  if (request.method !== 'PUT') throw new Problem(405, 'not allowed');
  const { body: text, base = null } = await body(request);
  if (typeof text !== 'string' || !(base === null || Number.isFinite(base))) throw new Problem(400, 'bad request');
  if (size(text) > MAX_VALUE) throw new Problem(413, 'note too large');
  // base is the version the editor started from; a note changed since then is returned, not overwritten.
  const from = base === null ? null : Math.round(base / NS), now = Math.max(Date.now(), (from ?? 0) + 1);
  const { meta } = from === null
    ? await db.prepare(`INSERT INTO notes (user_id, updated_by, id, body, updated) VALUES (?1, ?1, ?2, ?3, ?4)
        ON CONFLICT (id) DO UPDATE SET body = ?3, updated = ?4, updated_by = ?1, deleted_at = NULL WHERE deleted_at IS NOT NULL`).bind(user.id, id, text, now).run()
    : await db.prepare('UPDATE notes SET body = ?, updated = ?, updated_by = ? WHERE id = ? AND updated = ? AND deleted_at IS NULL').bind(text, now, user.id, id, from).run();
  if (meta.changes) {
    const note = { id, body: text, updated: now * NS, by: user.username };
    await changed({ note });
    return reply({ conflict: false, note });
  }
  const current = await db.prepare(`${NOTES} AND n.id = ?`).bind(id).first();
  return reply({ conflict: true, note: current && { ...current, updated: current.updated * NS } }, 409);
}

async function api(request, url, env, ctx) {
  const db = env.DB;
  const { method } = request, [, , area, raw, extra] = url.pathname.split('/');
  // The job on GitHub is not a browser and has no sign-in: it shows a key instead (requests.js).
  if (url.pathname === '/api/builder') return builder(request, env);
  // Browsers always send Origin with these, so another website cannot write using your sign-in.
  if (!['GET', 'HEAD'].includes(method) && request.headers.get('Origin') !== url.origin) throw new Problem(403, 'wrong origin');
  let id = null;
  try { if (raw !== undefined) id = decodeURIComponent(raw); } catch { throw new Problem(400, 'bad request'); }
  if (extra !== undefined) throw new Problem(404, 'not found');
  const route = id === null ? `${method} ${area}` : '';
  switch (route) {
    case 'POST session': return auth.signIn(request, db, await body(request));
    case 'DELETE session': return auth.signOut(request, db);
    case 'GET names': return auth.names(db);
    case 'POST join': return auth.join(db, await body(request));
    case 'POST reset-name': return auth.resetName(db, await body(request));
    case 'POST reset': return auth.reset(db, await body(request));
  }
  const user = await auth.currentUser(request, db);
  if (!user) throw new Problem(401, 'You are not signed in.');
  switch (route) {
    case 'GET me': return reply({ id: user.id, username: user.username, owner: Boolean(user.owner), password: Boolean(user.password), face: await faceOf(db, user), ...(user.more ? { extra: '/more/home.js' } : {}) });
    case 'POST password': return auth.changePassword(request, db, user, await body(request));
    case 'POST username': return auth.rename(request, db, user, await body(request));
    case 'POST links': return auth.makeLink(db, user, await body(request));
    case 'GET room': return room(request, url, env, user);
    case 'GET play': return play(request, url, env, user);
    case 'GET track': return track(request, url, env, user);
    case 'GET duels': return duels(db);
    case 'GET larp': return larp(db, user);
    case 'GET people': return auth.people(db, user);
    case 'POST talk': return talk(env, await body(request));
  }
  if (area === 'people' && id !== null) {
    if (method !== 'DELETE') throw new Problem(405, 'not allowed');
    const username = await auth.removePerson(db, user, id);
    // An open notebook of theirs would otherwise stay connected.
    await env.ROOM.getByName('notebook').fetch(new Request('https://room/leave', { method: 'POST', body: username })).catch(e => console.error(e));
    await env.PLAY.getByName('watashiwa').fetch(new Request('https://play/leave', { method: 'POST', body: username })).catch(e => console.error(e));
    await env.TRACK.getByName('dead-cert').fetch(new Request('https://track/leave', { method: 'POST', body: username })).catch(e => console.error(e));
    return reply({ deleted: username });
  }
  if (area === 'users') return faces(request, db, user, id);
  if (area === 'progress' && id !== null) return progress(request, db, user, id);
  if (area === 'images') return images(request, db, user, id);
  if (area === 'photos') return photos(request, db, env.PHOTOS, user, id);
  if (area === 'more') return more(request, db, user, id);
  if (area === 'drinks') return drinks(request, db, user, id);
  if (area === 'carrots') return carrots(request, env, user, id);
  if (area === 'rounds') return rounds(request, env, user, id);
  if (area === 'requests') return requests(request, env, user, id);
  if (area === 'bingo') return bingo(request, db, user, id);
  if (area === 'speech') return speech(request, env.AI, id);
  if (area === 'notes') return notes(request, db, user, id, data => tell(env, ctx, data));
  throw new Problem(404, 'not found');
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), isApi = url.pathname.startsWith('/api/');
    const refuse = (status, text) => (isApi ? reply({ error: text }, status) : page(text, status));
    if (onWindows(request)) return refuseWindows(isApi);
    try {
      if (isApi) return await api(request, url, env, ctx);
      if (!['GET', 'HEAD'].includes(request.method)) return refuse(405, 'not allowed');
      const open = PUBLIC.has(url.pathname), user = open ? null : await auth.currentUser(request, env.DB);
      if (!open && !user) {
        const next = url.pathname === '/' ? '' : `?next=${encodeURIComponent(url.pathname)}`;
        return new Response(null, { status: 302, headers: { ...HEADERS, Location: `/login/${next}`, 'Cache-Control': 'no-store' } });
      }
      const more = leadsToMore(url.pathname);
      const asset = await env.ASSETS.fetch(more && !user?.more ? new Request(new URL('/nothing', url), request) : request);
      const out = new Response(asset.body, asset);
      for (const [k, v] of Object.entries(HEADERS)) out.headers.set(k, v);
      // An address with ?v= changes with the file (build.mjs), so the browser need not ask again. A week, not forever, in case
      // one was fetched in the middle of a deploy.
      if (more && asset.ok) out.headers.set('Cache-Control', 'no-store'); // access can be taken away
      else out.headers.set('Cache-Control', asset.ok && url.searchParams.has('v') ? 'private, max-age=604800, immutable' : 'private, no-cache');
      return out;
    } catch (e) {
      if (e instanceof Problem) return refuse(e.status, e.message);
      console.error(e);
      return refuse(500, 'Something went wrong.');
    }
  },
};
