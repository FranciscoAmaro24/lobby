const test = require('node:test'), assert = require('node:assert/strict');
const { CAST, CASES, WRONG, LOST } = require('./cases.js'), Trial = require('./trial.js'), Docket = require('./docket.js');

const MOODS = ['calm', 'point', 'slam', 'think', 'sweat', 'shock', 'smug', 'sad', 'angry', 'laugh'];
/** Goes on until a witness is questioned, or it is over; gives what was shown on the way. */
function listen(t) { const seen = []; while (t.mode === 'talk') { seen.push(t.now); t.next(); assert.ok(seen.length < 200); } return seen; }
const lieAt = (c, part) => c.testimonies[part].statements.findIndex(s => s.lie);
const goTo = (t, at) => { while (t.now.at !== at) t.next(); };
function winPart(t) { const s = lieAt(t.case, t.part); goTo(t, s); assert.equal(t.present([t.case.testimonies[t.part].statements[s].lie].flat()[0]), true); return listen(t); }

test('every line is by someone, looks like something, and fits in the box', () => {
  const check = (lines, where, ids) => { for (const [who, text, mood] of lines) {
    if (who === '+') { assert.ok(ids.includes(text), `${where}: ${text}`); continue; }
    assert.ok(CAST[who.replace('!', '')], `${where}: ${who}`); assert.ok(text.length <= 150, `${where}: ${text.length}: ${text}`); assert.ok(!mood || MOODS.includes(mood), `${where}: ${mood}`);
  } };
  for (const w of [...WRONG, LOST]) check(w, 'wrong', []);
  for (const c of CASES) {
    const ids = c.later.map(e => e.id); assert.ok(CAST[c.defendant]); check(c.intro, c.id, ids); check(c.end, c.id, []);
    for (const t of c.testimonies) { assert.ok(CAST[t.witness]); check([...t.before, ...t.right, ['felix', t.hint], ...t.statements.flatMap(s => [[t.witness, s.text], [t.witness, s.becomes || ''], ...s.press])], `${c.id} ${t.title}`, ids); }
  }
});

test('every testimony has a lie, and the evidence against it is in the record by then, as is each thing handed over', () => {
  for (const c of CASES) {
    const all = [...c.record, ...c.later].map(e => e.id); assert.equal(new Set(all).size, all.length);
    const t = Trial.create(c), shown = listen(t);
    for (let part = 0; part < c.testimonies.length; part++) {
      assert.equal(t.part, part); const lies = c.testimonies[part].statements.filter(s => s.lie); assert.ok(lies.length);
      for (const l of lies) for (const id of [l.lie].flat()) assert.ok(t.record.some(e => e.id === id), `${c.id} ${part}: ${id}`);
      shown.push(...winPart(t));
    }
    assert.equal(t.mode, 'won'); assert.equal(t.lives, Trial.LIVES);
    assert.deepEqual(t.record.map(e => e.id).sort(), all.sort());
    for (const l of shown.filter(x => x.who && !['felix', 'baron'].includes(x.who))) assert.equal(l.place, l.who === 'judge' ? 'judge' : CAST[l.who].place);
  }
});

test('the Baron speaks from the witness stand only while he is the witness', () => {
  const t = Trial.create(CASES.at(-1)), places = lines => new Set(lines.filter(l => l.who === 'baron').map(l => l.place));
  assert.deepEqual([...places(listen(t))], ['prosecution']);
  const first = winPart(t); assert.equal(first.find(l => l.who === 'baron').place, 'prosecution'); assert.equal(first.findLast(l => l.who === 'baron').place, 'stand');
  assert.deepEqual([...places(winPart(t))], ['stand']);
});

test('pressing: what was asked, then on to the next statement, or the same one if it has changed', () => {
  const t = Trial.create(CASES[0]); listen(t); assert.equal(t.now.at, 0);
  t.press(); const said = listen(t); assert.deepEqual([said[0].kind, said[0].text, said[0].who], ['shout', 'HOLD IT!', 'felix']); assert.equal(t.now.at, 1); assert.equal(t.lives, 5);
  t.back(); t.back(); assert.equal(t.now.at, 3, 'round the other way'); t.next(); assert.equal(t.now.at, 0);
  const c = CASES.find(x => x.id === 'costume'), d = Trial.create(c, { from: 2 }); listen(d); goTo(d, 1); const before = d.now.text; d.press(); listen(d);
  assert.equal(d.now.at, 1); assert.notEqual(d.now.text, before); assert.match(d.now.text, /lunch/);
});

test('wrong evidence costs a life, brings a hint the second time, and after five the case is lost', () => {
  const t = Trial.create(CASES[0]); listen(t); const hint = CASES[0].testimonies[0].hint;
  for (let i = 1; i <= 5; i++) {
    assert.equal(t.present('badge'), false); assert.equal(t.lives, 5 - i); const said = listen(t);
    assert.equal(said.some(l => l.text === hint), i > 1 && i < 5, `try ${i}`); assert.equal(t.mode, i < 5 ? 'cross' : 'lost'); if (i < 5) assert.equal(t.now.at, 0);
  }
  assert.throws(() => t.present('badge')); assert.throws(() => t.press()); assert.deepEqual(t.now, { kind: 'lost' });
});

test('evidence that nobody has seen yet cannot be shown, but another try has what was handed over before', () => {
  const t = Trial.create(CASES[0]); listen(t); assert.throws(() => t.present('cone')); assert.equal(t.lives, 5);
  const again = Trial.create(CASES[0], { from: 1 }); listen(again); assert.equal(again.part, 1); assert.ok(again.record.some(e => e.id === 'cone')); winPart(again); assert.equal(again.mode, 'won');
});

test('a case pays once, more for each life left, and winning one again pays a little once a day', () => {
  const save = Docket.load(null), day = '2027-01-01'; assert.equal(Docket.most, 250);
  assert.deepEqual(Docket.win(save, 'carrot', { lives: 5, clean: true, day }), { id: 'court:carrot', carrots: 250 });
  assert.deepEqual(Docket.win(save, 'tax', { lives: 5, clean: false, day }), { id: 'court:tax', carrots: 150 });
  assert.deepEqual(Docket.win(save, 'tax', { lives: 5, clean: true, day }), { id: `court:again:${day}`, carrots: 50 });
  assert.deepEqual(Docket.win(save, 'carrot', { lives: 5, clean: true, day }), { id: null, carrots: 0 });
  assert.equal(Docket.win(save, 'carrot', { lives: 1, clean: true, day: '2027-01-02' }).carrots, 50);
  assert.deepEqual(Docket.load(JSON.stringify(save)), { won: { carrot: 250, tax: 150 }, again: '2027-01-02', sound: true });
});

test('each case opens when the one before it is won; odd saved copies are read as nothing won', () => {
  const save = Docket.load('{"won":{"carrot":200}}'); assert.deepEqual(CASES.map((_, i) => Docket.open(save, i)), [true, true, false, false, false]);
  for (const odd of [null, '{', 'null', '5', '[]', '{"won":5,"again":7}', '{"won":{"carrot":"x","nobody":3}}']) assert.deepEqual(Docket.load(odd), { won: {}, again: '', sound: true }, odd);
});
