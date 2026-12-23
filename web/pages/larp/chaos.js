/* Makes the leaderboard look as if it caught a virus. All pretend: nothing here opens, downloads or sends anything.
   The button in the corner (or Esc) cures it, and this browser remembers. It starts cured for people who ask for less motion. */
(function () {
  'use strict';
  const KEY = 'larp.cured', still = matchMedia('(prefers-reduced-motion: reduce)');
  const any = list => list[Math.floor(Math.random() * list.length)], between = (a, b) => a + Math.random() * (b - a);
  function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }
  const small = () => innerWidth < 600;
  const THINGS = ['🐉', '🔥', '👑', '💀', '⭐', '💥', '🗿', '🫖', '🥋', '🍣', '🦖', '💎', '🚨', '🧃', 'ゴ', 'ド', 'あ', 'ア', '無', '駄'];
  let layer = null, timers = [], frame = 0, bouncers = [], info = null, sparkAt = 0;

  const remembered = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const remember = v => { try { localStorage.setItem(KEY, v); } catch { /* then it is asked again */ } };
  const button = el('button', { id: 'cure', type: 'button', onclick: () => (layer ? cure() : infect()) });
  document.body.append(button);
  const label = () => { button.textContent = layer ? '💉 Cure the virus' : '☣️ Release the virus'; };

  // ---------- pop-ups ----------
  function messages() {
    const { people, of, unit = 'kana', speed } = info, [first, second] = people, last = people[people.length - 1], me = people.find(p => p.me) || last, who = any(people);
    const ahead = first.score - me.score;
    return [
      ['DRAGON.EXE', `🐉 ${Math.floor(between(3, 900))} dragons found on this computer.`, ['Feed them', 'Also feed them']],
      ['CONGRATULATIONS!!!', `You are the 1,000,000th larper! You have won 1 (one) ${any(['kana', 'dragon', 'kettle', 'sock', 'ゴ'])}.`, ['Claim', 'CLAIM HARDER']],
      ['LARP ALERT', me === first ? 'You are first. Everyone is coming for you. EVERYONE.' : `${first.name} is ${ahead} ${unit} ahead of you and is laughing.`, ['Cry', 'Study']],
      ['Installing more dragon', 'bar', ['Cancel (does nothing)']],
      ['Hot kana in your area', `${any(['ぬ', 'め', 'シ', 'ツ', 'ソ', 'ン'])} is 2 km away and wants to be confused with another kana.`, ['Read it', 'Panic']],
      ['ゴゴゴゴゴゴ', 'This window is menacing you.', ['Be menaced']],
      ['Battery low', `Your stand is at ${Math.floor(between(1, 9))}%. Please plug in your stand.`, ['Plug in', 'ORA']],
      ['Critical error', `Error ${Math.floor(between(1000, 9999))}: ${who.name} is too powerful.`, ['OK', 'Not OK']],
      ['Free RAM', 'We have downloaded 64 GB of RAM. It is all dragons.', ['Thank you']],
      ['BREAKING NEWS', `${last.name} seen near a hiragana chart. Experts baffled.`, ['Wow', 'Wow but louder']],
      ['Terms and conditions', speed ? `By reading this you agree to read ${of + 100} ${unit} by yesterday.` : `By reading this you agree to learn all ${of} ${unit} by yesterday.`, ['Agree', 'Agree but scared']],
      ['Robaki', 'I am a kettle now. This is your fault. 🫖', ['Sorry']],
      second ? ['Rivalry detected', `${second.name} is only ${first.score - second.score} behind ${first.name}. FIGHT. FIGHT. FIGHT.`, ['Fight', 'Get popcorn']] : ['Lonely', 'There is nobody else here. Only dragons.', ['Hello, dragons']],
    ];
  }
  function popup(x, y) {
    if (!layer || layer.querySelectorAll('.pop').length >= (small() ? 10 : 30)) return;
    const [title, text, answers] = any(messages()), win = el('div', { className: 'pop' });
    // Closing one makes two more.
    const shut = () => { const b = win.getBoundingClientRect(); win.remove(); jolt(); for (let i = 0; i < 2; i++) popup(b.left + between(-160, 160), b.top + between(-120, 120)); };
    const press = t => el('button', { type: 'button', tabIndex: -1, textContent: t, onclick: shut });
    win.append(el('div', { className: 'pop-title' }, el('b', { textContent: title }), press('✕')),
      text === 'bar' ? el('div', { className: 'pop-text' }, 'Please do not turn off your dragon.', el('div', { className: 'load' }, el('i'))) : el('div', { className: 'pop-text', textContent: text }),
      el('div', { className: 'pop-buttons' }, ...answers.map(press)));
    const w = small() ? 210 : 270;
    win.style.cssText = `left:${Math.max(4, Math.min(innerWidth - w - 4, x ?? between(0, innerWidth - w)))}px;top:${Math.max(34, Math.min(innerHeight - 190, y ?? between(34, innerHeight - 190)))}px;width:${w}px;--hue:${Math.floor(between(0, 360))};--tilt:${between(-5, 5).toFixed(1)}deg`;
    drag(win);
    layer.append(win);
  }
  function drag(win) {
    win.addEventListener('pointerdown', e => {
      layer.append(win); // to the front
      if (e.target.tagName === 'BUTTON') return;
      e.preventDefault();
      const dx = e.clientX - win.offsetLeft, dy = e.clientY - win.offsetTop, go = m => { win.style.left = `${m.clientX - dx}px`; win.style.top = `${m.clientY - dy}px`; };
      const stop = () => { removeEventListener('pointermove', go); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); };
      addEventListener('pointermove', go); addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
    });
  }
  function jolt() { const m = document.querySelector('main'); m.classList.remove('jolt'); void m.offsetWidth; m.classList.add('jolt'); }

  // ---------- things that fly ----------
  function rain() {
    for (let i = 0; i < (small() ? 45 : 130); i++) {
      const n = el('i', { className: 'drop', textContent: any(THINGS) }), t = between(4, 13);
      n.style.cssText = `left:${between(-2, 100)}%;font-size:${between(14, i % 9 ? 36 : 84)}px;animation-duration:${t}s;animation-delay:${-between(0, t)}s;--spin:${Math.round(between(-720, 720))}deg;--drift:${Math.round(between(-120, 120))}px`;
      layer.append(n);
    }
  }
  function stampede() {
    for (let i = 0; i < (small() ? 3 : 6); i++) {
      const d = info.dragon(142 + i * 67), box = el('div', { className: `flight${i % 2 ? ' back' : ''}` }, d), t = between(6, 13);
      box.style.cssText = `top:${8 + i * (small() ? 28 : 15)}%;width:${between(260, small() ? 340 : 760)}px;animation-duration:${t}s;animation-delay:${-between(0, t)}s`;
      layer.append(box);
    }
  }
  function heads() {
    bouncers = Array.from({ length: small() ? 6 : 16 }, (_, i) => {
      const p = info.people[i % info.people.length], size = between(44, small() ? 80 : 130), n = el('img', { className: 'head', alt: '', src: p.picture });
      n.style.width = n.style.height = `${size}px`; n.style.filter = `hue-rotate(${i < info.people.length ? 0 : Math.floor(between(40, 320))}deg)`;
      layer.append(n);
      return { n, size, x: between(0, innerWidth - size), y: between(0, innerHeight - size), vx: any([-1, 1]) * between(90, 260), vy: any([-1, 1]) * between(90, 260), a: 0, va: between(-200, 200) };
    });
    let last = performance.now();
    const step = now => {
      const s = Math.min(0.05, (now - last) / 1000); last = now;
      for (const b of bouncers) {
        b.x += b.vx * s; b.y += b.vy * s; b.a += b.va * s;
        if (b.x < 0 || b.x > innerWidth - b.size) { b.vx = Math.abs(b.vx) * (b.x < 0 ? 1 : -1); b.va = -b.va; }
        if (b.y < 0 || b.y > innerHeight - b.size) { b.vy = Math.abs(b.vy) * (b.y < 0 ? 1 : -1); b.va = -b.va; }
        b.n.style.transform = `translate(${b.x}px, ${b.y}px) rotate(${b.a}deg)`;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
  function banner(where) {
    const [first] = info.people, last = info.people[info.people.length - 1];
    const text = `🚨 LARP LEVELS CRITICAL 🚨 ${first.name.toUpperCase()} IS UNSTOPPABLE 🐉 ${last.name.toUpperCase()} IS VERY STOPPABLE 💀 THIS WEBSITE IS FINE 🔥 DO NOT FEED THE DRAGONS 🫖 `;
    return el('div', { className: `banner ${where}` }, el('span', { textContent: text.repeat(3) }), el('span', { textContent: text.repeat(3) }));
  }
  addEventListener('pointermove', e => {
    if (!layer || performance.now() - sparkAt < 35) return;
    sparkAt = performance.now();
    const n = el('i', { className: 'spark', textContent: any(THINGS) });
    n.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;--x:${between(-70, 70)}px;--y:${between(-20, 110)}px`;
    n.addEventListener('animationend', () => n.remove());
    layer.append(n);
  }, { passive: true });

  // ---------- on and off ----------
  function infect(asked = true) {
    if (layer || !info || !info.people.length) return;
    if (asked) remember('no');
    layer = el('div', { id: 'chaos' });
    layer.setAttribute('aria-hidden', 'true');
    document.body.append(layer);
    document.body.classList.add('infected');
    layer.append(banner('top'), banner('bottom'));
    rain(); stampede(); heads();
    for (let i = 0; i < (small() ? 4 : 12); i++) timers.push(setTimeout(popup, 300 + i * 260));
    timers.push(setInterval(() => { if (!document.hidden) popup(); }, 1500));
    label();
  }
  function cure() {
    if (!layer) return;
    remember('yes');
    timers.forEach(clearTimeout); timers = [];
    cancelAnimationFrame(frame); bouncers = [];
    layer.remove(); layer = null;
    document.body.classList.remove('infected');
    label();
  }
  addEventListener('keydown', e => { if (e.key === 'Escape') cure(); });

  /** people, best first: { name, score, me, picture }. of: the most anyone can score. unit: what is counted (kana, kanji,
   *  kana a minute). speed: a board with no total. dragon: makes one. */
  window.Chaos = { start(given) { info = given; const was = remembered(); if (was === 'no' || (was !== 'yes' && !still.matches)) infect(false); label(); } };
  label();
})();
