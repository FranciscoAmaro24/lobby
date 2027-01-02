/* Your carrots, the same ones for races alone, races together and everything else in the lobby. The site keeps them. A race alone
   is run on this device, perhaps without a connection, so what it took and paid waits here until the site has it.
   No browser here, so node tests it: store reads and writes one text, and send(body) gives { status, data } or throws. */
(root => {
  'use strict';
  const MOST = 50;
  /** start: { carrots, best, begged } to go by until the site has answered for the first time. user: whose they are. */
  function create({ store, send, start, user, changed = () => {} }) {
    let busy = null;
    // Read each time: another tab may have added something.
    const read = () => { let k = null; try { k = JSON.parse(store.get()); } catch { /* nothing kept */ } return { known: k?.known || null, changes: Array.isArray(k?.changes) ? k.changes : [] }; };
    const write = kept => store.set(JSON.stringify(kept));
    const purse = {
      ads: null, // { left, each }, once the site has said
      cucumbers: null, // only Harry has any, and they do nothing
      now() {
        const { known, changes } = read(), base = known || start, carrots = Math.max(0, base.carrots + changes.reduce((sum, c) => sum + c.by, 0));
        return { carrots, best: Math.max(base.best, carrots), begged: base.begged + changes.filter(c => c.beg).length };
      },
      /** by more carrots, or fewer. The same id counts once, here and on the site, however often it is sent. */
      add(id, by, beg = false) {
        const kept = read();
        if (!by || kept.changes.some(c => c.id === id)) return;
        kept.changes.push({ id, by, ...(beg ? { beg } : {}) }); write(kept); purse.sync();
      },
      /** What the site says there is, not counting what still waits here. */
      learn({ carrots, best, begged, ads, cucumbers }) {
        if (cucumbers) purse.cucumbers = cucumbers;
        if (ads) purse.ads = ads;
        const kept = read(), known = { carrots, best, begged };
        if (JSON.stringify(kept.known) !== JSON.stringify(known)) write({ ...kept, known });
      },
      get waiting() { return read().changes.length; },
      /** Sends what waits, and asks how many there are. True if the site answered. One at a time. */
      sync() { return busy ||= go().finally(() => { busy = null; }); },
    };
    async function go() {
      for (;;) {
        const { known, changes } = read(), some = changes.slice(0, MOST);
        let r; try { r = await send({ user, changes: some, ...(known ? {} : { solo: start }) }); } catch { return false; }
        if (r.status !== 200 && r.status !== 400) return false; // 400: refused for good, so not sent again
        const sent = new Set(some.map(c => c.id)), kept = read();
        write({ ...kept, changes: kept.changes.filter(c => !sent.has(c.id)) });
        if (r.status === 200) purse.learn(r.data);
        changed();
        if (!read().changes.length) return r.status === 200;
      }
    }
    return purse;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { create };
  else root.Purse = { create };
})(typeof window !== 'undefined' ? window : globalThis);
