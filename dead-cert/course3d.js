/* The racecourse in 3D: the yard with the stables behind the start, the path along the track, and the track itself.
   It has two halves. The plan says where everything is and what a walker bumps into; it is plain numbers, so a test can walk
   it without a screen. The rest builds what the plan says. Horses, graves and jars are put in by show3d.js.
   A unit is a metre, y is up. A yaw of a thing is its rotation.y for a model that faces +x, as the horses do; only the
   visitor's yaw (start) is that of a camera: 0 looks towards -z, and positive turns left. */
(root => {
  'use strict';
  const inNode = typeof module !== 'undefined' && module.exports, TAU = Math.PI * 2;

  // ---------- the plan ----------
  const LANE = 3.2, OUT = -Math.PI / 2; // OUT: a model that faces +x turned to face +z, out of its stall and towards the track
  const BOX = 6, DECK = 1.25; // a box of the stand: its width, and how high its floor is
  const YARD = { x0: -69.5, x1: 45, z0: -59.5, z1: -10.6 }, PATH = { x0: 30, x1: 728, z0: -15.7, z1: -10.6 }, HOME = { x0: 690, x1: 728, z0: -36, z1: -10.6 };
  const STABLE = { x: -28, z: -39.5, back: -44, front: -36, stall: 4 }, SHED = { x: 14, z: -49.3, w: 8, d: 5.4 }, RING = { x: 24, z: -32, r: 8 };
  const TABLES = [[-52, -27], [-44.6, -25.4], [-56.4, -20.6]], BENCHES = [90, 190, 290, 390, 490, 590], QUEUE = [38.2, 41.6];
  const MIRROR = { x: -36, z: -22.5, turn: -0.716, wide: 1.7, high: 2.3 }; // turn: its rotation.y, for glass that faces +z; it looks at whoever comes in
  const WIZARD = { x: -9.5, z: -20.5 }; // his table is in front of him, on the side people come from
  const facing = (x, z, tx, tz) => Math.atan2(z - tz, tx - x);
  const rect = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 }), round = (x, z, r) => ({ x, z, r });

  const stalls = Array.from({ length: 6 }, (_, i) => { const x = STABLE.x + (i + 0.5) * STABLE.stall; return { x, z: -41.25, yaw: OUT, door: { x, z: -37.6 } }; });
  const walls = [
    rect(-28.3, 2.3, -44.3, -39.35), ...Array.from({ length: 8 }, (_, i) => round(Math.min(2, STABLE.x + i * 4), STABLE.front, 0.17)), // the stables with the tack room, and the posts of the porch
    rect(2.3, 6.4, -43.8, -39.6), round(-36, -42, 2.5), rect(-35.7, -31.3, -31, -28.9), round(-11, -29.6, 0.9), round(-9.3, -30.6, 0.9), rect(-18.4, -15.6, -26.6, -25.3), // hay, muck, the cart, bales, the trough
    rect(-69.5, -54.8, -38.3, -37.7), rect(-51.2, -41.7, -38.3, -37.7), rect(-42.3, -41.7, -59.5, -37.7), // round the cemetery
    rect(-27.2, -6.8, -58.2, -48.4), // carrots
    rect(10, 18, -52.2, -50.9), rect(9.9, 10.3, -52.2, -46.6), rect(17.7, 18.1, -52.2, -46.6), // the shed with the jars, open in front
    rect(28, 37.2, -54, -47), rect(37.2, 42.4, -53, -47.8), round(RING.x, RING.z, RING.r + 0.25), // the vet, his coffins, the ring
    rect(12, 17, -20.2, -16), rect(-61.3, -55.7, -33.4, -29.6), rect(36, 43.8, -29.2, -25.4), // bets, sandwiches, toilets
    ...TABLES.map(([x, z]) => rect(x - 1, x + 1, z - 0.95, z + 0.95)), ...QUEUE.map(x => rect(x + 0.95, x + 1.05, -23.6, -18.6)),
    round(-2, -27, 1.35), round(-40.6, -22.6, 0.15), round(MIRROR.x, MIRROR.z, 0.9), round(WIZARD.x - 1.9, WIZARD.z + 0.5, 0.5), round(-29.6, -14, 0.15), round(4, -14.6, 0.15), // the oak with its bench, the signpost, lamps
    ...BENCHES.map(x => rect(x - 1, x + 1, -15.7, -15)),
    rect(703, 709.4, -17.6, -17.4), rect(714.6, 721, -17.6, -17.4), rect(703, 703.2, -33, -17.4), rect(720.8, 721, -33, -17.4), rect(703, 721, -33, -32.8), rect(708.6, 715.4, -28, -25), // the winners' ring and its steps
  ];
  const seat = (kind, x, z, tx, tz) => ({ x, z, yaw: facing(x, z, tx, tz), kind }), around = a => seat('ring', RING.x + Math.cos(a) * 10, RING.z + Math.sin(a) * 10, RING.x, RING.z);
  const crowd = [
    ...TABLES.flatMap(([x, z]) => [seat('table', x - 2.2, z, x, z), seat('table', x + 2.2, z, x, z)]),
    seat('queue', 10.2, -18, 12, -18), seat('queue', 7.4, -18, 12, -18), seat('queue', 4.6, -18.2, 12, -18), seat('queue', -58.5, -27.8, -58.5, -30), seat('queue', -59.6, -24.9, -58.5, -30),
    seat('queue', 40.9, -23.2, 40.9, -28), seat('queue', 40.9, -20.4, 40.9, -28),
    seat('rail', -8, -12, -8, 0), seat('rail', 8, -12, 9, 0), seat('rail', 24, -12, 23, 0), seat('rail', 60, -12, 61, 0), seat('rail', 696, -12, 698, 0),
    seat('stall', -20, -33.6, -20, -40), seat('stall', -4.2, -33.8, -6, -40), around(2.5), around(1.1), around(-0.2), seat('yard', -26, -20.5, -20, -21), seat('yard', -22.6, -20.5, -28, -20),
    seat('wizard', WIZARD.x, WIZARD.z, WIZARD.x - 1.9, WIZARD.z + 0.5), // the last, so that the others stay who they are
  ];
  /** Up to 40 graves, the first ones nearest the arch, all looking at whoever comes in. */
  function graves(n) {
    const columns = [-56.6, -49.8, -59.3, -47.1, -62, -64.7, -67.4, -44.5]; // the way in, at x -53, stays free
    return Array.from({ length: Math.min(n, 40) }, (_, i) => { const row = Math.floor(i / 8); return { x: columns[i % 8] + ((i * 7) % 5 - 2) * 0.06, z: -42.8 - row * 3.05, yaw: OUT + ((i * 11) % 7 - 3) * 0.03 }; });
  }
  /** Up to 30 jars, on three shelves; the first ones are at eye height. */
  const jars = n => Array.from({ length: Math.min(n, 30) }, (_, i) => ({ x: SHED.x + ((i % 10) - 4.5) * 0.7, y: [1.5, 0.8, 2.2][Math.floor(i / 10)], z: -51.4 }));
  const spots = [
    { x: MIRROR.x + Math.sin(MIRROR.turn) * 1.6, z: MIRROR.z + Math.cos(MIRROR.turn) * 1.6, r: 2.6, title: 'Mirror', text: 'For straightening a hat before a race, or a face after one. The horses do not like what they see.', mirror: true },
    { x: -1, z: -37.6, r: 2.2, title: 'Tack room', text: 'Six saddles, five bridles and one very small bicycle. Nobody will say whose it is.' },
    { x: -36, z: -38.6, r: 2.6, title: 'The muck heap', text: 'Do not climb. Kevin climbed. We do not have a Kevin any more, but the roses are lovely.' },
    { x: 24, z: -22.6, r: 3, title: 'Parade ring', text: 'Horses walk in circles here, so that you can say "good legs" to a stranger. The hedge horse has never lost.' },
    { x: 34, z: -45, r: 4, title: 'The vet', text: 'Fully qualified, in a different subject. The coffins came free with the tent.' },
    { x: 10.6, z: -18, r: 2.4, title: 'Bets', text: 'Carrots only. No parsnips, no promises, no "my cousin is a jockey".' },
    { x: -58.5, z: -28, r: 2.6, title: 'Gran\'s sandwiches', text: 'Egg, or yesterday\'s egg. Half price at funerals, which is most days.' },
    { x: 39.9, z: -23.6, r: 2.6, title: 'Toilets', text: 'One for mares, one for stallions, and one that has been engaged since 1974.' },
    { x: -17, z: -46.4, r: 3.4, title: 'Carrot patch', text: 'The entire economy. Please do not pull, that is how the last crisis started.' },
    { x: -53, z: -36.4, r: 2.6, title: 'The cemetery', text: 'Quiet neighbours, good drainage. Room for a few more, says the vet.' },
    { x: 14, z: -48, r: 3, title: 'Winners, in jars', text: 'They won, and then they went everywhere. We kept what we could reach.' },
    { x: -33.5, z: -27.4, r: 2.4, title: 'Hay cart', text: 'Today\'s special is hay. Tomorrow\'s special is what is left of it.' },
    { x: -17, z: -23.8, r: 2.2, title: 'Water trough', text: 'Still or sparkling. It sparkles after Beans for Breakfast has been.' },
    { x: -2, z: -24.6, r: 2.4, title: 'The old oak', text: 'Planted in 1862 by a horse who meant to eat the acorn. Our oldest regret.' },
    { x: 700, z: -11.6, r: 3, title: 'Winning post', text: 'First past here explodes. Stand back a little, and keep your mouth shut.' },
    { x: 712, z: -23.4, r: 3.4, title: 'Winners\' ring', text: 'Nobody has ever stood on these steps in one piece. The dustpan is by the flowers.' },
  ];
  /** Where family member k of box i stands, in the stand's own space (its x is 0 at the left end, z 0 in the middle). */
  const place = (i, k) => ({ x: i * BOX + 0.95 + k * 1.37, y: DECK, z: -0.35, yaw: OUT });
  const start = { x: -42, z: -15.6, yaw: -1.03 }, laneZ = i => i * LANE;
  const plan = { MIRROR, YARD, PATH, HOME, walls, stalls, crowd, spots, start, graves, jars, laneZ, place };

  const held = (v, a, b) => (v < a ? a : v > b ? b : v);
  /** Keeps a walker of radius r on the walkable part and out of the walls. It moves them to the nearest free place, a few times over, as a corner is two walls. */
  function block(x, z, r) {
    for (let turn = 0; turn < 5; turn++) {
      let near = Infinity, bx = x, bz = z, moved = false;
      for (const a of [YARD, PATH, HOME]) { const ax = held(x, a.x0 + r, a.x1 - r), az = held(z, a.z0 + r, a.z1 - r), d = (ax - x) ** 2 + (az - z) ** 2; if (d < near) { near = d; bx = ax; bz = az; } }
      if (near > 1e-9) { x = bx; z = bz; moved = true; }
      for (const w of walls) {
        if (w.r) {
          const dx = x - w.x, dz = z - w.z, reach = w.r + r, d = dx * dx + dz * dz; if (d >= reach * reach - 1e-9) continue;
          const l = Math.sqrt(d) || 1; x = w.x + (d ? dx / l : 0) * reach; z = w.z + (d ? dz / l : 1) * reach; moved = true;
        } else {
          if (x <= w.x0 - r || x >= w.x1 + r || z <= w.z0 - r || z >= w.z1 + r) continue;
          const px = held(x, w.x0, w.x1), pz = held(z, w.z0, w.z1), dx = x - px, dz = z - pz, d = dx * dx + dz * dz;
          if (d >= r * r - 1e-9) continue;
          if (d > 1e-12) { const l = Math.sqrt(d); x = px + dx / l * r; z = pz + dz / l * r; }
          else { // right inside: out by the nearest side
            const sides = [x - w.x0, w.x1 - x, z - w.z0, w.z1 - z], least = sides.indexOf(Math.min(...sides));
            if (least === 0) x = w.x0 - r; else if (least === 1) x = w.x1 + r; else if (least === 2) z = w.z0 - r; else z = w.z1 + r;
          }
          moved = true;
        }
      }
      if (!moved) break;
    }
    return { x, z };
  }
  if (inNode) { module.exports = { plan, block }; return; }

  // ---------- making things ----------
  const T = root.THREE, K = root.Kit3D, { box, post, ball, limb, joint, solid, shade } = K, { LENGTH, FENCES } = root.Race, Words = root.Words, Horses = root.Horses;
  const SKIES = [
    { top: '#5aaee6', low: '#d8eef7', hill: '#8dbf86', hill2: '#6fa86c', cloud: '#ffffff', cloudLit: '#8f9aa6', tint: '#ffffff', hemi: ['#f4faff', '#8a9468', 1.75], sun: ['#fff0d2', 2.3, [-26, 42, 34]], lamp: 5, halo: 0.12 },
    { top: '#5a4a8c', low: '#f3a06a', hill: '#7d6a86', hill2: '#5c5a6c', cloud: '#ffd2ba', cloudLit: '#7a5a70', tint: '#fff0dc', hemi: ['#e6d2e2', '#7a6a62', 1.5], sun: ['#ffb573', 2.2, [-46, 21, 30]], lamp: 26, halo: 0.75 },
    { top: '#8c9aa6', low: '#cdd5d9', hill: '#87a08a', hill2: '#6c8871', cloud: '#eef1f3', cloudLit: '#7d868d', tint: '#e8efe8', hemi: ['#eef3f7', '#838c80', 2.1], sun: ['#f3f5f6', 0.95, [-16, 44, 26]], lamp: 13, halo: 0.4 },
  ];
  const SHOWS = 6, ROLLS = 0.5; // an ad stays for so long and takes so long to roll over, as in scene.js
  const CLOTHS = Horses.CLOTHS.map(c => c.back), WOOD = '#8a6440', DARK = '#4a3524', CREAM = '#f3ecd9', GREEN = '#16533a', RED = '#c23a33', WHITE = '#f7f5ee', IRON = '#2b2b30';
  const painted = new T.MeshLambertMaterial({ vertexColors: true }), bothSides = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const calm = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function create(scene, { sky: first = 0, shadows = false } = {}) {
    const rng = Horses.random(4711), any = (a, b) => a + (b - a) * rng(), one = list => list[Math.floor(rng() * list.length)], colour = new T.Color();
    const world = new T.Group(); scene.add(world);
    const areas = new Map(), signs = [], lamps = [], details = [], woods = [], tinted = [];
    /** The group that a place belongs to. Each becomes one mesh, so what is behind the visitor is not drawn. */
    function area(x, yard = false) { const name = yard ? `yard ${x < -31 ? 0 : x < 8 ? 1 : 2}` : `track ${Math.floor(x / 100)}`; if (!areas.has(name)) { const g = joint(world); g.userData.at = yard ? -10 : Math.floor(x / 100) * 100 + 50; areas.set(name, g); } return areas.get(name); }
    const at = (x, z, turn = 0, yard = true, y = 0) => { const g = joint(area(x, yard), [x, y, z]); g.rotation.y = turn; return g; };

    /** Many small flat pieces, each in its own shade: tiles, bricks, planks, leaves. This is what keeps walls from looking like boxes. */
    function sheet() {
      const p = [], n = [], c = [], u = new T.Vector3(), v = new T.Vector3();
      const corner = (a, normal, by) => { p.push(a[0], a[1], a[2]); n.push(normal.x, normal.y, normal.z); c.push(colour.r * by, colour.g * by, colour.b * by); };
      const s = {
        tri(a, b, d, hex, by = 1, twice = false) {
          colour.set(hex); u.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); v.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); u.cross(v).normalize();
          for (const q of [a, b, d]) corner(q, u, by); if (twice) { u.negate(); for (const q of [a, d, b]) corner(q, u, by * (twice === true ? 1 : twice)); } return s;
        },
        /** Corners against the clock, as seen from the front. twice: also the back, in that shade of it. */
        quad(a, b, d, e, hex, by = 1, twice = false) { s.tri(a, b, d, hex, by, twice); s.tri(a, d, e, hex, by, twice); return s; },
        /** A lumpy ball with soft light on it, darker underneath: leaves, bushes, clouds, muck. */
        blob(centre, radii, hex, rough = 0.16, detail = 1, low = 0.62) {
          const g = new T.IcosahedronGeometry(1, detail), q = g.attributes.position, key = rng() * 90; colour.set(hex);
          for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 + rough * Math.sin(x * 5.1 + key) * Math.cos(z * 4.7 + y * 3.9 + key); u.set(x, y, z).normalize(); corner([centre[0] + x * radii[0] * k, centre[1] + y * radii[1] * k, centre[2] + z * radii[2] * k], u, low + (1.08 - low) * (y * 0.5 + 0.5)); }
          g.dispose(); return s;
        },
        geometry() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; },
        on(parent) { const m = new T.Mesh(s.geometry(), painted); parent.add(m); return m; },
      };
      return s;
    }
    const wary = by => 1 + (rng() - 0.5) * by;
    /** A wall of upright planks from a to b [x, z]. It faces +z when b is towards +x. */
    function planks(s, a, b, y0, y1, hex, wide = 0.28, inside = 0.5) {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]), many = Math.max(1, Math.round(long / wide)), nx = -(b[1] - a[1]) / long, nz = (b[0] - a[0]) / long;
      for (let i = 0; i < many; i++) { const at0 = i / many, at1 = (i + 0.94) / many, o = rng() * 0.025, P = (k, y) => [a[0] + (b[0] - a[0]) * k + nx * o, y, a[1] + (b[1] - a[1]) * k + nz * o]; s.quad(P(at0, y0), P(at1, y0), P(at1, y1), P(at0, y1), hex, wary(0.22), inside); }
      const back = shade(hex, 0.45), P = (k, y) => [a[0] + (b[0] - a[0]) * k - nx * 0.01, y, a[1] + (b[1] - a[1]) * k - nz * 0.01]; return s.quad(P(0, y0), P(1, y0), P(1, y1), P(0, y1), back, 1, 1);
    }
    /** A brick wall from a to b: mortar, with bricks laid on it. */
    function bricks(s, a, b, y0, y1, hex = '#a9553f') {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / long, dz = (b[1] - a[1]) / long, P = (d, y, o) => [a[0] + dx * d - dz * o, y, a[1] + dz * d + dx * o];
      s.quad(P(0, y0, 0), P(long, y0, 0), P(long, y1, 0), P(0, y1, 0), shade(hex, 0.86));
      for (let y = y0 + 0.02, row = 0; y < y1 - 0.12; y += 0.2, row++) for (let d = row % 2 ? 0 : -0.27; d < long; d += 0.54) { if (rng() < 0.45) continue; const d0 = Math.max(0, d + 0.02), d1 = Math.min(long, d + 0.52); if (d1 - d0 > 0.05) s.quad(P(d0, y, 0.014), P(d1, y, 0.014), P(d1, y + 0.17, 0.014), P(d0, y + 0.17, 0.014), hex, wary(0.5)); }
      return s;
    }
    /** One slope of a roof with a ridge along x, from the eave (z0, y0) up to the ridge (z1, y1), tile by tile. */
    function tiles(s, x0, x1, z0, y0, z1, y1, hex, wide = 0.55, deep = 0.5) {
      const slope = Math.hypot(z1 - z0, y1 - y0), rows = Math.max(1, Math.round(slope / deep)), many = Math.max(1, Math.round((x1 - x0) / wide)), way = z0 > z1 ? 1 : -1, up = Math.abs(z1 - z0) / slope, out = (y1 - y0) / slope * way;
      const P = (kx, k, o) => [x0 + (x1 - x0) * kx, y0 + (y1 - y0) * k + up * o, z0 + (z1 - z0) * k + out * o];
      for (let r = 0; r < rows; r++) for (let i = 0; i < many; i++) {
        let l = (i + (r % 2 ? 0 : 0.03)) / many, q = (i + 0.95) / many; if (way < 0) [l, q] = [q, l]; const k0 = r / rows - 0.02, k1 = Math.min(1, (r + 1.1) / rows), by = wary(0.34), lift = 0.075 + rng() * 0.02;
        s.quad(P(l, k0, lift), P(q, k0, lift), P(q, k1, 0.02), P(l, k1, 0.02), hex, by); s.quad(P(l, k0, 0), P(q, k0, 0), P(q, k0, lift), P(l, k0, lift), hex, by * 0.6);
      }
      const [l, q] = way > 0 ? [0, 1] : [1, 0]; return s.quad(P(l, 0, 0), P(q, 0, 0), P(q, 1, 0), P(l, 1, 0), shade(hex, 0.55), 1, 0.8);
    }
    /** The triangle under a roof at x, looking towards way. */
    function gable(s, x, z0, z1, y0, y1, hex, way) { const a = [x, y0, z0], b = [x, y0, z1], top = [x, y1, (z0 + z1) / 2]; return way > 0 ? s.tri(b, a, top, hex, 1, 0.5) : s.tri(a, b, top, hex, 1, 0.5); }
    /** A long clipped hedge with a flower here and there. */
    function hedge(parent, x0, z0, x1, z1, high = 1.2, thick = 0.9, hex = '#3f7a3b', flowers = 0.25) {
      const long = Math.hypot(x1 - x0, z1 - z0), many = Math.max(1, Math.round(long / 1.7)), dx = (x1 - x0) / long, dz = (z1 - z0) / long, s = sheet(), ring = [];
      for (let i = 0; i <= many; i++) { const d = i / many * long, t = thick / 2 * wary(0.3), h = high * wary(0.16); ring.push([[t * 1.1, -0.2], [t * 1.12, h * 0.55], [t * 0.7, h * 0.95], [-t * 0.7, h], [-t * 1.12, h * 0.55], [-t * 1.1, -0.2]].map(([o, y]) => [x0 + dx * d - dz * o, y, z0 + dz * d + dx * o])); }
      for (let i = 0; i < many; i++) for (let k = 0; k < 5; k++) s.quad(ring[i][k], ring[i + 1][k], ring[i + 1][k + 1], ring[i][k + 1], hex, wary(0.2) * [0.85, 1.05, 1.25, 1, 0.8][k]);
      for (const end of [ring[0], ring[many]]) for (let k = 1; k < 5; k++) s.tri(end[0], end[k], end[k + 1], hex, 0.8, true);
      for (let i = 0; i < many; i++) if (rng() < flowers) for (let q = 0; q < 3; q++) { const d = (i + rng()) / many * long, side = rng() < 0.5 ? 1 : -1, o = side * thick * 0.62, y = high * any(0.45, 0.8), c = [x0 + dx * d - dz * o, y, z0 + dz * d + dx * o], tint = one(['#f3b6cf', '#fff4f7', '#f6d04d']); s.quad([c[0] - 0.09, y - 0.09, c[2]], [c[0] + 0.09, y - 0.09, c[2]], [c[0] + 0.09, y + 0.09, c[2]], [c[0] - 0.09, y + 0.09, c[2]], tint, 1, true); }
      s.on(parent);
    }
    /** A fence of posts with rails. */
    function railing(parent, x0, z0, x1, z1, { high = 1.05, step = 3, hex = WHITE, rails = [1, 0.5], thick = 0.09 } = {}) {
      const long = Math.hypot(x1 - x0, z1 - z0), many = Math.max(1, Math.round(long / step)), turn = Math.atan2(-(z1 - z0), x1 - x0);
      for (let i = 0; i <= many; i++) box(parent, [thick * 1.2, high, thick * 1.2], [x0 + (x1 - x0) * i / many, high / 2, z0 + (z1 - z0) * i / many], hex, [0, turn, 0]);
      for (const k of rails) box(parent, [long, thick, thick * 0.7], [(x0 + x1) / 2, high * k - thick * 0.6, (z0 + z1) / 2], hex, [0, turn, 0]);
    }
    /** Little flags on a string that hangs through a little. */
    function bunting(parent, a, b, sag = 0.7, step = 0.55) {
      const many = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / step), s = sheet(), P = k => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, a[2] + (b[2] - a[2]) * k];
      for (let i = 0; i < many; i++) {
        const p = P(i / many), q = P((i + 1) / many), l = [p[0] + (q[0] - p[0]) * 0.12, p[1], p[2] + (q[2] - p[2]) * 0.12], r = [p[0] + (q[0] - p[0]) * 0.88, q[1], p[2] + (q[2] - p[2]) * 0.88], swing = (rng() - 0.5) * 0.12;
        s.quad([p[0], p[1] - 0.02, p[2]], [q[0], q[1] - 0.02, q[2]], [q[0], q[1] + 0.02, q[2]], [p[0], p[1] + 0.02, p[2]], '#e8e0cc', 1, true); s.tri(l, [(l[0] + r[0]) / 2 + swing, (l[1] + r[1]) / 2 - 0.42, (l[2] + r[2]) / 2 + swing], r, [RED, '#f6f1e2', '#1f4fb4', '#f4c61e', '#16844a'][i % 5], 1, true);
      }
      s.on(parent);
    }
    const cylinder = (parent, r, high, where, hex, sides = 10) => post(parent, r, r, high, where, hex, null, sides);
    /** A lantern. It glows by itself; its soft ring of light is drawn with all the others in one go. */
    function lantern(parent, where, big = 1) {
      const g = joint(parent, where); g.scale.setScalar(big); box(g, [0.2, 0.04, 0.2], [0, -0.17, 0], IRON); box(g, [0.13, 0.24, 0.13], [0, -0.03, 0], K.glow('#ffd98a')); post(g, 0.03, 0.17, 0.12, [0, 0.16, 0], IRON, null, 4);
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(g, [0.02, 0.27, 0.02], [x * 0.08, -0.02, z * 0.08], IRON); lamps.push(g);
    }
    function lampPost(parent, x, z) { cylinder(parent, 0.06, 3, [x, 1.5, z], '#23382f', 7); post(parent, 0.09, 0.16, 0.4, [x, 0.2, z], '#23382f', null, 7); box(parent, [0.7, 0.05, 0.05], [x, 2.9, z], '#23382f'); for (const s of [-1, 1]) lantern(parent, [x + s * 0.32, 2.65, z], 1.15); }
    const bucket = (parent, x, z, hex, y = 0) => { post(parent, 0.17, 0.13, 0.28, [x, y + 0.14, z], hex, null, 9); cylinder(parent, 0.145, 0.02, [x, y + 0.275, z], '#5d8fa8', 9); };
    function tub(parent, x, z, y = 0) { post(parent, 0.34, 0.27, 0.42, [x, y + 0.21, z], '#7b5233', null, 9); cylinder(parent, 0.35, 0.05, [x, y + 0.3, z], IRON, 9); const s = sheet(); s.blob([x, y + 0.52, z], [0.36, 0.22, 0.36], '#4c8a40'); for (let i = 0; i < 9; i++) { const a = rng() * TAU, d = rng() * 0.3; s.blob([x + Math.cos(a) * d, y + 0.77 - d * d * 1.5, z + Math.sin(a) * d], [0.09, 0.07, 0.09], one(['#e2495b', '#f6d04d', '#fff7ef', '#d87bc0']), 0, 0, 0.9); } s.on(parent); }
    /** Straw lying about, or sticking out of something. */
    function straw(parent, x0, x1, z0, z1, many, y = 0.03, hex = '#dcb95a', up = 0.05) { const s = sheet(); for (let i = 0; i < many; i++) { const x = any(x0, x1), z = any(z0, z1), a = rng() * TAU, l = any(0.14, 0.32), dx = Math.cos(a) * l, dz = Math.sin(a) * l, h = y + rng() * up; s.quad([x, h, z], [x - dz * 0.1, h, z + dx * 0.1], [x + dx - dz * 0.1, h + rng() * up, z + dz + dx * 0.1], [x + dx, h, z + dz], hex, wary(0.4), up > 0.2); } s.on(parent); }
    function bale(parent, x, y, z, turn = 0, tilt = 0) {
      const g = joint(parent, [x, y, z]); g.rotation.set(0, turn, tilt); box(g, [1.15, 0.5, 0.58], [0, 0.25, 0], one(['#d9b75c', '#cfab50', '#e0c26c'])); for (const s of [-0.3, 0.3]) box(g, [0.035, 0.52, 0.6], [s, 0.25, 0], '#a3512e');
      const s = sheet(); for (let i = 0; i < 22; i++) { const px = any(-0.57, 0.57), front = rng() < 0.6, py = front ? any(0.03, 0.48) : 0.51, pz = front ? 0.3 : any(-0.28, 0.28), l = any(0.1, 0.26); s.quad([px, py, pz], [px + l, py + (front ? 0.03 : 0), pz], [px + l, py + 0.035, pz], [px, py + 0.025, pz - (front ? 0 : 0.03)], '#f0d98f', wary(0.5), true); } s.on(g);
    }

    // ---------- words on boards ----------
    /** Puts words on a board. All boards share one picture, made at the end, so thirty signs cost no more than one. turn: as rotation.y, 0 looks towards +z. */
    function sign(parent, text, where, { high = 0.4, wide = 0, back = CREAM, ink = '#2b2118', turn = 0, tilt = 0, small = '', font = 'Georgia, serif', board = 0.05, twice = false, edge = true } = {}) {
      const g = joint(parent, where); g.rotation.set(tilt, turn, 0); signs.push({ g, text, small, high, wide, back, ink, font, twice, edge, board }); const length = wide || measure(text, small, font) * high; signs[signs.length - 1].wide = length;
      if (board) box(g, [length + 0.06, high + 0.06, board], [0, 0, 0], shade(back.length > 4 ? back : CREAM, 0.6)); return g;
    }
    const pen = document.createElement('canvas').getContext('2d');
    /** How many times wider than high the words need. */
    function measure(text, small, font) { pen.font = `800 40px ${font}`; let w = pen.measureText(text).width; if (small) { pen.font = `700 19px ${font}`; w = Math.max(w * 0.78, pen.measureText(small).width); } return (w + 34) / 64; }
    function finishSigns() {
      const W = 2048, H = 64, cells = new Map(); let x = 0, row = 0;
      for (const s of signs) { const key = [s.text, s.small, s.back, s.ink, s.font, s.edge].join('|'); if (!cells.has(key)) { const w = Math.min(W, Math.ceil(s.wide / s.high * H)); if (x + w > W) { x = 0; row++; } cells.set(key, { ...s, x, y: row * (H + 2), w }); x += w + 2; } s.cell = cells.get(key); }
      const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = (row + 1) * (H + 2);
      for (const { x: l, y, w, text, small, back, ink, font, edge } of cells.values()) {
        g.fillStyle = back; g.fillRect(l, y, w, H); if (edge) { g.strokeStyle = ink; g.globalAlpha = 0.55; g.lineWidth = 2; g.strokeRect(l + 4, y + 4, w - 8, H - 8); g.globalAlpha = 1; }
        g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${small ? 31 : 40}px ${font}`; g.fillText(text, l + w / 2, y + (small ? 24 : 34), w - 24); if (small) { g.font = `700 19px ${font}`; g.fillText(small, l + w / 2, y + 48, w - 24); }
      }
      const map = picture(c), material = new T.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.25 }), byArea = new Map(), v = new T.Vector3();
      for (const s of signs) {
        s.g.updateWorldMatrix(true, false); let home = s.g; while (home.parent !== world) home = home.parent; if (!byArea.has(home)) byArea.set(home, { p: [], uv: [], n: [] }); const out = byArea.get(home), { cell } = s, e = s.g.matrixWorld.elements;
        for (const side of s.twice ? [1, -1] : [1]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(i * s.wide / 2 * side, j * s.high / 2, (s.board / 2 + 0.006) * side).applyMatrix4(s.g.matrixWorld); out.p.push(v.x, v.y, v.z); out.n.push(e[8] * side, e[9] * side, e[10] * side); out.uv.push((cell.x + (i > 0 ? cell.w : 0)) / W, 1 - (cell.y + (j > 0 ? 0 : H)) / c.height); }
      }
      for (const [home, { p, uv, n }] of byArea) flat(home, p, uv, n, material);
    }
    function picture(canvas, { repeat = false, own = true } = {}) { const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping; map.userData.own = own; return map; }
    function flat(parent, p, uv, n, material) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); const m = new T.Mesh(g, material); m.receiveShadow = true; parent.add(m); return m; }
    function paint(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
    /** A piece of ground with a picture; across and along say how many times it is repeated. */
    function ground(x0, x1, z0, z1, y, map, [u0, u1, v0, v1] = [0, 1, 0, 1]) { const material = new T.MeshLambertMaterial({ map }); tinted.push(material); return flat(world, [x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], [u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1], Array(6).fill([0, 1, 0]).flat(), material); }

    // ---------- the ground ----------
    const GRASS = '#6ea653', EARTH = '#b99566';
    const dots = (c, w, h, many, hexes, a, b, alpha = 0.5) => { c.globalAlpha = alpha; for (let i = 0; i < many; i++) { c.fillStyle = one(hexes); const s = any(a, b); c.fillRect(rng() * w, rng() * h, s, s); } c.globalAlpha = 1; };
    function grass(c, w, h, k) { c.fillStyle = GRASS; c.fillRect(0, 0, w, h); for (let i = 0; i < k * 60; i++) { c.globalAlpha = 0.09; c.fillStyle = one(['#8abf60', '#4f8a44', '#a3c566', '#5d9a4a']); c.beginPath(); c.ellipse(rng() * w, rng() * h, any(10, 46), any(8, 30), rng() * 3, 0, TAU); c.fill(); } dots(c, w, h, k * 900, ['#8fc466', '#548f43', '#a9cf73', '#477f3b'], 1, 3, 0.45); }
    /** Worn earth along a line, soft at the edges. */
    function worn(c, points, wide, hex = EARTH) { c.strokeStyle = hex; c.lineCap = c.lineJoin = 'round'; for (const [k, a] of [[1.35, 0.16], [1.18, 0.25], [1, 0.5], [0.8, 0.7]]) { c.globalAlpha = a; c.lineWidth = wide * k; c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); } c.globalAlpha = 1; }
    let green = () => true; // is there grass at x, z of the yard?
    function layGround() {
      const land = picture(paint(512, 512, (c, w, h) => grass(c, w, h, 5)), { repeat: true }); ground(-700, 1450, -560, 580, -0.2, land, [0, 2150 / 24, 0, 1140 / 24]);
      // The turf is mown in stripes, with a line between the lanes.
      const turf = picture(paint(512, 512, (c, w, h) => { for (let i = 0; i < 2; i++) { c.fillStyle = i ? '#529647' : '#61ab53'; c.fillRect(i * w / 2, 0, w / 2, h); } dots(c, w, h, 5200, ['#7cc266', '#46853c', '#8ccb70'], 1, 3, 0.35); c.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 5; i++) c.fillRect(0, (LANE * (i + 0.5) + 2) / 24 * h - 1.5, w, 3); c.fillStyle = GRASS; c.fillRect(0, h * 20.4 / 24, w, h); }), { repeat: true });
      ground(-60, 760, -2, 22, 0, turf, [-3, 38, 0, 1]);
      // Beside the track, from the lit boards back to the hedge: grass, the ballast under the rails of the stand, grass, and the path.
      const strip = picture(paint(512, 512, (c, w, h) => {
        grass(c, w, h, 5); const Y = z => (z + 17) / 15 * h; for (const [a, b, hex, k] of [[-9.6, -4.4, '#9a9084', 2600], [-15.4, -11, EARTH, 0]]) { for (let i = 0; i < 5; i++) { c.globalAlpha = 0.32; c.fillStyle = hex; const e = (2 - i) * 0.13; c.fillRect(0, Y(a - e), w, Y(b + e) - Y(a - e)); } c.globalAlpha = 1; if (k) for (let i = 0; i < k; i++) { c.fillStyle = one(['#b5aa9b', '#7f766b', '#8f857a', '#c4baac']); c.fillRect(rng() * w, Y(any(a, b)), any(2, 6), any(2, 5)); } }
        for (let i = 0; i < 1500; i++) { c.globalAlpha = 0.4; c.fillStyle = one(['#d2b185', '#a07e53', '#c6a475']); c.fillRect(rng() * w, Y(any(-15.4, -11)), any(1, 4), any(1, 3)); } c.globalAlpha = 1;
      }), { repeat: true });
      ground(45.9, 760, -17, -2, 0.01, strip, [45.9 / 15, 760 / 15, 0, 1]); ground(-72, 45.9, -10, -2, 0.01, strip, [-72 / 15, 45.9 / 15, 0, 8 / 15]);
      // The yard is painted as a whole, so that the earth is worn where people walk.
      const X0 = -72, X1 = 45.9, Z0 = -62, Z1 = -10, k = 15;
      const yardCanvas = paint(Math.round((X1 - X0) * k), (Z1 - Z0) * k, (c, w, h) => {
        grass(c, w, h, 26); const P = (x, z) => [(x - X0) * k, (z - Z0) * k], way = (points, wide, hex) => worn(c, points.map(([x, z]) => P(x, z)), wide * k, hex);
        way([[-49, -14.5], [-34, -18], [-8, -21], [6, -17.5], [30, -14], [46, -13.2]], 4.2); way([[-60, -13], [46, -12.6]], 2.4); way([[-30, -33.5], [4, -33.5]], 4.6); way([[-26, -20], [-22, -33]], 3.6); way([[-6, -21], [-6, -33]], 3); way([[-53, -57], [-53, -36], [-49, -31], [-46, -16]], 2.6); way([[-58.5, -27.5], [-49, -22]], 3.4);
        way([[-36, -39], [-30, -34]], 2.6); way([[-30.5, -36], [-30.5, -46.4], [6, -46.4], [9, -40], [4, -34]], 2.6); way([[8, -45], [14, -46], [33, -45], [38, -39], [36, -22], [34, -14]], 3); way([[14, -46], [14, -51]], 5); way([[40, -24], [40, -14]], 5); way([[-66, -40.8], [-44, -40.8]], 1); way([[8, -18], [11, -18]], 4);
        const [rx, ry] = P(RING.x, RING.z); for (const [r, hex, a] of [[9.6, EARTH, 0.6], [8, '#dcc391', 1], [4.4, '#d0b480', 1], [3.6, GRASS, 1]]) { c.globalAlpha = a; c.fillStyle = hex; c.beginPath(); c.arc(rx, ry, r * k, 0, TAU); c.fill(); } c.globalAlpha = 0.5; c.strokeStyle = '#b3955f'; c.lineWidth = 3; for (let i = 0; i < 90; i++) { const a = i / 90 * TAU, d = (6.2 + ((i * 7) % 9 - 4) * 0.18) * k; c.beginPath(); c.arc(rx + Math.cos(a) * d, ry + Math.sin(a) * d, 2.6, a, a + 4.4); c.stroke(); }
        const [mx, my] = P(-36, -42); for (const [r, a] of [[3.6, 0.35], [2.9, 0.6]]) { c.globalAlpha = a; c.fillStyle = '#6b4a2c'; c.beginPath(); c.arc(mx, my, r * k, 0, TAU); c.fill(); }
        c.globalAlpha = 0.5; for (let i = 0; i < 5200; i++) { const x = Math.floor(rng() * w), y = Math.floor(rng() * h); c.fillStyle = one(['#d6b78c', '#9c7a50', '#7fae58', '#c9a878']); c.fillRect(x, y, any(1, 3), any(1, 3)); }
        for (const [x, z, a, b] of [[-31, -17.5, 1.3, 0.6], [2, -36.5, 1, 0.5], [30, -20, 1.4, 0.5]]) { const [px, py] = P(x, z); c.globalAlpha = 0.6; c.fillStyle = '#8b6c48'; c.beginPath(); c.ellipse(px, py, (a + 0.25) * k, (b + 0.2) * k, 0.2, 0, TAU); c.fill(); c.globalAlpha = 0.9; c.fillStyle = '#a9c6d3'; c.beginPath(); c.ellipse(px, py, a * k, b * k, 0.2, 0, TAU); c.fill(); } c.globalAlpha = 1;
      }); ground(X0, X1, Z0, Z1, 0.02, picture(yardCanvas));
      // Small grit over it, as a picture of the whole yard is soft from close by.
      const grit = new T.MeshLambertMaterial({ map: picture(paint(256, 256, (c, w, h) => dots(c, w, h, 900, ['rgba(255,245,215,.55)', 'rgba(60,40,20,.5)', 'rgba(255,255,255,.35)', 'rgba(50,70,25,.5)'], 1, 3.2, 0.45)), { repeat: true }), transparent: true, depthWrite: false }); flat(world, [X0, 0.03, Z1, X1, 0.03, Z1, X1, 0.03, Z0, X0, 0.03, Z1, X1, 0.03, Z0, X0, 0.03, Z0], [0, 0, 39, 0, 39, 17, 0, 0, 39, 17, 0, 17], Array(6).fill([0, 1, 0]).flat(), grit);
      const seen = yardCanvas.getContext('2d').getImageData(0, 0, yardCanvas.width, yardCanvas.height); green = (x, z) => { const i = (Math.floor((z - Z0) * k) * seen.width + Math.floor((x - X0) * k)) * 4; return seen.data[i + 1] > seen.data[i] * 1.2; };
      const home = picture(paint(640, 352, (c, w, h) => { grass(c, w, h, 5); const s = w / 40, P = (x, z) => [(x - 690) * s, (z + 39) * s]; worn(c, [P(712, -17), P(712, -21)], 5 * s); c.fillStyle = '#e4d3a2'; const [l, t] = P(703.4, -32.6); c.fillRect(l, t, 17.2 * s, 14.9 * s); dots(c, w, h, 900, ['#f4e9c4', '#c7b27c', '#8fc466'], 1, 3, 0.5); c.fillStyle = '#b3202a'; const [a, b] = P(710.6, -25); c.fillRect(a, b, 2.8 * s, 8.4 * s); })); ground(690, 730, -39, -17, 0.015, home);
    }

    // ---------- the yard ----------
    function buildStables() {
      const g = at(0, 0, 0), s = sheet(), { x: x0, back, front } = STABLE, x1 = 2, wall = -39.5, brick = '#b05c44', roof = '#b8553a', inside = '#7c5a3c';
      bricks(s, [x1, back], [x0, back], 0, 3.1, brick); bricks(s, [x0, back], [x0, wall], 0, 3.3, brick); bricks(s, [x1, wall], [x1, back], 0, 3.3, brick); for (const [x, way] of [[x0, -1], [x1, 1]]) gable(s, x, front - 0.1, back, 3.2, 5.6, '#e6d8b8', way);
      // The front: brick between the doors, planks above them.
      for (let i = 0; i < 7; i++) {
        const l = x0 + i * 4, end = Math.min(x1, l + 4), mid = i < 6 ? l + 2 : -1, gap = 1.15, tack = i === 6, r = tack ? x1 : end;
        bricks(s, [l, wall], [mid - gap, wall], 0, 2.5, brick); bricks(s, [mid + gap, wall], [r, wall], 0, 2.5, brick); planks(s, [l, wall], [r, wall], 2.5, 4.3, '#7a5637', 0.3);
        for (const e of [-1, 1]) box(g, [0.14, 2.5, 0.2], [mid + e * gap, 1.25, wall], CREAM); box(g, [gap * 2 + 0.3, 0.16, 0.22], [mid, 2.52, wall], CREAM); // the frame
        const green = tack ? '#7b2f2a' : GREEN;
        if (!tack) { // the lower half is shut, the upper one hangs open against the wall
          const d = joint(g, [mid, 0, wall + 0.03]); box(d, [gap * 2 - 0.12, 1.08, 0.09], [0, 0.6, 0], green); for (const y of [0.16, 1.04]) box(d, [gap * 2 - 0.12, 0.12, 0.13], [0, y, 0], shade(green, 1.5)); limb(d, [-1, 0.2, 0.06], [1, 1, 0.06], 0.05, 0.05, shade(green, 1.5), 4); box(d, [0.3, 0.05, 0.05], [0.75, 0.95, 0.1], IRON);
          const u = joint(g, [mid - gap - 0.08, 0, wall + 0.06]); u.rotation.y = 0.14; box(u, [0.62, 1.2, 0.06], [-0.34, 1.82, 0.05], green); box(u, [0.62, 0.1, 0.09], [-0.34, 1.3, 0.05], shade(green, 1.5)); box(u, [0.62, 0.1, 0.09], [-0.34, 2.34, 0.05], shade(green, 1.5));
        } else { const u = joint(g, [mid + gap, 0, wall + 0.05]); u.rotation.y = -0.5; box(u, [1.2, 2.3, 0.07], [0.55, 1.2, 0], green); }
        // Inside: planks, straw, a net of hay and a little window with the sky in it.
        planks(s, [l + 0.1, back + 0.12], [r - 0.1, back + 0.12], 0, 3.2, inside, 0.34, 0.3); planks(s, [l + 0.08, wall - 0.1], [l + 0.08, back], 0, 3.2, inside, 0.34, 0.3); planks(s, [r - 0.08, back], [r - 0.08, wall - 0.1], 0, 3.2, inside, 0.34, 0.3); s.quad([l, 3.2, back], [r, 3.2, back], [r, 3.2, wall], [l, 3.2, wall], '#46331f');
        s.quad([l, 0.04, wall], [r, 0.04, wall], [r, 0.04, back], [l, 0.04, back], tack ? '#8c7a62' : '#b08d42');
        if (!tack) {
          straw(g, l + 0.2, r - 0.4, back + 0.2, wall - 0.1, 150, 0.06, '#e0bf62', 0.12); solid(g, new T.CylinderGeometry(0.34, 0.34, 0.06, 14), [mid + 1.1, 2.1, back + 0.16], K.glow('#cfe6ef'), [Math.PI / 2, 0, 0]); box(g, [0.68, 0.05, 0.08], [mid + 1.1, 2.1, back + 0.2], DARK); box(g, [0.05, 0.68, 0.08], [mid + 1.1, 2.1, back + 0.2], DARK);
          const n = sheet(); n.blob([mid - 1.45, 1.55, wall - 0.45], [0.27, 0.42, 0.27], '#c5a64a', 0.2); for (let q = 0; q < 14; q++) { const a = rng() * TAU, y = any(1.2, 1.9); n.tri([mid - 1.45 + Math.cos(a) * 0.24, y, wall - 0.45 + Math.sin(a) * 0.24], [mid - 1.45 + Math.cos(a) * 0.5, y - 0.12, wall - 0.45 + Math.sin(a) * 0.5], [mid - 1.45 + Math.cos(a + 0.12) * 0.24, y + 0.05, wall - 0.45 + Math.sin(a + 0.12) * 0.24], '#e2c96e', 1, true); } n.on(g); limb(g, [mid - 1.45, 1.9, wall - 0.45], [mid - 1.45, 3.2, wall - 0.3], 0.015, 0.015, '#d8cdb4', 4);
          bucket(g, mid + 1.55, wall + 0.4, ['#d3222a', '#4a78b8', '#e0a32c'][i % 3]); if (i % 2) { box(g, [0.05, 1.3, 0.05], [mid - 1.72, 0.7, wall + 0.25], WOOD, [0.16, 0, 0.1]); for (let q = -2; q < 3; q++) box(g, [0.025, 0.3, 0.025], [mid - 1.66 + q * 0.06, 0.12, wall + 0.36], IRON, [0.16, 0, 0.1]); } else tub(g, mid - 1.6, wall + 0.45);
        }
        lantern(g, [i < 6 ? l + 4 : x1 - 0.3, 2.35, wall + 0.34], 1.1); box(g, [0.04, 0.04, 0.34], [i < 6 ? l + 4 : x1 - 0.3, 2.62, wall + 0.18], IRON);
      }
      // The tack room: saddles on the back wall, bridles, and the bicycle.
      for (let q = 0; q < 3; q++) for (const y of [1, 1.8]) { const x = -2.1 + q * 1.1; box(g, [0.1, 0.08, 0.6], [x, y, back + 0.4], DARK); ball(g, [0.24, 0.12, 0.36], [x, y + 0.13, back + 0.45], one(['#7a3f1f', '#8f4e27', '#5b2f1a']), null, 9); ball(g, [0.2, 0.12, 0.08], [x, y + 0.24, back + 0.18], '#5b2f1a', null, 8); }
      for (const z of [-40.6, -41.7]) solid(g, new T.TorusGeometry(0.3, 0.035, 6, 14), [1.5, 0.34, z], IRON, [0, Math.PI / 2, 0]); limb(g, [1.5, 0.34, -40.6], [1.5, 0.75, -41.1], 0.025, 0.025, RED, 5); limb(g, [1.5, 0.34, -41.7], [1.5, 0.75, -41.1], 0.025, 0.025, RED, 5); limb(g, [1.5, 0.75, -41.1], [1.5, 0.85, -40.65], 0.025, 0.025, RED, 5);
      sign(g, 'TACK ROOM', [-1, 2.9, wall + 0.12], { high: 0.42, back: '#7b2f2a', ink: '#ffe9b8' });
      // The porch: flagstones, posts and a big roof over all of it, with a clock that is not to be trusted.
      s.quad([x0 - 0.2, 0.05, front], [x1 + 0.2, 0.05, front], [x1 + 0.2, 0.05, wall], [x0 - 0.2, 0.05, wall], '#8d8375'); for (let z = wall, row = 0; z < front - 0.1; z += 0.58, row++) for (let x = x0 - 0.2 + (row % 2) * -0.45; x < x1 + 0.1; x += 0.92) { const l = Math.max(x0 - 0.2, x + 0.03), r = Math.min(x1 + 0.2, x + 0.89); s.quad([l, 0.065, z + 0.55], [r, 0.065, z + 0.55], [r, 0.065, z + 0.03], [l, 0.065, z + 0.03], '#b3a794', wary(0.3)); }
      for (let i = 0; i < 8; i++) { const x = Math.min(x1, x0 + i * 4); box(g, [0.22, 3.1, 0.22], [x, 1.55, front], '#6b4a2e'); box(g, [0.36, 0.3, 0.36], [x, 0.15, front], '#a79c8a'); for (const e of [-1, 1]) if (x + e > x0 - 0.5 && x + e < x1 + 0.5) limb(g, [x, 2.4, front], [x + e * 0.7, 3.05, front], 0.07, 0.07, '#6b4a2e', 4); limb(g, [x, 3.05, front], [x, 4.4, wall], 0.08, 0.08, '#5b3f27', 4); }
      box(g, [x1 - x0 + 0.4, 0.2, 0.2], [(x0 + x1) / 2, 3.12, front], '#6b4a2e'); const ridge = -40.05; tiles(s, x0 - 0.5, x1 + 0.5, front + 0.55, 3.05, ridge, 5.75, roof); tiles(s, x0 - 0.5, x1 + 0.5, back - 0.5, 2.95, ridge, 5.75, roof); for (let x = x0 - 0.5; x < x1 + 0.4; x += 0.6) cylinder(g, 0.15, 0.56, [x + 0.3, 5.79, ridge], shade(roof, wary(0.3)), 6).rotation.z = Math.PI / 2;
      const c = joint(g, [-13, 5.4, ridge]); box(c, [1.9, 1.7, 1.9], [0, 0.7, 0], CREAM); box(c, [2.1, 0.14, 2.1], [0, 1.55, 0], WOOD); post(c, 0.05, 1.65, 1.3, [0, 2.25, 0], '#5d7f78', [0, Math.PI / 4, 0], 4); cylinder(c, 0.03, 1.3, [0, 3.3, 0], IRON, 5); for (const [turn, z] of [[0, 0.96], [Math.PI, -0.96]]) { const f = joint(c, [0, 0.75, z]); f.rotation.y = turn; post(f, 0.62, 0.62, 0.05, [0, 0, 0], IRON, [Math.PI / 2, 0, 0], 20); post(f, 0.55, 0.55, 0.06, [0, 0, 0.01], '#fffdf4', [Math.PI / 2, 0, 0], 20); for (let i = 0; i < 12; i++) box(f, [0.03, i % 3 ? 0.07 : 0.13, 0.02], [Math.sin(i / 12 * TAU) * 0.46, Math.cos(i / 12 * TAU) * 0.46, 0.045], IRON, [0, 0, -i / 12 * TAU]); limb(f, [0, 0, 0.06], [0.2, 0.18, 0.06], 0.03, 0.02, IRON, 4); limb(f, [0, 0, 0.06], [-0.08, 0.42, 0.06], 0.025, 0.015, IRON, 4); }
      // A horse for a weathercock.
      const v = joint(c, [0, 3.75, 0]); v.rotation.y = 0.5; ball(v, [0.42, 0.17, 0.05], [0, 0.35, 0], '#d8a93a', null, 8); limb(v, [0.3, 0.4, 0], [0.55, 0.72, 0], 0.09, 0.06, '#d8a93a', 5); ball(v, [0.16, 0.07, 0.04], [0.64, 0.72, 0], '#d8a93a', null, 6); for (const [x, d] of [[-0.3, -0.2], [-0.2, 0.1], [0.2, -0.05], [0.3, 0.25]]) limb(v, [x, 0.3, 0], [x + d, 0, 0], 0.04, 0.03, '#d8a93a', 4); limb(v, [-0.38, 0.4, 0], [-0.65, 0.25, 0], 0.05, 0.02, '#d8a93a', 4);
      s.on(g); sign(g, 'PLEASE KNOCK. THEY WERE ASLEEP.', [-13, 3.42, front + 0.62], { high: 0.42, back: '#7a5637', ink: '#ffeec9' });
    }
    /** A wooden hut with its front towards +z of g: walls, a roof with overhang. open: the front is left out. */
    function hut(g, w, d, high, rise, wall, roof, { open = false, deep = 0.45, over = 0.45 } = {}) {
      const s = sheet(), x = w / 2, z = d / 2; planks(s, [x, -z], [-x, -z], 0, high, wall); planks(s, [-x, -z], [-x, z], 0, high, wall); planks(s, [x, z], [x, -z], 0, high, wall); if (!open) planks(s, [-x, z], [x, z], 0, high, wall);
      for (const e of [-1, 1]) { gable(s, e * x, -z, z, high, high + rise, shade(wall, 0.9), e); for (const f of [-1, 1]) box(g, [0.14, high, 0.14], [e * x, high / 2, f * z], shade(wall, 0.7)); }
      const drop = rise / z * over; tiles(s, -x - over, x + over, z + over, high - drop, 0, high + rise, roof, 0.5, deep); tiles(s, -x - over, x + over, -z - over, high - drop, 0, high + rise, roof, 0.5, deep); box(g, [w + over * 2, 0.12, 0.24], [0, high + rise + 0.05, 0], shade(roof, 0.7)); s.on(g);
    }
    /** A striped awning over a counter, from the wall outwards. */
    function awning(g, w, y, z, out, hex) { const s = sheet(), n = Math.round(w / 0.45); for (let i = 0; i < n; i++) { const l = -w / 2 + i * w / n, r = l + w / n, c = i % 2 ? CREAM : hex; s.quad([l, y - 0.45, z + out], [r, y - 0.45, z + out], [r, y, z], [l, y, z], c, 1, 0.75); s.quad([l, y - 0.62, z + out], [r, y - 0.62, z + out], [r, y - 0.45, z + out], [l, y - 0.45, z + out], c, 0.95, 0.8); s.tri([l, y - 0.62, z + out], [(l + r) / 2, y - 0.75, z + out], [r, y - 0.62, z + out], c, 0.95, 0.8); } s.on(g); }
    function buildSheds() {
      // Winners in jars.
      let g = at(SHED.x, SHED.z, 0); hut(g, SHED.w, SHED.d, 3.1, 1.5, '#5f7f78', '#8a5a44', { open: true }); const s = sheet(); planks(s, [-3.9, 2.6], [3.9, 2.6], 0.02, 0.03, '#a07a52'); for (let i = 0; i < 26; i++) { const x = -3.9 + i * 0.3; s.quad([x, 0.04, 2.7], [x + 0.28, 0.04, 2.7], [x + 0.28, 0.04, -2.6], [x, 0.04, -2.6], '#a07a52', wary(0.24)); } planks(s, [-3.85, -2.62], [3.85, -2.62], 0, 3.1, '#e0b27c', 0.3); planks(s, [-3.93, 2.6], [-3.93, -2.6], 0, 3.1, '#c99a66', 0.3); planks(s, [3.93, -2.6], [3.93, 2.6], 0, 3.1, '#c99a66', 0.3); s.on(g);
      for (const y of [0.8, 1.5, 2.2]) { box(g, [7.5, 0.07, 0.62], [0, y - 0.035, -2.1], '#8f6a43'); box(g, [7.5, 0.06, 0.04], [0, y - 0.05, -1.77], '#e8d9b4'); for (const x of [-3.6, -1.2, 1.2, 3.6]) box(g, [0.08, 0.22, 0.5], [x, y - 0.17, -2.15], DARK); }
      sign(g, 'WINNERS', [0, 3.1, 3.3], { high: 0.62, back: '#2d3d5c', ink: '#ffd95a', small: 'WHAT WE COULD FIND OF THEM' }); sign(g, 'PLEASE DO NOT SHAKE', [2.75, 1.5, 2.75], { high: 0.26 }); box(g, [0.08, 1.4, 0.06], [2.75, 0.7, 2.7], WOOD); lantern(g, [-2.4, 2.75, 0.4], 1.3); lantern(g, [2.4, 2.75, 0.4], 1.3); tub(g, -4.5, 2.6); tub(g, 4.5, 2.6);
      box(g, [0.9, 0.5, 0.5], [-3.2, 0.29, -0.6], WOOD); for (let i = 0; i < 4; i++) cylinder(g, 0.1, 0.24, [-3.5 + i * 0.2, 0.66, -0.6 + (i % 2) * 0.16], '#c9e2df', 8); sign(g, 'EMPTY (OPTIMISTS)', [-3.2, 0.3, -0.31], { high: 0.17, board: 0 });
      // Bets. Its window looks west, at the queue.
      g = at(14.5, -18.1, -Math.PI / 2); hut(g, 4, 4.6, 2.9, 1.2, GREEN, '#7f3a34'); box(g, [2.6, 1.15, 0.1], [0, 1.75, 2.3], '#1a1512'); box(g, [2.9, 0.1, 0.6], [0, 1.15, 2.5], '#d9b483'); for (const x of [-1.35, 1.35]) box(g, [0.12, 1.3, 0.16], [x, 1.75, 2.36], CREAM); for (let x = -1.1; x < 1.2; x += 0.22) cylinder(g, 0.018, 1.1, [x, 1.75, 2.4], '#c9a24a', 5); awning(g, 3.6, 2.92, 2.32, 0.9, RED);
      sign(g, 'CARROTS ONLY', [0, 3.42, 2.75], { high: 0.7, back: '#ee7a1d', ink: '#fff' }); sign(g, 'NO REFUNDS, NOT EVEN FOR DEATH', [0, 0.72, 2.36], { high: 0.26, back: CREAM }); for (let i = 0; i < 5; i++) { const x = -0.5 + i * 0.16; post(g, 0.035, 0.006, 0.26, [x, 1.25, 2.6], '#ee7a1d', [Math.PI / 2, 0, 0.3 * i], 6); }
      { const o = joint(g, [2.12, 1.75, 0]); o.rotation.y = Math.PI / 2; box(o, [2.6, 1.6, 0.06], [0, 0, 0], '#22302a'); ['TODAY\'S ODDS', 'WIN: POSSIBLE', 'TOP 2: ALSO POSSIBLE', 'FUNERAL: LIKELY'].forEach((text, i) => sign(o, text, [0, 0.55 - i * 0.36, 0.04], { high: 0.28, back: '#22302a', ink: i ? '#f6f1e2' : '#ffd95a', edge: false, board: 0 })); }
      { const o = joint(g, [-2.12, 1.6, 0]); o.rotation.y = -Math.PI / 2; sign(o, 'THE HOUSE IS A SHED', [0, 0.3, 0.02], { high: 0.4, small: 'BUT IT ALWAYS WINS' }); }
      lantern(g, [-1.75, 2.2, 2.5]); lantern(g, [1.75, 2.2, 2.5]); for (const [x, z] of [[2, 2.7], [-2, 2.7]]) tub(g, x, z);
      // Gran.
      g = at(-58.5, -31.5, 0); hut(g, 5.4, 3.6, 2.8, 1.2, '#d8b4a0', '#5d7f78'); box(g, [3.8, 1.2, 0.1], [0, 1.75, 1.8], '#2b1e18'); box(g, [4.2, 0.1, 0.7], [0, 1.1, 2.05], '#e6c795'); awning(g, 4.6, 2.85, 1.84, 1.1, '#5a8fb0'); sign(g, 'GRAN\'S SANDWICHES', [0, 3.35, 2.3], { high: 0.62, back: '#fff7e4', ink: '#a3324a', small: 'FUNERALS TOO' }); sign(g, 'EGG 5 / FRESH EGG 9', [0, 0.65, 1.86], { high: 0.3, back: '#22302a', ink: '#f6f1e2' });
      for (let i = 0; i < 5; i++) { const x = -1.6 + i * 0.72; cylinder(g, 0.24, 0.03, [x, 1.17, 2.05], '#fff', 12); for (const q of [0, 1, 2]) { const w = post(g, 0.17, 0.17, 0.05, [x, 1.21 + q * 0.055, 2.05], ['#e8c78a', '#f6d04d', '#e8c78a'][q], [0, 0.4 * i, 0], 3); w.scale.z = 0.8; } } cylinder(g, 0.16, 0.36, [1.85, 1.33, 2.05], '#b9bec4', 10); cylinder(g, 0.05, 0.9, [1.7, 4.2, -0.5], '#777', 6); tub(g, -3, 1.9); lantern(g, [2.45, 2.15, 1.98]);
      { const o = joint(g, [-3.1, 0, 2.9]); for (const e of [-1, 1]) box(o, [0.8, 1.05, 0.04], [0, 0.52, e * 0.2], WOOD, [-e * 0.3, 0, 0]); sign(o, 'NOW HIRING', [0, 0.72, 0.18], { high: 0.2, wide: 0.72, tilt: -0.3, back: '#22302a', ink: '#fff', edge: false, board: 0 }); sign(o, 'MUST LIKE EGG', [0, 0.46, 0.26], { high: 0.17, wide: 0.72, tilt: -0.3, back: '#22302a', ink: '#ffd95a', edge: false, board: 0 }); }
      // Toilets, each with its own idea of who may come in.
      g = at(39.9, -27.4, 0); ['MARES', 'STALLIONS', 'ENGAGED'].forEach((text, i) => {
        const h = joint(g, [(i - 1) * 2.5, 0, 0]); hut(h, 2, 3, 2.7, 0.9, ['#b9675a', '#4f7ca0', '#87885c'][i], '#5b4a3f', { over: 0.25 }); box(h, [1.1, 2, 0.08], [0, 1.03, 1.53], CREAM); for (const y of [0.4, 1.6]) box(h, [1.1, 0.08, 0.1], [0, y, 1.55], '#cbbd9d'); ball(h, [0.05, 0.05, 0.05], [0.42, 1, 1.62], '#c9a24a', null, 6);
        post(h, 0.17, 0.17, 0.03, [0, 1.62, 1.6], '#3b2c20', [Math.PI / 2, 0, 0], 12); sign(h, text, [0, 2.32, 1.62], { high: 0.27, wide: 1.6 }); if (i === 2) sign(h, 'SINCE 1974', [0, 1.15, 1.61], { high: 0.17, back: '#d3222a', ink: '#fff' });
      });
      { for (const x of QUEUE) for (let z = -23.5, last = null; z < -18; z += 1.6) { cylinder(area(40, true), 0.045, 0.95, [x + 1, 0.48, z], '#c9a24a', 7); ball(area(40, true), [0.08, 0.08, 0.08], [x + 1, 1, z], '#c9a24a', null, 7); post(area(40, true), 0.13, 0.16, 0.05, [x + 1, 0.03, z], IRON, null, 9); if (last !== null) for (let k = 0; k < 5; k++) { const y = u => 0.88 - Math.sin(u * Math.PI) * 0.22; limb(area(40, true), [x + 1, y(k / 5), last + 1.6 * k / 5], [x + 1, y((k + 1) / 5), last + 1.6 * (k + 1) / 5], 0.035, 0.035, '#a3202a', 5); } last = z; } sign(area(40, true), 'QUEUE HERE. CROSS YOUR LEGS.', [43.4, 1.5, -18.2], { high: 0.32, twice: true }); box(area(40, true), [0.08, 1.4, 0.06], [43.4, 0.7, -18.24], WOOD); }
      // The vet: a striped tent, and rather more coffins than one would like.
      g = at(32.6, -50.5, 0); { const t = sheet(), n = 18, w = 4.4, d = 3.4, side = (a, b) => { for (let i = 0; i < n; i++) { const p = k => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], l = p(i / n), r = p((i + 1) / n), c = i % 2 ? '#f6f4ec' : '#4d9a8a', top = k => [(a[0] + (b[0] - a[0]) * k) * 0.08, 5, (a[1] + (b[1] - a[1]) * k) * 0.08]; t.quad([l[0], 0, l[1]], [r[0], 0, r[1]], [r[0], 2.5, r[1]], [l[0], 2.5, l[1]], c, 1, 0.6); t.quad([l[0] * 1.06, 2.42, l[1] * 1.06], [r[0] * 1.06, 2.42, r[1] * 1.06], top((i + 1) / n), top(i / n), c, 1, 0.6); t.tri([l[0] * 1.06, 2.42, l[1] * 1.06], [(l[0] + r[0]) * 0.53, 2.12, (l[1] + r[1]) * 0.53], [r[0] * 1.06, 2.42, r[1] * 1.06], c, 0.9, true); } };
        side([-w, d], [-1.7, d]); side([1.7, d], [w, d]); side([w, d], [w, -d]); side([w, -d], [-w, -d]); side([-w, -d], [-w, d]); for (let i = 0; i < 10; i++) { const l = -1.7 + i * 0.34, r = l + 0.34, c = i % 2 ? '#f6f4ec' : '#4d9a8a'; t.quad([l * 1.03, 2.42, d * 1.06], [r * 1.03, 2.42, d * 1.06], [r * 0.08, 5, d * 0.08], [l * 0.08, 5, d * 0.08], c, 1, 0.6); t.tri([l * 1.03, 2.42, d * 1.06], [(l + r) / 2, 2.12, d * 1.06], [r * 1.03, 2.42, d * 1.06], c, 0.9, true); } t.quad([-w, 0.04, d], [w, 0.04, d], [w, 0.04, -d], [-w, 0.04, -d], '#7d9a6a'); t.on(g); }
      cylinder(g, 0.05, 1.3, [0, 5.5, 0], WHITE, 6); box(g, [2.3, 0.1, 0.9], [0, 0.95, 0.8], '#dfe4e6'); for (const x of [-1, 1]) for (const z of [0.5, 1.1]) box(g, [0.07, 0.9, 0.07], [x, 0.45, z], '#9aa3a8'); box(g, [0.5, 0.07, 0.07], [0.3, 1.04, 0.7], '#b9bec4', [0, 0.5, 0]); for (let i = 0; i < 9; i++) post(g, 0.001, 0.035, 0.09, [0.12 + i * 0.045, 1.08, 0.8 - i * 0.025], '#dfe4e6', null, 3); cylinder(g, 0.09, 0.26, [-0.6, 1.13, 0.9], '#7ac07a', 8); cylinder(g, 0.07, 0.34, [-0.35, 1.17, 0.7], '#c96a9a', 8); lantern(g, [0, 2.4, 0.8], 1.5);
      sign(g, 'VET', [0, 2.75, 3.72], { high: 0.7, back: '#fff', ink: '#2a7a6a', small: 'WALK-INS WELCOME. WALK-OUTS RARE.' }); for (const x of [-1.8, 1.8]) box(g, [0.1, 3, 0.1], [x, 1.5, 3.66], WHITE);
      const coffin = (x, y, z, turn, hex, stand) => { const c = joint(g, [x, y, z]); c.rotation.set(stand ? Math.PI / 2 - 0.16 : 0, turn, 0, 'YXZ'); const q = sheet(), out = [[-0.28, 1.1], [-0.42, 0.45], [-0.26, -1.1], [0.26, -1.1], [0.42, 0.45], [0.28, 1.1]], P = ([a, b], h, k = 1) => [a * k, h, -b * k]; out.forEach((a, i) => { const b = out[(i + 1) % 6]; q.quad(P(b, 0), P(a, 0), P(a, 0.46), P(b, 0.46), hex, i % 2 ? 0.8 : 0.95, true); q.tri([0, 0.5, 0], P(b, 0.47), P(a, 0.47), hex, 1.12, true); }); q.on(c); box(c, [0.07, 0.03, 0.8], [0, 0.51, -0.25], '#d8b45a'); box(c, [0.36, 0.03, 0.07], [0, 0.51, -0.42], '#d8b45a'); };
      for (let i = 0; i < 9; i++) coffin(5.6 + (i % 3) * 1.15 + (rng() - 0.5) * 0.08, Math.floor(i / 3) * 0.54, -1.2, (rng() - 0.5) * 0.1, one(['#8a5a34', '#7a4c2a', '#9a6a40'])); for (let i = 0; i < 3; i++) coffin(5.5 + i * 1.1, 1.1, 1.5, 0, ['#8a5a34', '#9a6a40', '#7a4c2a'][i], true); sign(g, 'BUDGET COFFINS, SIX SIZES', [6.7, 2.55, 1.35], { high: 0.36, back: '#17171c', ink: '#ffd95a' }); for (const x of [4.9, 8.6]) box(g, [0.1, 2.7, 0.1], [x, 1.35, 1.25], DARK); sign(g, 'BUY FIVE, GET A SIXTH ANYWAY', [6.7, 0.32, 2.35], { high: 0.24 });
    }
    function buildYard() {
      let g = area(-36, true);
      // The muck heap, and its warning.
      const s = sheet(); for (const [x, y, z, r, h] of [[0, 0.3, 0, 2.3, 1.2], [0.5, 0.9, -0.2, 1.4, 1], [-0.9, 0.5, 0.6, 1.2, 0.9], [0.1, 1.6, 0, 0.7, 0.55]]) s.blob([-36 + x, y, -42 + z], [r, h, r], one(['#6b4a2c', '#5d3f25', '#77532f']), 0.22, 2); s.on(g); straw(g, -37.6, -34.4, -43.4, -40.6, 70, 1.35, '#c7a552', 0.35); limb(g, [-35.4, 1.6, -41.7], [-34.7, 3, -41.2], 0.03, 0.03, WOOD, 6); sign(g, 'DO NOT CLIMB', [-36.6, 1.25, -39.25], { high: 0.42, back: '#f4c61e', ink: '#17171c', small: 'KEVIN CLIMBED', tilt: -0.05 }); box(g, [0.09, 1.3, 0.07], [-36.6, 0.65, -39.3], WOOD); for (let i = 0; i < 4; i++) { cylinder(g, 0.012, 0.5, [-37.9 + i * 0.28, 0.25, -39.6], '#4c8a40', 4); ball(g, [0.1, 0.09, 0.1], [-37.9 + i * 0.28, 0.54, -39.6], '#e2495b', null, 6); }
      // The hay cart.
      { const c = joint(g, [-33.5, 0, -29.95]); box(c, [3.4, 0.14, 1.6], [0, 0.85, 0], '#4f7ca0'); for (const z of [-0.85, 0.85]) { for (const y of [1.05, 1.32]) box(c, [3.5, 0.14, 0.07], [0, y, z], '#5d8fb5'); for (const x of [-1, 1.05]) { solid(c, new T.TorusGeometry(0.52, 0.06, 6, 18), [x, 0.56, z * 1.12], '#d9b483'); cylinder(c, 0.1, 0.14, [x, 0.56, z * 1.12], RED, 8).rotation.x = Math.PI / 2; for (let k = 0; k < 4; k++) box(c, [1, 0.045, 0.04], [x, 0.56, z * 1.12], '#d9b483', [0, 0, k * Math.PI / 4]); } } limb(c, [1.7, 0.85, -0.4], [2.3, 0.15, -0.4], 0.05, 0.04, '#5d8fb5', 5); limb(c, [1.7, 0.85, 0.4], [2.3, 0.15, 0.4], 0.05, 0.04, '#5d8fb5', 5); const h = sheet(); h.blob([-0.1, 1.45, 0], [1.6, 0.8, 0.85], '#dcbb5d', 0.14, 2, 0.75); h.blob([0.4, 1.95, 0.1], [0.8, 0.5, 0.6], '#e6ca72', 0.14, 1, 0.8); h.on(c); straw(c, -1.6, 1.5, -0.7, 0.7, 90, 1.75, '#f0d98f', 0.4); sign(c, 'HAY NOW', [0, 1.18, 0.92], { high: 0.4, back: '#fff7e4', ink: '#a3324a' }); }
      // Tables with a cloth and lunch.
      TABLES.forEach(([x, z], i) => { const c = joint(g, [x, 0, z]); for (const e of [-1, 1]) { limb(c, [e * 0.6, 0, -0.62], [e * 0.6, 0.76, 0.3], 0.05, 0.05, WOOD, 4); limb(c, [e * 0.6, 0, 0.62], [e * 0.6, 0.76, -0.3], 0.05, 0.05, WOOD, 4); } for (let k = 0; k < 5; k++) box(c, [1.95, 0.05, 0.21], [0, 0.78, -0.46 + k * 0.23], shade('#a67c4f', wary(0.24))); for (const e of [-1, 1]) box(c, [1.95, 0.05, 0.26], [0, 0.42, e * 0.82], '#a67c4f'); const q = sheet(), hex = [RED, '#1f4fb4', '#16844a'][i]; for (let a = 0; a < 6; a++) for (let b = 0; b < 5; b++) q.quad([-0.6 + a * 0.2, 0.812, -0.5 + b * 0.2 + 0.2], [-0.4 + a * 0.2, 0.812, -0.5 + b * 0.2 + 0.2], [-0.4 + a * 0.2, 0.812, -0.5 + b * 0.2], [-0.6 + a * 0.2, 0.812, -0.5 + b * 0.2], (a + b) % 2 ? hex : '#fff'); q.on(c); cylinder(c, 0.2, 0.03, [-0.25, 0.83, 0.1], '#fff', 12); for (const [px, pz] of [[-0.3, 0.05], [-0.2, 0.15]]) post(c, 0.1, 0.1, 0.09, [px, 0.88, pz], '#e8c78a', [0, px * 9, 0], 3); cylinder(c, 0.06, 0.2, [0.35, 0.91, -0.15], ['#f2a91c', '#d3222a', '#7ac07a'][i], 8); cylinder(c, 0.045, 0.14, [0.15, 0.88, 0.28], '#cfe6ef', 8); });
      // Which way?
      { const c = joint(area(-40, true), [-40.6, 0, -22.6]); cylinder(c, 0.07, 3.5, [0, 1.75, 0], '#e8e0cc', 8); ball(c, [0.13, 0.13, 0.13], [0, 3.55, 0], RED, null, 8); [['STABLES', -0.55, GREEN, '#fff'], ['CEMETERY (NO HURRY)', -2.6, '#3a3a44', '#fff'], ['FINISH 740 M', 0.12, RED, '#fff'], ['SANDWICHES', 2.75, '#fff7e4', '#a3324a'], ['WINNERS, IN JARS', -0.35, '#2d3d5c', '#ffd95a']].forEach(([text, a, back, ink], i) => { const t = joint(c, [0, 2.75 - i * 0.36, 0]); t.rotation.y = -a; const l = measure(text, '', 'Georgia, serif') * 0.28; sign(t, text, [l / 2 + 0.05, 0, 0.09], { high: 0.28, back, ink, twice: true }); }); }
      g = area(-10, true);
      // The oak with a bench round it.
      { const c = joint(g, [-2, 0, -27]), t = sheet(); post(c, 0.34, 0.6, 3.4, [0, 1.7, 0], '#6d5138', null, 9); for (const [a, l] of [[0.4, 1.7], [2.4, 1.6], [4.4, 1.8]]) limb(c, [0, 2.8, 0], [Math.cos(a) * l, 4.6, Math.sin(a) * l], 0.24, 0.12, '#6d5138', 6); for (const [x, y, z, r] of [[0, 6.3, 0, 2.4], [1.9, 5.2, 0.6, 1.7], [-1.8, 5.3, 0.9, 1.8], [-0.3, 5.1, -1.9, 1.8], [0.7, 5.4, 1.9, 1.5], [0.4, 7.6, -0.3, 1.5]]) t.blob([x, y, z], [r, r * 0.8, r], one(['#4d8a3c', '#5a9a45', '#427a36']), 0.17, 2, 0.5); t.on(c);
        for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; box(c, [0.42, 0.06, 0.98], [Math.cos(a) * 1.12, 0.46, Math.sin(a) * 1.12], '#a67c4f', [0, -a, 0]); box(c, [0.08, 0.44, 0.08], [Math.cos(a) * 1.16, 0.22, Math.sin(a) * 1.16], DARK); } sign(c, 'LEAN ON ME. I AM A TREE.', [0, 1.7, 0.62], { high: 0.24 }); }
      { // The wizard's table, with his ball, and a rug with a moon on it.
        const c = joint(g, [WIZARD.x - 1.9, 0, WIZARD.z + 0.5]); cylinder(c, 0.42, 0.06, [0, 0.86, 0], '#33308c', 14); post(c, 0.4, 0.46, 0.5, [0, 0.6, 0], '#3d3aa6', null, 14); cylinder(c, 0.05, 0.4, [0, 0.2, 0], '#5a4632', 6);
        cylinder(c, 0.11, 0.07, [0, 0.92, 0], '#c9a23a', 10); ball(c, [0.17, 0.17, 0.17], [0, 1.1, 0], K.glow('#b9a7ff'), null, 12);
        cylinder(c, 1.9, 0.02, [1.7, 0.012, -0.45], '#4a2f7d', 22); cylinder(c, 0.62, 0.02, [1.9, 0.018, -0.95], '#f4c61e', 16); cylinder(c, 0.56, 0.02, [2.12, 0.024, -0.86], '#4a2f7d', 16);
      }
      // The trough and the pump.
      { const c = joint(g, [-17, 0, -25.95]); for (const [size, where] of [[[2.6, 0.6, 0.12], [0, 0.3, 0.5]], [[2.6, 0.6, 0.12], [0, 0.3, -0.5]], [[0.12, 0.6, 1.1], [1.25, 0.3, 0]], [[0.12, 0.6, 1.1], [-1.25, 0.3, 0]]]) box(c, size, where, '#a39a8c'); box(c, [2.4, 0.04, 0.9], [0, 0.48, 0], '#6fa9c2'); cylinder(c, 0.1, 1.5, [-0.6, 0.75, -0.62], '#2f5d50', 8); ball(c, [0.14, 0.1, 0.14], [-0.6, 1.52, -0.62], '#2f5d50', null, 8); limb(c, [-0.6, 1.2, -0.62], [-0.6, 1.1, -0.15], 0.05, 0.05, '#2f5d50', 6); limb(c, [-0.6, 1.45, -0.7], [-0.6, 0.85, -1.05], 0.025, 0.025, '#2f5d50', 5); ball(c, [0.14, 0.09, 0.1], [0.5, 0.52, 0.1], '#f4c61e', null, 8); ball(c, [0.08, 0.08, 0.07], [0.61, 0.63, 0.1], '#f4c61e', null, 7); post(c, 0.005, 0.035, 0.08, [0.71, 0.62, 0.1], '#ee7a1d', [0, 0, -Math.PI / 2], 5); bucket(c, 1.0, 0.95, '#b9bec4'); }
      for (const [x, z, a] of [[-11, -29.6, 0.3], [-9.3, -30.6, 1.2]]) { const c = joint(g, [x, 0.85, z]); c.rotation.set(Math.PI / 2, 0, a); cylinder(c, 0.85, 1.2, [0, 0, 0], '#d2ae54', 26); for (const y of [-0.61, 0.61]) for (const r of [0.66, 0.44, 0.22]) { cylinder(c, r, 0.02, [0, y + Math.sign(y) * (0.7 - r) * 0.03, 0], r === 0.44 ? '#b8933f' : '#e3c674', 22); } for (const y of [-0.35, 0, 0.35]) cylinder(c, 0.86, 0.04, [0, y, 0], '#f0e6c8', 26); }
      for (const [x, y, z, a] of [[3.2, 0, -40.2, 0], [4.5, 0, -40.2, 0.05], [5.7, 0, -40.3, -0.04], [3.8, 0.5, -40.2, 0.03], [5, 0.5, -40.25, -0.03], [4.4, 1, -40.2, 0.08], [3.2, 0, -41, 0], [4.5, 0, -41, 0], [5.7, 0, -41, 0.06], [3.3, 0.5, -41, 0.05], [4.6, 0.5, -41, 0], [5.6, 0.5, -41, -0.07], [3.9, 1, -41, 0], [5.1, 1, -41, 0.05], [4.5, 1.5, -41, 0.1], [3.4, 0, -41.9, 0], [4.7, 0, -41.9, 0], [4, 0.5, -41.9, 0], [5.3, 0.5, -41.9, 0], [4.6, 1, -41.9, 0], [4, 0, -42.8, 0], [5.3, 0, -42.8, 0]]) bale(g, x, y, z, a);
      sign(g, 'NOT A SOFA', [4.45, 0.75, -39.6], { high: 0.28, back: '#fff7e4', ink: '#a3324a' }); straw(g, 2.6, 6.6, -39.7, -38.6, 40);
      // Carrots, with someone to watch over them.
      { const c = joint(g, [-17, 0, -53.3]), t = sheet(); for (let r = 0; r < 7; r++) { const z = -4 + r * 1.32; for (let k = 0; k < 14; k++) { const x = -9.6 + k * 1.38; t.quad([x, 0.03, z + 0.45], [x + 1.4, 0.03, z + 0.45], [x + 1.4, 0.26, z + 0.08], [x, 0.26, z + 0.08], '#6d4a2d', wary(0.24)); t.quad([x, 0.26, z + 0.08], [x + 1.4, 0.26, z + 0.08], [x + 1.4, 0.26, z - 0.08], [x, 0.26, z - 0.08], '#7d5735', wary(0.2)); t.quad([x + 1.4, 0.03, z - 0.45], [x, 0.03, z - 0.45], [x, 0.26, z - 0.08], [x + 1.4, 0.26, z - 0.08], '#5d3f25', wary(0.2)); }
          for (let x = -9.2; x < 9.4; x += 0.46) { const px = x + any(-0.08, 0.08), up = any(0.3, 0.5); for (let q = 0; q < 4; q++) { const a = q / 4 * TAU + rng(), dx = Math.cos(a), dz = Math.sin(a); t.tri([px - dz * 0.05, 0.28, z + dx * 0.05], [px + dz * 0.05, 0.28, z - dx * 0.05], [px + dx * 0.2, 0.28 + up, z + dz * 0.2], '#5fa844', wary(0.4), true); } if (rng() < 0.5) post(c, 0.055, 0.045, 0.1, [px, 0.29, z], '#ee7a1d', null, 6); } } t.on(c);
        for (const [a, b] of [[[-10.1, -4.8], [10.1, -4.8]], [[-10.1, 4.8], [10.1, 4.8]], [[-10.1, -4.8], [-10.1, 4.8]], [[10.1, -4.8], [10.1, 4.8]]]) { const f = sheet(), long = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / long, dz = (b[1] - a[1]) / long; for (let d = 0; d < long; d += 0.3) { const P = (o, y) => [a[0] + dx * (d + o), y, a[1] + dz * (d + o)]; f.quad(P(0, 0), P(0.15, 0), P(0.15, 0.68), P(0, 0.68), WHITE, wary(0.1), 0.95); f.tri(P(0, 0.68), P(0.15, 0.68), P(0.075, 0.8), WHITE, 1, 0.95); } f.on(c); box(c, [dx ? long : 0.05, 0.07, dz ? long : 0.05], [(a[0] + b[0]) / 2, 0.5, (a[1] + b[1]) / 2], '#e6e2d4'); }
        const f = joint(c, [3.2, 0, -0.6]); limb(f, [0, 0, 0], [0, 2, 0], 0.05, 0.05, WOOD, 5); limb(f, [-0.85, 1.42, 0], [0.85, 1.5, 0], 0.045, 0.045, WOOD, 5); post(f, 0.24, 0.42, 0.9, [0, 1.15, 0], '#4a5a7a', null, 8); for (const e of [-1, 1]) limb(f, [e * 0.2, 1.45, 0], [e * 0.72, 1.46, 0], 0.13, 0.11, '#4a5a7a', 7); ball(f, [0.24, 0.27, 0.24], [0, 1.95, 0], '#e2c37c', null, 9); post(f, 0.02, 0.05, 0.24, [0, 1.95, 0.3], '#ee7a1d', [Math.PI / 2, 0, 0], 6); for (const e of [-1, 1]) ball(f, [0.03, 0.04, 0.02], [e * 0.09, 2.03, 0.225], '#17171c', null, 5); cylinder(f, 0.36, 0.03, [0, 2.17, 0], '#17171c', 12); ball(f, [0.23, 0.2, 0.23], [0, 2.2, 0], '#17171c', null, 9);
        sign(c, 'CARROT BANK', [-3, 1.3, 4.95], { high: 0.42, back: '#ee7a1d', ink: '#fff', small: 'NO WITHDRAWALS', twice: true }); box(c, [0.09, 1.3, 0.07], [-3, 0.65, 4.9], WOOD); }
      // The parade ring, with a horse cut out of a hedge.
      g = area(24, true); { const c = joint(g, [RING.x, 0, RING.z]), n = 26, t = sheet(); for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, P = (q, y) => [Math.cos(q) * RING.r, y, Math.sin(q) * RING.r]; box(c, [0.12, 1.15, 0.12], P(a, 0.57), WHITE, [0, -a, 0]); for (const y of [1.08, 0.6]) limb(c, P(a, y), P(b, y), 0.05, 0.05, WHITE, 6); } for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; t.blob([Math.cos(a) * 3.3, 0.18, Math.sin(a) * 3.3], [0.45, 0.3, 0.4], '#4c8a40', 0.1, 1); for (let q = 0; q < 3; q++) t.blob([Math.cos(a + q * 0.08) * (3.15 + q * 0.17), 0.48, Math.sin(a + q * 0.08) * (3.15 + q * 0.17)], [0.1, 0.08, 0.1], CLOTHS[i % 5], 0, 0, 0.9); }
        post(c, 1.5, 1.7, 0.5, [0, 0.25, 0], '#b3a794', null, 18); const leaf = '#3f7f3a'; t.blob([0, 2.2, 0], [1.15, 0.6, 0.55], leaf, 0.08, 2, 0.6); t.blob([1.05, 2.85, 0], [0.42, 0.75, 0.34], leaf, 0.08, 2, 0.6); t.blob([1.5, 3.4, 0], [0.6, 0.3, 0.27], leaf, 0.08, 2, 0.6); t.blob([-1.25, 2.1, 0], [0.22, 0.6, 0.2], '#56994a', 0.12, 1); for (const z of [-0.14, 0.14]) t.blob([1.2, 3.78, z], [0.08, 0.2, 0.07], leaf, 0, 1); for (const [x, z] of [[0.7, 0.3], [0.7, -0.3], [-0.7, 0.3], [-0.7, -0.3]]) t.blob([x, 1.1, z], [0.2, 0.75, 0.2], leaf, 0.08, 1, 0.5); t.on(c); sign(c, 'UNBEATEN SINCE 1931', [0, 0.27, 1.66], { high: 0.24, tilt: -0.1 }); sign(c, 'PARADE RING', [0, 1.55, RING.r + 0.05], { high: 0.5, back: '#2d3d5c', ink: '#fff', small: 'LOOK KNOWLEDGEABLE', twice: true }); for (const x of [-1, 1]) box(c, [0.08, 0.8, 0.08], [x, 1.4, RING.r], WHITE); }
      // Lamps, flower tubs, bunting.
      lampPost(area(-29.6, true), -29.6, -14); lampPost(area(4, true), 4, -14.6);
      g = area(-10, true); bunting(g, [-2, 4.2, -27], [-12, 3.15, -35.86], 0.8); bunting(g, [-2, 4.2, -27], [4, 2.9, -14.6], 0.9); bunting(g, [-29.6, 2.95, -14], [-17.6, 1.7, -26.6], 0.3); bunting(g, [4, 2.95, -14.6], [12.2, 3.2, -16], 0.5); bunting(g, [-29.6, 2.95, -14], [-2, 4.2, -27], 0.9); bunting(area(-40, true), [-40.6, 3.4, -22.6], [-55.6, 2.75, -29.6], 0.9);
    }
    function buildCemetery() {
      const g = area(-50, true), s = sheet(), wall = (x0, z0, x1, z1) => { const long = Math.hypot(x1 - x0, z1 - z0), alongX = z0 === z1; for (let d = 0; d < long - 0.1;) { const l = Math.min(any(0.5, 0.95), long - d), h = any(0.82, 0.98), x = alongX ? x0 + d + l / 2 : x0, z = alongX ? z0 : z0 + d + l / 2; for (const [y, k] of [[0.24, 0.46], [0.68, h - 0.5]]) box(g, alongX ? [l - 0.03, k, 0.48] : [0.48, k, l - 0.03], [x, y, z], shade('#a9a396', wary(0.26))); d += l; } box(g, alongX ? [long, 0.1, 0.62] : [0.62, 0.1, long], [(x0 + x1) / 2, 1, (z0 + z1) / 2], '#bdb7aa'); };
      wall(-69.5, -38, -54.8, -38); wall(-51.2, -38, -42, -38); wall(-42, -59.5, -42, -38);
      for (const x of [-54.6, -51.4]) { for (let y = 0; y < 5; y++) box(g, [0.62, 0.52, 0.62], [x, 0.27 + y * 0.53, -38], shade('#b3ac9e', wary(0.2))); box(g, [0.8, 0.14, 0.8], [x, 2.72, -38], '#c9c2b4'); lantern(g, [x, 3, -38], 1.2); } for (let i = 0; i < 9; i++) { const a = Math.PI - i / 9 * Math.PI, b = Math.PI - (i + 1) / 9 * Math.PI, P = (q, r) => [-53 + Math.cos(q) * r, 2.75 + Math.sin(q) * r * 0.8, -38]; limb(g, P(a, 1.6), P(b, 1.6), 0.06, 0.06, IRON, 6); limb(g, P(a, 1.15), P(b, 1.15), 0.045, 0.045, IRON, 6); if (i) limb(g, P(a, 1.15), P(a, 1.6), 0.03, 0.03, IRON, 4); }
      sign(g, 'FINALLY STABLE', [-53, 2.95, -37.9], { high: 0.42, back: '#26262b', ink: '#f0e6c8', small: 'PLEASE WALK, THEY DIDN\'T' }); for (const [x, z] of [[-55.6, -37.2], [-50.4, -37.2]]) tub(g, x, z);
      // A yew in the corner, a bench, a spade that is never put away, and an open grave for whoever is next.
      for (const [x, z] of [[-68.5, -39.6], [-54.6, -58.6], [-68.5, -58.4]]) { cylinder(g, 0.2, 1.2, [x, 0.6, z], '#5b4636', 7); s.blob([x, 2.6, z], [1, 2.1, 1], '#2f5a38', 0.1, 2, 0.5); } const next = joint(g, [-43.6, 0, -58]); s.quad([-44.2, 0.05, -57], [-43, 0.05, -57], [-43, 0.05, -59], [-44.2, 0.05, -59], '#22160e'); s.blob([-45.3, 0.1, -58], [0.6, 0.55, 1], '#6d4a2d', 0.2, 1); s.on(g); limb(next, [-1.8, 0.4, 0], [-1.5, 1.6, 0.1], 0.03, 0.03, WOOD, 5); box(next, [0.32, 0.05, 0.05], [-1.5, 1.62, 0.1], WOOD); sign(next, 'RESERVED', [0, 0.45, 1.05], { high: 0.24 }); box(next, [0.06, 0.4, 0.05], [0, 0.2, 1.02], WOOD);
    }

    // ---------- along the track ----------
    function buildTrack() {
      for (let x = -60; x < 760; x += 100 - (x === -60 ? 40 : 0)) {
        const end = Math.min(760, x === -60 ? 0 : x + 100), g = area(x + 1), mid = (x + end) / 2, long = end - x;
        for (const z of [-2, 18.2]) { box(g, [long, 0.1, 0.13], [mid, 1.05, z], WHITE); box(g, [long, 0.05, 0.05], [mid, 0.62, z], WHITE); for (let p = x + 2; p < end; p += 4) box(g, [0.08, 1.05, 0.08], [p, 0.52, z], WHITE); }
        for (const z of [-8.4, -5.6]) { box(g, [long, 0.12, 0.1], [mid, 0.17, z], '#8d8378'); box(g, [long, 0.02, 0.07], [mid, 0.235, z], '#d5cfc6'); } for (let p = x + 1; p < end; p += 2) box(g, [0.42, 0.12, 4], [p, 0.07, -7], shade('#6b5138', wary(0.3)));
        railing(g, Math.max(x, -70), -10.3, Math.min(end, 729), -10.3, { step: 4, hex: '#e9e3d2', high: 0.95 });
        hedge(g, x, 21, end, 21, 1.5, 1.3, '#3a6f38', 0.2); if (x >= 45 || end > 45) hedge(g, Math.max(46.6, x), -16.7, Math.min(end, 690), -16.7, 1.25, 1);
        // Painted boards on the near side. They look at the track, and at whoever stands behind it.
        for (let p = Math.floor(x / 11) * 11 + 11, i = Math.floor(p / 11); p + 5 <= end; p += 11, i++) { const n = Words.boards.length, text = Words.boards[((i % n) + n) % n]; sign(g, text, [p, 0.68, 19.3], { high: 1.15, wide: 10.4, turn: Math.PI, back: i % 2 ? '#f6f1e2' : GREEN, ink: i % 2 ? GREEN : '#f6f1e2', font: 'system-ui, sans-serif' }); }
      }
      hedge(area(-59), -72, -9, -60.5, 21, 1.5, 1.2, '#3a6f38'); hedge(area(759), 760, -39, 760, 21, 1.6, 1.3, '#3a6f38'); const w = area(-60, true), e = area(40, true), m = area(0, true); hedge(w, -70.6, -61, -70.6, -10, 1.5, 1.2); hedge(w, -70.6, -60.5, -31, -60.5, 1.5, 1.3); hedge(m, -31, -60.5, 8, -60.5, 1.5, 1.3); hedge(e, 8, -60.5, 46, -60.5, 1.5, 1.3); hedge(e, 46.3, -60.5, 46.3, -16.7, 1.5, 1.2);
      // The start.
      { const g = area(1), s = sheet(); s.quad([1.4, 0.02, 18], [1.8, 0.02, 18], [1.8, 0.02, -2], [1.4, 0.02, -2], '#ffffff'); s.on(g); for (const z of [-1.7, 17.7]) { cylinder(g, 0.07, 3.6, [1.6, 1.8, z], RED, 7); } bunting(g, [1.6, 3.5, -1.7], [1.6, 3.5, 17.7], 0.6); sign(g, 'START', [1.6, 3.9, -1.7], { high: 0.6, back: RED, ink: '#fff', turn: Math.PI, twice: true, small: 'NO TURNING BACK. NO TURNING.' }); }
      // The white posts at both ends of a fence, and its sign. The fence itself is drawn by show3d.js, a piece for each lane.
      FENCES.forEach((f, i) => {
        const g = area(f);
        for (const z of [-1.8, 17.85]) { for (const x of [-1.5, 1.5]) limb(g, [f + x, 0.9, z], [f, 1.55, z], 0.06, 0.06, WHITE, 5); box(g, [0.14, 1.9, 0.14], [f, 0.95, z], WHITE); ball(g, [0.14, 0.14, 0.14], [f, 1.98, z], RED, null, 8); for (const x of [-1.5, 1.5]) box(g, [0.1, 0.95, 0.1], [f + x, 0.47, z], WHITE); }
        sign(g, ['FENCE 1: HAS NEVER LOST', 'FENCE 2: THE POLITE ONE', 'FENCE 3: ASK THE VET', 'FENCE 4: NOT THE FENCE\'S FAULT', 'FENCE 5: NEARLY THERE, STATISTICALLY'][i], [f, 1.65, -16.05], { high: 0.42 }); box(g, [0.09, 1.6, 0.07], [f, 0.8, -16.12], WOOD);
      });
      BENCHES.forEach((x, i) => { const g = area(x), c = joint(g, [x, 0, -15.4]); for (const z of [-0.12, 0.04, 0.2]) box(c, [1.9, 0.05, 0.13], [0, 0.46, z], '#a67c4f'); for (const y of [0.68, 0.86]) box(c, [1.9, 0.13, 0.05], [0, y, -0.24], '#a67c4f', [-0.12, 0, 0]); for (const e of [-0.8, 0.8]) { box(c, [0.07, 0.95, 0.07], [e, 0.47, -0.22], IRON); box(c, [0.07, 0.46, 0.07], [e, 0.23, 0.2], IRON); } sign(c, ['HE LOVED THIS VIEW', 'SHE HATED THIS BENCH', 'IN MEMORY OF SITTING', 'RESERVED FOR HORSES', 'WET PAINT SINCE MAY', 'HE ALMOST MADE IT HERE'][i], [0, 0.86, -0.19], { high: 0.09, board: 0.02, back: '#d8b45a', edge: false }); tub(c, 1.6, -0.1); lampPost(g, x + 14, -16.1); });
      ['600 M TO GO. THEY KNOW.', '500 M. BREATHE.', '400 M. OR DON\'T.', '300 M. PACE YOURSELF.', '200 M. FORGET THE PACE.', '100 M. SAY YOUR GOODBYES.'].forEach((text, i) => { const x = 100 + i * 100 + (i % 2 ? 4 : -4), g = area(x); cylinder(g, 0.09, 2.6, [x, 1.3, -9.95], WHITE, 8); ball(g, [0.2, 0.2, 0.2], [x, 2.75, -9.95], RED, null, 9); sign(g, text, [x, 2.15, -10.05], { high: 0.36, turn: Math.PI, twice: true }); });
    }
    function buildFinish() {
      const g = area(LENGTH), s = sheet(); for (let z = -2, i = 0; z < 18; z += 0.8, i++) for (let k = 0; k < 3; k++) s.quad([LENGTH + k * 0.8, 0.02, z + 0.8], [LENGTH + k * 0.8 + 0.8, 0.02, z + 0.8], [LENGTH + k * 0.8 + 0.8, 0.02, z], [LENGTH + k * 0.8, 0.02, z], (i + k) % 2 ? '#ffffff' : '#17171c'); s.on(g);
      // The arch goes over the track; its words can be read from the track and from behind it.
      const c = joint(g, [LENGTH + 1.2, 0, 8.1]); for (const z of [-10.8, 10.8]) { for (const x of [-0.4, 0.4]) for (const d of [-0.4, 0.4]) box(c, [0.12, 6, 0.12], [x, 3, z + d], WHITE); for (let y = 0.4; y < 5.8; y += 0.9) for (const x of [-0.4, 0.4]) { limb(c, [x, y, z - 0.4], [x, y + 0.9, z + 0.4], 0.035, 0.035, WHITE, 4); } ball(c, [0.32, 0.32, 0.32], [0, 7.75, z], '#f4c61e', null, 10); }
      box(c, [0.9, 1.5, 22.6], [0, 6.7, 0], RED); for (const y of [5.93, 7.47]) box(c, [1.05, 0.12, 22.7], [0, y, 0], '#f4c61e'); for (const e of [-1, 1]) sign(c, 'F  I  N  I  S  H', [e * 0.47, 6.7, 0], { high: 1.4, wide: 22.5, turn: e * Math.PI / 2, back: RED, ink: '#fff', board: 0, edge: false, font: 'system-ui, sans-serif' }); sign(c, 'FINISH', [0, 6.7, -11.33], { high: 0.9, wide: 0.9 * 2.6, turn: Math.PI, back: RED, ink: '#fff', board: 0, edge: false });
      cylinder(g, 0.12, 4.4, [LENGTH, 2.2, -2.5], WHITE, 10); for (const y of [1, 2, 3]) cylinder(g, 0.125, 0.4, [LENGTH, y, -2.5], RED, 10); for (const [r, hex, z] of [[0.75, RED, 0], [0.56, WHITE, 0.01], [0.36, RED, 0.02]]) post(g, r, r, 0.08 + z * 2, [LENGTH, 4.6, -2.5], hex, [Math.PI / 2, 0, 0], 20);
      // A little tower for the commentator, who has the best seat and the least to say.
      { const t = joint(area(670), [676, 0, -21]); for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) box(t, [0.2, 5, 0.2], [x, 2.5, z], '#6b4a2e'); for (const [a, b] of [[-1.5, 1.5], [1.5, -1.5]]) { limb(t, [a, 0.2, 1.5], [b, 4.6, 1.5], 0.06, 0.06, '#6b4a2e', 4); limb(t, [-1.5, 0.2, a], [-1.5, 4.6, b], 0.06, 0.06, '#6b4a2e', 4); } const h = joint(t, [0, 4.8, 0]); box(h, [3.8, 0.16, 3.8], [0, 0, 0], WOOD); hut(h, 3.4, 3.4, 2.5, 1, '#e8dcc0', '#b8553a'); box(h, [2.8, 1, 0.08], [0, 1.6, 1.72], '#2a3a44'); box(h, [0.08, 1, 1.05], [-0.4, 1.6, 1.76], CREAM); sign(h, 'COMMENTARY', [0, 0.65, 1.8], { high: 0.45, back: '#2d3d5c', ink: '#fff', small: 'MOSTLY GUESSES' }); for (const e of [-1, 1]) post(h, 0.34, 0.1, 0.5, [e * 1.4, 2.75, 1.9], '#b9bec4', [Math.PI / 2, 0, 0], 10); }
      // The winners' ring: white rails, three steps, and a dustpan.
      const r = joint(area(712), [712, 0, -25]), rail = (...p) => railing(r, ...p, { step: 1.6, rails: [1, 0.55] }); rail(-9, 7.5, -2.6, 7.5); rail(2.6, 7.5, 9, 7.5); rail(-9, -8, -9, 7.5); rail(9, -8, 9, 7.5); rail(-9, -8, 9, -8); for (const [x, z] of [[-3, 8], [3, 8], [-8.4, 7], [8.4, 7], [-8.4, -7.4], [8.4, -7.4], [-4, -2.6], [4, -2.6]]) tub(r, x, z);
      for (const [x, h, n, hex] of [[0, 1.05, '1', '#f4c61e'], [-2.2, 0.7, '2', '#c9ced4'], [2.2, 0.45, '3', '#c98a4b']]) { box(r, [2.15, h, 2.6], [x, h / 2, -1.6], CREAM); box(r, [2.25, 0.08, 2.7], [x, h, -1.6], hex); sign(r, n, [x, h * 0.52, -0.27], { high: Math.min(0.6, h * 0.8), back: hex, ink: '#2b2118' }); }
      for (const x of [-3.4, 3.4]) cylinder(r, 0.09, 4, [x, 2, -4], WHITE, 8); sign(r, 'WINNERS\' RING', [0, 3.5, -4], { high: 0.95, back: '#2d3d5c', ink: '#ffd95a', small: 'PLEASE BRING YOUR OWN WINNER', wide: 6.6 }); bunting(r, [-9, 2.6, 7.5], [-3.4, 4, -4], 0.5); bunting(r, [9, 2.6, 7.5], [3.4, 4, -4], 0.5); for (const x of [-9, 9]) cylinder(r, 0.05, 2.7, [x, 1.35, 7.5], WHITE, 6);
      box(r, [0.5, 0.05, 0.42], [4.6, 0.06, -1], RED, [0, 0.4, 0]); limb(r, [4.75, 0.1, -1.2], [5.1, 0.35, -1.7], 0.03, 0.03, RED, 5); limb(r, [5.3, 0.25, -1.1], [5.5, 1.6, -1.4], 0.025, 0.025, WOOD, 5); box(r, [0.42, 0.24, 0.12], [5.28, 0.13, -1.07], '#d9b75c'); sign(r, 'FOR THE WINNER', [5, 0.62, -2.1], { high: 0.26 }); box(r, [0.06, 0.55, 0.05], [5, 0.27, -2.14], WOOD); lampPost(area(700), 700.5, -17.4); lampPost(area(724), 724, -17.4); hedge(area(695), 689, -38, 731, -38, 1.5, 1.3); hedge(area(695), 689.3, -38, 689.3, -16.7, 1.3, 1); hedge(area(725), 730, -38, 730, -10, 1.4, 1.1);
    }

    // ---------- the lit boards ----------
    const litMap = picture(paint(1024, 64 * Words.sponsors.length, (c, w) => Words.sponsors.forEach((ad, i) => { const y = i * 64; c.fillStyle = ad.back; c.fillRect(0, y, w, 64); c.fillStyle = ad.ink; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = '900 46px system-ui, sans-serif'; c.fillText(ad.text, 26, y + 34, w * 0.54); c.textAlign = 'right'; c.font = '700 27px system-ui, sans-serif'; c.fillText(ad.small, w - 26, y + 34, w * 0.37); })), { repeat: true });
    function buildLit() {
      const material = new T.MeshBasicMaterial({ map: litMap }), n = Words.sponsors.length, high = 0.72, y0 = 0.1;
      for (let from = 0; from < LENGTH; from += 100) { const g = area(from), p = [], uv = [], q = []; for (let i = 0; i < 9; i++) { const l = from + i * 11.1 + 0.6, r = l + 10.9; box(g, [11.1, high + 0.1, 0.16], [l + 5.45, y0 + high / 2, -3], '#0c0c10'); for (const side of [1, -1]) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { p.push(side > 0 ? l + a * (r - l) : r - a * (r - l), y0 + b * high, -3 + side * 0.09); uv.push(a, 1 - (1 - b) / n); q.push(0, 0, side); } } flat(g, p, uv, q, material).receiveShadow = false; }
    }

    // ---------- the countryside ----------
    /** A tree to be drawn many times: its shape once, its size and shade each time. */
    function treeKinds() {
      const leafy = sheet(), trunk = (s, r, h) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = (i + 1) / 6 * TAU; s.quad([Math.cos(b) * r, 0, Math.sin(b) * r], [Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r * 0.6, h, Math.sin(a) * r * 0.6], [Math.cos(b) * r * 0.6, h, Math.sin(b) * r * 0.6], '#7a5d42'); } };
      trunk(leafy, 0.35, 3); for (const [x, y, z, r] of [[0, 4.6, 0, 1.9], [1.2, 3.6, 0.5, 1.4], [-1, 3.7, -0.4, 1.5]]) leafy.blob([x, y, z], [r, r * 0.9, r], '#ffffff', 0.16, 1, 0.42);
      const tall = sheet(); trunk(tall, 0.25, 2); tall.blob([0, 4.6, 0], [1.05, 3.6, 1.05], '#ffffff', 0.12, 1, 0.42); tall.blob([0.2, 3, 0.2], [1.15, 1.9, 1.1], '#ffffff', 0.12, 1, 0.4);
      // The ones far off get by with less.
      const small = sheet(); trunk(small, 0.35, 3); small.blob([0, 4.3, 0], [2.1, 2, 2.1], '#ffffff', 0.24, 1, 0.42);
      return [leafy.geometry(), tall.geometry(), small.geometry()];
    }
    function plant(geometry, list, parent = world, material = painted) { if (!list.length) return null; const m = new T.InstancedMesh(geometry, material, list.length), o = new T.Object3D(); list.forEach(([x, y, z, size, hex, high = 1], i) => { o.position.set(x, y, z); o.rotation.y = i * 2.4; o.scale.set(size, size * high, size); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, colour.set(hex)); }); m.computeBoundingSphere(); m.castShadow = material === painted && geometry.attributes.position.count > 100; parent.add(m); return m; }
    function buildCountry() {
      const greens = ['#5f9a48', '#6aa650', '#528c42', '#7bb058', '#88ac4e'], blossom = ['#f0b9c8', '#f6dbe0'], kinds = treeKinds(), wood = new Map();
      const tree = (x, z, size, kind = rng() < 0.72 ? 0 : 1) => { if (!kind && (z > 38 || z < -68)) kind = 2; const key = `${kind} ${Math.floor((x + 200) / 300)}`; if (!wood.has(key)) wood.set(key, [kind, []]); wood.get(key)[1].push([x, -0.2, z, size, rng() < 0.07 && kind !== 1 ? one(blossom) : one(greens), wary(0.3)]); };
      for (let x = -66; x < 46; x += any(5, 9)) tree(x, any(-65, -63.5), any(1, 1.6)); for (let x = -90; x < 60; x += any(7, 13)) tree(x, any(-84, -70), any(1.1, 1.8)); for (let z = -62; z < 14; z += any(6, 10)) tree(any(-78, -74), z, any(1, 1.6)); for (let z = -58; z < -20; z += any(8, 12)) tree(any(50, 56), z, any(0.9, 1.3));
      for (let x = 62; x < 690; x += any(9, 17)) if (Math.abs(x - 676) > 8) tree(x, any(-25, -19.6), any(0.8, 1.35)); for (let x = 60; x < 780; x += any(16, 30)) tree(x, any(-60, -32), any(1.1, 1.9)); for (let x = -80; x < 790; x += any(11, 22)) tree(x, any(27, 34), any(0.9, 1.5)); for (let x = -100; x < 800; x += any(20, 38)) tree(x, any(60, 130), any(1.3, 2)); for (let z = -36; z < 20; z += 8) tree(any(766, 774), z, any(1, 1.6));
      for (const [key, [kind, list]] of wood) { const m = plant(kinds[kind], list); m.userData.at = Number(key.split(' ')[1]) * 300 - 50; woods.push(m); }
      // Fields, sheep, two villages.
      const g = joint(world), s = sheet(); for (let i = 0; i < 26; i++) { const x = -190 + (i >> 1) * 80 + any(-9, 9) + (i % 2) * 34, south = i % 2 !== 0, z = south ? any(44, 60) : any(-110, -96), d = any(40, 70), c = one(['#c9b45a', '#a8b85a', '#d8c878', '#86ac52', '#b39a62']), y = -0.02, a = south ? z : z - d, b = south ? z + d : z; for (let k = 0; k < 6; k++) s.quad([x + k * 6, y, b], [x + k * 6 + 6, y, b], [x + k * 6 + 6, y, a], [x + k * 6, y, a], c, k % 2 ? 1 : 0.94); } s.on(g);
      for (let i = 0; i < 22; i++) { const x = i < 9 ? any(-20, 60) : any(120, 700), z = any(25.5, 42), c = joint(g, [x, -0.2, z]), f = sheet(); c.rotation.y = rng() * TAU; f.blob([0, 0.75, 0], [0.7, 0.45, 0.42], '#f4f0e6', 0.14, 1, 0.7); f.blob([0.75, 0.85, 0], [0.24, 0.2, 0.17], '#2b2b30', 0, 0, 0.8); f.on(c); for (const [a, b] of [[0.35, 0.2], [0.35, -0.2], [-0.35, 0.2], [-0.35, -0.2]]) box(c, [0.09, 0.45, 0.09], [a, 0.22, b], IRON); }
      for (const [vx, vz, turn] of [[95, 88, Math.PI], [610, 92, Math.PI], [90, -92, 0]]) { const v = joint(g, [vx, -0.2, vz]); v.rotation.y = turn; for (let i = 0; i < 8; i++) { const h = joint(v, [(i - 3.5) * 11 + any(-2, 2), 0, any(-7, 7)]), w = any(6, 8.5), d = any(5, 6), high = any(2.8, 4.4), t = sheet(), c = one(['#f1e4c8', '#e6cfae', '#d9dfe0', '#e9c4ae']); h.rotation.y = any(-0.35, 0.35); box(h, [w, high, d], [0, high / 2, 0], c); for (const e of [-1, 1]) { gable(t, e * w / 2, -d / 2, d / 2, high, high + 2.4, c, e); const P = (x, y, z) => [x, y, z * e]; const l = e > 0 ? -1 : 1; t.quad(P(l * (w / 2 + 0.4), high - 0.35, d / 2 + 0.4), P(-l * (w / 2 + 0.4), high - 0.35, d / 2 + 0.4), P(-l * (w / 2 + 0.4), high + 2.5, 0), P(l * (w / 2 + 0.4), high + 2.5, 0), i % 3 ? '#a8543c' : '#6d6a70', 1, 0.7); } t.on(h); box(h, [0.8, 2, 0.8], [w * 0.28, high + 2.3, 0.4], '#9a5a45'); box(h, [1, 2, 0.1], [0, 1, d / 2 + 0.03], one([RED, GREEN, '#2d3d5c'])); for (const x of [-w * 0.3, w * 0.3]) box(h, [1.1, 1, 0.08], [x, 1.7, d / 2 + 0.03], K.glow('#ffe6a8')); } if (turn) { const h = joint(v, [2, 0, -14]); box(h, [7, 6, 12], [0, 3, 0], '#cfc6b4'); box(h, [4.4, 12, 4.4], [0, 6, 7], '#c4bba8'); post(h, 0.05, 3.3, 9, [0, 16.5, 7], '#5d6a70', [0, Math.PI / 4, 0], 4); } }
      K.fuse(g); g.children.forEach(m => { m.castShadow = false; });
    }
    function buildTufts() {
      const blade = sheet(), flower = sheet(); for (let i = 0; i < 6; i++) { const a = i * 1.05, dx = Math.cos(a), dz = Math.sin(a); blade.tri([-dz * 0.035 + dx * 0.05, 0, dx * 0.035 + dz * 0.05], [dz * 0.035 + dx * 0.05, 0, -dx * 0.035 + dz * 0.05], [dx * (0.13 + (i % 3) * 0.05), 0.2 + (i % 2) * 0.12, dz * 0.16], '#ffffff', 1, true); }
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, b = a + 1; flower.tri([0, 0.28, 0], [Math.cos(b) * 0.09, 0.31, Math.sin(b) * 0.09], [Math.cos(a) * 0.09, 0.31, Math.sin(a) * 0.09], '#ffffff', 1, true); } flower.tri([-0.01, 0, 0], [0.01, 0, 0], [0, 0.28, 0], '#6a9a50', 1, true); flower.tri([-0.03, 0.315, 0.03], [0.03, 0.315, 0.03], [0, 0.315, -0.04], '#ffe27a', 1, true); const tuft = blade.geometry(), bloom = flower.geometry();
      const put = (home, many, spot) => { const a = [], b = []; for (let i = 0; i < many * 6 && a.length + b.length < many; i++) { const [x, z] = spot(); const p = block(x, z, 0.3); if (x < 45 && (p.x !== x || p.z !== z || !green(x, z) || (x > -28.5 && x < 2.5 && z < -35.7) || (x > 9 && x < 19 && z < -46))) continue; if (rng() < 0.7) a.push([x, 0, z, any(0.8, 1.5), one(['#6aa650', '#5a9446', '#82b95c'])]); else b.push([x, 0, z, any(0.8, 1.3), one(['#ffffff', '#f6d04d', '#e88fb0', '#9db7f0'])]); } const g = joint(home); g.userData.keep = true; plant(tuft, a, g, bothSides); plant(bloom, b, g, bothSides); details.push(g); g.userData.at = home.userData.at; };
      const verge = (x0, x1) => { const k = rng(); return [any(x0, x1), k < 0.3 ? any(-10.9, -9.8) : k < 0.55 ? any(-4.3, -3.3) : k < 0.8 ? any(-16.2, -15.4) : any(-2.7, -2.1)]; };
      for (let x = 0; x < 760; x += 100) put(area(x), 170, () => verge(Math.max(47, x), Math.min(x + 100, 728))); put(area(-40, true), 230, () => [any(-69, -31), any(-59, -11)]); put(area(0, true), 170, () => [any(-31, 8), any(-59, -11)]); put(area(20, true), 170, () => [any(8, 45), any(-59, -11)]);
    }

    // ---------- the sky ----------
    const sun = new T.DirectionalLight('#fff', 2), hemi = new T.HemisphereLight('#fff', '#888', 1.5), lights = (shadows ? [-20, -6] : [-13]).map(x => { const l = new T.PointLight('#ffb964', 1, 16, 1.6); l.position.set(x, 2.6, -37.7); return l; });
    if (shadows) { sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 44, bottom: -44, near: 1, far: 190 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; }
    world.add(sun, sun.target, hemi, ...lights);
    const far = new T.Group(); world.add(far); // goes along with the visitor, so it always is as far away
    const domeGeometry = new T.SphereGeometry(620, 24, 16), basic = () => new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide, depthWrite: false }), dome = new T.Mesh(domeGeometry, basic()); domeGeometry.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(domeGeometry.attributes.position.count * 3), 3)); dome.renderOrder = -3; far.add(dome);
    const hills = [[560, 52, 1.7, -2], [430, 26, 0.4, -1]].map(([r, high, key, order]) => { const p = [], n = 120, H = i => { const a = i / n * TAU; return high * (0.62 + 0.24 * Math.sin(a * 5 + key) + 0.2 * Math.sin(a * 11 + key * 3) + 0.05 * Math.sin(a * 29)); }; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, l = [Math.cos(a) * r, Math.sin(a) * r], q = [Math.cos(b) * r, Math.sin(b) * r], h = H(i), k = H(i + 1); p.push(l[0], -6, l[1], q[0], -6, q[1], q[0], k, q[1], l[0], -6, l[1], q[0], k, q[1], l[0], h, l[1]); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(p.length), 3)); const m = new T.Mesh(g, basic()); m.renderOrder = order; far.add(m); return m; });
    const cloudMaterial = new T.MeshLambertMaterial({ vertexColors: true, fog: false }), clouds = []; { const s = sheet(); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + any(-0.2, 0.2), r = any(300, 440), x = Math.cos(a) * r, z = Math.sin(a) * r, y = any(95, 170), k = any(0.8, 1.6); for (const [d, up, size] of [[0, 0, 22], [24, -3, 16], [-24, -4, 17], [9, 9, 14], [44, -7, 9]]) s.blob([x - Math.sin(a) * d * k, y + up * k, z + Math.cos(a) * d * k], [size * k, size * 0.5 * k, size * 0.7 * k], '#ffffff', 0.08, 2, 0.8); } const m = new T.Mesh(s.geometry(), cloudMaterial); far.add(m); clouds.push(m); }
    const top = new T.Color(), low = new T.Color(), mixed = new T.Color();
    function sky(index) {
      const k = SKIES[((index % 3) + 3) % 3], p = domeGeometry.attributes.position, c = domeGeometry.attributes.color; top.set(k.top); low.set(k.low);
      for (let i = 0; i < p.count; i++) { mixed.lerpColors(low, top, Math.pow(held(p.getY(i) / 620, 0, 1), 0.55)); c.setXYZ(i, mixed.r, mixed.g, mixed.b); } c.needsUpdate = true;
      hills.forEach((m, j) => { const q = m.geometry.attributes.position, d = m.geometry.attributes.color; top.set(j ? k.hill2 : k.hill); for (let i = 0; i < q.count; i++) { mixed.lerpColors(low, top, held((q.getY(i) + 6) / 26, 0.25, 1) * (j ? 0.85 : 0.7)); d.setXYZ(i, mixed.r, mixed.g, mixed.b); } d.needsUpdate = true; });
      scene.background = new T.Color(k.low); scene.fog = new T.Fog(k.low, 110, 640); cloudMaterial.color.set(k.cloud); cloudMaterial.emissive.set(k.cloudLit);
      hemi.color.set(k.hemi[0]); hemi.groundColor.set(k.hemi[1]); hemi.intensity = k.hemi[2]; sun.color.set(k.sun[0]); sun.intensity = k.sun[1]; sun.userData.from = k.sun[2]; for (const l of lights) l.userData.full = k.lamp; for (const m of tinted) m.color.set(k.tint); if (halo) halo.material.opacity = halo.userData.full = k.halo; aim(lastX);
    }
    let lastX = 0, halo = null;
    function aim(x) { const at0 = Math.round(x / 4) * 4, f = sun.userData.from || [0, 40, 20]; sun.target.position.set(at0, 0, -22); sun.position.set(at0 + f[0] * 1.6, f[1] * 1.6, -22 + f[2] * 1.6); }

    // ---------- the stand, and everything with a horse's colours on it ----------
    const stand = new T.Group(); stand.position.set(-30, 0, -7); scene.add(stand); let field = []; const sad = Array(6).fill(false), WHEEL = 0.46;
    const boardsCanvas = document.createElement('canvas'), bc = boardsCanvas.getContext('2d'); boardsCanvas.width = 1400; boardsCanvas.height = 6 * 100; const boardsMap = picture(boardsCanvas), boardsMaterial = new T.MeshLambertMaterial({ map: boardsMap, emissive: '#ffffff', emissiveMap: boardsMap, emissiveIntensity: 0.25 }); let wheels = null, awnings = null;
    /** Name boards: over the doors in the left half of the picture, on the stand in the right half. */
    function paintBoards() {
      for (let i = 0; i < 6; i++) for (const half of [0, 1]) {
        const h = field[i], x = half * 700, y = i * 100, black = half && sad[i], cloth = h?.cloth || Horses.CLOTHS[i]; bc.fillStyle = black ? '#1d1d24' : half ? CREAM : '#fbf6e8'; bc.fillRect(x, y, 700, 100); bc.strokeStyle = black ? '#55555f' : '#8a6440'; bc.lineWidth = 5; bc.strokeRect(x + 4, y + 4, 692, 92);
        bc.fillStyle = cloth.back; bc.fillRect(x + 14, y + 13, 86, 74); bc.lineWidth = 2; bc.strokeStyle = 'rgba(0,0,0,.4)'; bc.strokeRect(x + 14, y + 13, 86, 74); bc.textBaseline = 'middle'; bc.textAlign = 'center'; bc.fillStyle = cloth.ink; bc.font = '900 62px system-ui, sans-serif'; bc.fillText(h?.number || i + 1, x + 57, y + 54); bc.fillStyle = black ? '#c9c9d4' : '#2b2118'; bc.font = '800 52px Georgia, serif'; bc.fillText(h?.name || 'TO LET', x + 398, y + 54, 560);
      }
      boardsMap.needsUpdate = true;
    }
    function paintAwnings() { const c = awnings.geometry.attributes.color, info = awnings.userData.info; for (let i = 0; i < c.count; i++) { const [b, stripe, by] = info[i], cloth = field[b]?.cloth.back || CLOTHS[b]; colour.set(sad[b] ? (stripe % 2 ? '#2c2c35' : '#15151a') : stripe % 2 ? '#f6f1e2' : cloth === '#f6f4ec' ? '#a9a9ad' : cloth); c.setXYZ(i, colour.r * by, colour.g * by, colour.b * by); } c.needsUpdate = true; }
    /** Quads that show part i of the picture of name boards. */
    function nameBoards(parent, list) { const p = [], uv = [], n = []; for (const { x, y, z, w, h, i, half, back } of list) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { p.push(x + (a - 0.5) * w * (back ? -1 : 1), y + (b - 0.5) * h, z); uv.push(half * 0.5 + a * 0.5, 1 - (i + 1 - b) / 6); n.push(0, 0, back ? -1 : 1); } return flat(parent, p, uv, n, boardsMaterial); }
    function buildStand() {
      const g = joint(stand), s = sheet(), n = 8, awn = sheet(), info = []; for (let x = 0; x < 36; x += 0.3) s.quad([x, DECK, 1.95], [x + 0.28, DECK, 1.95], [x + 0.28, DECK, -1.95], [x, DECK, -1.95], '#a07a52', wary(0.24)); box(g, [36, 0.22, 3.9], [18, DECK - 0.13, 0], '#5d4630'); box(g, [36, 0.2, 0.24], [18, 0.92, 1.4], IRON); box(g, [36, 0.2, 0.24], [18, 0.92, -1.4], IRON);
      for (let i = 0; i < 6; i++) {
        const l = i * BOX; for (const z of [1.98, -1.98]) { box(g, [BOX - 0.12, 0.86, 0.1], [l + 3, DECK + 0.38, z], '#6b543d'); box(g, [BOX - 0.06, 0.09, 0.2], [l + 3, DECK + 0.84, z], '#c79a62'); planks(s, z > 0 ? [l + 0.08, z] : [l + BOX - 0.08, z], z > 0 ? [l + BOX - 0.08, z] : [l + 0.08, z], 0.72, DECK, '#7a5637', 0.3); }
        for (const x of [l + 0.06, l + BOX - 0.06]) { for (const z of [1.92, -1.92]) box(g, [0.12, 2.75, 0.12], [x, DECK + 1.37, z], CREAM); planks(s, x < l + 3 ? [x, -1.9] : [x, 1.9], x < l + 3 ? [x, 1.9] : [x, -1.9], DECK, DECK + 0.95, '#8f6a47', 0.3, 0.9); limb(g, [x, DECK + 2.7, -1.92], [x, DECK + 3.15, 0], 0.06, 0.06, CREAM, 4); limb(g, [x, DECK + 2.7, 1.92], [x, DECK + 3.15, 0], 0.06, 0.06, CREAM, 4); }
        for (let k = 0; k < n; k++) { const a = l + k * BOX / n, b = a + BOX / n, y = DECK + 2.68, ridge = DECK + 3.25, count = info.length; for (const e of [1, -1]) { const P = (x, h, z) => [e > 0 ? x : a + b - x, h, z * e]; awn.quad(P(a, y, 2.35), P(b, y, 2.35), P(b, ridge, 0), P(a, ridge, 0), '#fff'); awn.quad(P(a, y - 0.22, 2.35), P(b, y - 0.22, 2.35), P(b, y, 2.35), P(a, y, 2.35), '#fff'); awn.tri(P(a, y - 0.22, 2.35), P(a + BOX / n * 0.2, y - 0.36, 2.35), P(b - BOX / n * 0.2, y - 0.36, 2.35), '#fff'); awn.tri(P(a, y - 0.22, 2.35), P(b - BOX / n * 0.2, y - 0.36, 2.35), P(b, y - 0.22, 2.35), '#fff'); } for (let q = count; q < count + 36; q++) info.push([i, k, (q - count) % 18 < 6 ? 1 : 0.92]); }
      }
      // Steps at the end, and a buffer in front.
      for (let i = 0; i < 4; i++) box(g, [0.34, 0.08, 1], [-0.2 - i * 0.34, DECK - 0.1 - i * 0.3, 0], '#a07a52'); limb(g, [-0.1, DECK, 0.5], [-1.4, 0.15, 0.5], 0.05, 0.05, IRON, 5); limb(g, [-0.1, DECK, -0.5], [-1.4, 0.15, -0.5], 0.05, 0.05, IRON, 5); for (const z of [-0.9, 0.9]) { cylinder(g, 0.08, 0.5, [36.2, 0.95, z], IRON, 8).rotation.z = Math.PI / 2; cylinder(g, 0.22, 0.08, [36.48, 0.95, z], RED, 12).rotation.z = Math.PI / 2; } s.on(g); K.fuse(g);
      awnings = new T.Mesh(awn.geometry(), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); awnings.userData.info = info; awnings.castShadow = true; stand.add(awnings);
      nameBoards(stand, Array.from({ length: 12 }, (_, q) => ({ x: (q % 6) * BOX + 3, y: DECK + 0.38, z: q < 6 ? 2.04 : -2.04, w: BOX - 0.3, h: 0.76, i: q % 6, half: 1, back: q > 5 })));
      const wheel = joint(new T.Group()); post(wheel, WHEEL, WHEEL, 0.12, [0, 0, 0], '#26262b', [Math.PI / 2, 0, 0], 16); post(wheel, WHEEL * 0.72, WHEEL * 0.72, 0.14, [0, 0, 0], '#7d7165', [Math.PI / 2, 0, 0], 14); for (let k = 0; k < 3; k++) box(wheel, [WHEEL * 1.7, 0.08, 0.17], [0, 0, 0], RED, [0, 0, k * Math.PI / 3]); K.fuse(wheel); const mesh = wheel.children.find(m => m.isMesh); wheels = new T.InstancedMesh(mesh.geometry, mesh.material, 24); wheels.castShadow = true; wheels.frustumCulled = false; stand.add(wheels); turnWheels(true);
    }
    const spin = new T.Object3D(); let rolled = null;
    function turnWheels(force) { if (!force && rolled === stand.position.x) return; rolled = stand.position.x; for (let i = 0; i < 24; i++) { spin.position.set(Math.floor(i / 2) * 3 + (Math.floor(i / 2) % 2 ? 1.6 : 1.4), 0.24 + WHEEL, i % 2 ? 1.4 : -1.4); spin.rotation.z = -rolled / WHEEL; spin.updateMatrix(); wheels.setMatrixAt(i, spin.matrix); } wheels.instanceMatrix.needsUpdate = true; }

    // ---------- flags ----------
    const poles = [...CLOTHS.map((c, i) => [-60 + i * 17 + (i > 3 ? 4 : 0), -10, 7.2, c]), [2.6, -45, 7.4, '#f4c61e'], [32.6, -50.5, 6.1, '#ffffff'], [14, -52.3, 6.4, '#2d3d5c'], [688, -10, 7.5, RED], [705, -10, 7.5, '#f4c61e'], [721, -10, 7.5, '#1f4fb4'], [712, -34, 8, '#f4c61e']], FX = 8, FY = 2; let flags = null;
    function buildFlags() {
      for (const [x, z, h] of poles) { const g = area(x, x < 45); if (x !== 32.6) cylinder(g, 0.055, h, [x, h / 2, z], WHITE, 7); ball(g, [0.1, 0.1, 0.1], [x, h + 0.05, z], '#d8b45a', null, 7); }
      const p = [], c = [], index = []; poles.forEach(([, , , hex], f) => { for (let j = 0; j <= FY; j++) for (let i = 0; i <= FX; i++) { p.push(0, 0, 0); colour.set(hex); c.push(colour.r, colour.g, colour.b); } for (let j = 0; j < FY; j++) for (let i = 0; i < FX; i++) { const a = f * (FX + 1) * (FY + 1) + j * (FX + 1) + i; index.push(a, a + FX + 1, a + 1, a + 1, a + FX + 1, a + FX + 2); } });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(index); flags = new T.Mesh(g, bothSides); flags.frustumCulled = false; world.add(flags); wave(0);
    }
    function wave(t) { const p = flags.geometry.attributes.position, n = flags.geometry.attributes.normal; let k = 0; poles.forEach(([x, z, h], f) => { for (let j = 0; j <= FY; j++) for (let i = 0; i <= FX; i++, k++) { const u = i / FX, a = t * 5 + f * 1.7 - u * 6.5, bend = Math.sin(a) * 0.2 * u, tilt = Math.cos(a) * 0.75 * Math.min(1, u * 3); p.setXYZ(k, x + 0.06 + u * 1.75, h - 0.1 - j / FY * 1.1 - u * u * 0.22 + Math.sin(a * 0.7) * 0.05 * u, z + bend + u * 0.35); n.setXYZ(k, tilt, 0.35, 0.9); } }); p.needsUpdate = n.needsUpdate = true; }

    // ---------- all together ----------
    layGround(); buildStables(); buildSheds(); buildYard(); buildCemetery(); buildTrack(); buildFinish(); buildLit(); buildFlags(); buildCountry(); buildStand();
    { const v = new T.Vector3(), p = []; for (const l of lamps) { l.updateWorldMatrix(true, false); v.setFromMatrixPosition(l.matrixWorld); p.push(v.x, v.y, v.z); } const c = paint(64, 64, q => { const r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,205,120,1)'); r.addColorStop(0.25, 'rgba(255,180,90,.45)'); r.addColorStop(1, 'rgba(255,160,70,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); }), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); halo = new T.Points(g, new T.PointsMaterial({ map: picture(c), size: 2.6, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); halo.renderOrder = 2; }
    finishSigns(); for (const g of areas.values()) K.fuse(g); buildTufts(); world.add(halo);
    nameBoards(area(0, true), stalls.map((s, i) => ({ x: s.x, y: 2.92, z: -39.36, w: 3.3, h: 0.47, i, half: 0 })));
    paintBoards(); paintAwnings(); sky(first);

    let clock = 0;
    return {
      laneZ, start, mirror: MIRROR, stalls, crowd, graves, jars, spots, stand: { group: stand, place, width: BOX * 6, floor: DECK }, sky, block,
      setHorses(horses) { field = horses; sad.fill(false); paintBoards(); paintAwnings(); },
      mourn(i, on) { if (sad[i] === Boolean(on)) return; sad[i] = Boolean(on); paintBoards(); paintAwnings(); },
      frame(dt, { t, x } = {}) {
        clock = t ?? clock + dt; if (x !== undefined) lastX = x; aim(lastX); far.position.x = lastX; turnWheels(false);
        // All boards show one sponsor, then all roll to the next.
        const n = Words.sponsors.length, turn = Math.floor(clock / SHOWS), late = held((clock - turn * SHOWS - (SHOWS - ROLLS)) / ROLLS, 0, 1); litMap.offset.y = -((turn % n) + (calm.matches ? 0 : late * late * (3 - 2 * late))) / n;
        const flicker = calm.matches ? 1 : 0.93 + 0.05 * Math.sin(clock * 9) + 0.04 * Math.sin(clock * 23.7); for (const l of lights) l.intensity = lastX < 120 ? l.userData.full * flicker : 0; halo.material.opacity = halo.userData.full * flicker;
        if (!calm.matches) { wave(clock); for (const c of clouds) c.rotation.y = clock * 0.004; }
        for (const g of areas.values()) g.visible = Math.abs(g.userData.at - lastX) < 480; for (const g of woods) g.visible = Math.abs(g.userData.at - lastX) < 560; for (const g of details) g.visible = Math.abs(g.userData.at - lastX) < 130;
      },
    };
  }
  root.Course3D = { create, plan, block };
})(typeof window !== 'undefined' ? window : globalThis);
