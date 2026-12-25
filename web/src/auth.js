/**
 * Accounts, sessions, and the links that invite people or reset a password.
 * The browser turns the password into a 32-byte key with 600,000 rounds of PBKDF2 (pages/password.js), so a stolen
 * database still costs that much per guess, within the free plan's 10 ms per request. Here the key is treated as the
 * password: salted, hashed, and never stored or logged.
 * A password is optional. Without one (an empty hash) anyone who can open the site can sign in as that person.
 */
import { Problem, reply } from './http.js';

const DAY = 86_400_000, SESSION_DAYS = 90, WINDOW = 15 * 60_000;
export const LINK_DAYS = { invite: 7, reset: 1 }, INVITE_USES = 10;
const LIMITS = { user: 50, net: 20 }; // wrong or right, per 15 minutes
const COOKIE = '__Host-session';
const USERNAME = /^[a-z0-9][a-z0-9_-]{1,29}$/, KEY = /^[0-9a-f]{64}$/, CODE = /^[0-9a-f]{64}$/;

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = s => Uint8Array.from(s.match(/../g), h => parseInt(h, 16));
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export const digest = async text => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
const hmacKey = salt => crypto.subtle.importKey('raw', unhex(salt), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

async function protect(key) {
  if (key === undefined) return { salt: '', hash: '' };
  const salt = random();
  return { salt, hash: hex(await crypto.subtle.sign('HMAC', await hmacKey(salt), unhex(key))) };
}
/** Constant time, and the same work when there is no such user. */
async function matches(key, user) {
  if (user && !user.hash) return true;
  if (key === undefined) return false;
  const ok = await crypto.subtle.verify('HMAC', await hmacKey(user?.salt ?? '00'.repeat(32)), unhex(user?.hash ?? '00'.repeat(32)), unhex(key));
  return ok && Boolean(user);
}
const username = v => {
  const name = typeof v === 'string' ? v.trim().toLowerCase() : '';
  if (!USERNAME.test(name)) throw new Problem(400, 'A username is 2 to 30 letters, digits, - or _.');
  return name;
};
const checked = (v, rule) => { if (typeof v !== 'string' || !rule.test(v)) throw new Problem(400, 'bad request'); return v; };

const optional = v => (v === undefined || v === null ? undefined : checked(v, KEY));

// ---------- attempts ----------
/** One home usually has a whole IPv6 /64, so those count as one address. */
export function network(ip) {
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::'), left = head.split(':').filter(Boolean), right = (tail || '').split(':').filter(Boolean);
  const groups = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return groups.slice(0, 4).map(g => parseInt(g, 16).toString(16)).join(':');
}
async function limit(request, db, name) {
  const now = Date.now();
  // The network first: one that is blocked must not use up the attempts of the person it is after.
  const keys = [['net', network(request.headers.get('CF-Connecting-IP') || '')], ['user', name]];
  for (const [kind, value] of keys) {
    const key = `${kind}:${await digest(value)}`, refuse = () => { throw new Problem(429, 'Too many attempts. Try again in 15 minutes.'); };
    // Looked up first, so a blocked flood costs no writes.
    const row = await db.prepare('SELECT count FROM attempts WHERE key = ? AND expires > ?').bind(key, now).first();
    if (row && row.count >= LIMITS[kind]) refuse();
    const { count } = await db.prepare(`INSERT INTO attempts (key, count, expires) VALUES (?1, 1, ?2)
      ON CONFLICT (key) DO UPDATE SET count = CASE WHEN expires > ?3 THEN count + 1 ELSE 1 END, expires = CASE WHEN expires > ?3 THEN expires ELSE ?2 END
      RETURNING count`).bind(key, now + WINDOW, now).first();
    if (count > LIMITS[kind]) refuse();
  }
}

// ---------- sessions ----------
const cookie = (value, age) => `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const token = request => new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`).exec(request.headers.get('Cookie') || '')?.[1];

