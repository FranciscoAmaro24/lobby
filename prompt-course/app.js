(() => {
  'use strict';
  // Only through its ad (ads/prompting.js), which leaves a pass for this tab. Without one, back to the lobby.
  if (!sessionStorage.getItem('prompt-course.pass')) return location.replace('/');
  const { KEY, LESSONS, load } = window.Course;
  const $ = id => document.getElementById(id);
  const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
  let course = load(localStorage.getItem(KEY));

  function lesson(l, n) {
    const done = course.done.includes(l.id);
    const b = el('button', { type: 'button', textContent: done ? 'Done' : 'Mark as done' }); b.setAttribute('aria-pressed', String(done));
    b.onclick = () => {
      course.done = done ? course.done.filter(x => x !== l.id) : [...course.done, l.id]; localStorage.setItem(KEY, JSON.stringify(course));
      draw(); $(`lesson-${l.id}`).querySelector('button').focus();
    };
    return el('section', { id: `lesson-${l.id}` }, el('h2', { textContent: `${n}. ${l.title}` }), el('p', { textContent: l.text }),
      el('dl', {}, el('dt', { textContent: 'Weak' }), el('dd', { textContent: l.weak }), el('dt', { textContent: 'Better' }), el('dd', { textContent: l.loud })), b);
  }
  function draw() {
    $('lessons').replaceChildren(...LESSONS.map((l, i) => lesson(l, i + 1)));
    $('progress').textContent = `${course.done.length} of ${LESSONS.length} lessons done`;
    $('diploma').hidden = course.done.length < LESSONS.length;
    $('graduate').textContent = window.Lobby?.name || 'The holder of this page';
  }
  window.addEventListener('storage', () => { course = load(localStorage.getItem(KEY)); draw(); });
  draw(); $('course').hidden = false;
})();
