/* The page of Neigh, Your Honour: the list of cases, the court with its text box, and the verdict with what it pays.
   All text goes in through textContent, never innerHTML. */
(function () {
  'use strict';
  const { CAST, CASES } = window.Cases, Trial = window.Trial, Docket = window.Docket, Sound = window.CourtSound;
  const $ = id => document.getElementById(id), el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
  const count = n => n.toLocaleString('en-GB'), carrots = n => `${count(n)} ${n === 1 ? 'carrot' : 'carrots'}`;
  const room = window.Courtroom.create($('room')), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let save = Docket.load(localStorage.getItem(Docket.KEY));
  const keep = () => localStorage.setItem(Docket.KEY, JSON.stringify(save));
  const today = () => { const d = new Date(), two = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };

  // ---------- the purse: the same one as Dead Cert's, in the same pocket of this browser ----------
  const owner = localStorage.getItem('lobby.owner') || '', POCKET = `dead-cert.purse.${owner}`;
  /** Races from before there was one purse, if this browser still has them. The site takes them into the purse once. */
  const start = (() => { let d; try { d = JSON.parse(localStorage.getItem('dead-cert.v1')); } catch { /* none */ } const n = (v, or) => (Number.isSafeInteger(v) && v >= 0 ? v : or); return { carrots: n(d?.carrots, 1000), best: n(d?.best, 1000), begged: n(d?.begged, 0) }; })();
  const purse = window.Purse.create({
    start, user: owner, changed: drawPurse,
    store: { get: () => localStorage.getItem(POCKET), set: text => localStorage.setItem(POCKET, text) },
    async send(body) {
      const r = await fetch('/api/carrots', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true, signal: AbortSignal.timeout(10_000) });
      return { status: r.status, data: await r.json().catch(() => ({})) };
    },
  });
  function drawPurse() { $('carrots').textContent = count(purse.now().carrots); }

  // ---------- the list of cases ----------
  /** The court and the verdict share one stage: the verdict is read where the trial was. */
  function go(name) { for (const id of ['docket', 'court', 'verdict']) $(id).hidden = id !== name; document.body.dataset.at = name; $(name === 'verdict' ? 'verdict' : 'court').prepend($('stage')); }
  function drawDocket() {
    $('cases').replaceChildren(...CASES.map((c, i) => {
      const won = save.won[c.id], open = Docket.open(save, i), b = el('button', { type: 'button', textContent: won ? 'Argue again' : 'Go to court', disabled: !open, className: open && !won ? 'primary' : '' });
      b.setAttribute('aria-label', `${b.textContent}: ${c.title}`); b.onclick = () => begin(c);
      const pays = won ? el('p', { className: 'pays won', textContent: `Won. It paid ${carrots(won)}.` }) : el('p', { className: 'pays', textContent: open ? `Pays up to ${carrots(Docket.most)}.` : 'Opens when you have won the case before it.' });
      return el('li', { className: open ? '' : 'locked' }, el('h3', { textContent: `${i + 1}. ${c.title}` }), el('p', { textContent: c.charge }), pays, b);
    }));
  }
  function home() { trial = null; stopTyping(); Sound.music(''); drawDocket(); go('docket'); }
  $('fees').textContent = `A case won pays ${Docket.FEE} carrots, and ${Docket.LIFE} more for each horseshoe you have left. Winning one again pays ${Docket.AGAIN}, once a day. They go in the same purse as in Dead Cert.`;

  // ---------- the court ----------
  let trial = null, clean = true, shown = null, typing = null, holdUntil = 0, hot = false;
  /** from: the testimony to go on from after losing. Horseshoes are then not paid for. */
  function begin(c, from) { Sound.wake(); trial = Trial.create(c, { from }); clean = from === undefined; hot = false; room.clear(c.defendant); go('court'); $('court').scrollIntoView({ block: 'start' }); draw(); $('next').focus({ preventScroll: true }); }

  function drawLives() {
    const ns = 'http://www.w3.org/2000/svg';
    $('lives').replaceChildren(...Array.from({ length: Trial.LIVES }, (_, i) => {
      const s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', 'M5 21C1 13 3 3 12 3s11 10 7 18'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#f4c61e'); p.setAttribute('stroke-width', '4.6'); s.append(p);
      if (i >= trial.lives) s.setAttribute('class', 'lost'); return s;
    }));
    $('lives').setAttribute('aria-label', `${trial.lives} of ${Trial.LIVES} horseshoes left`);
  }
  /** A burst with uneven points, another one each time. */
  function burst() { const n = 22; return Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n, r = i % 2 ? 0.72 : 0.94 + Math.random() * 0.14; return `${(300 + Math.cos(a) * 290 * r).toFixed(0)},${(150 + Math.sin(a) * 140 * r).toFixed(0)}`; }).join(' '); }
  function shake() { const s = $('stage'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); }

  function stopTyping() { clearInterval(typing?.timer); typing = null; room.talk(false); }
  /** Letter by letter. The rest is there but not seen, so that words do not jump to the next line. */
  function type(text, voice) {
    stopTyping(); const seen = document.createTextNode(''), rest = el('i', { textContent: text }); $('says').replaceChildren(seen, rest);
    const put = n => { seen.data = text.slice(0, n); rest.textContent = text.slice(n); };
    if (calm.matches) return put(text.length);
    let n = 0, pause = 0; room.talk(true);
    typing = { end() { stopTyping(); put(text.length); }, timer: setInterval(() => {
      if (pause > 0) { pause--; return; }
      n++; put(n); if (n % 3 === 1 && voice) Sound.babble(voice); if (/[.,!?:]/.test(text[n - 1]) && text[n] === ' ') pause = 6; if (n >= text.length) typing.end();
    }, 24) };
  }

  function draw() {
    const now = trial.now, cross = now.kind === 'statement', sign = $('sign'); shown = now; holdUntil = 0;
    if (now.kind === 'won' || now.kind === 'lost') return verdict(now.kind === 'won');
    drawLives(); stopTyping(); $('shout').hidden = sign.hidden = true; sign.className = '';
    for (const id of ['press', 'object', 'back']) $(id).disabled = !cross;
    $('topic').hidden = !cross; if (cross) { $('topic').textContent = `${trial.case.testimonies[trial.part].title}: ${now.at + 1} of ${now.of}`; hot = false; }
    $('next').setAttribute('aria-label', cross ? 'Next statement' : 'Next');
    $('who').textContent = now.who ? CAST[now.who].name : ''; $('who').dataset.side = now.place || '';
    $('says').className = cross ? 'statement' : now.text[0] === '(' ? 'thought' : '';
    if (now.who) room.show({ who: now.who, place: now.place, mood: now.mood, hot: hot || now.mood === 'point' });
    if (now.kind === 'shout') {
      $('shout').querySelector('polygon').setAttribute('points', burst()); const word = $('shout').querySelector('text'); word.textContent = now.text; word.setAttribute('textLength', now.text.length * 38); // as wide in any font
      $('shout').hidden = false;
      // Shown again from the start, also right after another one.
      $('shout').style.animation = 'none'; void $('shout').offsetWidth; $('shout').style.animation = '';
      $('says').textContent = ''; $('told').textContent = `${CAST[now.who].name}: ${now.text}`; Sound.play('shout', CAST[now.who].voice); Sound.music(now.text === 'HOLD IT!' ? 'cross' : '');
      const mine = now; holdUntil = performance.now() + 350; setTimeout(() => { if (shown === mine && trial) next(); }, 1150);
      return;
    }
    if (now.kind === 'title') { sign.textContent = now.text; sign.className = 'testimony'; sign.prepend(el('small', { textContent: 'Cross-examination' })); sign.hidden = false; $('says').textContent = 'Find the lie, and the evidence against it.'; $('told').textContent = `Cross-examination: ${now.text}`; Sound.play('gavel'); Sound.music('cross'); return; }
    if (now.kind === 'evidence') { sign.textContent = now.evidence.name; sign.className = 'evidence'; sign.append(el('small', { textContent: now.evidence.text })); sign.hidden = false; $('says').textContent = `${now.text} is now in the court record.`; $('told').textContent = `${now.text} is now in the court record. ${now.evidence.text}`; Sound.play('evidence'); return; }
    if (now.mood === 'slam') { shake(); Sound.play('slam'); } else if (now.mood === 'shock') shake();
    $('told').textContent = `${CAST[now.who].name}: ${now.text}`; type(now.text, now.text[0] === '(' ? 0 : CAST[now.who].voice);
  }

  /** The rest of the line at once, or else the next one. */
  function next() {
    if (!trial || $('court').hidden || $('record').open) return;
    Sound.wake(); if (performance.now() < holdUntil) return;
    if (typing) return typing.end();
    trial.next(); draw();
  }
  const asked = f => () => { if (trial?.mode === 'cross' && !$('record').open) { Sound.wake(); f(); } };
  const press = asked(() => { trial.press(); draw(); }), back = asked(() => { trial.back(); draw(); }), object = asked(() => openRecord(true));
  function present(id) {
    $('record').close(); const right = trial.present(id); hot = right; draw();
    if (right) setTimeout(() => { if (trial && hot) Sound.music('heat'); }, 1100); else { setTimeout(() => { if (trial) { Sound.play('wrong'); Sound.music('cross'); } }, 1200); }
  }
  function openRecord(showing) {
    typing?.end(); $('record-title').textContent = showing ? 'What proves that this is a lie?' : 'Court record'; $('claim').hidden = !showing; $('claim').textContent = showing ? trial.now.text : '';
    $('evidence').replaceChildren(...trial.record.map(e => {
      const li = el('li', {}, el('h3', { textContent: e.name }), el('p', { textContent: e.text }));
      if (showing) { const b = el('button', { type: 'button', textContent: 'Show this' }); b.setAttribute('aria-label', `Show this: ${e.name}`); b.onclick = () => present(e.id); li.append(b); }
      return li;
    }));
    $('close-record').textContent = showing ? 'Say nothing' : 'Close'; $('record').showModal();
  }
  $('next').onclick = e => { e.stopPropagation(); next(); }; $('box').onclick = $('stage').onclick = next;
  $('press').onclick = press; $('object').onclick = object; $('back').onclick = back; $('leave').onclick = home;
  $('open-record').onclick = () => { if (trial) openRecord(false); }; $('close-record').onclick = () => $('record').close();
  document.addEventListener('keydown', e => {
    if (!trial || $('court').hidden || $('record').open || e.ctrlKey || e.metaKey || e.altKey) return;
    const onButton = e.target.closest?.('button, a') && e.target !== $('next'), key = e.key.toLowerCase();
    if ((key === ' ' || key === 'enter') && !onButton) { e.preventDefault(); if (!e.repeat) next(); }
    else if (e.repeat) return;
    else if (key === 'arrowright') { e.preventDefault(); next(); } else if (key === 'arrowleft') { e.preventDefault(); back(); }
    else if (key === 'h') press(); else if (key === 'o') { e.preventDefault(); object(); } else if (key === 'r') openRecord(false);
  });

  // ---------- the verdict ----------
  function verdict(won) {
    const { case: c, lives, part } = trial, button = (text, act, first) => { const b = el('button', { type: 'button', textContent: text, className: first ? 'primary' : '' }); b.onclick = act; return b; };
    stopTyping(); trial = null; Sound.music('');
    let paid = { carrots: 0 };
    if (won) { save = Docket.load(localStorage.getItem(Docket.KEY)); paid = Docket.win(save, c.id, { lives, clean, day: today() }); keep(); if (paid.id) purse.add(paid.id, paid.carrots); drawPurse(); }
    const i = CASES.indexOf(c), after = CASES[i + 1];
    $('result').textContent = `${CAST[c.defendant].name} is ${won ? 'not guilty' : 'guilty'}`;
    $('paid').textContent = !won ? 'The judge has run out of patience, and you have run out of horseshoes. You can go on from the same testimony, but the horseshoes will not be paid for.'
      : paid.carrots ? `You are paid ${carrots(paid.carrots)}.${i === CASES.length - 1 ? ' That was the last case. Every horse in this yard owes you a favour.' : ''}` : 'You have been paid for an old case today. The next one pays again tomorrow.';
    const first = won ? (after && !save.won[after.id] ? button(`Next case: ${after.title}`, () => begin(after), true) : null) : button('Try this testimony again', () => begin(c, part), true);
    $('after').replaceChildren(...[first, button('All cases', home, !first)].filter(Boolean));
    $('shout').hidden = $('topic').hidden = true; $('sign').className = 'verdict'; $('sign').textContent = won ? 'NOT GUILTY' : 'GUILTY'; $('sign').hidden = false;
    go('verdict'); scrollTo(0, 0); $('result').focus({ preventScroll: true }); Sound.play('gavel'); if (won) { room.carrots(); setTimeout(() => Sound.play('won'), 450); if (paid.carrots) setTimeout(() => Sound.play('coins'), 1700); }
  }

  // ---------- the rest ----------
  const drawSound = () => { $('sound').querySelector('span').textContent = save.sound ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', String(save.sound)); };
  $('sound').onclick = () => { save.sound = !save.sound; keep(); drawSound(); Sound.set(save.sound); };
  let last = performance.now();
  (function frame(at) { const dt = Math.min(0.05, Math.max(0, (at - last) / 1000)); last = at; if ($('docket').hidden) room.frame(dt); requestAnimationFrame(frame); })(last);
  window.addEventListener('storage', e => { if (e.key === POCKET) drawPurse(); if (e.key === Docket.KEY) { save = Docket.load(e.newValue); drawSound(); Sound.set(save.sound); if (!$('docket').hidden) drawDocket(); } });
  window.addEventListener('online', () => purse.sync()); window.addEventListener('focus', () => purse.sync());
  setInterval(() => { if (purse.waiting && !document.hidden) purse.sync(); }, 30_000);
  if (!save.sound) Sound.set(false); // otherwise it starts at the first click
  drawSound(); drawDocket(); go('docket'); drawPurse(); purse.sync();
})();
