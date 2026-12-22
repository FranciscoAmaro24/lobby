/* How you move: the rules of Counter-Strike (the Source engine), in this island's units, where its 250 units a second of
   running are a walk of 5 here. On the ground friction slows you and the keys speed you up to the ride's speed. In the air
   there is no friction, and a key only adds speed while you have little of it in the key's own direction. So holding A or D
   and turning the same way (air strafing) keeps adding speed, and jumping again at once on landing (bunnyhopping) keeps it.
   Some things are kinder than there: air acceleration is that of a bunnyhop server, so strafes work at high speed too; W and S do not spoil a strafe, and the ground waits a moment before it slows you.
   Three things are unlike there: W held in the air (without A or D) turns your flight to the view; the other keys, when you
   are not strafing, bend it their way (CONTROL), further than there, and with no speed gained; and speed tops out at TOP times the ride's. No page in it,
   so node tests it. */
(root => {
  const FRICTION = 5.2, ACCELERATE = 5.5, AIR_ACCELERATE = 100, GRAVITY = 16;
  const STOP = 0.32, AIR = 0.12; // parts of the ride's speed: below STOP friction no longer weakens; AIR is what a key can give in the air
  const SLICE = 1 / 256; // a frame is moved in slices this long or shorter, so slow and fast screens move alike
  const BUFFER = 0.15; // a jump asked for this long before landing is done on landing
  const GRACE = 0.1; // this long after landing you still move as in the air, so a hop a little late loses nothing
  const TOP = 2; // the fastest you can go, in rides' speeds: bunnyhopping doubles a walk and no more
  const CONTROL = 6; // how fast the other keys do, when you are not strafing: a tap bends a jump, holding on turns it round
  const TURNING = 0.3, STRAFE = 0.15; // turning at least this fast (radians a second) with A or D is strafing, and for this long after
  const STEER = 25; // how fast W in the air turns your flight to the view, per second

  const still = { vx: 0, vz: 0, air: 0, rise: 0, asked: 0, grace: 0, strafe: 0 };
  const grounded = b => b.air === 0 && b.rise === 0;
  const speed = b => Math.hypot(b.vx, b.vz);
  /** A jump asked for once: a tap of Space, or a notch of the mouse wheel. */
  const press = b => { b.asked = BUFFER; };

  /** The way you face: where you are going, on the ground and in the air alike; null when (nearly) still, to stay as you were. */
  const heading = b => (speed(b) > 0.3 ? Math.atan2(b.vx, b.vz) : null);

  function accelerate(b, x, z, upTo, by) {
    const add = Math.min(by, upTo - (b.vx * x + b.vz * z));
    if (add > 0) { b.vx += x * add; b.vz += z * add; }
  }
  /** Only up and down: also used when you cannot walk, so a jump cut short by a duel still lands. */
  function fall(b, dt) {
    if (grounded(b)) return;
    b.rise -= GRAVITY * dt; b.air = Math.max(0, b.air + b.rise * dt);
    if (b.air === 0) { b.rise = 0; b.grace = GRACE; }
  }
  function slice(b, move, hold, ride, dt, go) {
    // The jump comes before friction, so a hop straight from the landing loses no speed.
    if (grounded(b) && (hold || b.asked > 0)) { b.rise = Math.sqrt(2 * GRAVITY * ride.jump); b.asked = 0; }
    b.asked = Math.max(0, b.asked - dt);
    const ground = grounded(b) && b.grace <= 0;
    if (grounded(b)) b.grace = Math.max(0, b.grace - dt);
    // Strafing needs some speed to begin with: below it, the keys give it.
    const strafing = !ground && b.strafe > 0 && Math.abs(move.x) > 0.3 && speed(b) > ride.speed * 0.8;
    if (strafing) move = { x: move.x, y: 0 };
    const sin = Math.sin(b.yaw), cos = Math.cos(b.yaw), l = Math.min(1, Math.hypot(move.x, move.y)), want = ride.speed * l;
    const x = l && (cos * move.x - sin * move.y) / l, z = l && (-sin * move.x - cos * move.y) / l;
    if (ground) {
      const v = speed(b), k = v ? Math.max(0, v - Math.max(v, ride.speed * STOP) * FRICTION * dt) / v : 0;
      b.vx *= k; b.vz *= k;
      accelerate(b, x, z, want, ACCELERATE * want * dt);
    } else if (move.y > 0.3 && Math.abs(move.x) <= 0.3) {
      // Forward in the air: the flight turns to the view, keeping its speed, and gains up to the ride's speed.
      const v = speed(b), k = 1 - Math.exp(-STEER * dt);
      if (v > 0) { const tx = x * v, tz = z * v; b.vx += (tx - b.vx) * k; b.vz += (tz - b.vz) * k; const w = speed(b); if (w) { b.vx *= v / w; b.vz *= v / w; } }
      accelerate(b, x, z, want, ACCELERATE * want * dt);
    } else if (!strafing) {
      // Any other key in the air: the flight bends to it, up to the ride's speed or the speed you had, never more.
      const v = Math.max(speed(b), want), k = l ? 1 - Math.exp(-CONTROL * l * dt) : 0;
      b.vx += (x * v - b.vx) * k; b.vz += (z * v - b.vz) * k;
    } else accelerate(b, x, z, Math.min(want, ride.speed * AIR), AIR_ACCELERATE * want * dt);
    const v = speed(b), most = ride.speed * TOP;
    if (v > most) { b.vx *= most / v; b.vz *= most / v; }
    go(b, b.vx * dt, b.vz * dt);
    fall(b, dt);
  }
  /**
   * Moves b ({ x, z, yaw, vx, vz, air, rise, asked, grace }) for dt seconds. turn: how far the view turns meanwhile; hold: the jump
   * is held down; ride: its speed and jump; go(b, dx, dz) moves b, minding the walls.
   */
  function step(b, { move, turn = 0, hold = false }, ride, dt, go) {
    const n = Math.max(1, Math.ceil(dt / SLICE));
    // Turning the way of the key; a mouse does not move on every frame, so it holds for a moment.
    b.strafe = -turn * Math.sign(move.x) > TURNING * dt ? STRAFE : Math.max(0, (b.strafe || 0) - dt);
    for (let i = 0; i < n; i++) { b.yaw += turn / n; if (dt > 0) slice(b, move, hold, ride, dt / n, go); }
  }
  const api = { BUFFER, GRACE, TOP, still, grounded, speed, heading, press, fall, step };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Move = api;
})(typeof window !== 'undefined' ? window : globalThis);
