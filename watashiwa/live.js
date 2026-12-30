/* Watashiwa together: the connection to everyone else in the game (the site's play.js). It tells the others where you are,
   five times a second while you move, and draws them in the world; fights between players are passed to the game (app.js).
   Live.connect({ world, free(), on: { fight, ask, out, result, over } }) -> { answer(n, reading), decline(), dressed(), close() }. */
(root => {
  const EVERY = 200, STILL = 20_000, PING = 25_000, SAVED = [2000, 17_000]; // SAVED: when a changed save has reached the site, usually, and at the latest

  function connect({ world, free = () => true, on = {} }) {
    let socket = null, wait = 1000, closed = false, stopped = false, timer = 0, ping = 0, dress = [], last = '', lastAt = 0, wasFree = null;
    const send = data => { if (socket?.readyState === 1) socket.send(JSON.stringify(data)); };

    function open() {
      socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/play`);
      socket.onopen = () => { wait = 1000; last = ''; wasFree = null; };
      socket.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.here) for (const o of m.here) world.other(o.tab, o);
        if (m.moved) world.other(m.moved.tab, m.moved);
        if (m.left) world.gone(m.left.tab);
        for (const k of ['fight', 'ask', 'out', 'result', 'over']) if (m[k]) on[k]?.(m[k]);
      };
      socket.onclose = e => {
        for (const o of world.others) world.gone(o.tab); // drawn again from the room when back
        on.over?.({ winner: null, loser: null, why: 'lost' }); // a fight in the middle is over for this page
        if (closed || e.code === 1008) return; // gone for good: closed here, or the account removed
        setTimeout(open, wait); wait = Math.min(30_000, wait * 2);
      };
    }
    // Where you are: sent when it changes, and now and then when still, in case one was lost. (The site remembers it for those who arrive later.)
    function tell() {
      const now = performance.now(), isFree = !!free();
      if (isFree !== wasFree) { wasFree = isFree; send({ busy: !isFree }); }
      const pose = world.pose(), text = JSON.stringify(pose);
      if (text !== last || now - lastAt > STILL) { last = text; lastAt = now; send({ at: pose }); }
    }
    open();
    // Leaving the page says goodbye at once, rather than when the connection times out (or never, from the back-forward cache).
    addEventListener('pagehide', () => { closed = true; socket?.close(); });
    addEventListener('pageshow', e => { if (e.persisted && closed && !stopped) { closed = false; open(); } });
    timer = setInterval(tell, EVERY);
    ping = setInterval(() => { if (socket?.readyState === 1) socket.send('ping'); }, PING);
    return {
      answer: (n, reading) => send({ answer: { n, reading } }),
      /** What you wear has changed: the site reads it from your save, so it is told to look once the save has had time to get there. */
      dressed() { dress.forEach(clearTimeout); dress = SAVED.map(ms => setTimeout(() => send({ dressed: true }), ms)); },
      decline: () => send({ decline: true }),
      close() { closed = stopped = true; clearInterval(timer); clearInterval(ping); dress.forEach(clearTimeout); socket?.close(); },
    };
  }
  root.Live = { connect };
})(window);
