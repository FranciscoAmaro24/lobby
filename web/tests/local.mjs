/** Stand-ins for Cloudflare, for tests and local use: D1 on node's SQLite, R2 in memory, and the dist/ files. */
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest } from '../src/auth.js';
import { Room } from '../src/room.js';
import { Play } from '../src/play.js';
import { Track } from '../src/track.js';

const root = fileURLToPath(new URL('..', import.meta.url));

/** D1 binds ?1, ?2… by number, but node's SQLite takes them for names and will not bind them by position.
 *  So each becomes a plain ?, with its value repeated where it is used. A bare ? takes the number after the largest so far, as in SQLite. */
function numbered(sql, args) {
  if (!/\?\d/.test(sql)) return [sql, args];
  const out = [];
  let top = 0;
  const text = sql.replace(/\?(\d*)/g, (_, n) => { const i = n ? Number(n) : top + 1; top = Math.max(top, i); out.push(args[i - 1]); return '?'; });
  return [text, out];
}

export function database() {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync(join(root, 'migrations')).sort()) db.exec(readFileSync(join(root, 'migrations', f), 'utf8'));
  const statement = (sql, given = []) => { const [text, args] = numbered(sql, given); return {
    bind: (...a) => statement(sql, a),
    first: async () => { const r = db.prepare(text).get(...args); return r ? { ...r } : null; },
    all: async () => ({ results: db.prepare(text).all(...args).map(r => ({ ...r })) }),
    run: async () => ({ meta: { changes: Number(db.prepare(text).run(...args).changes) } }),
  }; };
  return {
    prepare: sql => statement(sql),
    async batch(list) { db.exec('BEGIN'); try { const out = []; for (const s of list) out.push(await s.run()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } },
  };
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.m4a': 'audio/mp4' };
export const assets = {
  async fetch(request) {
    let path = posix.normalize(decodeURIComponent(new URL(request.url).pathname));
    if (path.endsWith('/')) path += 'index.html';
    const file = join(root, 'dist', path);
    if (!existsSync(file) || !statSync(file).isFile()) return new Response('not found', { status: 404 });
    return new Response(readFileSync(file), { headers: { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' } });
  },
};

function bucket() {
  const files = new Map();
  return { files, put: async (k, v) => { files.set(k, new Uint8Array(v)); }, get: async k => (files.has(k) ? { body: files.get(k) } : null), delete: async keys => { for (const k of [keys].flat()) files.delete(k); } };
}
// Live connections, as Cloudflare has them: a pair of ends, and a reply with status 101, which node does not allow.
globalThis.WebSocketPair = class {
  constructor() {
    const client = { queue: [], receive: null, take(f) { this.receive = f; for (const t of this.queue.splice(0)) f(t); } };
    let kept = null;
    const server = { send: t => (client.receive ? client.receive(t) : client.queue.push(t)), close: () => {}, serializeAttachment: v => { kept = structuredClone(v); }, deserializeAttachment: () => structuredClone(kept) };
    client.server = server; this[0] = client; this[1] = server;
  }
};
globalThis.Response = class extends Response {
  constructor(body, init) { if (init?.status === 101) { super(null); this.webSocket = init.webSocket; } else super(body, init); }
};
function rooms(Kind = Room, env = {}) {
  const open = new Set(), kept = new Map(); let alarm = null, begun = Promise.resolve();
  // An object's own storage, and its one alarm.
  const storage = { get: async k => structuredClone(kept.get(k)), put: async (k, v) => { kept.set(k, structuredClone(v)); }, deleteAlarm: async () => { clearTimeout(alarm); },
    setAlarm: async at => { clearTimeout(alarm); alarm = setTimeout(() => room.alarm(), Math.max(0, at - Date.now())); alarm.unref(); } };
  const room = new Kind({ acceptWebSocket: s => { open.add(s); s.owner = api; }, getWebSockets: () => [...open], storage, blockConcurrencyWhile: f => { begun = f(); } }, env);
  const api = { getByName: () => ({ fetch: async r => { await begun; return room.fetch(r); } }), alarm: () => room.alarm(), say: (client, text) => room.webSocketMessage(client.server, text), leave: client => { open.delete(client.server); room.webSocketClose(client.server); } };
  return api;
}
/** Hears whatever the test puts in `says`, and keeps what it was given. */
const listener = () => ({ says: '', asked: [], replies: [], async run(model, input) {
  this.asked.push({ model, ...input });
  if (input.messages) { const r = this.replies.shift(); if (r instanceof Error) throw r; return { response: r }; }
  if (this.says instanceof Error) throw this.says; return { text: this.says };
} });
export const environment = () => { const env = { AI: listener(), DB: database(), ASSETS: assets, PHOTOS: bucket(), ROOM: rooms() }; env.PLAY = rooms(Play, env); env.TRACK = rooms(Track, env); return env; };
/** Puts an invite in the database and returns its code. */
export async function invite(env, { owner = 0, uses = 1, expires = Date.now() + 60_000 } = {}) {
  const code = randomBytes(32).toString('hex');
  await env.DB.prepare(`INSERT INTO links (hash, kind, owner, uses_left, expires) VALUES (?, 'invite', ?, ?, ?)`).bind(await digest(code), owner, uses, expires).run();
  return code;
}
