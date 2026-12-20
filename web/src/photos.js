/** The photo showcase: everyone signed in sees every photo; its uploader, or an owner of the lobby, can delete it. */
import { HEADERS, Problem, reply } from './http.js';

const MAX_UPLOAD = 5_000_000, MAX_TOTAL = 8e9; // R2 stores 10 GB for free
const MAX_CAPTION = 200, ID = /^[0-9a-f-]{36}$/;
const isJpeg = b => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
const files = id => [`${id}/full`, `${id}/thumb`];

async function add(request, db, bucket, user, query) {
  const [width, height, thumb] = ['w', 'h', 'thumb'].map(k => Number(query.get(k)));
  if (![width, height].every(n => Number.isInteger(n) && n > 0 && n <= 10_000) || !Number.isInteger(thumb) || thumb < 1) throw new Problem(400, 'bad request');
  if (Number(request.headers.get('Content-Length')) > MAX_UPLOAD) throw new Problem(413, 'that photo is too large');
  // The body is the small picture followed by the large one; thumb says where the first ends.
  const raw = new Uint8Array(await request.arrayBuffer()), small = raw.subarray(0, thumb), full = raw.subarray(thumb);
  if (raw.length > MAX_UPLOAD) throw new Problem(413, 'that photo is too large');
  if (!isJpeg(small) || !isJpeg(full)) throw new Problem(400, 'not a JPEG photo');
  const { total } = await db.prepare('SELECT coalesce(sum(bytes), 0) AS total FROM photos').first();
  if (total + raw.length > MAX_TOTAL) throw new Problem(507, 'the photo storage is full');
  const id = crypto.randomUUID(), [a, b] = files(id);
  try {
    await Promise.all([bucket.put(a, full), bucket.put(b, small)]);
    await db.prepare('INSERT INTO photos (id, user_id, width, height, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, user.id, width, height, raw.length, Date.now()).run();
  } catch (e) {
    await bucket.delete(files(id)).catch(() => {});
    throw e;
  }
  return reply({ id });
}

export async function photos(request, db, bucket, user, id) {
  const { method } = request, query = new URL(request.url).searchParams;
  if (id === null) {
    if (method === 'POST') return add(request, db, bucket, user, query);
    if (method !== 'GET') throw new Problem(405, 'not allowed');
    const { results } = await db.prepare('SELECT p.id, p.user_id, p.caption, p.width, p.height, u.username AS by FROM photos p LEFT JOIN users u ON u.id = p.user_id ORDER BY p.created_at DESC, p.id').all();
    return reply({ photos: results.map(({ user_id, ...p }) => ({ ...p, mine: user_id === user.id, removable: user_id === user.id || Boolean(user.owner) })) });
  }
  const row = ID.test(id) && await db.prepare('SELECT user_id FROM photos WHERE id = ?').bind(id).first();
  if (!row) throw new Problem(404, 'not found');
  if (method === 'GET') {
    const file = await bucket.get(files(id)[query.has('thumb') ? 1 : 0]);
    if (!file) throw new Problem(404, 'not found');
    return new Response(file.body, { headers: { ...HEADERS, 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable' } });
  }
  const mine = row.user_id === user.id;
  if (method === 'DELETE') {
    if (!mine && !user.owner) throw new Problem(403, 'only the person who added a photo can delete it');
    await bucket.delete(files(id)); // first, so a failure leaves the photo listed and it can be tried again
    await db.prepare('DELETE FROM photos WHERE id = ?').bind(id).run();
    return reply({ deleted: true });
  }
  if (method !== 'PUT') throw new Problem(405, 'not allowed');
  if (!mine) throw new Problem(403, 'only the person who added a photo can change its caption');
  const { caption } = await request.json().catch(() => ({})) ?? {};
  if (typeof caption !== 'string' || caption.length > MAX_CAPTION) throw new Problem(400, `a caption has at most ${MAX_CAPTION} characters`);
  await db.prepare('UPDATE photos SET caption = ? WHERE id = ?').bind(caption.trim(), id).run();
  return reply({ saved: id });
}
