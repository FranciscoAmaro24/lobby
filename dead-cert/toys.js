/* The things one can put down behind the stables, and how they fly, bounce, stack and burst. No screen: toys3d.js draws them.
   Each page moves everything for itself; whoever last touched a thing tells the others how it left their hands, and where it came to rest.
   A position is that of a thing's middle. Angles are turned in the order y, x, z, as three.js' 'YXZ'. */
(root => {
  'use strict';
  /** size: width, height, depth in metres. bounce: 0 to 1. heavy: how much less it minds being hit. bang: bursts when it lands hard, or on any touch (shot). */
  const KINDS = {
    cone: { size: [0.5, 0.75, 0.5], bounce: 0.45, heavy: 0.7 }, bale: { size: [1.2, 0.7, 0.75], bounce: 0.2, heavy: 1 }, crate: { size: [0.9, 0.9, 0.9], bounce: 0.25, heavy: 1 },
    bathtub: { size: [1.8, 0.75, 0.9], bounce: 0.25, heavy: 1.4 }, toilet: { size: [0.55, 0.95, 0.75], bounce: 0.3, heavy: 1.1 }, duck: { size: [1.5, 1.5, 1.5], bounce: 0.8, heavy: 0.7 },
    fridge: { size: [0.85, 1.8, 0.8], bounce: 0.2, heavy: 1.4 }, coffin: { size: [2.1, 0.6, 0.8], bounce: 0.2, heavy: 1.2 }, piano: { size: [1.6, 1.3, 0.75], bounce: 0.15, heavy: 1.7 },
    drum: { size: [0.65, 0.95, 0.65], bounce: 0.3, heavy: 1, bang: 6 }, statue: { size: [1.7, 1.9, 0.6], bounce: 0.2, heavy: 1.8 },
    shell: { size: [0.3, 0.3, 0.3], bounce: 0, heavy: 1, shot: 1 }, carrot: { size: [0.25, 0.25, 0.8], bounce: 0, heavy: 1, shot: 0.1 }, // shot: how much of gravity it feels
  };
  const GRAVITY = 13, FAST = 40, SPIN = 14, STEP = 1 / 60, HIGH = 26, LIFT = 5, AIR = 25, SHOT = 3, MOST = 14; // LIFT: of one balloon; AIR: how long balloons last; SHOT: how long a shot flies; MOST: things for each person
  const held = (v, a, b) => Math.max(a, Math.min(b, v)), QUARTER = Math.PI / 2;

  /** Half of how much room a thing takes along x, y and z, turned as it is. */
  function room({ size: [w, h, d] }, [rx, ry, rz]) {
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz), a = Math.abs;
    return [(a(cy * cz + sy * sx * sz) * w + a(sy * sx * cz - cy * sz) * h + a(sy * cx) * d) / 2, (a(cx * sz) * w + a(cx * cz) * h + a(sx) * d) / 2, (a(cy * sx * sz - sy * cz) * w + a(sy * sz + cy * sx * cz) * h + a(cy * cx) * d) / 2];
  }

  /** block(x, z, r) -> the nearest place one can be, as in course3d.js. */
  function create({ block }) {
    const all = new Map(); let owed = 0;
    const wake = (t, mine = true) => { t.still = false; t.fixed = false; if (mine) t.mine = true; };
    function put(id, kind, p, v = [0, 0, 0], a = [0, 0, 0], w = [0, 0, 0]) {
      const t = { id, kind, spec: KINDS[kind], p: [...p], v: [...v], a: [...a], w: [...w], balloons: 0, air: 0, held: false, fixed: false, still: false, mine: false, age: 0, half: null }; t.half = room(t.spec, t.a); all.set(id, t); return t;
    }
    function move(t, dt, events) {
      const { p, v, a, w, spec } = t; t.age += dt;
      if (t.fixed || t.still) return;
      if (t.balloons && (t.air -= dt) <= 0) t.balloons = 0;
      if (!t.held) { v[1] += ((spec.shot ?? 1) * -GRAVITY + t.balloons * LIFT) * dt; if (t.balloons) for (const k of [0, 1, 2]) v[k] *= 1 - 0.9 * dt; }
      for (const k of [0, 1, 2]) { v[k] = held(v[k], -FAST, FAST); p[k] += v[k] * dt; a[k] += w[k] * dt; }
      if (p[1] > HIGH) { p[1] = HIGH; v[1] = Math.min(0, v[1]); }
      const half = t.half = room(spec, a), speed = Math.hypot(...v); let hit = 0;
      const wide = Math.min(half[0], half[2]), free = block(p[0], p[2], wide), ox = free.x - p[0], oz = free.z - p[2], out = Math.hypot(ox, oz);
      if (out > 1e-6) { const nx = ox / out, nz = oz / out, into = v[0] * nx + v[2] * nz; p[0] = free.x; p[2] = free.z; if (into < 0) { hit = Math.max(hit, -into); v[0] -= (1 + spec.bounce) * into * nx; v[2] -= (1 + spec.bounce) * into * nz; } }
      if (p[1] < half[1]) { p[1] = half[1]; if (v[1] < 0) { hit = Math.max(hit, -v[1]); ground(t, dt); } }
      if (spec.shot !== undefined ? hit > 0 || t.age > SHOT : spec.bang && hit > spec.bang) { all.delete(t.id); events.push({ type: 'bang', toy: t }); return; }
      if (hit > 3) events.push({ type: 'knock', toy: t, hard: hit });
      if (speed < 0.35 && t.low && !t.held && !t.balloons && Math.abs(a[0] - t.flat[0]) + Math.abs(a[2] - t.flat[2]) < 0.03) { a[0] = t.flat[0]; a[2] = t.flat[2]; t.still = true; v.fill(0); w.fill(0); events.push({ type: 'rest', toy: t }); }
      t.low = false;
    }
    /** Standing on something: it bounces, slides to a stop, and falls flat onto its nearest side. */
    function ground(t, dt) {
      const { v, a, w, spec } = t; v[1] = v[1] < -1.6 ? -v[1] * spec.bounce : 0; const rub = Math.exp(-dt * 5); v[0] *= rub; v[2] *= rub; w[1] *= rub;
      if (Math.abs(v[1]) < 1.2) { t.low = true; t.flat = a.map(r => Math.round(r / QUARTER) * QUARTER); for (const k of [0, 2]) { w[k] *= Math.exp(-dt * 8); a[k] += (t.flat[k] - a[k]) * Math.min(1, dt * 9); } }
    }
    /** Two things in the same place are pushed apart, along the shortest way out. */
    function part(t, o, dt, events) {
      const over = [0, 1, 2].map(k => t.half[k] + o.half[k] - Math.abs(t.p[k] - o.p[k])); if (over.some(x => x <= 0)) return;
      const shots = [t, o].filter(x => x.spec.shot !== undefined); if (shots.length) { for (const s of shots) if (all.delete(s.id)) events.push({ type: 'bang', toy: s }); return; }
      const k = over.indexOf(Math.min(...over)), side = t.p[k] >= o.p[k] ? 1 : -1, firm = x => x.fixed || x.held, into = (t.v[k] - o.v[k]) * side;
      if (k === 1) { // one on top of the other
        const [top, under] = side > 0 ? [t, o] : [o, t]; if (firm(top) || top.still) return; top.p[1] = under.p[1] + under.half[1] + top.half[1]; if (top.v[1] < under.v[1]) { top.v[1] -= under.v[1]; ground(top, dt); top.v[1] += under.still ? 0 : under.v[1]; } return;
      }
      const a = firm(t) ? 0 : 1 / t.spec.heavy, b = firm(o) ? 0 : 1 / o.spec.heavy, sum = a + b; if (!sum) return; // what weighs less gives way more
      t.p[k] += side * over[k] * a / sum; o.p[k] -= side * over[k] * b / sum;
      if (into < -0.3) { const push = -into * 1.2 / sum; t.v[k] += side * push * a; o.v[k] -= side * push * b; for (const x of [t, o]) if (x.still) wake(x, t.mine || o.mine); }
    }
    return {
      all, put, wake,
      remove: id => all.delete(id),
      /** Moves everything on, and tells what happened: bang, knock, rest. */
      step(dt) {
        const events = []; owed = Math.min(0.1, owed + dt);
        for (; owed >= STEP; owed -= STEP) {
          for (const t of all.values()) move(t, STEP, events);
          const list = [...all.values()]; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (!(list[i].still && list[j].still) && all.has(list[i].id) && all.has(list[j].id)) part(list[i], list[j], STEP, events);
          // What stood on something that is gone falls.
          for (const t of list) if (t.still && t.p[1] > t.half[1] + 0.02 && !list.some(o => o !== t && all.has(o.id) && Math.abs(t.p[1] - t.half[1] - o.p[1] - o.half[1]) < 0.06 && Math.abs(t.p[0] - o.p[0]) < t.half[0] + o.half[0] && Math.abs(t.p[2] - o.p[2]) < t.half[2] + o.half[2])) t.still = false;
        }
        return events;
      },
      /** Sends a thing off: v is added to how it moves. */
      hit(t, v, spin = 1, mine = true) { wake(t, mine); for (const k of [0, 1, 2]) { t.v[k] += v[k] / t.spec.heavy; t.w[k] = held(t.w[k] + (Math.random() - 0.5) * 9 * spin, -SPIN, SPIN); } },
      /** Everything near p is thrown away from it. mine: whether this page is the one to tell where it ends. */
      boom(p, power, reach, mine = true) {
        for (const t of all.values()) { const d = t.p.map((c, k) => c - p[k]), far = Math.hypot(...d); if (far > reach) continue; const k = power * (1 - far / reach) / Math.max(0.3, far); this.hit(t, [d[0] * k, Math.abs(d[1]) * k + power * 0.5 * (1 - far / reach), d[2] * k], 1, mine); }
      },
      /** What stands in the way of a look: the first thing within reach, a little beside the line is near enough. */
      aim(from, way, reach, wide = 0.25) {
        let best = null, least = Infinity;
        for (const t of all.values()) {
          if (t.spec.shot !== undefined) continue; const d = t.p.map((c, k) => c - from[k]), along = d[0] * way[0] + d[1] * way[1] + d[2] * way[2], size = Math.min(...t.half) + wide + along * 0.03; if (along < 0 || along - size > reach) continue;
          const off = Math.hypot(...d.map((c, k) => c - way[k] * along)); if (off < size && along < least) { least = along; best = t; }
        }
        return best;
      },
      /** How high one stands at x, z, { top, toy }: on the ground, or on a thing that is not above one's knees. */
      under(x, z, up, r = 0.25) { let top = 0, toy = null; for (const t of all.values()) { const y = t.p[1] + t.half[1]; if (t.spec.shot === undefined && y > top && y < up + 0.4 && Math.abs(x - t.p[0]) < t.half[0] + r && Math.abs(z - t.p[2]) < t.half[2] + r) { top = y; toy = t; } } return { top, toy }; },
      floor(x, z, up) { return this.under(x, z, up).top; },
      /** Someone walks into things: the light ones roll on, and they are held up a little. Gives where they can stand. */
      shove(x, z, up, vx, vz, r = 0.35) {
        for (const t of all.values()) {
          if (t.spec.shot !== undefined || t.p[1] + t.half[1] < up + 0.4 || t.p[1] - t.half[1] > up + 1.8) continue;
          const dx = x - t.p[0], dz = z - t.p[2], ox = t.half[0] + r - Math.abs(dx), oz = t.half[2] + r - Math.abs(dz); if (ox <= 0 || oz <= 0) continue;
          if (!t.held && !t.fixed && Math.hypot(vx, vz) > 0.5) { if (t.still) wake(t); t.mine = true; const k = 0.09 / t.spec.heavy; t.v[0] += vx * k; t.v[2] += vz * k; }
          if (ox < oz) x += (dx < 0 ? -1 : 1) * ox; else z += (dz < 0 ? -1 : 1) * oz;
        }
        return { x, z };
      },
      /** A thing as it is told to the others, and one as they told it. */
      pack: t => ({ id: t.id, kind: t.kind, p: t.p, v: t.v, a: t.a, w: t.w, balloons: t.balloons, held: t.held, fixed: t.fixed, still: t.still }),
      take(m) {
        let t = all.get(m.id); const was = t && [...t.p]; if (!t || t.kind !== m.kind) t = put(m.id, m.kind, m.p);
        if (m.balloons > t.balloons) t.air = AIR; Object.assign(t, { p: [...m.p], v: [...m.v], a: [...m.a], w: [...m.w], balloons: m.balloons, held: m.held, fixed: m.fixed, still: m.still, mine: false }); t.half = room(t.spec, t.a);
        t.off = was && Math.hypot(...was.map((c, k) => c - t.p[k])) < 4 ? was.map((c, k) => c - t.p[k]) : [0, 0, 0]; return t; // off: drawn from where it was, and over to where it is
      },
      balloon(t) { wake(t); t.balloons = Math.min(6, t.balloons + 1); t.air = AIR; },
    };
  }

  // ---------- what may be told ----------
  const ID = /^[a-z0-9]{1,12}-\d{1,5}$/, two = n => Math.round(n * 100) / 100;
  const three = (v, most) => (Array.isArray(v) && v.length === 3 && v.every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= most) ? v.map(two) : null);
  /** A deed as the site passes it on, or null if it makes no sense: { toy }, { gone: id }, { boom: { p, big } }, { hit: { to, v } } or { use: true }. */
  function clean(d) {
    if (!d || typeof d !== 'object') return null;
    if (d.use === true) return { use: true };
    if (typeof d.gone === 'string') return ID.test(d.gone) ? { gone: d.gone } : null;
    if (d.boom) { const p = three(d.boom.p, 1000), { big } = d.boom; return p && (big === 1 || big === 2) ? { boom: { p, big } } : null; }
    if (d.hit) { const v = three(d.hit.v, FAST); return v && typeof d.hit.to === 'string' && d.hit.to.length <= 12 ? { hit: { to: d.hit.to, v } } : null; }
    const t = d.toy; if (!t || typeof t !== 'object' || typeof t.id !== 'string' || !ID.test(t.id) || !Object.hasOwn(KINDS, t.kind)) return null;
    const p = three(t.p, 1000), v = three(t.v, FAST), a = three(t.a, 1e4), w = three(t.w, SPIN * 2); if (!p || !v || !a || !w) return null;
    return { toy: { id: t.id, kind: t.kind, p, v, a, w, balloons: Number.isInteger(t.balloons) && t.balloons >= 0 && t.balloons <= 6 ? t.balloons : 0, held: t.held === true, fixed: t.fixed === true, still: t.still === true } };
  }
  const api = { KINDS, MOST, create, clean, room };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Toys = api;
})(typeof window !== 'undefined' ? window : globalThis);