export async function currentUser(request, db) {
  const t = token(request);
  if (!t) return null;
  return db.prepare("SELECT u.id, u.username, u.owner, u.hash <> '' AS password, u.keeper, u.hash <> '' AND (u.keeper OR EXISTS (SELECT 1 FROM more_people m WHERE m.user_id = u.id)) AS more FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.expires > ?").bind(await digest(t), Date.now()).first();
}
async function begin(db, userId, data = {}) {
  const t = random(), now = Date.now();
  await db.prepare('DELETE FROM sessions WHERE expires <= ?').bind(now).run();
  await db.prepare('DELETE FROM attempts WHERE expires <= ?').bind(now).run();
  await db.prepare('INSERT INTO sessions (hash, user_id, expires) VALUES (?, ?, ?)').bind(await digest(t), userId, now + SESSION_DAYS * DAY).run();
  return reply({ ok: true, ...data }, 200, { 'Set-Cookie': cookie(t, SESSION_DAYS * 86_400) });
}

// ---------- what the pages call ----------
/** Everyone, for the sign-in page. It is public, so only what the list shows. */
export async function names(db) {
  const { results } = await db.prepare("SELECT u.username, u.hash <> '' AS password, f.face FROM users u LEFT JOIN faces f ON f.user_id = u.id ORDER BY u.username").all();
  return reply({ people: results.map(p => ({ username: p.username, password: Boolean(p.password), face: p.face && JSON.parse(p.face) })) });
}
export async function signIn(request, db, data) {
  const name = username(data.username), key = optional(data.key);
  await limit(request, db, name);
  const user = await db.prepare('SELECT id, salt, hash FROM users WHERE username = ?').bind(name).first();
  if (!await matches(key, user)) throw new Problem(403, 'Wrong username or password.');
  return begin(db, user.id);
}
export async function signOut(request, db) {
  const t = token(request);
  if (t) await db.prepare('DELETE FROM sessions WHERE hash = ?').bind(await digest(t)).run();
  return reply({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
}
export async function join(db, data) {
  const name = username(data.username), key = optional(data.key), code = await digest(checked(data.code, CODE));
  const { salt, hash } = await protect(key), id = crypto.randomUUID(), now = Date.now();
  // A place is taken first, in one statement, so people joining at the same moment cannot go over the limit.
  const place = await db.prepare(`UPDATE links SET uses_left = uses_left - 1 WHERE hash = ? AND kind = 'invite' AND uses_left > 0 AND expires > ? RETURNING owner`).bind(code, now).first();
  if (!place) throw new Problem(403, 'This invite is used up or has run out. Ask for a new one.');
  const { meta } = await db.prepare('INSERT INTO users (id, username, salt, hash, owner, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING')
    .bind(id, name, salt, hash, place.owner, now).run();
  if (!meta.changes) {
    await db.prepare('UPDATE links SET uses_left = uses_left + 1 WHERE hash = ?').bind(code).run();
    throw new Problem(409, 'That username is taken.');
  }
  return begin(db, id);
}
/** The username a reset link is for: the browser needs it to derive the key. */
export async function resetName(db, data) {
  const row = await db.prepare(`SELECT u.username FROM links l JOIN users u ON u.id = l.user_id WHERE l.hash = ? AND l.kind = 'reset' AND l.expires > ?`).bind(await digest(checked(data.code, CODE)), Date.now()).first();
  if (!row) throw new Problem(403, 'This link was already used or has run out. Ask for a new one.');
  return reply({ username: row.username });
}
async function setPassword(db, userId, key) {
  const { salt, hash } = await protect(key);
  await db.prepare('UPDATE users SET salt = ?, hash = ? WHERE id = ?').bind(salt, hash, userId).run();
  // Signed out everywhere, in case the old password was known to someone else.
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId).run();
  await db.prepare(`DELETE FROM links WHERE user_id = ? AND kind = 'reset'`).bind(userId).run();
  return begin(db, userId);
}
export async function reset(db, data) {
  const key = checked(data.key, KEY), code = await digest(checked(data.code, CODE));
  const row = await db.prepare(`DELETE FROM links WHERE hash = ? AND kind = 'reset' AND expires > ? RETURNING user_id`).bind(code, Date.now()).first();
  if (!row) throw new Problem(403, 'This link was already used or has run out. Ask for a new one.');
  return setPassword(db, row.user_id, key);
}
export async function changePassword(request, db, user, data) {
  const key = optional(data.key), next = checked(data.next, KEY);
  await limit(request, db, user.username);
  if (!await matches(key, await db.prepare('SELECT salt, hash FROM users WHERE id = ?').bind(user.id).first())) throw new Problem(403, 'Your current password is wrong.');
  return setPassword(db, user.id, next);
}
/** The username is part of how the browser derives the key, so a new one comes with a new key for the same password. */
export async function rename(request, db, user, data) {
  const name = username(data.username), key = optional(data.key), next = user.password ? checked(data.next, KEY) : undefined;
  await limit(request, db, user.username);
  if (!await matches(key, await db.prepare('SELECT salt, hash FROM users WHERE id = ?').bind(user.id).first())) throw new Problem(403, 'Your password is wrong.');
  const { salt, hash } = await protect(next);
  const { meta } = await db.prepare('UPDATE OR IGNORE users SET username = ?, salt = ?, hash = ? WHERE id = ?').bind(name, salt, hash, user.id).run();
  if (!meta.changes) throw new Problem(409, 'That username is taken.');
  return reply({ username: name });
}
export async function makeLink(db, user, data) {
  if (!user.owner) throw new Problem(403, 'only an owner can do this');
  const { kind } = data, code = random(), now = Date.now(), uses = kind === 'invite' ? INVITE_USES : 1;
  if (!Object.hasOwn(LINK_DAYS, kind)) throw new Problem(400, 'bad request');
  // Anyone can be an owner who has no password, and a reset link opens someone else's account.
  if (kind === 'reset' && !user.password) throw new Problem(403, 'Set a password for yourself first');
  if (kind === 'reset' && !await db.prepare('SELECT id FROM users WHERE id = ?').bind(String(data.user)).first()) throw new Problem(404, 'not found');
  await db.prepare('DELETE FROM links WHERE expires <= ?').bind(now).run();
  await db.prepare('INSERT INTO links (hash, kind, user_id, owner, uses_left, expires) VALUES (?, ?, ?, 0, ?, ?)').bind(await digest(code), kind, kind === 'reset' ? data.user : null, uses, now + LINK_DAYS[kind] * DAY).run();
  return reply({ code, uses, days: LINK_DAYS[kind] });
}
export async function people(db, user) {
  if (!user.owner) throw new Problem(403, 'only an owner can do this');
  const { results } = await db.prepare('SELECT u.id, u.username, u.owner, f.face FROM users u LEFT JOIN faces f ON f.user_id = u.id ORDER BY u.username').all();
  return reply({ people: results.map(p => ({ ...p, owner: Boolean(p.owner), face: p.face && JSON.parse(p.face) })) });
}
/** Deletes someone's account, sign-ins, face and progress. What they shared stays: their notes pass to the owner who deletes them,
 *  and their photos and images are left without a name. Gives back the username. */
export async function removePerson(db, user, id) {
  if (!user.owner) throw new Problem(403, 'only an owner can do this');
  // Anyone can be an owner who has no password.
  if (!user.password) throw new Problem(403, 'Set a password for yourself first');
  const person = await db.prepare('SELECT username, owner FROM users WHERE id = ?').bind(id).first();
  if (!person) throw new Problem(404, 'That person is already gone.');
  if (person.owner) throw new Problem(403, 'An owner cannot be deleted.');
  // Together, or not at all: deleting a user also deletes the notes that are still theirs.
  await db.batch([
    db.prepare('UPDATE notes SET user_id = ?, updated_by = coalesce(updated_by, ?) WHERE user_id = ?').bind(user.id, user.id, id),
    db.prepare('DELETE FROM users WHERE id = ?').bind(id),
  ]);
  return person.username;
}
