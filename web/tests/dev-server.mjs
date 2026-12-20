/** The site on this machine, with an in-memory database. /dev/sign-in?user=name makes that account and signs in. */
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import worker from '../src/worker.js';
import { environment, invite } from './local.mjs';

export async function serve(port) {
  const env = environment(), KEY = 'a'.repeat(64);
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const send = async (r, extra = {}) => { res.writeHead(r.status, { ...Object.fromEntries(r.headers), ...extra }); res.end(Buffer.from(await r.arrayBuffer())); };
    if (url.pathname === '/dev/sign-in') {
      const post = (path, data) => worker.fetch(new Request(url.origin + path, { method: 'POST', headers: { Origin: url.origin }, body: JSON.stringify(data) }), env);
      const username = url.searchParams.get('user');
      await post('/api/join', { username, key: KEY, code: await invite(env) });
      const r = await post('/api/session', { username, key: KEY });
      res.writeHead(302, { Location: '/', 'Set-Cookie': r.headers.get('Set-Cookie') });
      return res.end();
    }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = new Headers(Object.entries(req.headers));
    headers.set('CF-Connecting-IP', '127.0.0.1');
    await send(await worker.fetch(new Request(url, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), env));
  });
  await new Promise(ok => server.listen(port, '127.0.0.1', ok));
  return { server, env };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 8810);
  const { env } = await serve(port);
  console.log(`http://localhost:${port}/login/#invite=${await invite(env, { owner: 1 })}\n(data is lost when this stops)`);
}
