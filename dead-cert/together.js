/* Dead Cert together: the connection to the shared racecourse (the site's track.js), and what it last said.
   Together.connect(on) -> { card, players, closes, you, cheers, behind(own), send(data) }. on(what, message) is called after each change:
   walkers: who else is in the 3D place, by tab, and session changes with every new connection, which knows nothing of where you are.
   'card' (a new card, or the first), 'players', 'off' (a race has started), 'cheer', 'flower', 'over', 'lost'. */
(root => {
  const PING = 25_000;
  function connect(on) {
    let socket = null, wait = 1000, closed = false, begun = 0;
    const house = {
      you: null, card: null, players: [], closes: null, cheers: [], lost: false, walkers: new Map(), session: 0, tab: null,
      get me() { return house.players.find(p => p.id === house.you); },
      /** How long the race has been going, in seconds. */
      elapsed: () => (performance.now() - begun) / 1000,
      send: data => { if (socket?.readyState === 1) socket.send(JSON.stringify(data)); },
    };
    const started = (elapsed, cheers) => { begun = performance.now() - elapsed * 1000; house.cheers = cheers; };
    function open() {
      socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/track`);
      socket.onopen = () => { house.session++; };
      socket.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        wait = 1000; house.lost = false;
        if (m.you) house.you = m.you;
        if (m.over) begun = performance.now() - m.over.elapsed * 1000;
        if (m.players) { house.players = m.players; house.closes = m.closes === null ? null : performance.now() + m.closes; }
        if (m.over) on('over', m.over);
        if (m.card) { house.card = m.card; if (m.card.running) started(m.card.running.elapsed, m.card.running.cheers); on('card', m.card); }
        if (m.off) { house.card.running = {}; started(0, []); on('off'); }
        if (m.cheer) { house.cheers.push(m.cheer); on('cheer', m.cheer); }
        if (m.flower) on('flower');
        if (m.walkers) house.walkers = new Map(m.walkers.map(w => [w.tab, w]));
        if (m.moved) house.walkers.set(m.moved.tab, { ...house.walkers.get(m.moved.tab), ...m.moved });
        if (m.tab) house.tab = m.tab;
        if (m.did) on('did', m.did);
        if (m.left) house.walkers.delete(m.left);
        if (m.wave && house.walkers.has(m.wave)) house.walkers.get(m.wave).waved = performance.now();
        if (m.players) on('players');
      };
      socket.onclose = e => {
        if (closed || e.code === 1008) return;
        house.lost = true; house.walkers.clear(); on('lost'); setTimeout(open, wait); wait = Math.min(30_000, wait * 2);
      };
    }
    open();
    addEventListener('pagehide', () => { closed = true; socket.close(); });
    addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    setInterval(() => { if (socket.readyState === 1) socket.send('ping'); }, PING);
    return house;
  }
  root.Together = { connect };
})(window);
