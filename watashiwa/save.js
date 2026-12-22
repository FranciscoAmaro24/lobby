/* What Watashiwa remembers, kept in the account as watashiwa.v1: where you stood, how many enemies you beat in each area,
   whether sounds are on, whether the view is locked to the mouse, the ride in use (rides.js), and the things found (items,
   by count) and worn (one per slot; loot.js). Anything odd in a saved copy is dropped. Kana progress is kept by Kana's own key. */
(root => {
  const inNode = typeof module !== 'undefined' && module.exports;
  const Areas = inNode ? require('./areas.js') : root.Areas;
  const Rides = inNode ? require('./rides.js') : root.Rides;
  const Loot = inNode ? require('./loot.js') : root.Loot;
  const blank = () => ({ at: null, beaten: {}, sound: true, mouse: false, ride: 'walk', seen: ['walk'], items: {}, worn: {}, updated: 0 });
  const count = n => Number.isInteger(n) && n >= 0;
  function load(text) {
    let d; try { d = JSON.parse(text); } catch { return blank(); }
    if (!d || typeof d !== 'object' || Array.isArray(d)) return blank();
    const s = blank(), at = d.at;
    if (at && Number.isFinite(at.x) && Number.isFinite(at.z) && Areas.BY_ID.has(at.area)) s.at = { x: at.x, z: at.z, area: at.area };
    if (d.beaten && typeof d.beaten === 'object') for (const [id, n] of Object.entries(d.beaten)) if (Areas.BY_ID.has(id) && count(n) && n > 0) s.beaten[id] = n;
    if (typeof d.sound === 'boolean') s.sound = d.sound;
    if (typeof d.mouse === 'boolean') s.mouse = d.mouse;
    if (Rides.BY_ID.has(d.ride)) s.ride = d.ride;
    if (Array.isArray(d.seen)) s.seen = [...new Set(d.seen.filter(id => Rides.BY_ID.has(id)))]; // the rides looked at in the inventory
    if (d.items && typeof d.items === 'object' && !Array.isArray(d.items)) for (const id of Loot.owned(d)) s.items[id] = d.items[id];
    s.worn = Loot.wearable({ items: s.items, worn: d.worn });
    if (count(d.updated)) s.updated = d.updated;
    return s;
  }
  const api = { blank, load };
  if (inNode) module.exports = api;
  else root.WatashiwaSave = api;
})(typeof window !== 'undefined' ? window : globalThis);
