/* On every page but the sign-in: keeps the site on this device (sw.js), and says when there is no connection. */
(function () {
  'use strict';
  const worker = navigator.serviceWorker;
  if (!worker) return;
  // The practice apps have a line of their own about this (lobby.js).
  const quiet = [...document.scripts].some(s => s.dataset.keys), home = location.pathname === '/';
  const line = document.createElement('p'); line.className = 'soft offline'; line.setAttribute('role', 'status'); line.hidden = true;
  const bar = document.querySelector('.lobby-bar'), main = document.querySelector('main');
  if (bar) bar.after(line); else main?.prepend(line);
  let ready = null, offline = false;
  function show({ offline: off, waiting = 0 }) {
    offline = off;
    const changes = `${waiting} ${waiting === 1 ? 'change' : 'changes'}`;
    line.textContent = off ? `No connection. ${waiting ? `${changes} kept on this device, to be sent when there is one.` : 'You see what was here last.'}` : waiting ? `Sending ${changes}.` : '';
    line.hidden = quiet || !line.textContent;
  }
  worker.addEventListener('message', ({ data }) => {
    if (data.ready && home && !ready) { ready = document.createElement('p'); ready.className = 'soft'; ready.id = 'offline-ready'; ready.textContent = 'Kept on this device: the lobby also opens without a connection.'; main.append(ready); }
    if ('offline' in data) show(data);
  });
  const tell = text => worker.controller?.postMessage(text);
  worker.register('/sw.js').catch(() => { /* no connection, or signed out: the copy that is here goes on */ });
  worker.startMessages?.(); tell('state');
  if (home) navigator.storage?.persist?.().catch(() => {});
  window.addEventListener('online', () => tell('flush'));
  setInterval(() => { if (offline && !document.hidden) tell('flush'); }, 30_000);
})();
