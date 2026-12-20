// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js');

const base = { topics: [...E.OPS, ...E.TOPICS], types: E.TYPES, level: 'medium', missing: true, input: 'choice', choices: 4 };
const each = (fn, n = 6000) => {
  for (const level of ['easy', 'medium', 'hard']) for (const choices of [3, 4, 6]) {
    const rng = E.seeded(7);
    for (let i = 0; i < n; i++) fn(E.question({ ...base, level, choices }, { rng }), level, choices);
  }
};

test('arithmetic answers satisfy the printed equation', () => {
  const op = Object.fromEntries(Object.entries(E.SYMBOL).map(([k, s]) => [s, k]));
  let checked = 0;
  each(q => {
    if (!q.cat.includes(':')) return;
    const full = q.prompt.includes('=') ? q.prompt.replace('?', q.answerText) : `${q.prompt} = ${q.answerText}`;
    const m = /^(\S+) ([+−×÷]) (\S+) = (\S+)$/.exec(full);
    assert.ok(m, full);
    const read = s => E.parse(s)[0];
    assert.ok(E.equal(E.APPLY[op[m[2]]](read(m[1]), read(m[3])), read(m[4])), full);
    checked++;
  });
  assert.ok(checked > 10000);
});

test('typing the displayed answer is always accepted', () => each(q => {
  assert.ok(E.isCorrect(q.answerText, q.answer), `${q.prompt} -> ${q.answerText}`);
  assert.ok(!/NaN|undefined|Infinity|e\+/.test(q.prompt + q.answerText + q.how), JSON.stringify(q));
}));

test('options are distinct, complete and contain the answer once', () => each((q, _, choices) => {
  assert.equal(q.options.length, choices, q.prompt);
  assert.equal(new Set(q.options.map(o => o.text)).size, choices, q.prompt);
  assert.equal(q.options.filter(o => E.equal(o.value, q.answer)).length, 1);
}));

test('the answer is not predictable from its rank among the options', () => {
  const ranks = [0, 0, 0, 0], rng = E.seeded(3), n = 20000;
  for (let i = 0; i < n; i++) {
    const q = E.question({ ...base, topics: E.OPS, types: ['integer'] }, { rng });
    ranks[q.options.map(o => o.value).sort(E.compare).findIndex(v => E.equal(v, q.answer))]++;
  }
  for (const r of ranks) assert.ok(r / n > 0.2 && r / n < 0.3, ranks.join());
});

test('parsing accepts common ways of writing a number', () => {
  const yes = [['.5', 1, 2], ['0,5', 1, 2], ['2/4', 1, 2], ['-3', -3, 1], ['−3', -3, 1], ['1,250', 1250, 1], ['1,25', 5, 4], ['12,000.5', 24001, 2], ['25%', 25, 1]];
  for (const [s, n, d] of yes) assert.ok(E.isCorrect(s, E.frac(n, d)), s);
  for (const s of ['', '-', '.', 'abc', '1/0', '1..2', '1e3']) assert.equal(E.parse(s).length, 0, s);
});

test('known trading answers', () => {
  const rng = E.seeded(1), seen = new Set();
  const num = s => Number(s.replace(/,/g, ''));
  for (let i = 0; i < 5000; i++) {
    const q = E.question({ ...base, topics: ['trading'], input: 'typed' }, { rng });
    const v = q.answer.n / q.answer.d, x = (q.prompt.match(/[\d.,]*\d/g) || []).map(num);
    const p = q.prompt;
    const [name, want] = p.startsWith('Buy') && p.includes('P&L') ? ['long', x[0] * (x[2] - x[1])]
      : p.startsWith('Short') ? ['short', x[0] * (x[1] - x[2])]
      : p.startsWith('Bid') ? ['mid', (x[0] + x[1]) / 2]
      : p.startsWith('Win') ? ['ev', (x[0] * x[1] - (100 - x[1]) * x[2]) / 100]
      : p.startsWith('Risk') ? ['breakeven', 100 * x[0] / (x[0] + x[1])]
      : p.startsWith('Odds') ? ['odds', 100 * x[1] / (x[0] + x[1])]
      : p.includes(' bp ') ? ['bp', x[0] / 1e4 * x[1] * 1e6]
      : p.startsWith('Buy') ? ['average', (x[0] * x[1] + x[2] * x[3]) / (x[0] + x[2])]
      : ['delta', x[0] * x[1] * x[2]];
    seen.add(name);
    assert.ok(Math.abs(v - want) < 1e-6, `${p} got ${v}, want ${want}`);
  }
  assert.equal(seen.size, 9);
});

test('weak spots are asked more often', () => {
  const w = E.weakSpotWeights({ 'add:integer': { n: 20, right: 20, ms: 20000 }, 'mul:integer': { n: 20, right: 10, ms: 100000 } });
  assert.ok(w['mul:integer'] > 2 * w['add:integer']);
});

test('speed summary and fitted curve', () => {
  const rng = E.seeded(11), gauss = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const times = Array.from({ length: 20000 }, () => Math.exp(Math.log(3000) + 0.4 * gauss()));
  const s = E.speed(times);
  assert.ok(Math.abs(s.median - 3000) < 60 && Math.abs(s.sigma - 0.4) < 0.01);
  assert.ok(Math.abs(s.within(3000) - 0.5) < 0.02);
  let area = 0;
  for (let t = 5; t < 40000; t += 10) area += 10 * E.logNormal(t, s);
  assert.ok(Math.abs(area - 1) < 0.001);
  assert.equal(E.speed([]), null);
  assert.equal(E.speed([5, 5]).change, null);
  assert.equal(E.speed([...Array(30).fill(4000), ...Array(30).fill(3000)]).change, -1000);
});

test('test paces only apply to the questions those tests ask', () => {
  assert.deepEqual(E.paces('add:integer', 'medium', true).map(p => Math.round(p.ms)), [2182, 6000]);
  assert.deepEqual(E.paces('add:integer', 'medium', false).map(p => p.ms), [6000]);
  assert.deepEqual(E.paces('mul:decimal', 'hard', true).map(p => p.ms), [8000]);
  assert.deepEqual(E.paces('mul:integer', 'easy', true), []);
  assert.deepEqual(E.paces('trading', 'medium', true), []);
});

test('times tables: slow and missed facts come up more, and the goal needs all 100', () => {
  const s = {};
  for (const k of E.tableKeys()) E.tableRecord(s, k, 1500);
  for (let i = 0; i < 5; i++) E.tableRecord(s, '7×8', 4000);
  E.tableRecord(s, '6×9', null);
  assert.equal(E.tableFact(s, '7×8').median, 4000);
  assert.ok(E.tableFact(s, '6×9').missed);
  const rng = E.seeded(5), counts = {};
  for (let i = 0; i < 20000; i++) { const k = E.tablePick(s, rng); counts[k] = (counts[k] || 0) + 1; }
  assert.ok(counts['7×8'] > 5 * counts['2×2'] && counts['6×9'] > 5 * counts['2×2']);
  assert.equal(E.tablePick(s, rng, E.tableKeys().filter(k => k !== '3×3')), '3×3');
  const sum = E.tableSummary(s);
  assert.equal(sum.tried, 100); assert.equal(sum.under, 99); assert.ok(sum.done);
  assert.equal(E.tableSummary({}).done, false);
  for (let i = 0; i < 10; i++) E.tableRecord(s, '1×1', 900);
  assert.equal(s.facts['1×1'].length, 6);
});
