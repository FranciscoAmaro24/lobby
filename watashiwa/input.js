/* Watashiwa's controls: the keyboard, any game controller the browser sees (a Joy-Con, for one), and a joystick on the
   screen dragged with the mouse or a finger. combine() has no page in it, so node tests it; attach() listens on the page.
   move.y is forward and move.x to the right, each from -1 to 1, and never longer than 1 together. */
(root => {
  const DEAD = 0.15, BUTTONS = 4;
  const clamp = (n, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, n));
  const num = v => Number.isFinite(v) ? clamp(v) : 0;
  const dead = v => Math.abs(v) < DEAD ? 0 : Math.sign(v) * (Math.abs(v) - DEAD) / (1 - DEAD);
  function deadStick(x, y) {
    const l = Math.hypot(x, y);
    if (l < DEAD) return { x: 0, y: 0 };
    const k = Math.min(1, (l - DEAD) / (1 - DEAD)) / l;
    return { x: x * k, y: y * k };
  }
  const KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  const DRAG = 0.006, LOCKED = 0.0022; // radians the view turns for each pixel: dragged, and locked to the mouse
  const WALKING = new Set([...Object.keys(KEYS), 'KeyQ', 'KeyE', 'Space']);

  /** keys: the codes held; pads: from navigator.getGamepads(); stick: the on-screen one; before: the last result. */
  function combine({ keys, pads, stick }, before = null) {
    let x = 0, y = 0, turn = 0;
    for (const k of keys || []) if (KEYS[k]) { x += KEYS[k][0]; y += KEYS[k][1]; }
    const l = Math.hypot(x, y); if (l) { x /= l; y /= l; }
    if ((keys || new Set()).has('KeyQ')) turn -= 1;
    if ((keys || new Set()).has('KeyE')) turn += 1;
    const pressed = Array(BUTTONS).fill(false);
    for (const p of pads || []) {
      if (!p || !p.axes) continue;
      const s = deadStick(num(p.axes[0]), -num(p.axes[1])); // pushed up is forward
      x += s.x; y += s.y;
      turn += dead(num(p.axes[2]));
      for (let i = 0; i < BUTTONS; i++) if (p.buttons?.[i]?.pressed) pressed[i] = true;
    }
    if (stick) { x += num(stick.x); y += num(stick.y); }
    const total = Math.hypot(x, y); if (total > 1) { x /= total; y /= total; }
    const choose = pressed.findIndex((p, i) => p && !before?.pressed?.[i]);
    // jump: the press of Space or the bottom button; hold: for as long as one is held. (In a duel the button chooses instead.)
    const space = !!keys?.has('Space');
    const jump = (space && !before?.space) || (pressed[0] && !before?.pressed?.[0]);
    return { move: { x: x + 0, y: y + 0 }, turn: clamp(turn) + 0, choose: choose < 0 ? null : choose, pressed, space, jump: !!jump, hold: space || pressed[0] };
  }

  /**
   * Listens on the page. turnKeys: whether Q and E turn the view. typing(): true while an answer is being typed, so its letters do not walk.
   * read() gives combine()'s result and look, how far the mouse or a finger turned the view since the last read, in radians
   * to the right, and tilt, the same downwards. A notch of the mouse wheel, either way, is a press of the jump.
   */
  function attach(element, { typing = () => false, turnKeys = true } = {}) {
    const held = new Set(), doc = element.ownerDocument, win = doc.defaultView;
    let before = null, look = 0, tilt = 0, stick = null, looking = null, tapped = false;
    const down = e => {
      if (typing() || !WALKING.has(e.code) || (!turnKeys && /^Key[QE]$/.test(e.code)) || e.metaKey || e.ctrlKey) return;
      if (e.code === 'Space' && /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName)) return; // Space still presses buttons
      held.add(e.code); e.preventDefault();
      if (e.code === 'Space' && !e.repeat) tapped = true; // a quick tap can be over before the next frame reads the keys
    };
    const up = e => held.delete(e.code);
    const clear = () => held.clear();
    // The joystick: a square in the bottom left; dragging from its middle walks, up to its edge.
    const pad = doc.createElement('div'), knob = doc.createElement('div');
    pad.className = 'joystick'; knob.className = 'knob'; pad.append(knob); pad.setAttribute('aria-hidden', 'true');
    element.append(pad);
    const place = (dx, dy) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; };
    pad.addEventListener('pointerdown', e => {
      if (stick) return; // one finger at a time
      pad.setPointerCapture(e.pointerId); e.preventDefault();
      const move = ev => {
        if (ev.pointerId !== e.pointerId) return;
        const r = pad.getBoundingClientRect(), half = r.width / 2;
        const dx = clamp(ev.clientX - r.left - half, -half, half), dy = clamp(ev.clientY - r.top - half, -half, half);
        stick = { x: dx / half, y: -dy / half }; place(dx, dy);
      };
      move(e);
      const ends = ['pointerup', 'pointercancel'], stop = ev => { if (ev.pointerId !== e.pointerId) return; stick = null; place(0, 0); pad.removeEventListener('pointermove', move); for (const t of ends) pad.removeEventListener(t, stop); };
      pad.addEventListener('pointermove', move); for (const t of ends) pad.addEventListener(t, stop);
    });
    const wheel = e => { if (e.deltaY && !e.ctrlKey && !typing()) tapped = true; };
    // Dragging anywhere else turns the camera; while the page has the mouse locked (app.js), moving it is enough.
    // looking: the one pointer that does; the finger on the joystick, or a third one, must not turn the view as well.
    let lastX = null, lastY = 0;
    const turnDown = e => { if (looking !== null) return; if (e.target === element || e.target.tagName === 'CANVAS') { lastX = e.clientX; lastY = e.clientY; looking = e.pointerId; } };
    const turnMove = e => {
      if (doc.pointerLockElement) { look += e.movementX * LOCKED; tilt += e.movementY * LOCKED; lastX = null; return; }
      if (e.pointerId === looking && lastX !== null) { look += (e.clientX - lastX) * DRAG; tilt += (e.clientY - lastY) * DRAG; lastX = e.clientX; lastY = e.clientY; }
    };
    const turnUp = e => { if (e.pointerId === looking) looking = lastX = null; };
    win.addEventListener('keydown', down); win.addEventListener('keyup', up); win.addEventListener('blur', clear);
    win.addEventListener('wheel', wheel, { passive: true });
    element.addEventListener('pointerdown', turnDown); win.addEventListener('pointermove', turnMove); win.addEventListener('pointerup', turnUp); win.addEventListener('pointercancel', turnUp);
    return {
      read() {
        if (typing()) held.clear();
        const pads = win.navigator.getGamepads ? [...win.navigator.getGamepads()] : [];
        const r = before = { ...combine({ keys: held, pads, stick }, before), look, tilt };
        if (tapped && !typing()) r.jump = true;
        look = tilt = 0; tapped = false;
        return r;
      },
      /** A jump from the screen's own button. */
      jump() { tapped = true; },
      detach() {
        win.removeEventListener('keydown', down); win.removeEventListener('keyup', up); win.removeEventListener('blur', clear);
        win.removeEventListener('wheel', wheel);
        element.removeEventListener('pointerdown', turnDown); win.removeEventListener('pointermove', turnMove); win.removeEventListener('pointerup', turnUp); win.removeEventListener('pointercancel', turnUp);
        pad.remove();
      },
    };
  }
  const api = { DEAD, combine, attach };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Input = api;
})(typeof window !== 'undefined' ? window : globalThis);
