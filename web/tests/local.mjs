/** Stand-ins for Cloudflare, for tests and local use: D1 on node's SQLite, R2 in memory, and the dist/ files. */
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest } from '../src/auth.js';

const root = fileURLToPath(new URL('..', import.meta.url));

export function database() {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync(join(root, 'migrations')).sort()) db.exec(readFileSync(join(root, 'migrations', f), 'utf8'));
  const statement = (sql, args = []) => ({
    bind: (...a) => statement(sql, a),
    first: async () => { const r = db.prepare(sql).get(...args); return r ? { ...r } : null; },
    all: async () => ({ results: db.prepare(sql).all(...args).map(r => ({ ...r })) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
  });
  return { prepare: sql => statement(sql) };
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
export const assets = {
  async fetch(request) {
    let path = normalize(decodeURIComponent(new URL(request.url).pathname));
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
export const environment = () => ({ DB: database(), ASSETS: assets, PHOTOS: bucket() });
/** Puts an invite in the database and returns its code. */
export async function invite(env, { owner = 0, uses = 1, expires = Date.now() + 60_000 } = {}) {
  const code = randomBytes(32).toString('hex');
  await env.DB.prepare(`INSERT INTO links (hash, kind, owner, uses_left, expires) VALUES (?, 'invite', ?, ?, ?)`).bind(await digest(code), owner, uses, expires).run();
  return code;
}
