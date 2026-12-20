/* The face editor: a list of users, a preview, and a panel of parts. Text goes in through textContent only. */
(function () {
  'use strict';
  const F = window.Face;
  const $ = id => document.getElementById(id);
  const HEADERS = { 'Content-Type': 'application/json', 'X-Faces': '1' };

  // ---------- small helpers ----------
  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') n.className = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...kids.filter(c => c != null && c !== false));
    return n;
  }
  /** A drawing tree from face.js as SVG elements. crop is a viewBox, to show one part close up. */
  function svgOf(face, { crop = null, label = '' } = {}) {
    const build = ([tag, attrs, ...kids]) => {
      const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      n.append(...kids.map(build));
      return n;
    };
    const s = build(F.draw(face));
    s.removeAttribute('width'); s.removeAttribute('height');
    if (crop) s.setAttribute('viewBox', crop);
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', label);
    return s;
  }
  async function api(method, path, body) {
    const r = await fetch(path, { method, headers: HEADERS, body: body === undefined ? undefined : JSON.stringify(body) });
    let data = {};
    try { data = await r.json(); } catch { /* no body */ }
    if (!r.ok) throw new Error(data.error || `error ${r.status}`);
    return data;
  }
  const problem = e => (e instanceof TypeError ? 'the Faces server is not answering' : e.message);
  function status(text, error = false) { const s = $('status'); s.textContent = text; s.classList.toggle('error', error); }

  // ---------- state ----------
  let users = [], single = false, startName = '', currentId = null, face = F.random(), savedAs = null, undo = [], tab = 'face';
  const dirty = () => JSON.stringify(face) !== savedAs;

  function change(fn) {
    picking = null;
    undo.push(JSON.stringify(face));
    if (undo.length > 200) undo.shift();
    fn(face);
    face = F.sanitize(face);
    render();
  }
  // While a colour is being picked only the preview follows: redrawing the panel would close the picker. One pick is one undo.
  let picking = null;
  function pickColor(s, value, done) {
    const key = `${s.part}.${s.field}`;
    if (picking !== key) { undo.push(JSON.stringify(face)); picking = key; }
    if (s.part) face[s.part][s.field] = value; else face[s.field] = value;
    face = F.sanitize(face);
    if (done) { picking = null; render(); } else renderPreview();
  }
  function doUndo() {
    if (!undo.length) return;
    picking = null;
    face = F.sanitize(JSON.parse(undo.pop()));
    $('name').value = face.name;
    render();
  }

  // ---------- the parts panel ----------
  // Each part is a list of sections: style tiles, colour swatches, on/off switches and step buttons.
  const tiles = (title, part, field, list, crop) => ({ kind: 'tiles', title, part, field, list, crop });
  const swatches = (title, part, field, colors) => ({ kind: 'swatches', title, part, field, colors });
  const toggle = (title, part, field) => ({ kind: 'toggle', title, part, field });
  // A step row: field, label, the button that lowers it, the one that raises it.
  const steps = (part, rows) => ({ kind: 'steps', part, rows });
  const MOVE = ['y', 'Position', 'Up', 'Down'], GAP = ['gap', 'Spacing', 'Closer', 'Further'], SIZE = ['size', 'Size', 'Smaller', 'Bigger'], TILT = ['tilt', 'Tilt', 'Tilt in', 'Tilt out'];
  // Close-ups are square, like the tiles, around where each part sits on the 200 by 200 face.
  const EYES_CROP = '58 56 84 84', BROW_CROP = '58 40 84 84';
  const TABS = [
    { id: 'face', name: 'Face', sections: [tiles('Shape', 'face', 'shape', Object.keys(F.SHAPES)), swatches('Skin', 'face', 'skin', F.SKIN)] },
    { id: 'hair', name: 'Hair', sections: [tiles('Style', 'hair', 'style', F.HAIR), swatches('Colour', 'hair', 'color', F.HAIR_COLORS), toggle('Flip the parting', 'hair', 'flip')] },
    { id: 'brows', name: 'Eyebrows', sections: [tiles('Style', 'brows', 'style', F.BROWS, BROW_CROP), swatches('Colour', 'brows', 'color', F.HAIR_COLORS), steps('brows', [MOVE, GAP, SIZE, TILT])] },
    { id: 'eyes', name: 'Eyes', sections: [tiles('Style', 'eyes', 'style', F.EYES, EYES_CROP), swatches('Colour', 'eyes', 'color', F.EYE_COLORS), steps('eyes', [MOVE, GAP, SIZE, TILT])] },
    { id: 'nose', name: 'Nose', sections: [tiles('Style', 'nose', 'style', F.NOSES, '68 92 64 64'), steps('nose', [MOVE, SIZE])] },
    { id: 'mouth', name: 'Mouth', sections: [tiles('Style', 'mouth', 'style', F.MOUTHS, '64 104 72 72'), swatches('Colour', 'mouth', 'color', F.LIP_COLORS), steps('mouth', [MOVE, SIZE])] },
    { id: 'extras', name: 'Extras', sections: [
      tiles('Glasses', 'extras', 'glasses', F.GLASSES, EYES_CROP), swatches('Glasses colour', 'extras', 'glassesColor', F.GLASS_COLORS),
      tiles('Beard, in the hair colour', 'extras', 'beard', F.BEARDS, '36 76 128 128'),
      toggle('Mole', 'extras', 'mole'), toggle('Blush', 'extras', 'blush'), toggle('Freckles', 'extras', 'freckles'),
      steps('extras', [['moleY', 'Mole', 'Up', 'Down'], ['moleX', '', 'Left', 'Right']])] },
    { id: 'color', name: 'Colour', sections: [swatches('Favourite colour, for the shirt and background', null, 'color', F.FAVOURITE)] },
  ];
  const get = (part, field) => (part ? face[part][field] : face[field]);
  const set = (part, field, v) => change(f => { if (part) f[part][field] = v; else f[field] = v; });
  const ruleOf = (part, field) => (part ? F.SPEC[part][field] : F.SPEC[field])[0];

  function renderTabs() {
    $('tabs').replaceChildren(...TABS.map(t => el('button', {
      type: 'button', role: 'tab', id: `tab-${t.id}`, 'aria-selected': String(t.id === tab), tabindex: t.id === tab ? '0' : '-1',
      onclick: () => { tab = t.id; renderTabs(); renderPanel(); },
      onkeydown: e => {
        const i = TABS.findIndex(x => x.id === tab), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        tab = TABS[(i + d + TABS.length) % TABS.length].id; renderTabs(); renderPanel(); $(`tab-${tab}`).focus();
      },
    }, t.name)));
    $('panel').setAttribute('aria-labelledby', `tab-${tab}`);
  }

  function renderPanel() {
    // Keep focus on the same control across the redraw.
    const focused = document.activeElement?.dataset?.key;
    const t = TABS.find(x => x.id === tab);
    $('panel').replaceChildren(...t.sections.map(section));
    if (focused) $('panel').querySelector(`[data-key="${CSS.escape(focused)}"]`)?.focus();
  }
  function section(s) {
    if (s.kind === 'tiles') {
      return el('div', {}, el('h2', {}, s.title), el('div', { class: 'tiles' }, ...s.list.map(v => {
        const preview = F.sanitize(JSON.parse(JSON.stringify(face)));
        preview[s.part][s.field] = v;
        return el('button', { type: 'button', 'data-key': `${s.part}.${s.field}.${v}`, 'aria-pressed': String(get(s.part, s.field) === v), title: v,
          onclick: () => set(s.part, s.field, v) }, svgOf(preview, { crop: s.crop, label: `${s.title}: ${v}` }));
      })));
    }
    if (s.kind === 'swatches') {
      return el('div', {}, el('h2', {}, s.title), el('div', { class: 'swatches' }, ...s.colors.map((c, i) => el('button', {
        type: 'button', 'data-key': `${s.part}.${s.field}.${i}`, 'aria-pressed': String(get(s.part, s.field) === i), 'aria-label': `${s.title} ${i + 1}`,
        style: `background: ${c}`, onclick: () => set(s.part, s.field, i) })),
      el('label', { class: 'own' }, el('input', { type: 'color', 'data-key': `${s.part}.${s.field}.own`, value: F.colorOf(s.colors, get(s.part, s.field)),
        class: typeof get(s.part, s.field) === 'string' ? 'chosen' : '', 'aria-label': `${s.title}: any colour`,
        oninput: e => pickColor(s, e.target.value, false), onchange: e => pickColor(s, e.target.value, true) }), 'Any colour')));
    }
    if (s.kind === 'toggle') {
      return el('label', { class: 'toggle' }, el('input', { type: 'checkbox', 'data-key': `${s.part}.${s.field}`, checked: get(s.part, s.field),
        onchange: e => set(s.part, s.field, e.target.checked) }), s.title);
    }
    return el('div', {}, el('h2', {}, 'Adjust'), el('div', { class: 'adjust' }, ...s.rows.flatMap(([field, label, less, more]) => {
      const rule = ruleOf(s.part, field), v = get(s.part, field);
      const button = (text, d) => el('button', { type: 'button', 'data-key': `${s.part}.${field}.${d}`,
        disabled: d < 0 ? v <= rule.min : v >= rule.max, onclick: () => set(s.part, field, v + d) }, text);
      return [el('span', { class: 'soft' }, label), button(less, -1), el('span', { class: 'value' }, String(v)), button(more, 1)];
    })));
  }

  // ---------- preview and users ----------
  function render() {
    renderPreview();
    renderPanel();
    renderUsers();
  }
  function renderPreview() {
    $('preview').replaceChildren(svgOf(face, { label: `Face of ${face.name || 'a new user'}` }));
    $('undo').disabled = !undo.length;
    $('delete').hidden = !currentId || single;
    if (dirty()) status(currentId ? 'Changed, not saved' : 'New, not saved');
  }
  function renderUsers() {
    $('users').replaceChildren(...users.map(u => el('li', {}, el('button', {
      type: 'button', 'aria-current': u.id === currentId ? 'true' : false, onclick: () => pick(u),
    }, svgOf(u.face, { label: '' }), el('span', {}, u.face.name || 'No name')))));
  }
  function leave() { return !dirty() || confirm('Discard the changes to this face?'); }
  function pick(u) {
    if (u.id === currentId || !leave()) return;
    open(u.id, u.face);
  }
  function open(id, f) {
    currentId = id; face = F.sanitize(f); savedAs = id ? JSON.stringify(face) : null; undo = [];
    $('name').value = face.name;
    status(id ? '' : 'New, not saved');
    render();
  }

  async function load(selectId) {
    try {
      const data = await api('GET', '/api/users');
      users = data.users.map(u => ({ id: u.id, face: F.sanitize(u.face) }));
      startName = data.name || '';
      single = data.single === true; // a web account has one face, its owner's
      $('new').hidden = single;
      $('title').textContent = single ? 'You' : 'Users';
      $('folder').textContent = data.folder ? `Saved in ${data.folder}` : 'Saved in your account';
    } catch (e) { return status(`Could not read the users: ${problem(e)}.`, true); }
    const u = users.find(x => x.id === selectId) || (selectId === undefined ? users[0] : null);
    if (u) open(u.id, u.face); else if (selectId === undefined) open(null, { ...F.random(), name: startName }); else renderUsers();
  }

  /** The face as a 256 pixel PNG, for the lobby. */
  function icon(f) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        c.getContext('2d').drawImage(img, 0, 0, 256, 256);
        try { resolve(c.toDataURL('image/png')); } catch (e) { reject(e); }
      };
      img.onerror = () => reject(new Error('the icon could not be drawn'));
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(F.toSVG(F.draw(f)))}`;
    });
  }
  async function save() {
    face.name = $('name').value.trim();
    if (!face.name) { status('Give the face a name first.', true); return $('name').focus(); }
    status('Saving');
    try {
      const id = currentId || (await api('POST', '/api/users', {})).id;
      await api('PUT', `/api/users/${id}`, { face, icon: await icon(face) });
      currentId = id; savedAs = JSON.stringify(face);
      await load(id);
      status(single ? 'Saved.' : `Saved. ${face.name} is a lobby user now.`);
    } catch (e) { status(`Not saved: ${problem(e)}.`, true); }
  }

  // ---------- buttons and keys ----------
  $('name').addEventListener('input', e => { face.name = e.target.value.slice(0, F.NAME_MAX); render(); });
  $('random').addEventListener('click', () => change(f => { const r = F.random(); r.name = f.name; Object.assign(f, r); }));
  $('undo').addEventListener('click', doUndo);
  $('save').addEventListener('click', save);
  $('new').addEventListener('click', () => { if (leave()) open(null, F.random()); $('name').focus(); });
  $('delete').addEventListener('click', async () => {
    if (!currentId || !confirm(`Delete ${face.name || 'this user'}? The files move to the .trash folder.`)) return;
    try { await api('DELETE', `/api/users/${currentId}`); savedAs = JSON.stringify(face); currentId = null; await load(); status('Deleted.'); }
    catch (e) { status(`Not deleted: ${problem(e)}.`, true); }
  });
  document.addEventListener('keydown', e => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 's') { e.preventDefault(); save(); }
    else if (k === 'z' && !e.shiftKey && document.activeElement !== $('name')) { e.preventDefault(); doUndo(); }
  });
  window.addEventListener('beforeunload', e => { if (dirty()) e.preventDefault(); });

  renderTabs();
  load();
  // Tests reach in through this; the page does not use it.
  window.Faces = { get face() { return face; }, get users() { return users; }, get currentId() { return currentId; }, icon };
})();
