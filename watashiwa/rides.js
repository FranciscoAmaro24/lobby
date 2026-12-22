/* Ways of getting about, unlocked by enemies beaten (all areas together). Each has a speed (walking is 5) and how high it jumps.
   The one in use is kept in the save as ride; one that is not open (yet, or on this device's save) means walking. */
(root => {
  const RIDES = [
    { id: 'walk', name: 'Walking', need: 0, speed: 5 },
    { id: 'drippy', name: 'Drippy shoes', need: 0, speed: 5.5 },
    { id: 'rollers', name: 'Rollers', need: 2, speed: 6.5 },
    { id: 'skate', name: 'Skateboard', need: 5, speed: 7 },
    { id: 'pogo', name: 'Pogo stick', need: 8, speed: 6.5, jump: 1.8 },
    { id: 'scooter', name: 'Mobility scooter', need: 12, speed: 6 },
    { id: 'bike', name: 'Bike', need: 17, speed: 8.5 },
    { id: 'car', name: 'Car', need: 24, speed: 10 },
  ].map(r => Object.freeze({ jump: 1.2, ...r }));
  const BY_ID = new Map(RIDES.map(r => [r.id, r]));
  const total = save => Object.values(save?.beaten || {}).reduce((n, b) => n + (Number.isInteger(b) && b > 0 ? b : 0), 0);
  const open = save => { const n = total(save); return RIDES.filter(r => r.need <= n).map(r => r.id); };
  const current = save => (open(save).includes(save?.ride) ? BY_ID.get(save.ride) : RIDES[0]);
  function next(save) {
    const n = total(save), ride = RIDES.find(r => r.need > n);
    return ride ? { ride, more: ride.need - n } : null;
  }
  const api = { RIDES, BY_ID, total, open, current, next };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rides = api;
})(typeof window !== 'undefined' ? window : globalThis);
