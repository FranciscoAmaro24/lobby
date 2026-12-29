/* Nothing the browser sees is called an ad: ad blockers would hide it, and with it the button that opens the app.
   The ads: one, for 30 seconds, before the first app opened each day on a device. It cannot be skipped, and the time only
   runs while it can be seen. If anything about it fails, the app opens as if there were none.
   More can be watched for carrots (earn), and those can be stopped.
   An ad is a name from data-ads: videos/<file>, or an animated one that has put itself in window.LobbyAdScenes[name] as
   { SECONDS, SOUNDS, lines(star, people), create(canvas, over, star, people) -> { draw(t), close() } }. A line is
   { at, to, text, say, star, lang }, recorded by voices.py as voices/<name>-<number>.m4a (which also knows speak, mood and crowd). offer(), if there is one, gives what is offered afterwards, { text, button, href, chosen() }, or null. */
(root => {
  const SEEN = 'lobby.ad', MOST = 30, PATIENCE = 15_000, STOPPED = Symbol('stopped');
  const MADE_UP = { username: 'Chad', face: null };

  /** The ad to show now, or null: one a day, any of them but the last one shown. seen is what was kept: { day, last }. */
  function next(list, seen, today, rng = Math.random) {
    let s = null; try { s = JSON.parse(seen); } catch { /* nothing kept */ }
    if (!list.length || s?.day === today) return null;
    const others = list.filter(name => name !== s?.last), pool = others.length ? others : list;
    return pool[Math.floor(rng() * pool.length)];
  }
  /** Who is in it: anyone in the lobby but the person watching. */
  function star(people, rng = Math.random) {
    const others = Array.isArray(people) ? people.filter(p => p && !p.me && p.username) : [];
    return others[Math.floor(rng() * others.length)] || MADE_UP;
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { next, star }; return; }

  const { list: ads = '', scripts = '' } = document.currentScript.dataset;
  const LIST = ads.split(' ').filter(Boolean), SCRIPTS = scripts.split(' ').filter(Boolean);
  const el = (tag, props = {}, ...children) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k in e) e[k] = v; else e.setAttribute(k, v); e.append(...children); return e; };
  const load = src => new Promise((ok, no) => document.body.append(el('script', { src, async: false, onload: ok, onerror: () => no(new Error(src)) })));

  /** An animated ad, spoken by the browser's own voices and captioned. */
  async function scene(name, stage, caption) {
    const [people] = await Promise.all([fetch('/api/larp').then(r => (r.ok ? r.json() : {})).then(d => d.people).catch(() => null), Promise.all(SCRIPTS.map(load))]);
    const who = star(people), ad = root.LobbyAdScenes[name], canvas = el('canvas', { width: 480, height: 270 }), over = el('div', { className: 'spot-over' });
    stage.append(canvas, over);
    const play = await ad.create(canvas, over, who, people || []), lines = ad.lines(who.username, people || []), synth = root.speechSynthesis;
    // The recorded voices. A line whose recording cannot be had is spoken by the device.
    const recorded = await Promise.all(lines.map((_, i) => fetch(`/friends/voices/${name}-${i}.m4a`).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null))), voices = [];
    let t = 0, said = -1, sound = 0, audio = null, voice = null;
    const beep = ([, from, to, long, kind = 'square']) => {
      if (!audio) return;
      const o = audio.createOscillator(), g = audio.createGain(), now = audio.currentTime;
      o.type = kind; o.frequency.setValueAtTime(from, now); o.frequency.linearRampToValueAtTime(to, now + long);
      g.gain.setValueAtTime(0.05, now); g.gain.linearRampToValueAtTime(0, now + long); o.connect(g).connect(audio.destination); o.start(); o.stop(now + long);
    };
    const say = i => {
      try { voice?.stop(); } catch { /* over already */ }
      voice = null; if (!audio || !voices[i]) return speak(lines[i]);
      synth?.cancel(); voice = audio.createBufferSource(); voice.buffer = voices[i]; voice.connect(audio.destination); voice.start();
    };
    const speak = l => {
      if (!synth || !root.SpeechSynthesisUtterance) return;
      synth.cancel();
      const lang = l.lang || 'en', u = new SpeechSynthesisUtterance(l.say || l.text), voices = synth.getVoices().filter(v => v.lang.toLowerCase().startsWith(lang));
      u.lang = lang; u.voice = (l.star ? voices[1] || voices[0] : voices.find(v => v.default) || voices[0]) || null; u.pitch = l.star ? 0.6 : 1.1; u.rate = 1.12;
      synth.speak(u);
    };
    return {
      seconds: ad.SECONDS, offer: ad.offer,
      /** Called in the tap itself: an iPhone lets a page speak and sound only from then on. */
      start() {
        try { audio = new AudioContext(); audio.resume(); recorded.forEach((b, i) => { if (b) audio.decodeAudioData(b).then(x => { voices[i] = x; }, () => {}); }); } catch { /* silent */ }
        if (synth && root.SpeechSynthesisUtterance) synth.speak(new SpeechSynthesisUtterance(''));
      },
      /** dt seconds later. Returns the time in the ad. */
      step(dt) {
        t += dt;
        const i = lines.findLastIndex(l => t >= l.at);
        if (i > said) { said = i; say(i); }
        caption.textContent = i >= 0 && t < lines[i].to ? lines[i].text : '';
        for (; sound < ad.SOUNDS.length && t >= ad.SOUNDS[sound][0]; sound++) beep(ad.SOUNDS[sound]);
        play.draw(t);
        return t;
      },
      hold(on) { if (on) { synth?.pause(); audio?.suspend(); } else { synth?.resume(); audio?.resume(); } },
      close() { synth?.resume(); synth?.cancel(); audio?.close(); play.close(); },
    };
  }
  /** A video, fetched whole first, so it neither stops to load nor needs a server that sends it in parts. */
  async function video(name, stage) {
    const r = await fetch(`/friends/${name}`); if (!r.ok) throw new Error(String(r.status));
    const url = URL.createObjectURL(await r.blob()), v = el('video', { src: url, playsInline: true, disablePictureInPicture: true, preload: 'auto' });
    await new Promise((ok, no) => { v.onloadedmetadata = ok; /* an iPhone loads no more than this before the tap */ v.onerror = () => no(new Error('the video cannot be played here')); });
    stage.append(v); if (v.videoWidth) stage.style.setProperty('--shape', String(v.videoWidth / v.videoHeight)); // tall videos stay tall
    let failed = null; const play = () => v.play().catch(e => { failed = e; });
    return {
      seconds: Math.min(MOST, v.duration || MOST),
      start: play,
      step() { if (failed || v.error) throw failed || v.error; return v.ended ? Infinity : v.currentTime; },
      hold(on) { if (on) v.pause(); else { failed = null; play(); } },
      close() { v.pause(); v.removeAttribute('src'); URL.revokeObjectURL(url); },
    };
  }

  /** After the ad: what it offers. The refusal goes on to the app, or back to the page; the other goes to the page it is about. */
  function sell({ text, button, href, chosen }, refusal, stage, caption) {
    caption.textContent = '';
    const yes = el('button', { type: 'button', id: 'spot-buy' }, button), no = el('button', { type: 'button', id: 'spot-no' }, refusal);
    stage.replaceChildren(el('div', { className: 'spot-offer' }, el('p', {}, text), yes, no)); yes.focus();
    return new Promise(ok => { no.onclick = ok; yes.onclick = () => { chosen?.(); location.href = href; }; });
  }

  /** Shows one ad: 'seen' when it was watched to its end, 'stopped', or 'failed'. over is done before anything is offered,
   *  because whoever takes the offer leaves this page. */
  async function play(name, { stops = false, refusal, over }) {
    const left = el('p', { className: 'spot-left' }, 'A word from our friends'), stage = el('div', { className: 'spot-stage' }), caption = el('p', { className: 'spot-caption' });
    const watch = el('button', { type: 'button', id: 'spot-watch', disabled: true }, 'Loading the ad');
    const box = el('section', { id: 'spot', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Ad' }, left, stage, caption);
    stage.append(watch);
    let quit; const stopped = new Promise((_, no) => { quit = () => no(STOPPED); }); stopped.catch(() => {});
    if (stops) box.append(el('button', { type: 'button', id: 'spot-stop', onclick: quit }, 'Stop, without the carrots'));
    const from = document.activeElement, behind = [...document.body.children].filter(e => !e.inert); for (const e of behind) e.inert = true;
    document.body.append(box); document.documentElement.classList.add('spot-on');
    let ad = null, frame = 0, onHide = null, late = false;
    try {
      const making = name.startsWith('videos/') ? video(name, stage) : scene(name, stage, caption);
      making.then(a => { if (late) a.close(); }, () => {});
      ad = await Promise.race([making, stopped, new Promise((_, no) => setTimeout(() => no(new Error('too slow')), PATIENCE))]);
      watch.disabled = false; watch.textContent = 'Watch the ad'; watch.focus();
      await Promise.race([stopped, new Promise(ok => { watch.onclick = () => { ad.start(); ok(); }; })]); // browsers want a click before any sound
      watch.remove();
      onHide = () => ad.hold(document.hidden); document.addEventListener('visibilitychange', onHide);
      await Promise.race([stopped, new Promise((ok, no) => {
        let last = performance.now();
        const tick = now => {
          try {
            const dt = Math.min(0.25, Math.max(0, now - last) / 1000); last = now; // time away does not count
            const t = document.hidden ? 0 : ad.step(dt);
            if (t >= ad.seconds) return ok();
            if (!document.hidden) left.textContent = `Ad: ${Math.ceil(ad.seconds - t)} seconds left`;
            frame = requestAnimationFrame(tick);
          } catch (e) { no(e); }
        };
        frame = requestAnimationFrame(tick);
      })]);
      cancelAnimationFrame(frame); left.textContent = 'The ad is over'; document.getElementById('spot-stop')?.remove();
      await over();
      const offer = ad.offer?.();
      if (offer) { ad.hold(true); await sell(offer, refusal, stage, caption); }
      return 'seen';
    } catch (e) { if (e === STOPPED) return 'stopped'; console.warn('The ad was left out:', e?.message); return 'failed'; } finally {
      late = !ad; cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', onHide);
      try { ad?.close(); } catch { /* gone already */ }
      box.remove(); for (const e of behind) e.inert = false; document.documentElement.classList.remove('spot-on'); from?.focus?.();
    }
  }
  /** Shows today's ad, if there is one still to see. Resolves when the app may open. */
  async function show() {
    const today = new Date().toDateString(), name = next(LIST, localStorage.getItem(SEEN), today);
    if (name) await play(name, { refusal: 'No thanks, open the app', over: () => localStorage.setItem(SEEN, JSON.stringify({ day: today, last: name })) });
  }
  async function ask(body) {
    const r = await fetch('/api/carrots/ad', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw new Error('the lobby could not be reached'); });
    const answer = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(answer.error || `error ${r.status}`);
    return answer;
  }
  /** One more ad, for carrots. Gives back what there is in the purse now, or null if it was stopped. Today's ad stays as it is. */
  async function earn() {
    const kept = localStorage.getItem(SEEN), name = next(LIST, kept, null);
    if (!name) throw new Error('there are no ads');
    const { token, wait } = await ask({}), from = Date.now(); let paid = null, trouble = null;
    async function over() {
      let day; try { day = JSON.parse(kept)?.day; } catch { /* nothing kept */ }
      localStorage.setItem(SEEN, JSON.stringify({ day, last: name }));
      await new Promise(ok => setTimeout(ok, from + wait - Date.now())); // a short video is over before it may pay
      try { paid = await ask({ token }); } catch (e) { trouble = e; }
    }
    const how = await play(name, { stops: true, refusal: 'No thanks', over });
    if (trouble) throw trouble;
    if (how === 'failed' && !paid) throw new Error('the ad could not be shown');
    return paid;
  }
  root.LobbyAds = { show, earn };
})(typeof window !== 'undefined' ? window : globalThis);
