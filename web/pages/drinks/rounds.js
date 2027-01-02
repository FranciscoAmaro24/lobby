/* Carrots on the Drinks page: send someone a drink, answer the ones you were sent, and get more carrots. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), icons = window.DrinkIcons;
  let data = null, busy = false, at = 0;

  function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }
  const picture = id => el('span', { className: 'glass', innerHTML: icons.svg(id) }); // our own drawings only
  const carrots = n => `${n.toLocaleString('en-GB')} ${n === 1 ? 'carrot' : 'carrots'}`;
  const cucumbers = p => (p.cucumbers ? ` and ${p.cucumbers} cucumbers` : ''); // only Harry has any
  const tell = (text, bad = false) => { $('carrots-say').textContent = text; $('carrots-say').classList.toggle('error', bad); };
  async function api(method, path, body) {
    let r;
    try { r = await fetch(`/api/${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); } catch { throw new Error('the lobby could not be reached'); }
    if (r.status === 401) { location.assign('/login/?next=/drinks/'); throw new Error('you are not signed in'); }
    const answer = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(answer.error || `error ${r.status}`);
    return answer;
  }

  function button(text, label, act) {
    const b = el('button', { type: 'button', textContent: text });
    b.setAttribute('aria-label', label); b.addEventListener('click', act);
    return b;
  }
  /** Keeps what was chosen, also when the list is made again. */
  function options(select, list) {
    const was = select.value;
    select.replaceChildren(...list.map(([value, text]) => el('option', { value, textContent: text })));
    if (list.some(([value]) => value === was)) select.value = was;
  }
  function render() {
    const { waiting, sent, recent, price, ads } = data, others = data.people.filter(p => !p.mine);
    $('waiting-part').hidden = !waiting.length;
    $('waiting').replaceChildren(...waiting.map(r => el('li', {}, picture(r.icon), el('span', { className: 'what', textContent: `${r.from} sent you: ${r.name}` }),
      el('span', { className: 'answers' }, button('I drank it', `I drank it: ${r.name} from ${r.from}`, () => answer(r, 'drank')), button('Pass', `Pass: ${r.name} from ${r.from}`, () => answer(r, 'passed'))))));
    $('sent').replaceChildren(...sent.map(r => el('li', {}, picture(r.icon), el('span', { className: 'what', textContent: `${r.name} for ${r.to}, not answered yet` }), el('span', { className: 'answers' }, button('Take it back', `Take back: ${r.name} for ${r.to}`, () => answer(r, 'back'))))));
    $('balance').textContent = carrots(data.carrots) + cucumbers(data);
    options($('send-to'), others.map(p => [p.username, p.username])); options($('gift-to'), others.map(p => [p.username, p.username]));
    options($('send-kind'), data.kinds.map(k => [k.id, k.name]));
    $('send').textContent = `Send for ${carrots(price)}`; $('send').disabled = data.carrots < price || !data.kinds.length;
    $('send-form').hidden = $('gift-form').hidden = !others.length; $('alone').hidden = others.length > 0;
    $('watch').textContent = `Watch an ad for ${carrots(ads.each)}`; $('watch').disabled = !ads.left;
    $('ads-left').textContent = ads.left ? `${ads.left} more ${ads.left === 1 ? 'pays' : 'pay'} today.` : 'That was the last one that pays today. More after noon in Japan.';
    $('recent-part').hidden = !recent.length;
    $('recent').replaceChildren(...recent.map(r => el('li', { textContent: r.answer === 'drank' ? `${r.to} drank ${r.from}'s round: ${r.name}` : `${r.to} passed on ${r.from}'s round: ${r.name}` })));
    const rich = data.people.filter(p => p.carrots !== null).sort((a, b) => b.carrots - a.carrots || a.username.localeCompare(b.username));
    $('rich').replaceChildren(...rich.map(p => el('li', { className: p.mine ? 'me' : '' }, el('span', { textContent: p.username }), el('span', { textContent: p.carrots.toLocaleString('en-GB') + cucumbers(p) }))));
    $('carrots-body').hidden = false;
  }
  async function load() {
    try { const fresh = await api('GET', 'rounds'); if (busy) return; data = fresh; at = Date.now(); tell(''); render(); } catch (e) { tell(`Carrots need a connection: ${e.message}.`, true); }
  }
  /** One thing at a time, so a second tap does not pay twice. f gives back what to say. */
  async function during(f) {
    if (busy) return;
    busy = true; tell('');
    try { const said = await f(); render(); tell(said); } catch (e) { tell(`That did not work: ${e.message}.`, true); } finally { busy = false; }
  }
  const answer = (r, how) => during(async () => {
    data = await api('PUT', `rounds/${encodeURIComponent(r.id)}`, { answer: how });
    if (how === 'drank') window.dispatchEvent(new Event('drinks-changed'));
    return { drank: `Cheers. ${r.name} counts for tonight.`, passed: `You passed. ${r.from} has the carrots back.`, back: 'You have the carrots back.' }[how];
  });
  $('send-form').addEventListener('submit', e => {
    e.preventDefault(); const to = $('send-to').value;
    during(async () => { data = await api('POST', 'rounds', { to, kind: $('send-kind').value }); return `Sent. ${to} sees it here and on the home page.`; });
  });
  $('gift-form').addEventListener('submit', e => {
    e.preventDefault(); const to = $('gift-to').value, n = Number($('gift-count').value);
    during(async () => { await api('POST', 'carrots/gift', { to, carrots: n }); data = await api('GET', 'rounds'); return `${to} has ${carrots(n)} more.`; });
  });
  $('watch').addEventListener('click', () => during(async () => {
    const paid = await window.LobbyAds.earn(); // null if it was stopped
    if (!paid) return 'You stopped the ad, so it paid nothing.';
    data = await api('GET', 'rounds');
    return `You earned ${carrots(paid.ads.each)}.`;
  }));
  window.addEventListener('focus', () => { if (!busy && Date.now() - at > 10_000) load(); });
  load();
})();
