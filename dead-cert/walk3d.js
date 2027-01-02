/* Walking about behind the races, in 3D: the camera, your legs, and what you find out about whoever you stand in front of.
   The place is course3d.js, and the race and the families are show3d.js; this file joins them up and decides nothing about a race.
   It answers the same calls as scene.js, so the page (app.js) treats the two alike. Nothing here is loaded until someone comes in. */
(root => {
  'use strict';
  const T = root.THREE, { pick, random, mix, fill, COATS, NAMES } = root.Horses, { Words, Wizard } = root;
  const EYE = 1.7, SPEED = 5, SMOOTH = 1 / 48, QUICK = 14, FAR = 70, // QUICK: how soon you are at full speed
     HOP = 4.2, BODY = 1.55, OWN_WAY = 3, INSIDE = 1.5, BOX = 6, POST = 0.9, // the cart: the place at its rail, a family's part of it, and how far to keep from a post
    GRAVITY = 13, LYING = 1.3, HARD = 9.5, SAFE = 1.2, SPRING = 0.82, CLICK = 6; // LYING: seconds on your back after a knock; HARD: landing this fast knocks you over; SAFE: seconds without another knock; SPRING: of the enormous duck; CLICK: dots a pointer may move and still have clicked
  /** What is given up, bit by bit, when frames come too late: dots, and how often the shadows are drawn anew (every so many frames; 0 for no shadows). */
  const LEVELS = [{ dots: 1, shade: 2 }, { dots: 0.8, shade: 4 }, { dots: 0.62, shade: 4 }, { dots: 0.62, shade: 0 }, { dots: 0.45, shade: 0 }];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };

  /** The fans who are nobody's family: the same ones for the same race. */
  function crowdOf(seed, spots, taken) {
    const rng = random(mix(seed, 707)), names = NAMES.filter(n => !taken.has(n)), hats = ['bowler', 'cap', 'fascinator', 'bonnet', 'party', 'propeller', undefined], lines = { ...Words.fans };
    return spots.map(spot => {
      if (spot.kind === 'wizard') return { ...spot, name: Wizard.NAME, sex: 'm', lines: lines.wizard, next: 0, look: { coat: ['#b9b6b0', '#f3f1ea'], hat: 'wizard', scarf: '#5b2a86', size: 1.05, quirk: 'plain' }, beat: 0 };
      const sex = rng() < 0.5 ? 'm' : 'f', name = names.splice(Math.floor(rng() * names.length), 1)[0], all = [...(lines[spot.kind] || []), ...lines.any], first = Math.floor(rng() * all.length);
      return { ...spot, name, sex, lines: all, next: first, look: { coat: pick(rng, COATS), hat: pick(rng, hats), size: 0.8 + rng() * 0.25, simple: true }, beat: rng() * 9 };
    });
  }

  /**
   * box: the element to fill. on: { horse(i) -> an element with all there is to know and the bets, epitaph(name) -> text or null,
   * family(i) -> the horse, act(name) for sounds, closed(), house() -> the shared course or null when alone, me() -> your name,
   * advice() -> what the wizard has to say about the next race, or null, person(name) -> what is known of them, worn() -> what you have on (bag.js), join() to go to the shared course }.
   */
  function create(box, on) {
    const canvas = el('canvas', { id: 'yard' }), bubbles = el('div', { className: 'bubbles' }), panel = el('section', { className: 'found', hidden: true }), hint = el('p', { className: 'met' }), cart = el('button', { type: 'button', className: 'cart', textContent: 'Get in the cart' }), company = el('p', { className: 'company' }), join = el('button', { type: 'button', className: 'join', textContent: 'Walk with others' });
    const bagButton = el('button', { type: 'button', className: 'things' }), aim = el('div', { className: 'aim', hidden: true }), using = el('div', { className: 'using', hidden: true }), useButton = el('button', { type: 'button', textContent: 'Use' }), hangButton = el('button', { type: 'button', textContent: 'Leave it hanging', hidden: true }); using.append(hangButton, useButton);
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'The racecourse in 3D. What you stand in front of is described in words.');
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' }); // throws where there is no 3D
    const coarse = matchMedia('(pointer: coarse)').matches, shadows = !coarse;
    const most = Math.min(root.devicePixelRatio || 1, coarse ? 1.25 : 1.5); let level = 0, W = 0, H = 0;
    renderer.shadowMap.enabled = shadows; renderer.shadowMap.autoUpdate = false;
    bagButton.textContent = coarse ? 'Things' : 'Things (Q)'; box.append(canvas, bubbles, panel, hint, cart, company, join, bagButton, aim, using); join.hidden = Boolean(on.house()); join.addEventListener('click', on.join);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(62, 1, 0.1, 1200);
    const course = root.Course3D.create(scene, { sky: 0, shadows }), show = root.Show3D.create(scene, course, { calm: calm.matches });
    const you = { x: course.start.x, z: course.start.z, yaw: course.start.yaw, tilt: 0, up: 0, rise: 0, riding: false, bob: 0, vx: 0, vz: 0, down: 0, safe: 0, fling }, pace = { x: 0, y: 0 };
    const people = root.People3D.create(scene, course, on), mirror = root.People3D.mirror(scene, course.mirror, { sharp: coarse ? 0.7 : 0.85, smooth: coarse ? 0 : 4 });
    if (on.house()) { const beside = course.block(you.x + (Math.random() - 0.5) * 4, you.z + (Math.random() - 0.5) * 4, 0.4); you.x = beside.x; you.z = beside.z; } // not all on one spot
    const input = root.Input.attach(box, { turnKeys: false, typing: () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) });
    let told = 0, t = 0, seed = 0, horses = [], crowd = [], stones = [], extras = [], here = null, met = new Set(), says = [], over = false, racing = false, moved = false, looked = 0;

    const toys = root.Toys3D.create(scene, course, { on, you, people, camera, targets, side: coarse ? 1 : -1 }); // on a computer the card lies over the right hand

    // ---------- what is in your hand, and your bag ----------
    let bag = null;
    /** Thrown off your feet by something: v is how fast, in metres a second. soft: only pushed (your own shot). */
    function fling(v, soft = false) {
      if (you.riding || (!soft && you.safe > 0)) return; you.vx += v[0]; you.vz += v[2]; you.rise = Math.max(-20, Math.min(18, you.rise + v[1])); you.up += 0.01; const fast = Math.hypot(you.vx, you.vz); if (fast > 22) { you.vx *= 22 / fast; you.vz *= 22 / fast; }
      if (!soft && Math.hypot(...v) > 7) { you.down = LYING; you.safe = LYING + SAFE; on.act('thud'); }
    }
    /** The fans and horses, who have opinions about being hit. */
    function targets() {
      const list = crowd.filter(c => c.model).map(c => ({ x: c.x, z: c.z, high: 1.3, ouch() { c.jolt = 0.5; if (c.kind === 'wizard') say3(`other ${c.name}`, 'I FORESAW THIS', { x: c.x, z: c.z, other: c }); else say3(`other ${c.name}`, pick(Math.random, Words.ouch), { x: c.x, z: c.z, other: c }); on.act('neigh'); } }));
      for (const h of show.horses) if (h.home) { const d = course.stalls[h.i].door; list.push({ x: d.x, z: d.z, high: 1.5, ouch() { show.pat(h.i); on.act('neigh'); say3(`horse ${h.i}`, pick(Math.random, Words.ouch), { kind: 'horse', x: d.x, z: d.z }); } }); }
      return list;
    }
    function holdNow() { const id = root.Bag.worn().tool || null; if (id !== toys.held) toys.hold(id); aim.hidden = !toys.held; using.hidden = !(coarse && toys.held); canvas.style.cursor = toys.held ? 'crosshair' : ''; }
    const unlisten = root.Bag.changed(holdNow); holdNow();
    function openBag() { if (bag) return shutBag(); toys.press(false); box.classList.add('packing'); bag = root.Bag.open(box, { put: kind => { if (you.riding) ride(); toys.spawn(kind); }, clear: () => toys.clear(), close: shutBag }); }
    function shutBag() { bag?.close(); bag = null; box.classList.remove('packing'); }
    bagButton.addEventListener('click', () => { openBag(); bagButton.blur(); });
    useButton.addEventListener('pointerdown', e => { e.preventDefault(); useButton.setPointerCapture(e.pointerId); toys.press(true); }); for (const up of ['pointerup', 'pointercancel']) useButton.addEventListener(up, () => toys.press(false)); useButton.addEventListener('contextmenu', e => e.preventDefault());
    hangButton.addEventListener('click', () => toys.freeze());
    // A click, or a tap, uses it on what is under the pointer; dragging looks around, as without a tool. What goes on for as long as it is held (a wind)
    // starts at once. The right button leaves what the beam holds hanging. The mouse is never locked: getting it back takes Escape, which also ends a full screen.
    let pressed = null;
    const pointAt = e => { const r = canvas.getBoundingClientRect(); toys.point({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }); aim.style.visibility = 'hidden'; }, noPoint = () => { toys.point(null); aim.style.visibility = ''; };
    const pointerDown = e => {
      if (!toys.held) return; if (e.button === 2) return void toys.freeze(); if (e.button || pressed) return;
      pressed = { id: e.pointerId, x: e.clientX, y: e.clientY, still: true }; if (e.pointerType === 'mouse') { pointAt(e); if (toys.lasts) toys.press(true); }
    };
    const pointerMove = e => { if (pressed?.id === e.pointerId && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > CLICK) pressed.still = false; if (e.pointerType === 'mouse') { if (e.target === canvas) pointAt(e); else if (!pressed) noPoint(); } };
    const pointerUp = e => {
      if (pressed?.id !== e.pointerId) return; const { still } = pressed; pressed = null; if (e.pointerType === 'mouse') toys.press(false);
      if (still && e.type === 'pointerup' && !(toys.lasts && e.pointerType === 'mouse')) { pointAt(e); toys.use(); if (e.pointerType !== 'mouse') noPoint(); }
    };
    const menu = e => { if (toys.held) e.preventDefault(); }, listeners = [[canvas, 'pointerdown', pointerDown], [root, 'pointermove', pointerMove], [root, 'pointerup', pointerUp], [root, 'pointercancel', pointerUp], [canvas, 'contextmenu', menu]];
    for (const [on, what, f] of listeners) on.addEventListener(what, f);

    // ---------- who and what is here ----------
    function set(field, graves, sky, more = {}) {
      const fresh = field !== horses; horses = field; seed = more.seed ?? 0; show.set(field, graves, sky); // which paints the stalls and the stand as well
      if (fresh) {
        told = 0; met = new Set(); says = []; look(null);
        for (const c of crowd) root.Kit3D.remove(c.model.group);
        crowd = crowdOf(seed, course.crowd, new Set(field.map(h => h.name)));
        for (const c of crowd) { c.model = root.Horse3D.make(c.look); c.model.group.position.set(c.x, 0, c.z); c.model.group.rotation.y = c.yaw; scene.add(c.model.group); }
      }
      for (const e of extras) root.Kit3D.remove(e); extras = []; stones = [];
      const fallen = (more.fallen || []).slice(-40).reverse(), hall = (more.hall || []).slice(-30).reverse(), JAR = { confetti: '#c4457a', carrots: '#ee7a1d', ponies: '#7a4526', popcorn: '#ffe08a', ducks: '#f4c61e' };
      course.graves(fallen.length).forEach((g, k) => { const s = root.Horse3D.prop('stone', { name: fallen[k].name }); s.position.set(g.x, 0, g.z); s.rotation.y = g.yaw; scene.add(s); extras.push(s); stones.push({ ...g, ...fallen[k] }); });
      course.jars(hall.length).forEach((j, k) => { const s = root.Horse3D.prop('jar', { colour: JAR[hall[k].into] || '#cfd8ee' }); s.position.set(j.x, j.y, j.z); scene.add(s); extras.push(s); });
      hintNow();
    }
    const place = new T.Vector3();
    /** Everything you could be standing in front of: { key, x, z, reach }. */
    function near() {
      const list = [];
      if (you.riding && racing) return list; // nothing in front of the race
      for (const h of show.horses) if (h.home) { const d = course.stalls[h.i].door; list.push({ key: `horse ${h.i}`, kind: 'horse', i: h.i, x: d.x, z: d.z, reach: 3 }); }
      for (const f of show.fans) { if (!f.group.visible) continue; f.group.getWorldPosition(place); if (Math.abs(place.x - you.x) < 7) list.push({ key: `fan ${f.i} ${f.k}`, kind: 'fan', fan: f, x: place.x, z: place.z, reach: 4.6 }); }
      for (const c of crowd) list.push({ key: `other ${c.name}`, kind: 'other', other: c, x: c.x, z: c.z, reach: c.kind === 'wizard' ? 4.6 : 3 });
      for (const o of people.others) if (o.group.visible) { const p = o.group.position; list.push({ key: `person ${o.tab}`, kind: 'person', person: o, x: p.x, z: p.z, reach: 3.4 }); }
      stones.forEach((s, k) => list.push({ key: `stone ${k}`, kind: 'stone', stone: s, x: s.x, z: s.z, reach: 2 }));
      for (const s of course.spots) list.push({ key: s.title, kind: s.mirror ? 'mirror' : 'spot', spot: s, x: s.x, z: s.z, reach: s.r, low: 1.5 });
      return list;
    }
    /** The nearest, and rather what you look at than what is behind you. The one shown now is not dropped for nothing. */
    function findHere() {
      let best = null, least = Infinity;
      for (const p of near()) {
        const dx = p.x - you.x, dz = p.z - you.z, far = Math.hypot(dx, dz); if (far > p.reach) continue;
        const facing = far < 0.4 ? 1 : (-Math.sin(you.yaw) * dx - Math.cos(you.yaw) * dz) / far, score = far + (1 - facing) * 1.8 + (p.low || 0) - (here?.key === p.key ? 0.5 : 0);
        if (facing > -0.2 && score < least) { least = score; best = p; }
      }
      return best;
    }

    // ---------- what is said about it ----------
    const button = (text, act) => { const b = el('button', { type: 'button', textContent: text }); b.addEventListener('click', act); return b; };
    /** Room for one thing to do with whoever is here; the E key does it as well. */
    let action = null;
    function look(p) {
      here = p; action = null; panel.hidden = !p; if (!p) return panel.replaceChildren();
      met.add(p.key); hintNow(); const parts = [];
      if (p.kind === 'person') { parts.push(el('h3', { textContent: p.person.name }), on.person(p.person.name)); action = ['Wave', () => people.wave()]; }
      else if (p.kind === 'mirror') { parts.push(el('h3', { textContent: 'Mirror' }), el('p', { className: 'chat', textContent: p.spot.text })); action = ['Turn round', () => people.spin()]; }
      else if (p.kind === 'horse') { const h = horses[p.i]; parts.push(on.horse(p.i)); action = ['Stroke', () => { show.pat(p.i); on.act('pat'); say3(p.key, fill(pick(Math.random, Words.pats), h), p); }]; }
      else if (p.kind === 'fan') {
        const { member, i, k } = p.fan, h = horses[i];
        parts.push(el('h3', { textContent: fill(`{name}'s ${member.role}`, h) }), el('p', { textContent: fill(Words.families[member.role] || Words.families.cousin, h) }));
        action = you.riding ? null : ['Talk', () => show.say(i, fill(pick(Math.random, k === 1 ? Words.cheer.child : [...(Words.cheer[member.role] || []), ...Words.cheer.any]), h).toUpperCase(), 2.4)];
      } else if (p.kind === 'other' && p.other.kind === 'wizard') {
        const tips = on.advice(), w = p.other, k = tips?.length ? told % tips.length : 0;
        parts.push(el('h3', { textContent: w.name }), el('p', { className: 'chat', textContent: 'Sees all. Some of it is even there.' }));
        parts.push(el('p', { className: 'tip', textContent: racing ? 'Not now. I am watching it happen. I knew it would, whatever it is.' : tips?.length ? tips[k] : 'The mist is thick. Give it a moment.' }));
        if (!racing && tips?.length) action = [`Ask more, ${k + 1} of ${tips.length}`, () => { told++; say3(p.key, w.lines[w.next++ % w.lines.length], p); look(p); }];
      } else if (p.kind === 'other') { parts.push(el('h3', { textContent: p.other.name }), el('p', { textContent: fill(pick(random(mix(seed, p.other.name.length, p.other.next)), Words.bios), p.other) })); action = ['Talk', () => { const c = p.other; say3(p.key, fill(c.lines[c.next++ % c.lines.length], c), p); }]; }
      else if (p.kind === 'stone') parts.push(el('h3', { textContent: p.stone.name }), el('p', {}, el('q', { textContent: p.stone.words })), el('p', { textContent: `Race ${p.stone.race}, ${Words.how[p.stone.how] || 'the track'}. ${root.Rites.of(p.stone.name).title}.` }));
      else parts.push(el('h3', { textContent: p.spot.title }), el('p', { textContent: p.spot.text }));
      const does = [];
      if (action) does.push(button(coarse ? action[0] : `${action[0]} (E)`, action[1]));
      if (p.kind === 'mirror') does.push(el('a', { href: '/faces/', textContent: 'Change your face' }));
      if (does.length) parts.push(el('p', { className: 'does' }, ...does));
      panel.replaceChildren(...parts);
    }
    function say3(key, text, p) { says = says.filter(s => s.key !== key).slice(-3); says.push({ key, text, at: new T.Vector3(p.x, p.kind === 'horse' ? 2.3 : p.other?.kind === 'wizard' ? 3.1 : 2.15, p.kind === 'horse' ? p.z - 2.4 : p.z), left: 3 }); }
    function hintNow() {
      if (!moved && !coarse && !met.size) { hint.textContent = 'W A S D to walk, drag to look around, E to say hello, B to bet, Q for your things'; return; }
      const of = kind => [...met].filter(k => k.startsWith(kind)).length, fans = of('fan') + of('other');
      hint.textContent = `Met: ${of('horse')} of 6 horses, ${fans} of ${24 + crowd.length} fans`;
    }
    /** Who else is here, in a line at the top. */
    function companyNow() {
      const house = on.house(), names = [...new Set(people.others.map(o => o.name))], text = !house ? '' : house.lost ? 'The others cannot be reached. Trying again.' : names.length ? `Here with you: ${names.slice(0, 4).join(', ')}${names.length > 4 ? ` and ${names.length - 4} more` : ''}` : 'Nobody else is walking around yet';
      company.hidden = !text; if (company.textContent !== text) company.textContent = text;
    }
    /** A place at the rail of the cart, never with a post before your eyes: those stand between the boxes. way: which side of one to come out, 0 for the nearest. */
    function seat(at, way = 0) {
      const x = Math.max(POST, Math.min(course.stand.width - POST, at)), post = Math.round(x / BOX) * BOX, off = x - post;
      if (Math.abs(off) >= POST) return x;
      return post + (post <= 0 ? 1 : post >= course.stand.width ? -1 : Math.sign(way || off || 1)) * POST;
    }
    /** Into the families' cart, which goes along with the race, or out of it. It can be done from anywhere. */
    function ride() {
      you.riding = !you.riding; you.up = you.rise = 0;
      if (you.riding) { you.yaw = Math.PI; you.tilt = -0.08; const at = you.x - course.stand.group.position.x; you.slide = seat(at > 0 && at < course.stand.width ? at : BOX * (1.5 + Math.floor(Math.random() * 4)) + (Math.random() - 0.5) * 3); // somewhere near the middle, and not all in one place
        looked = 0; } else { you.z = -11; const free = course.block(you.x, you.z, 0.4); you.x = free.x; you.z = free.z; you.yaw = Math.PI; }
      cart.textContent = you.riding ? 'Get out of the cart' : 'Get in the cart'; look(null);
    }
    cart.addEventListener('click', () => { ride(); cart.blur(); });
    const key = e => {
      if (e.repeat || e.metaKey || e.ctrlKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.code === 'KeyE') action?.[1](); else if (e.code === 'KeyQ') openBag(); else if (e.code === 'KeyF') toys.press(true); else if (e.code === 'KeyG') toys.freeze();
      else if (/^Digit[1-9]$/.test(e.code)) { const id = root.Bag.tools()[e.code[5] - 1]; if (id) root.Bag.wear(id); }
    };
    const keyUp = e => { if (e.code === 'KeyF') toys.press(false); };
    addEventListener('keydown', key); addEventListener('keyup', keyUp);

    // ---------- moving ----------
    function walk(dt) {
      const c = input.read(); you.yaw -= c.look + c.turn * 2 * dt; you.tilt = Math.max(-0.9, Math.min(0.9, you.tilt - (c.tilt || 0)));
      // Off and to a stop in a few frames, not in one.
      const soon = 1 - Math.exp(-dt * QUICK); for (const a of ['x', 'y']) { pace[a] += (c.move[a] - pace[a]) * soon; if (!c.move[a] && Math.abs(pace[a]) < 0.01) pace[a] = 0; }
      if (you.down) { you.down = Math.max(0, you.down - dt); pace.x = pace.y = 0; c.jump = false; } you.safe = Math.max(0, you.safe - dt);
      const sin = Math.sin(you.yaw), cos = Math.cos(you.yaw), go = Math.min(1, Math.hypot(pace.x, pace.y));
      const dx = (cos * pace.x - sin * pace.y) * SPEED * dt, dz = (-sin * pace.x - cos * pace.y) * SPEED * dt;
      if (c.look || c.tilt || c.turn) looked = OWN_WAY; else looked -= dt;
      if (you.riding) { // along the rail inside the cart, and no further
        // Your eyes follow the race, unless you have just looked elsewhere yourself.
        if (racing && looked < 0 && show.focus) {
          const want = Math.atan2(-(show.focus.x - you.x), -(show.focus.z - you.z)), turn = Math.atan2(Math.sin(want - you.yaw), Math.cos(want - you.yaw)), k = Math.min(1, dt * 3);
          you.yaw += turn * k; you.tilt += (-0.12 - you.tilt) * k;
        }
        you.slide = seat(you.slide + dx, dx); you.x = course.stand.group.position.x + you.slide; you.z = course.stand.group.position.z + INSIDE; return;
      }
      let x = you.x + dx + you.vx * dt, z = you.z + dz + you.vz * dt; const under = toys.world.under(you.x, you.z, you.up), air = you.up > under.top + 0.02, slow = Math.exp(-dt * (air ? 0.4 : 5)); you.vx *= slow; you.vz *= slow; if (Math.hypot(you.vx, you.vz) < 0.05) you.vx = you.vz = 0;
      for (const o of crowd) { // round the other fans, whose heads stick out in front
        const ox = x - o.x - Math.cos(o.yaw) * 0.35, oz = z - o.z + Math.sin(o.yaw) * 0.35, far = Math.hypot(ox, oz); if (far < BODY && far > 0.01) { x += ox / far * (BODY - far); z += oz / far * (BODY - far); }
      }
      const past = toys.world.shove(x, z, you.up, dt ? (x - you.x) / dt : 0, dt ? (z - you.z) / dt : 0), free = course.block(past.x, past.z, 0.4); you.x = free.x; you.z = free.z;
      if (dx || dz) moved = true;
      const ground = toys.world.under(you.x, you.z, you.up), stands = you.up <= ground.top + 0.02;
      if (c.jump && stands) { you.rise = HOP; you.up = ground.top + 0.021; }
      if (you.rise > 0 || you.up > ground.top) {
        you.rise -= GRAVITY * dt; you.up += you.rise * dt;
        if (you.up <= ground.top) {
          const fast = -you.rise; you.up = ground.top; you.rise = 0;
          if (ground.toy?.kind === 'duck' && fast > 2) { you.rise = Math.min(13, fast * SPRING + 2.4); you.up += 0.021; on.act('boing'); } else if (fast > HARD && !you.down) { you.down = LYING * 0.7; on.act('thud'); }
        }
      } else { you.up = ground.top; you.rise = 0; }
      you.bob += go * dt * 9;
    }
    function resize() {
      const w = box.clientWidth, h = box.clientHeight; if (w === W && h === H) return;
      W = w; H = h; renderer.setPixelRatio(most * LEVELS[level].dots); renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.fov = w < h ? 74 : 62; camera.updateProjectionMatrix();
    }
    const spoken = [];
    function drawSpeech(dt) {
      says = says.filter(s => (s.left -= dt) > 0); const all = [...show.speech, ...says]; let used = 0;
      for (const s of all) {
        place.copy(s.at); const far = place.distanceTo(camera.position); if (far > FAR) continue;
        place.project(camera); if (place.z > 1 || Math.abs(place.x) > 1.05 || place.y < -1.1 || place.y > 3) continue; // above the screen it is shown at the top
        const b = spoken[used] ||= bubbles.appendChild(el('p')); used++; if (b.textContent !== s.text) b.textContent = s.text;
        const half = Math.min(150, W / 2 - 8), x = Math.max(half * 0.6, Math.min(W - half * 0.6, (place.x + 1) / 2 * W)); b.hidden = false; b.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${Math.max(64, (1 - place.y) / 2 * H).toFixed(1)}px)`;
      }
      for (let k = used; k < spoken.length; k++) spoken[k].hidden = true;
    }

    // ---------- keeping up ----------
    const suns = []; scene.traverse(o => { if (o.isDirectionalLight && o.castShadow) suns.push(o); });
    let mean = 0, rest = 2, first = 0, given = false, slowFor = 0, before = 0; // rest: seconds before it is judged (again)
    function setLevel(n) { level = n; W = 0; for (const s of suns) s.castShadow = LEVELS[n].shade > 0; mean = 0; rest = 1.5; }
    /** late: the seconds since the last frame. If giving things up does not help at all, the screen itself is this slow (a phone saving its battery), and all of it comes back. */
    function keepUp(late) {
      if (given || late > 0.25) return; if (rest > 0) { rest -= late; return; }
      mean = mean ? mean + (late - mean) * 0.03 : late; if ((mean > SMOOTH ? slowFor += late : slowFor = 0) < 1) return; slowFor = 0;
      if (!level) first = mean;
      if (level < LEVELS.length - 1) setLevel(level + 1); else { given = true; if (mean > first * 0.85) setLevel(0); }
    }
    let check = 0, seen = null, drawn = 0, lying = 0;
    const inMirror = yes => { people.show(yes); toys.show(yes); };
    function frame(dt, view) {
      if (over) return; t += dt; resize(); walk(dt);
      // The page hands over the same view each time; who is looking goes with it.
      if (view !== seen) { seen = view; } view.visitor = you;
      course.frame(dt, { t, x: you.x }); show.frame(dt, view); if (racing !== Boolean(view.race)) { racing = !racing; if (here?.other?.kind === 'wizard') look(here); }
      if (you.riding) you.x = course.stand.group.position.x + you.slide;
      for (const c of crowd) {
        const far = Math.hypot(c.x - you.x, c.z - you.z); c.model.group.visible = far < 130; if (c.jolt) { c.jolt = Math.max(0, c.jolt - dt); c.model.group.position.y = Math.sin(c.jolt / 0.5 * Math.PI) * 0.5; } if (far > 60 && Math.random() < 0.6) continue;
        const turn = far < 5 ? Math.atan2(-(you.z - c.z), you.x - c.x) - c.yaw : 0, side = Math.atan2(Math.sin(turn), Math.cos(turn));
        c.model.pose({ t: t + c.beat, look: Math.max(-0.9, Math.min(0.9, side)), bow: Math.max(0, Math.sin(t * 0.4 + c.beat)) * 0.15, mouth: here?.other === c && says.some(s => s.key === here.key) && Math.sin(t * 12) > 0, joy: racing && c.kind === 'rail' ? 0.6 : 0 });
      }
      const sway = calm.matches ? 0 : Math.sin(you.bob) * 0.035, jolt = calm.matches ? 0 : (show.shake || 0) * 0.12;
      camera.position.set(you.x + (Math.random() - 0.5) * jolt, EYE + you.up + sway + (you.riding ? course.stand.floor : 0) + (Math.random() - 0.5) * jolt, you.z);
      // Knocked over, you lie on your back and look at the sky for a while.
      lying += ((you.down > 0 ? 1 : 0) - lying) * Math.min(1, dt * 8); if (lying < 0.005) lying = 0; camera.position.y -= lying * 1.25;
      camera.rotation.set(you.tilt + lying * (0.75 - you.tilt * 0.6), you.yaw, calm.matches ? 0 : lying * 0.35, 'YXZ'); camera.updateMatrixWorld(); people.frame(dt, you); toys.frame(dt); hangButton.hidden = !toys.carried;
      if ((check -= dt) < 0) { check = 0.15; const p = findHere(); if (p?.key !== here?.key) look(p); companyNow(); }
      canvas.style.filter = show.dim > 0.01 ? `brightness(${(1 - 0.45 * show.dim).toFixed(2)}) saturate(${(1 - 0.3 * show.dim).toFixed(2)})` : '';
      const { shade } = LEVELS[level]; renderer.shadowMap.needsUpdate = shade > 0 && drawn % shade === 0;
      if (drawn++) mirror.draw(renderer, camera, inMirror); renderer.render(scene, camera); drawSpeech(dt);
      const at = performance.now(); if (before) keepUp((at - before) / 1000); before = at;
    }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); on.closed(); });
    return {
      set, frame,
      say: (...a) => show.say(...a), explode: (...a) => show.explode(...a), hush: () => show.hush(), bury: g => show.bury(g), dust: (...a) => show.dust(...a),
      seat, mood: (i, change) => show.mood(i, change),
      /** The prices or the bets have changed. */
      refresh() { if (here?.kind === 'horse' || here?.kind === 'person' || here?.other?.kind === 'wizard') look(here); },
      ride() { if (!you.riding) ride(); },
      /** Something done by someone else (toys3d.js). */
      did: d => toys.did(d),
      /** Closes the bag, if it is open. True if it was. */
      back() { if (!bag) return false; shutBag(); return true; },
      close() {
        over = true; removeEventListener('keydown', key); removeEventListener('keyup', keyUp); for (const [on, what, f] of listeners) on.removeEventListener(what, f); unlisten(); shutBag(); input.detach(); for (const e of [canvas, bubbles, panel, hint, cart, company, join, bagButton, aim, using]) e.remove(); toys.close(); people.close(); mirror.close();
        scene.traverse(o => { o.geometry?.dispose(); }); renderer.dispose(); renderer.forceContextLoss();
      },
      you, people, toys, mirror, course, show, scene, camera, renderer, get here() { return here; }, get level() { return level; }, get crowd() { return crowd; },
    };
  }
  root.Walk3D = { create };
})(window);
