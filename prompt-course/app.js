(() => {
  'use strict';
  const { PRICE, KEY, LESSONS, load, buy } = window.Course, PURSE = 'dead-cert.v1';
  const $ = id => document.getElementById(id);
  const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
  const purse = () => window.Season.load(localStorage.getItem(PURSE), crypto.getRandomValues(new Uint32Array(1))[0]);
  // Without a connection on a device that has never had this account's carrots, a new purse would replace the real one.
  const known = () => localStorage.getItem(PURSE) !== null || localStorage.getItem(`lobby.base.${PURSE}`) !== null;
  let course = load(localStorage.getItem(KEY));
  const keep = () => localStorage.setItem(KEY, JSON.stringify(course));

  function lesson(l, n) {
    const done = course.done.includes(l.id);
    const b = el('button', { type: 'button', textContent: done ? 'Done' : 'Mark as done' }); b.setAttribute('aria-pressed', String(done));
    b.onclick = () => { course.done = done ? course.done.filter(x => x !== l.id) : [...course.done, l.id]; keep(); draw(); $(`lesson-${l.id}`).querySelector('button').focus(); };
    return el('section', { id: `lesson-${l.id}` }, el('h2', { textContent: `${n}. ${l.title}` }), el('p', { textContent: l.text }),
      el('dl', {}, el('dt', { textContent: 'Weak' }), el('dd', { textContent: l.weak }), el('dt', { textContent: 'Better' }), el('dd', { textContent: l.loud })), ...(course.owned ? [b] : []));
  }
  function draw() {
    const { carrots } = purse(), all = course.done.length === LESSONS.length, enough = carrots >= PRICE;
    $('shop').hidden = course.owned; $('lessons').replaceChildren(...(course.owned ? LESSONS : LESSONS.slice(0, 1)).map((l, i) => lesson(l, i + 1)));
    $('rest').replaceChildren(...LESSONS.slice(1).map(l => el('li', { textContent: l.title })));
    $('buy').textContent = `Buy the course for ${PRICE} carrots`; $('buy').disabled = !known() || !enough;
    $('says').textContent = !known() ? 'Your carrots are in your account. Open this page once with a connection to buy.' : enough ? `You have ${carrots.toLocaleString('en-GB')} carrots.` : `You have ${carrots.toLocaleString('en-GB')} carrots, which is not enough.`;
    $('earn').hidden = enough || !known();
    $('progress').textContent = course.owned ? `${course.done.length} of ${LESSONS.length} lessons done` : '';
    $('diploma').hidden = !(course.owned && all);
    if (all) $('graduate').textContent = window.Lobby?.name || 'The holder of this page';
  }
  $('buy').onclick = () => {
    const p = purse(); course = load(localStorage.getItem(KEY)); // another tab may have changed them
    if (known() && buy(course, p, Date.now())) { localStorage.setItem(PURSE, JSON.stringify(p)); keep(); }
    draw(); if (course.owned) $('lessons').querySelector('h2').scrollIntoView();
  };
  window.addEventListener('storage', () => { course = load(localStorage.getItem(KEY)); draw(); });
  draw(); $('course').hidden = false;
})();
