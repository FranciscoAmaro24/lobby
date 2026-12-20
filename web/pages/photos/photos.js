/* The photo showcase. #username in the address shows one person's photos. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const LARGE = [[2400, 0.86], [2000, 0.8], [1600, 0.7]], SMALL = [[640, 0.8]], MAX_BYTES = 4_500_000;
  let photos = [], shown = [], open = null, adding = false;

  function el(tag, props = {}, ...kids) {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  }
  const tell = (text, error = false) => { $('status').textContent = text; $('status').className = error ? 'error' : ''; };
  async function api(method, path, body) {
    let r;
    try { r = await fetch(`/api/photos${path}`, { method, body }); } catch { throw new Error('the lobby could not be reached'); }
    if (r.status === 401) { location.assign('/login/?next=/photos/'); throw new Error('you are not signed in'); }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || `error ${r.status}`);
    return data;
  }

  // ---------- the wall ----------
  const describe = p => p.caption || `Photo by ${p.by || 'someone who left'}`;
  function render() {
    const names = [...new Set(photos.map(p => p.by).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    let who = '';
    try { who = decodeURIComponent(location.hash.slice(1)); } catch { /* not a name */ }
    if (!names.includes(who)) who = '';
    shown = photos.filter(p => !who || p.by === who);
    $('people-nav').hidden = names.length < 2;
    $('people-nav').replaceChildren(...['', ...names].map(name => {
      const link = el('a', { href: `#${encodeURIComponent(name)}`, textContent: name || 'Everyone' });
      if (name === who) link.setAttribute('aria-current', 'page');
      return link;
    }));
    $('wall').replaceChildren(...shown.map(p => {
      const button = el('button', { type: 'button' }, el('img', { src: `/api/photos/${p.id}?thumb`, alt: describe(p), loading: 'lazy' }));
      button.addEventListener('click', () => show(p));
      const li = el('li', {}, button);
      li.style.setProperty('--shape', p.width / p.height);
      return li;
    }));
  }
  async function load() {
    photos = (await api('GET', '')).photos;
    render();
    if (!photos.length && !adding) tell('No photos yet.'); else if ($('status').textContent === 'No photos yet.') tell('');
  }

  // ---------- one photo ----------
  function show(p) {
    open = p;
    $('large').src = `/api/photos/${p.id}`; $('large').alt = describe(p);
    $('caption').textContent = p.mine ? '' : p.caption;
    $('caption-edit').hidden = !p.mine; $('caption-edit').value = p.caption;
    $('by').textContent = p.by || '';
    $('delete').hidden = !p.removable;
    const at = shown.indexOf(p);
    $('previous').disabled = at <= 0; $('next').disabled = at >= shown.length - 1;
    if (!$('viewer').open) $('viewer').showModal();
  }
  async function saveCaption() {
    const p = open, caption = $('caption-edit').value.trim();
    if (!p || !p.mine || caption === p.caption) return;
    const before = p.caption;
    p.caption = caption;
    try { await api('PUT', `/${p.id}`, JSON.stringify({ caption })); if (open === p) $('by').textContent = `${p.by} · Caption saved`; render(); } catch (e) {
      p.caption = before;
      if (open === p) $('by').textContent = `The caption was not saved: ${e.message}.`; else tell(`A caption was not saved: ${e.message}.`, true);
    }
  }
  function step(by) {
    const p = shown[shown.findIndex(x => x.id === open.id) + by];
    if (!p) return;
    saveCaption();
    show(p);
  }
  $('previous').addEventListener('click', () => step(-1));
  $('next').addEventListener('click', () => step(1));
  $('close').addEventListener('click', () => $('viewer').close());
  $('viewer').addEventListener('close', () => { saveCaption(); open = null; $('large').removeAttribute('src'); });
  $('viewer').addEventListener('keydown', e => {
    if (e.target === $('caption-edit')) { if (e.key === 'Enter') e.target.blur(); return; }
    if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1);
  });
  $('caption-edit').addEventListener('change', saveCaption);
  $('delete').addEventListener('click', async () => {
    const p = open;
    if (!confirm('Delete this photo for everyone? It cannot be brought back.')) return;
    try { await api('DELETE', `/${p.id}`); } catch (e) { $('by').textContent = `The photo was not deleted: ${e.message}.`; return; }
    photos = photos.filter(x => x !== p);
    $('viewer').close();
    render();
    tell(photos.length ? 'Photo deleted.' : 'No photos yet.');
  });

  // ---------- adding ----------
  /** Draws the photo again at a smaller size. This also leaves out where and when it was taken. */
  async function draw(bitmap, sizes) {
    const canvas = el('canvas');
    for (const [side, quality] of sizes) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const c = canvas.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height);
      c.imageSmoothingQuality = 'high';
      c.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(ok => canvas.toBlob(ok, 'image/jpeg', quality));
      if (blob && blob.size <= MAX_BYTES) return { blob, width: canvas.width, height: canvas.height };
    }
    throw new Error('it is too large');
  }
  async function upload(file) {
    let bitmap;
    try { bitmap = await createImageBitmap(file); } catch { throw new Error('this browser cannot read that kind of photo'); }
    try {
      const full = await draw(bitmap, LARGE), small = await draw(bitmap, SMALL);
      await api('POST', `?w=${full.width}&h=${full.height}&thumb=${small.blob.size}`, new Blob([small.blob, full.blob]));
    } finally { bitmap.close(); }
  }
  async function add(files) {
    if (adding || !files.length) return;
    adding = true; $('add').disabled = true;
    const failed = [];
    for (const [i, file] of files.entries()) { // one at a time, so a phone does not run out of memory
      tell(files.length > 1 ? `Adding photo ${i + 1} of ${files.length}` : 'Adding the photo');
      try { await upload(file); } catch (e) { failed.push(`${file.name}: ${e.message}`); }
    }
    adding = false; $('add').disabled = false;
    const done = files.length - failed.length, text = done === 1 ? '1 photo added.' : `${done} photos added.`;
    tell(failed.length ? `${text} Not added: ${failed.join('; ')}.` : text, failed.length > 0);
    await load().catch(problem);
  }
  const problem = e => tell(`The photos could not be read: ${e.message}. Reload to try again.`, true);
  $('add').addEventListener('click', () => $('files').click());
  $('files').addEventListener('change', () => { const files = [...$('files').files]; $('files').value = ''; add(files); });
  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop', e => { e.preventDefault(); add([...e.dataTransfer.files].filter(f => f.type.startsWith('image/'))); });
  window.addEventListener('beforeunload', e => { if (adding) e.preventDefault(); });
  window.addEventListener('hashchange', render);
  let at = Date.now();
  window.addEventListener('focus', () => { if (!open && !adding && Date.now() - at > 30_000) { at = Date.now(); load().catch(problem); } });
  load().catch(problem);
})();
