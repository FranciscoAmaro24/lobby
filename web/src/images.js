/** Images in the shared notes. The same rules as notebook/server.py. */
import { HEADERS, Problem, reply } from './http.js';

const MAX = 1_000_000, NAME = /^[0-9a-f]{32}\.(jpg|png|webp|gif)$/;
const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };

/** By its first bytes, whatever the sender calls it. */
function kindOf(b) {
  const text = (from, to) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (text(0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'webp';
  return /^GIF8[79]a$/.test(text(0, 6)) ? 'gif' : null;
}
function toBase64(b) {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromBase64(t) {
  const s = atob(t), b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

export async function images(request, db, user, name) {
  if (request.method === 'POST' && name === null) {
    if (Number(request.headers.get('Content-Length')) > MAX) throw new Problem(413, 'that image is too large');
    const raw = new Uint8Array(await request.arrayBuffer());
    if (raw.length > MAX) throw new Problem(413, 'that image is too large');
    const kind = kindOf(raw);
    if (!kind) throw new Problem(400, 'not a JPEG, PNG, WebP or GIF image');
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', raw)).subarray(0, 16)].map(x => x.toString(16).padStart(2, '0')).join('');
    await db.prepare('INSERT INTO images (name, user_id, data, created_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING').bind(`${hash}.${kind}`, user.id, toBase64(raw), Date.now()).run();
    return reply({ ref: `images/${hash}.${kind}` });
  }
  if (request.method !== 'GET' || name === null) throw new Problem(405, 'not allowed');
  const row = NAME.test(name) && await db.prepare('SELECT data FROM images WHERE name = ?').bind(name).first();
  if (!row) throw new Problem(404, 'not found');
  // The name changes if the content does, so browsers may keep it.
  return new Response(fromBase64(row.data), { headers: { ...HEADERS, 'Content-Type': TYPES[name.split('.')[1]], 'Cache-Control': 'private, max-age=31536000, immutable' } });
}
