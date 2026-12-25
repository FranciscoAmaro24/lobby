/* Bingo: the group's board, and #mine in the address for your own. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), SIDE = 5;
  const ABOUT = { group: 'Everyone in the lobby sees this board. A box you check is checked for everyone.', mine: 'Only you can see this board. Change the boxes to whatever you like.' };
  const LINES = [...Array(SIDE).keys()].flatMap(i => [[...Array(SIDE).keys()].map(j => i * SIDE + j), [...Array(SIDE).keys()].map(j => j * SIDE + i)])
    .concat([[...Array(SIDE).keys()].map(i => i * (SIDE + 1)), [...Array(SIDE).keys()].map(i => (i + 1) * (SIDE - 1))]);
  let view = 'group', board = null, editing = false, place = null, pending = 0, queue = Promise.resolve(), at = 0;

  const path = name => (name === 'mine' ? '/api/bingo/mine' : '/api/bingo');
  async function api(name, data) {
    let r;
    try { r = await fetch(path(name), data && { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); } catch { throw new Error('the lobby could not be reached'); }
    if (r.status === 401) { location.assign('/login/?next=/bingo/'); throw new Error('you are not signed in'); }
    const answer = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(answer.error || `error ${r.status}`);
    return answer;
  }

  /** The largest letters that fit, in hundredths of the board's width: the longest word on one line, and all of it in the box. */
  function sizeOf(text) {
    const longest = Math.max(...text.split(/\s+/).map(w => w.length));
    return Math.min(3.8, 15.5 / (longest * 0.56), Math.sqrt(190 / text.length)).toFixed(2);
  }
  const cells = Array.from({ length: SIDE * SIDE }, (_, i) => {
    const b = document.createElement('button'), row = Math.floor(i / SIDE), column = i % SIDE;
    b.type = 'button';
    b.classList.toggle('sun', row > 0 && row < SIDE - 1 && column > 0 && column < SIDE - 1);
    b.addEventListener('click', () => press(i));
    return b;
  });

  function render() {
    for (const a of document.querySelectorAll('#boards a')) if (a.hash === `#${view}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    $('about').textContent = ABOUT[view];
    $('open').hidden = !board?.open;
    $('edit').hidden = !board?.editable;
    $('edit').textContent = editing ? 'Done' : 'Edit boxes';
    $('board').classList.toggle('editing', editing);
    if (!board) { $('board').replaceChildren(); $('count').textContent = ''; $('done').hidden = true; return; }
    board.boxes.forEach((box, i) => {
      cells[i].textContent = box.text;
      cells[i].style.setProperty('--size', sizeOf(box.text));
      if (editing) { cells[i].removeAttribute('aria-pressed'); cells[i].setAttribute('aria-label', `Edit: ${box.text}`); }
      else { cells[i].setAttribute('aria-pressed', box.checked); cells[i].removeAttribute('aria-label'); }
    });
    if (!$('board').firstChild) $('board').append(...cells);
    const checked = board.boxes.filter(b => b.checked), lines = LINES.filter(l => l.every(i => board.boxes[i].checked)).length;
    const count = editing ? 'Choose a box to change what it says.' : `${checked.length} of ${cells.length} checked${lines ? `. Bingo! ${lines} ${lines === 1 ? 'line' : 'lines'}` : ''}`;
    if ($('count').textContent !== count) $('count').textContent = count;
    $('done').hidden = view !== 'group' || !checked.length;
    $('who').replaceChildren(...checked.map(b => {
      const li = document.createElement('li'), by = document.createElement('span');
      by.textContent = ` ${b.by || 'someone who left'}`;
      li.append(`${b.text}:`, by);
      return li;
    }));
  }

  async function load() {
    const name = view;
    try {
      const fresh = await api(name);
      if (name !== view || pending) return; // a change on its way brings the board back itself
      board = fresh; at = Date.now(); $('problem').textContent = '';
      render();
    } catch (e) { if (name === view) $('problem').textContent = `The board could not be read: ${e.message}. Reload to try again.`; }
  }
  /** Sends one change after another, in the order they were made. The page follows the server once the last is answered. */
  function send(data) {
    const name = view;
    pending++;
    $('problem').textContent = '';
    const sent = queue.then(() => api(name, data));
    queue = sent.then(fresh => {
      pending--;
      if (!pending && name === view) { board = fresh; at = Date.now(); render(); } else if (!pending) load();
    }, async e => {
      pending--;
      if (!pending) await load();
      $('problem').textContent = `That was not saved: ${e.message}.`;
    });
    return sent;
  }
  function press(i) {
    const box = board.boxes[i];
    if (editing) {
      place = i;
      $('text').value = box.text;
      $('editor').showModal(); $('text').select();
      return;
    }
    box.checked = !box.checked; box.by = box.checked ? 'you' : null; // shown at once
    render();
    send({ place: i, checked: box.checked }).catch(() => {});
  }

  $('edit').addEventListener('click', () => { editing = !editing; render(); });
  $('cancel').addEventListener('click', () => $('editor').close());
  $('editor-form').addEventListener('submit', e => {
    e.preventDefault();
    const text = $('text').value.trim();
    if (!text) return $('text').select();
    $('editor').close();
    if (text === board.boxes[place].text) return;
    board.boxes[place].text = text;
    render();
    send({ place, text }).catch(() => {});
  });
  function choose() {
    view = location.hash === '#mine' ? 'mine' : 'group';
    board = null; editing = false; $('problem').textContent = '';
    if ($('editor').open) $('editor').close();
    render();
    load();
  }
  window.addEventListener('hashchange', choose);
  window.addEventListener('focus', () => { if (!$('editor').open && Date.now() - at > 10_000) load(); });
  choose();
})();
