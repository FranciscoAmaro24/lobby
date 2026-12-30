/** The site on this machine, with an in-memory database. /dev/sign-in?user=name makes that account and signs in. */
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import worker from '../src/worker.js';
import { environment, invite } from './local.mjs';

/** easy: for trying things by hand (npm run dev). Accounts have no password, and the sign-in cookie works without https, which Safari
 *  otherwise refuses. The tests leave it off, so that they see the cookie as the real site sets it. */
export async function serve(port, { easy = false } = {}) {
  const requests = [], env = environment(), KEY = easy ? undefined : 'a'.repeat(64), REAL = '__Host-session=', PLAIN = 'session=';
  const plain = cookie => (easy && cookie ? cookie.replace(REAL, PLAIN).replace(/; Secure/i, '') : cookie);
  const headersOf = req => { const h = new Headers(Object.entries(req.headers)); if (easy && h.has('Cookie')) h.set('Cookie', h.get('Cookie').replace(/(^|; )session=/, `$1${REAL}`)); return h; };
  const server = createServer(async (req, res) => {
    if (server.cut) return req.socket.destroy(); // as if there were no connection
    const url = new URL(req.url, `http://${req.headers.host}`);
    const send = async (r, extra = {}) => { const headers = { ...Object.fromEntries(r.headers), ...extra }; if (headers['set-cookie']) headers['set-cookie'] = plain(headers['set-cookie']); res.writeHead(r.status, headers); res.end(Buffer.from(await r.arrayBuffer())); };
    if (url.pathname === '/dev/sign-in') {
      const post = (path, data) => worker.fetch(new Request(url.origin + path, { method: 'POST', headers: { Origin: url.origin }, body: JSON.stringify(data) }), env);
      const username = url.searchParams.get('user');
      await post('/api/join', { username, key: KEY, code: await invite(env) });
      const r = await post('/api/session', { username, key: KEY });
      res.writeHead(302, { Location: '/', 'Set-Cookie': plain(r.headers.get('Set-Cookie')) });
      return res.end();
    }
    requests.push(`${req.method} ${url.pathname}`);
    // As migration 0014 does on the real site, where fra already exists when it runs.
    await env.DB.prepare("UPDATE users SET keeper = 1 WHERE username = 'fra' AND hash <> '' AND keeper = 0").run();
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = headersOf(req);
    headers.set('CF-Connecting-IP', '127.0.0.1');
    await send(await worker.fetch(new Request(url, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), env));
  });
  server.on('upgrade', async (req, socket) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    requests.push(`LIVE ${url.pathname}`);
    const { webSocket: client, status } = await worker.fetch(new Request(url, { headers: headersOf(req) }), env);
    if (!client) return socket.end(`HTTP/1.1 ${status} Refused\r\nContent-Length: 0\r\n\r\n`);
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')}\r\n\r\n`);
    const send = text => {
      const data = Buffer.from(text), head = data.length < 126 ? Buffer.from([0x81, data.length]) : data.length < 65_536 ? Buffer.from([0x81, 126, data.length >> 8, data.length & 255]) : Buffer.alloc(10);
      if (head.length === 10) { head[0] = 0x81; head[1] = 127; head.writeBigUInt64BE(BigInt(data.length), 2); }
      socket.write(Buffer.concat([head, data]));
    };
    client.take(send);
    let buffer = Buffer.alloc(0);
    socket.on('data', d => { // short text messages only, which is all the page sends
      buffer = Buffer.concat([buffer, d]);
      while (buffer.length >= 6) {
        let length = buffer[1] & 127, at = 2;
        if (length === 126) { length = buffer.readUInt16BE(2); at = 4; }
        if (buffer.length < at + 4 + length) return;
        const mask = buffer.subarray(at, at + 4), text = Buffer.from(buffer.subarray(at + 4, at + 4 + length).map((b, i) => b ^ mask[i % 4])).toString(), kind = buffer[0] & 15;
        buffer = buffer.subarray(at + 4 + length);
        if (kind === 8) return socket.end(); if (kind === 1) { if (text === 'ping') send('pong'); else (client.server.owner || env.ROOM).say(client, text); }
      }
    });
    socket.on('error', () => {}); socket.on('close', () => (client.server.owner || env.ROOM).leave(client));
  });
  await new Promise(ok => server.listen(port, '127.0.0.1', ok));
  return { server, env, requests };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 8810);
  const { env } = await serve(port, { easy: true }), origin = `http://127.0.0.1:${port}`;
  // People to choose from on the sign-in page, without a password; the first is an owner of this lobby.
  for (const [i, username] of ['kiko', 'ann', 'ben'].entries()) await worker.fetch(new Request(`${origin}/api/join`, { method: 'POST', headers: { Origin: origin }, body: JSON.stringify({ username, code: await invite(env, { owner: i ? 0 : 1 }) }) }), env);
  console.log(`${origin}/ (choose kiko, ann or ben; no password)\nTo join as someone new: ${origin}/login/#invite=${await invite(env)}\n(data is lost when this stops)`);
}
