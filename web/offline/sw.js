/* The site without a connection. The build puts FILES (every page and file, with a hash of each) and outbox.js in front of
   this and serves it as /sw.js. A file is asked for again only when its hash changes. What the lobby says is in outbox.js. */
/* global FILES, LATER, Outbox */
const SITE = 'files', PICTURES = 'pictures', MOST_PICTURES = 300, SLOW = 4000, WAIT = 10_000;
const keyOf = path => `${path}?v=${FILES[path] || LATER[path]}`;

// ---------- what is kept between visits ----------
let open = null;
const database = () => (open ||= new Promise((ok, no) => {
  const r = indexedDB.open('lobby-offline', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kept'); r.onsuccess = () => ok(r.result); r.onerror = () => { open = null; no(r.error); };
}));
async function kept(mode, f) {
  const t = (await database()).transaction('kept', mode), r = f(t.objectStore('kept'));
  return new Promise((ok, no) => { t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); });
}
const store = {
  get: k => kept('readonly', s => s.get(k)), set: (k, v) => kept('readwrite', s => s.put(v, k)),
  forget: p => kept('readwrite', s => s.delete(IDBKeyRange.bound(p, `${p}\uffff`))),
};
const say = async data => { for (const c of await self.clients.matchAll()) c.postMessage(data); };
const box = Outbox.create({
  store, changed: say,
  async send(method, path, body) {
    // A drink is not given up on: it may have arrived, and would count twice.
    const r = await fetch(path, { method, headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), ...(method === 'POST' ? {} : { signal: AbortSignal.timeout(WAIT) }) });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  },
});
/** Someone signs in or out: what the lobby told the one before is not for the next. Their unsent changes stay, and wait for them. */
const forget = () => Promise.all([box.forget(), caches.delete(PICTURES)]);

// ---------- keeping the site ----------
async function fill() {
  const cache = await caches.open(SITE), paths = Object.keys(FILES);
  const next = async () => {
    for (let path; (path = paths.pop());) {
      if (await cache.match(keyOf(path))) continue;
      const r = await fetch(path.endsWith('/') ? path : keyOf(path), path.endsWith('/') ? { cache: 'no-cache' } : {});
      if (!r.ok || r.redirected) throw new Error(`${path}: ${r.status}`); // tried again at the next visit; what is here already stays
      await cache.put(keyOf(path), r);
    }
  };
  await Promise.all(Array.from({ length: 6 }, next));
}
async function tidy() {
  const cache = await caches.open(SITE), now = new Set([...Object.keys(FILES), ...Object.keys(LATER)].map(p => new URL(keyOf(p), location.origin).href));
  for (const r of await cache.keys()) if (!now.has(r.url)) await cache.delete(r);
  await self.clients.claim(); await say({ ready: true });
}
self.addEventListener('install', e => e.waitUntil(fill().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(tidy()));
self.addEventListener('message', e => {
  if (e.data === 'flush') e.waitUntil(box.flush());
  if (e.data === 'state') e.waitUntil(box.state().then(s => e.source.postMessage({ ...s, ready: true })));
});

// ---------- answering ----------
const file = async path => (FILES[path] ? (await caches.open(SITE)).match(keyOf(path)) : undefined);
async function page(request, path) {
  // A slow connection is not waited for when the page is here already.
  const asked = fetch(request); asked.catch(() => {});
  const late = file(path).then(f => f && new Promise(ok => setTimeout(ok, SLOW, f)));
  try { return await Promise.race([asked, late.then(f => f || asked)]); } catch {
    return (await file(path)) || new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lobby</title><p>This page needs a connection. <a href="/">Back to the lobby</a></p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}
/** Kept from the first time it is used, and then never fetched again until it changes. */
async function later(request, path) {
  const cache = await caches.open(SITE), have = await cache.match(keyOf(path)); if (have) return have;
  const r = await fetch(request);
  if (r.ok && !r.redirected) await cache.put(keyOf(path), r.clone());
  return r;
}
async function picture(request) {
  const cache = await caches.open(PICTURES);
  try {
    const r = await fetch(request);
    if (r.ok) { await cache.put(request, r.clone()); const all = await cache.keys(); for (const old of all.slice(0, Math.max(0, all.length - MOST_PICTURES))) await cache.delete(old); } else if (r.status === 404) await cache.delete(request);
    return r;
  } catch (e) { const r = await cache.match(request); if (r) return r; throw e; }
}
async function lobby(request, path) {
  const text = request.method === 'GET' ? '' : await request.text();
  const { status, data } = await box.handle(request.method, path, text ? JSON.parse(text) : undefined);
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}
self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url), path = url.pathname, { method } = request;
  if (url.origin !== location.origin) return;
  if (path === '/api/session') { if (method !== 'GET') e.respondWith(fetch(request).then(async r => { if (r.ok) await forget(); return r; })); return; }
  if (Outbox.handles(method, path) && !url.search) return e.respondWith(lobby(request, path));
  if (method !== 'GET') return;
  if (/^\/api\/(photos|images)\/[^/]+$/.test(path)) return e.respondWith(picture(request));
  if (path.startsWith('/api/')) return;
  if (request.mode === 'navigate') return e.respondWith(page(request, path));
  if (LATER[path]) return e.respondWith(later(request, path));
  if (!FILES[path]) return;
  if (url.searchParams.get('v') === FILES[path]) return e.respondWith(file(path).then(f => f || fetch(request)));
  e.respondWith(fetch(request).catch(async err => { const f = await file(path); if (f) return f; throw err; }));
});
