/* The live connection of a shared notebook: who else is here, and what they save. Without it the page checks now and then. */
(function () {
  'use strict';
  /** on: { live(yes), people(others), cursor(tab, at), note(note), deleted(id, by), changed() }. Returns here(note id, typing), to say where you are, and here.at([line, offset]) for your cursor. */
  function connect(on) {
    let socket = null, me = null, heard = true, retry = 2000, timer = null, mine = { note: null, typing: false, at: null }, sent = '';
    function tell() {
      const text = JSON.stringify(document.hidden ? { note: null, typing: false } : mine);
      if (!me || text === sent) return;
      sent = text;
      socket.send(text);
    }
    function open() {
      clearTimeout(timer);
      if (socket || document.hidden) return; // a hidden page tries again when it is looked at
      const s = socket = new WebSocket(`${location.protocol.replace('http', 'ws')}//${location.host}/api/room`);
      s.onmessage = ({ data }) => {
        heard = true;
        if (data === 'pong') return;
        const m = JSON.parse(data);
        if (m.you) { me = m.you; sent = ''; retry = 2000; on.live(true); tell(); }
        if (m.people && me) on.people(m.people.filter(p => p.tab !== me.tab).map(p => ({ ...p, name: p.name === me.name ? 'You, on another device,' : p.name, label: p.name === me.name ? 'You' : p.name })));
        if (m.cursor) on.cursor(m.cursor.tab, m.cursor.at);
        if (m.note) on.note(m.note);
        if (m.deleted) on.deleted(m.deleted, m.by);
        if (m.changed) on.changed();
      };
      s.onclose = () => {
        if (socket !== s) return;
        const was = me;
        socket = me = null; heard = true;
        if (was) { on.people([]); on.live(false); }
        timer = setTimeout(open, retry);
        retry = Math.min(retry * 2, 5 * 60_000);
      };
    }
    setInterval(() => {
      if (!me || document.hidden) return;
      if (!heard) { const s = socket; s.onclose(); s.close(); return; } // the network went away without a word
      heard = false;
      socket.send('ping');
    }, 45_000);
    document.addEventListener('visibilitychange', () => { tell(); if (!document.hidden) open(); });
    open();
    const here = (note, typing = false) => { mine = { note, typing, at: note === mine.note ? mine.at : null }; tell(); };
    here.at = at => { mine = { ...mine, at }; tell(); };
    return here;
  }
  window.Room = { connect };
})();
